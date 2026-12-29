/**
 * 애니메이션 작성 창의 서버 쪽 — Tokuri 장면 스크립트(content/scenes)를 읽고, 미리 보고, 빌드한다. dev 서버 전용.
 *
 *   GET  /api/scenes               스크립트 파일, 그 안의 장면, 그 장면을 쓰는 글의 목록
 *   GET  /api/scenes/file?path=    스크립트 한 개 { code, version }
 *   POST /api/scenes/preview       { file, code, tag } 저장하지 않고 실행 → { ok, html, duration, diagnostics }
 *   POST /api/scenes/build         { file, code, baseVersion, force?, tags } 검사를 통과하면 스크립트를 저장하고
 *                                  태그마다 만든 HTML을 돌려준다 → { ok, version, built, diagnostics }
 *   POST /api/scenes/posts         { exclude, write } 다시 만들어야 하는 글 목록. write면 그 글을 다시 만든다
 *
 * 실행은 항상 임시 폴더에서 한다 — 장면 폴더를 복사하고 편집 중인 스크립트만 바꿔 넣은 뒤 전역 설치된 `tokuri`를 부른다.
 * Tokuri가 프로젝트의 파일을 직접 고치는 일은 없고, 결과를 확인한 뒤 이 모듈이 저장한다.
 *
 * 장면 스크립트는 평범한 코드라 실행하면 이 컴퓨터의 권한을 그대로 쓴다. AI가 쓴 코드도 검사하려면 실행해야 하므로
 * macOS에서는 sandbox-exec로 임시 폴더 밖의 쓰기와 네트워크를 막는다(다른 운영체제에는 이 보호가 없다).
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import matter from 'gray-matter'
import { abortOnClose, assertLocalRequest, fail, run } from './agent-cli.mjs'
import { keepEngine, keepSceneFiles, planSceneFiles, publishSceneFile, withdrawSceneFile } from './scene-files.mjs'
import { resolveImport, sceneNames, SCENES } from './scene-tracking.mjs'

const RUN_TIMEOUT = 60_000
/** content/scenes 기준 경로. 폴더를 벗어나는 이름은 받지 않는다 */
const FILE_RE = /^(?:[\w-]+\/)*[\w-]+\.ts$/
const EXPORT_RE = /^export\s+const\s+([\w$]+)(?:\s*:[^=\n]+)?\s*=\s*scene\s*\(/gm

const hash = (text) => createHash('sha1').update(text).digest('hex')
const slash = (file) => file.split(path.sep).join('/')

/** 스크립트의 실제 경로 — 이름이 잘못됐으면 400 */
export function scenePath(root, file) {
  if (typeof file !== 'string' || !FILE_RE.test(file)) {
    throw fail(`스크립트 파일 이름은 영문, 숫자, -, _만 쓰고 .ts로 끝나야 합니다: ${file}`, 400)
  }
  return path.join(root, SCENES, file)
}

/** 스크립트가 내보내는 장면 — 이름, 줄, 설명 */
export function scenesIn(code) {
  return [...code.matchAll(EXPORT_RE)].map((m) => ({
    name: m[1],
    line: code.slice(0, m.index).split('\n').length,
    description: /^\s*\{[^}]*?description:\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/.exec(code.slice(m.index + m[0].length))?.[2] ?? '',
  }))
}

function sceneFiles(root) {
  const dir = path.join(root, SCENES)
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir, { recursive: true })
    .map(slash)
    .filter((f) => FILE_RE.test(f))
    .sort()
}

export function listScenes(root) {
  return sceneFiles(root).map((file) => ({ file, scenes: scenesIn(fs.readFileSync(path.join(root, SCENES, file), 'utf8')) }))
}

