/**
 * 독자가 조작하는 장면(s.slider·s.drag)의 코드 파일 — public/tokuri/scenes/<이름-번호>.js
 *
 * 재생기는 글의 재생 데이터(data-tokuri)에 적힌 번호의 파일을 받아야 조작 칸을 켠다. 이 폴더는 커밋되어 공개되므로
 * **공개 글이 쓰는 파일만** 둔다. 발행을 취소한 글의 파일과 작성 창에서 만든 파일은 커밋되지 않는 보관함(CACHE)에
 * 두고, 다시 발행하면 꺼내 쓴다. dev 서버는 두 곳을 모두 제공한다(editor-plugin.mjs).
 * 번호는 내용의 해시라서 이름이 같으면 내용도 같다. 없는 파일을 새로 만드는 일은 scene-editor.mjs의 syncSceneFiles가 한다.
 */
import fs from 'node:fs'
import path from 'node:path'
import { sceneTags } from './scene-tracking.mjs'

export const PUBLIC_TOKURI = 'public/tokuri'
const PUBLIC = `${PUBLIC_TOKURI}/scenes`
const CACHE = 'node_modules/.cache/nephthys-scenes'
/** Tokuri가 만든 장면 파일의 첫머리 — 이것이 없는 파일은 건드리지 않는다 */
const MARK = '/*tokuri-scene*/'
const FILE_RE = /^[\w-]+\.js$/
const CACHE_DAYS = 30

/** 본문이 쓰는 조작 장면 — 파일 번호 → 장면 이름 */
export function liveScenes(html) {
  const found = new Map()
  for (const { name, 'data-tokuri': data } of sceneTags(html)) {
    const id = /"l":\{"n":"([\w-]+)"/.exec((data ?? '').replaceAll('&quot;', '"'))?.[1]
    if (id) found.set(id, name)
  }
  return found
}

/** 폴더에 있는 장면 파일의 번호 */
function idsIn(dir) {
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && FILE_RE.test(e.name) && fs.readFileSync(path.join(dir, e.name), 'utf8').startsWith(MARK))
    .map((e) => e.name.slice(0, -'.js'.length))
}

/** 공개 폴더에 더할 장면(번호·이름·쓰는 글)과 뺄 번호 */
export function planSceneFiles(root) {
  const posts = path.join(root, 'content/posts')
  const needed = new Map()
  for (const file of fs.existsSync(posts) ? fs.readdirSync(posts).filter((f) => f.endsWith('.html')) : []) {
    const html = fs.readFileSync(path.join(posts, file), 'utf8')
    if (/^draft:\s*true\s*$/m.test(/^---\r?\n([\s\S]*?)\r?\n---/.exec(html)?.[1] ?? '')) continue
    for (const [id, name] of liveScenes(html)) needed.set(id, { id, name, post: file.slice(0, -'.html'.length) })
  }
  const present = new Set(idsIn(path.join(root, PUBLIC)))
  return {
    add: [...needed.values()].filter(({ id }) => !present.has(id)),
    remove: [...present].filter((id) => !needed.has(id)),
  }
}

/** Tokuri가 임시 폴더에 만든 장면 파일을 보관한다 */
export function keepSceneFiles(root, dir) {
  const ids = idsIn(dir)
  if (ids.length > 0) fs.mkdirSync(path.join(root, CACHE), { recursive: true })
  for (const id of ids) fs.copyFileSync(path.join(dir, `${id}.js`), path.join(root, CACHE, `${id}.js`))
}

/**
 * 조작 장면을 실행하는 엔진(live.js)을 재생기와 같은 판으로 맞춘다. `tokuri player`는 이미 있는 엔진은 항상 맞추지만,
 * 엔진이 없으면 공개된 조작 장면이 있을 때만 만든다. 그 첫 엔진을 여기서 만든다. 재생기가 다른 판이면 건드리지 않는다.
 */
export function keepEngine(root, made) {
  const read = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null)
  const engine = read(path.join(made, 'live.js'))
  const target = path.join(root, PUBLIC_TOKURI, 'live.js')
  if (engine === null || engine === read(target)) return
  if (read(path.join(made, 'player.js')) === read(path.join(root, PUBLIC_TOKURI, 'player.js'))) fs.writeFileSync(target, engine)
}

/** 보관함에 있으면 공개 폴더에 넣는다 */
export function publishSceneFile(root, id) {
  const kept = path.join(root, CACHE, `${id}.js`)
  if (!fs.existsSync(kept)) return false
  fs.mkdirSync(path.join(root, PUBLIC), { recursive: true })
  fs.copyFileSync(kept, path.join(root, PUBLIC, `${id}.js`))
  return true
}

/** 공개 폴더에서 빼서 보관한다 */
export function withdrawSceneFile(root, id) {
  const file = path.join(root, PUBLIC, `${id}.js`)
  fs.mkdirSync(path.join(root, CACHE), { recursive: true })
  fs.copyFileSync(file, path.join(root, CACHE, `${id}.js`))
  fs.rmSync(file)
}

/** 오래 쓰지 않은 보관 파일을 지운다. 지워도 필요할 때 다시 만들어진다 */
export function pruneSceneCache(root, now = Date.now()) {
  const dir = path.join(root, CACHE)
  for (const id of idsIn(dir)) {
    const file = path.join(dir, `${id}.js`)
    if (now - fs.statSync(file).mtimeMs > CACHE_DAYS * 86_400_000) fs.rmSync(file)
  }
}

/** dev 서버가 제공할 장면 파일의 경로. 없으면 null */
export function findSceneFile(root, name) {
  if (!FILE_RE.test(name)) return null
  return [PUBLIC, CACHE].map((dir) => path.join(root, dir, name)).find((file) => fs.existsSync(file)) ?? null
}