/** 장면이 든 글(공개·초안) */
function scenePosts(root) {
  return ['content/posts', 'content/drafts'].flatMap((dir) => {
    const folder = path.join(root, dir)
    if (!fs.existsSync(folder)) return []
    return fs
      .readdirSync(folder)
      .filter((f) => f.endsWith('.html'))
      .map((f) => {
        const html = fs.readFileSync(path.join(folder, f), 'utf8')
        return { full: path.join(folder, f), slug: f.slice(0, -'.html'.length), html, names: sceneNames(html) }
      })
      .filter((p) => p.names.size > 0)
  })
}

const titleOf = (post) => String(matter(post.html, {}).data.title ?? post.slug)

/** 스크립트마다 그 장면을 쓰는 글을 붙인다. 최근 글부터 */
export function listScripts(root) {
  const posts = scenePosts(root)
    .map((p) => {
      const { date } = matter(p.html, {}).data
      return { ...p, title: titleOf(p), date: date instanceof Date ? date.toISOString() : String(date ?? '') }
    })
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.slug.localeCompare(b.slug)))
  return listScenes(root).map((f) => ({
    ...f,
    posts: posts.filter((p) => f.scenes.some((s) => p.names.has(s.name))).map(({ slug, title }) => ({ slug, title })),
  }))
}

export function readScene(root, file) {
  const full = scenePath(root, file)
  if (!fs.existsSync(full)) throw fail(`스크립트가 없습니다: ${file}`, 404)
  const code = fs.readFileSync(full, 'utf8')
  return { code, version: hash(code) }
}

/** code가 상대 경로로 불러오는 스크립트(이어서 불러오는 것까지) — AI에게 함께 보여 준다 */
export function importedFiles(root, file, code) {
  const scenesDir = path.join(root, SCENES)
  const found = new Map()
  const queue = [[scenePath(root, file), code]]
  while (queue.length > 0) {
    const [from, text] = queue.pop()
    for (const [, spec] of text.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) {
      const next = resolveImport(from, spec, scenesDir)
      if (!next || found.has(next)) continue
      const source = fs.readFileSync(next, 'utf8')
      found.set(next, source)
      queue.push([next, source])
    }
  }
  return [...found].map(([full, source]) => ({ file: slash(path.relative(scenesDir, full)), code: source }))
}

// ---- 실행 -------------------------------------------------------------------

const missing = () => fail("Tokuri가 설치되어 있지 않습니다 — 'tokuri' 명령을 찾을 수 없습니다.")

/** 전역 설치된 Tokuri의 폴더 — 문법 문서(skill/)를 읽을 때 쓴다 */
export function tokuriHome() {
  for (const dir of (process.env.PATH ?? '').split(path.delimiter)) {
    const bin = path.join(dir, 'tokuri')
    if (dir && fs.existsSync(bin)) return path.resolve(path.dirname(fs.realpathSync(bin)), '../..')
  }
  throw missing()
}

/** 임시 폴더 밖의 쓰기와 네트워크를 막는다 — 자식 프로세스에도 적용된다 */
function sandboxed(bin, args, dir) {
  if (process.platform !== 'darwin') return [bin, args]
  const rules = `(version 1)(allow default)(deny network*)(deny file-write*)(allow file-write* (subpath ${JSON.stringify(dir)}) (literal "/dev/null"))`
  return ['/usr/bin/sandbox-exec', ['-p', rules, bin, ...args]]
}

/** 조작 장면의 코드 파일을 얻으려고 함께 만드는 문서 */
const LIVE_PAGE = 'live-scenes.html'

/** 설정은 원본을 불러와 쓰고, 상대 경로인 글꼴만 원래 자리로 바꾼다 */
const configFor = (root) => `import base from ${JSON.stringify(path.join(root, 'tokuri.config.ts'))}
const fonts = [base.outlineFont ?? []].flat()
export default { ...base, outlineFont: fonts.map((f) => (f.startsWith('/') ? f : ${JSON.stringify(`${root}/`)} + f)) }
`

/**
 * 임시 폴더에서 pages(이름 → HTML)의 장면 태그를 채운다. override가 있으면 그 스크립트만 바꿔 넣는다.
 * 돌려주는 pages는 다시 만들어진 것만 담는다.
 * live는 조작할 수 있는지 볼 장면 이름 — 조작 장면이면 그 코드 파일도 만들어 보관한다(scene-files.mjs).
 */
async function runBuild(root, { override, pages, live = [], labels, signal }) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'nephthys-scene-')))
  try {
    fs.cpSync(path.join(root, SCENES), path.join(dir, SCENES), { recursive: true })
    if (override) {
      const target = scenePath(dir, override.file)
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.writeFileSync(target, override.code)
    }
    if (fs.existsSync(path.join(root, 'tokuri.config.ts'))) fs.writeFileSync(path.join(dir, 'tokuri.config.mjs'), configFor(root))
    fs.mkdirSync(path.join(dir, 'pages'))
    for (const [name, html] of pages) fs.writeFileSync(path.join(dir, 'pages', name), html)
    // 완전한 문서에 넣은 장면만 코드 파일이 함께 만들어진다
    if (live.length > 0) fs.writeFileSync(path.join(dir, 'pages', LIVE_PAGE), `<!DOCTYPE html><html><body>${live.map((name) => tagHtml({ name })).join('')}</body></html>`)

    const [bin, args] = sandboxed(path.join(tokuriHome(), 'dist/cli/bin.js'), ['build', 'pages', '--in-place', '--json'], dir)
    const res = await run(bin, args, { cwd: dir, signal, timeout: RUN_TIMEOUT, env: { ...process.env, TMPDIR: dir } })
    if (!res) throw missing()
    let report
    try {
      report = JSON.parse(res.stdout)
    } catch {
      throw fail(`Tokuri를 실행하지 못했습니다: ${res.stderr.trim().slice(-600) || `종료 코드 ${res.code}`}`)
    }
    const changed = (report.written ?? []).map((f) => path.basename(f)).filter((name) => pages.has(name))
    const made = path.join(dir, 'pages/tokuri')
    keepSceneFiles(root, path.join(made, 'scenes'))
    keepEngine(root, made)
    return {
      ok: report.ok === true,
      scenes: report.scenes ?? [],
      diagnostics: tidy(report.diagnostics ?? [], labels),
      pages: new Map(changed.map((name) => [name, fs.readFileSync(path.join(dir, 'pages', name), 'utf8')])),
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

/**
 * 임시 페이지에서 나온 진단의 위치를 지운다(labels가 있으면 글 이름을 붙인다).
 * 스크립트가 실패하면 "장면이 없다"는 오류가 함께 나오므로, 원인이 따로 있으면 뺀다.
 */
function tidy(diagnostics, labels) {
  const isPage = (d) => d.file?.startsWith('pages/')
  const cause = diagnostics.some((d) => d.severity === 'error' && !isPage(d))
  return diagnostics
    .filter((d) => !d.file?.endsWith(`pages/${LIVE_PAGE}`))
    .filter((d) => !(isPage(d) && d.code === 'unknown-scene' && cause))
    .map((d) => {
      if (!isPage(d)) return d
      const label = labels?.get(path.basename(d.file))
      return { ...d, file: undefined, line: undefined, column: undefined, message: label ? `${label}: ${d.message}` : d.message }
    })
}

const escapeAttr = (value) => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** 재생 방법(loop·controls·paused)은 그림에 영향이 없어 에디터가 직접 적는다 */
const tagHtml = ({ name, background }) =>
  `<tokuri-scene name="${escapeAttr(name)}"${background ? ` background="${escapeAttr(background)}"` : ''}></tokuri-scene>`

function assertCode(code) {
  if (typeof code !== 'string' || !code.trim()) throw fail('스크립트가 비어 있습니다.', 400)
}

/** 저장하지 않은 스크립트를 실행해 장면 하나를 만든다. tag가 없으면(공용 코드) 검사만 한다 */
export async function previewScene(root, { file, code, tag }, { signal } = {}) {
  scenePath(root, file)
  assertCode(code)
  const page = 'preview.html'
  const res = await runBuild(root, { override: { file, code }, pages: new Map([[page, tag?.name ? tagHtml(tag) : '']]), live: tag?.name ? [tag.name] : [], signal })
  return {
    ok: res.ok,
    html: res.pages.get(page)?.trim() ?? null,
    duration: res.scenes[0]?.duration ?? null,
    diagnostics: res.diagnostics,
  }
}

/** 에디터가 연 그대로인지 확인한다. 새 스크립트의 baseVersion은 null */
function assertUnchanged(root, file, baseVersion) {
  const full = scenePath(root, file)
  const now = fs.existsSync(full) ? hash(fs.readFileSync(full, 'utf8')) : null
  if (now === baseVersion) return
  const conflict = baseVersion === null ? 'exists' : now === null ? 'missing' : 'changed'
  const message = {
    exists: `같은 이름의 스크립트가 이미 있습니다: ${file}`,
    missing: `스크립트 파일이 없어졌습니다: ${file}`,
    changed: `스크립트를 연 뒤에 파일이 다른 곳에서 바뀌었습니다: ${file}`,
  }[conflict]
  throw Object.assign(fail(message, 409), { conflict })
}

/** 오류가 하나라도 있으면 아무것도 저장하지 않는다. 스크립트에 없는 장면의 태그는 건너뛴다(built에 null) */
export async function buildScenes(root, { file, code, baseVersion, force, tags }, { signal } = {}) {
  const full = scenePath(root, file)
  assertCode(code)
  if (!Array.isArray(tags) || tags.length === 0) throw fail('만들 장면이 없습니다.', 400)
  if (force !== true) assertUnchanged(root, file, baseVersion ?? null)

  const known = new Set(scenesIn(code).map((s) => s.name))
  for (const other of listScenes(root)) if (other.file !== file) for (const s of other.scenes) known.add(s.name)
  // 고른 장면(첫 태그)은 없어도 그대로 넘겨 Tokuri의 오류를 보여 준다
  const pages = new Map(tags.flatMap((tag, i) => (i === 0 || known.has(tag.name) ? [[`${i}.html`, tagHtml(tag)]] : [])))
  const live = [...new Set(tags.map((tag) => tag.name))].filter((name) => known.has(name))
  const res = await runBuild(root, { override: { file, code }, pages, live, signal })
  if (!res.ok) return { ok: false, version: baseVersion ?? null, built: [], diagnostics: res.diagnostics }

  // 빌드하는 동안 바뀌었을 수 있다
  if (force !== true) assertUnchanged(root, file, baseVersion ?? null)
  fs.mkdirSync(path.dirname(full), { recursive: true })
  if (!fs.existsSync(full) || fs.readFileSync(full, 'utf8') !== code) fs.writeFileSync(full, code)
  return {
    ok: true,
    version: hash(code),
    built: tags.map((_, i) => res.pages.get(`${i}.html`)?.trim() ?? null),
    diagnostics: res.diagnostics,
  }
}

/**
 * 저장된 스크립트와 그림이 다른 글(공개·초안). write면 다시 만들어 저장한다.
 * exclude는 에디터에 열려 있는 글 — 저장할 때 새 그림이 함께 들어가므로 파일을 건드리지 않는다.
 */
export async function stalePosts(root, { exclude, write }, { signal } = {}) {
  const posts = scenePosts(root).filter((p) => p.slug !== exclude)
  if (posts.length === 0) return { ok: true, posts: [], diagnostics: [] }
  const res = await runBuild(root, {
    pages: new Map(posts.map((p, i) => [`${i}.html`, p.html])),
    labels: new Map(posts.map((p, i) => [`${i}.html`, p.slug])),
    signal,
  })
  if (!res.ok) return { ok: false, posts: [], diagnostics: res.diagnostics }
  const stale = posts.flatMap((p, i) => (res.pages.has(`${i}.html`) ? [{ ...p, next: res.pages.get(`${i}.html`) }] : []))
  if (write) {
    for (const p of stale) {
      if (fs.readFileSync(p.full, 'utf8') !== p.html) throw fail(`다시 만드는 동안 글이 바뀌었습니다: ${p.slug}`, 409)
      fs.writeFileSync(p.full, p.next)
    }
  }
  return {
    ok: true,
    posts: stale.map((p) => ({ slug: p.slug, title: titleOf(p) })),
    diagnostics: res.diagnostics,
  }
}

// ---- 공개 폴더의 장면 코드 --------------------------------------------------------

let syncing = Promise.resolve()

/**
 * public/tokuri/scenes를 공개 글에 맞춘다 — 발행을 취소한 글의 파일은 보관함으로 빼고, 발행한 글의 파일은 보관함에서
 * 넣는다. 보관함에도 없으면 저장된 스크립트로 만든다. 글의 그림이 스크립트보다 옛것이면 번호가 달라 만들 수 없고,
 * 그 장면을 missing으로 돌려준다. 저장과 파일 감시가 겹쳐 부를 수 있으므로 한 번에 하나씩 한다.
 */
export function syncSceneFiles(root) {
  const work = syncing.then(async () => {
    const { add, remove } = planSceneFiles(root)
    for (const id of remove) withdrawSceneFile(root, id)
    let missing = add.filter(({ id }) => !publishSceneFile(root, id))
    let error = null
    if (missing.length > 0) {
      const known = new Set(listScenes(root).flatMap((f) => f.scenes.map((s) => s.name)))
      const live = [...new Set(missing.map(({ name }) => name))].filter((name) => known.has(name))
      try {
        const res = live.length > 0 ? await runBuild(root, { pages: new Map(), live }) : null
        if (res && !res.ok) error = res.diagnostics.find((d) => d.severity === 'error')?.message ?? null
      } catch (err) {
        error = err.message
      }
      missing = missing.filter(({ id }) => !publishSceneFile(root, id))
    }
    const lost = new Set(missing.map(({ id }) => id))
    return { added: add.map(({ id }) => id).filter((id) => !lost.has(id)), removed: remove, missing, error }
  })
  syncing = work.catch(() => {})
  return work
}

/** 파일을 만들지 못한 장면을 알리는 문장. 없으면 null */
export function missingScenesMessage({ missing, error }) {
  if (missing.length === 0) return null
  const where = missing.map(({ name, post }) => `${name}(${post})`).join(', ')
  return `독자가 조작할 수 없는 장면이 있습니다: ${where}. ${error ?? '글의 그림이 스크립트보다 옛것입니다. 애니메이션 작성 창에서 다시 빌드하고 글을 저장하세요.'}`
}

// ---- dev 서버 연결 --------------------------------------------------------------

/** 처리한 경로면 true. onSaved는 스크립트를 저장한 뒤 부른다 */
export async function handleSceneRequest(root, req, res, url, { readBody, sendJson, onSaved }) {
  const action = url.pathname.split('/')[3]
  if (req.method === 'GET') {
    if (!action) sendJson(res, 200, { files: listScripts(root) })
    else if (action === 'file') sendJson(res, 200, readScene(root, url.searchParams.get('path')))
    else return false
    return true
  }
  const actions = { preview: previewScene, build: buildScenes, posts: stalePosts }
  if (req.method !== 'POST' || !Object.hasOwn(actions, action ?? '')) return false
  assertLocalRequest(req)
  // 미리보기만 도중에 끝낸다 — 빌드와 글 다시 만들기는 창을 닫아도 파일을 반만 쓰고 멈추지 않게 한다
  const signal = action === 'preview' ? abortOnClose(res) : undefined
  const result = await actions[action](root, await readBody(req), { signal })
  if (action !== 'preview' && result.ok) await onSaved?.()
  if (!res.destroyed) sendJson(res, 200, result)
  return true
}
