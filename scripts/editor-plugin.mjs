/**
 * 로컬 에디터 API — Vite dev 서버 전용 플러그인.
 *
 * 정적 호스팅(GitHub Pages)에는 존재하지 않는 엔드포인트이므로,
 * 게시물 작성/편집/배포는 저장소가 있는 로컬 환경에서만 가능하다.
 *
 *   GET    /api/posts                게시물 목록 (draft 포함)
 *   GET    /api/posts/:slug          게시물 단건 (frontmatter + 본문)
 *   PUT    /api/posts/:slug          저장 (content/posts/<slug>.html 기록 — frontmatter + HTML 본문)
 *                                    body.renameFrom이 있으면 주소 변경: 파일·이미지 디렉터리를
 *                                    새 slug로 옮기고, 이미지 파일명을 <새 slug>-<원래 이름>으로
 *                                    바꾸고, 모든 게시물의 내부 링크를 갱신
 *                                    → { ok, content(저장된 본문), relinked(링크 갱신된 글 제목),
 *                                        renamedImages(이름이 바뀐 이미지 수), version(저장된 파일의 판),
 *                                        sceneWarning(공개 글에 조작할 수 없는 장면이 있으면 그 이유) }
 *                                    body.baseVersion은 에디터가 연 파일의 판(새 글은 null). 그 뒤에 파일이
 *                                    바뀌었으면 409 { conflict: 'changed' | 'missing' | 'exists' }로 멈춘다.
 *                                    body.force면 확인 없이 덮어쓴다
 *   DELETE /api/posts/:slug          삭제
 *   GET    /api/categories           카테고리 목록 (categories.json + 게시물 파생, 게시물 수 포함)
 *   POST   /api/categories           카테고리 추가 (content/categories.json 기록)
 *   PUT    /api/categories/:name     카테고리 이름 수정 (사용 중인 게시물 frontmatter도 일괄 갱신)
 *   DELETE /api/categories/:name     카테고리 삭제 (게시물이 사용 중이면 409)
 *   GET    /api/tags                 태그 목록 (태그마다 그 태그를 쓰는 게시물)
 *   PUT    /api/tags/:name           태그 이름 수정 (사용 중인 게시물 frontmatter 일괄 갱신)
 *                                    같은 이름의 태그가 이미 있으면 409 { conflict: 'exists' }, body.merge면 합친다
 *   GET    /api/images/:slug         게시물 이미지 파일 목록
 *   POST   /api/images/:slug         이미지 업로드 (?name=원본명, body: 바이너리)
 *                                    → WebP(q80, 최대 폭 1600px) 변환 후 게시물의
 *                                    이미지 디렉터리에 저장 (초안은 gitignore 영역)
 *                                    SVG는 원본 유지, ?overwrite=1이면 같은 이름을
 *                                    덮어쓴다(도형 에디터의 재편집 저장용)
 *   GET    /api/profile              프로필 이미지 현재 파일명 (없으면 null — 기본 이미지)
 *   POST   /api/profile              프로필 이미지 교체 (?name=원본명, body: 바이너리)
 *                                    → 가운데 기준 정사각 512px WebP(q85)로 변환해
 *                                    content/profile/avatar.webp에 저장 (SVG는 원본 유지)
 *   DELETE /api/profile              프로필 이미지 삭제 → 기본 이미지로 복귀
 *   GET    /api/deploy/preview       배포 시 공개 상태가 바뀌는 게시물 + 함께 올라가는 파일·커밋 목록
 *   POST   /api/deploy               git add → commit → push (Actions가 배포)
 *   *      /api/scenes/*             애니메이션 작성 창 — 장면 스크립트 읽기·미리보기·빌드 (scene-editor.mjs)
 *   *      /api/agent/*              그래프·애니메이션 작성 창의 AI 채팅 (agent-cli.mjs)
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { promisify } from 'node:util'
import matter from 'gray-matter'
import {
  CATEGORIES_FILE,
  CONTENT_DIR,
  DRAFTS_DIR,
  DRAFT_IMAGES_DIR,
  IMAGES_DIR,
  POST_EXT,
  PROFILE_DIR,
  buildPosts,
  findProfileImage,
  listDraftFiles,
  listPostFiles,
  parsePostFile,
  readCategoryNames,
} from './build-posts.mjs'
import { handleAgentRequest } from './agent-cli.mjs'
import { graphGenerator } from './graph-agent.mjs'
import { referencedImages, renameImageRefs } from './post-html.mjs'
import { sceneGenerator } from './scene-agent.mjs'
import { handleSceneRequest, missingScenesMessage, syncSceneFiles } from './scene-editor.mjs'
import { findSceneFile, pruneSceneCache, PUBLIC_TOKURI } from './scene-files.mjs'
import { applySceneTracking, planSceneTracking } from './scene-tracking.mjs'

const execFileAsync = promisify(execFile)
const ROOT = path.resolve(CONTENT_DIR, '..', '..')
const SLUG_RE = /^[A-Za-z0-9가-힣][A-Za-z0-9가-힣._-]*$/

async function git(...args) {
  const { stdout } = await execFileAsync('git', args, {
    cwd: ROOT,
    maxBuffer: 10 * 1024 * 1024,
  })
  return stdout
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'))
      } catch (err) {
        reject(err)
      }
    })
    req.on('error', reject)
  })
}

function sendJson(res, status, data) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(data))
}

function assertSlug(slug) {
  if (!SLUG_RE.test(slug) || slug.includes('..')) {
    throw Object.assign(new Error(`잘못된 slug: ${slug}`), { status: 400 })
  }
}

/** slug에 해당하는 게시(published)/초안(draft) 경로 — draft는 gitignore 디렉터리에 격리 */
function postPaths(slug) {
  assertSlug(slug)
  return {
    published: path.join(CONTENT_DIR, `${slug}${POST_EXT}`),
    draft: path.join(DRAFTS_DIR, `${slug}${POST_EXT}`),
  }
}

/** 두 디렉터리에서 slug를 찾는다. draft 디렉터리가 우선. */
function findPost(slug) {
  const paths = postPaths(slug)
  if (fs.existsSync(paths.draft)) return { file: paths.draft, dir: DRAFTS_DIR, draft: true }
  if (fs.existsSync(paths.published))
    return { file: paths.published, dir: CONTENT_DIR, draft: false }
  return null
}

// ---- 파일의 판(version) -------------------------------------------------------
// 에디터가 연 뒤에 다른 곳(tokuri build, 다른 탭, git)에서 바뀐 파일을 저장으로 덮어쓰지 않게 한다.

const fileVersion = (file) => createHash('sha1').update(fs.readFileSync(file)).digest('hex')

/** 카테고리·태그 이름 수정으로 서버가 직접 고친 파일의 옛 판 → 새 판. 에디터도 같은 값으로 고치므로 충돌이 아니다 */
const supersededVersions = new Map()

/** 저장하려는 글이 에디터가 연 그대로인지 확인한다. 아니면 아무것도 바꾸지 않고 409로 멈춘다 */
function assertUnchanged(slug, baseVersion) {
  const found = findPost(slug)
  const stop = (conflict, message) => {
    throw Object.assign(new Error(message), { status: 409, conflict })
  }
  if (baseVersion === null) {
    if (found) stop('exists', `같은 주소의 글이 이미 있습니다: ${slug} — 주소를 바꿔 저장하세요`)
    return
  }
  if (!found) stop('missing', '이 글의 파일이 없어졌습니다.')
  let version = baseVersion
  while (supersededVersions.has(version)) version = supersededVersions.get(version)
  if (version !== fileVersion(found.file)) stop('changed', '글을 연 뒤에 파일이 다른 곳에서 바뀌었습니다.')
}

// ---- 게시물 이미지 -----------------------------------------------------------
// md 파일과 동일한 격리 시맨틱: 공개 글 이미지는 content/images/<slug>/(커밋 대상),
// 초안 이미지는 content/drafts/images/<slug>/(gitignore). PUBLISH 토글이 함께 이동시킨다.

const MAX_IMAGE_BYTES = 20 * 1024 * 1024
const IMAGE_MIME = {
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
}

/** slug의 이미지 디렉터리 쌍 — 호출자가 slug 검증을 마친 상태를 전제한다 */
function imageDirs(slug) {
  return {
    published: path.join(IMAGES_DIR, slug),
    draft: path.join(DRAFT_IMAGES_DIR, slug),
  }
}

/** 이미지 디렉터리를 반대편으로 이동. 대상이 이미 있으면 파일 단위로 병합한다. */
function moveImageDir(from, to) {
  if (!fs.existsSync(from)) return
  fs.mkdirSync(path.dirname(to), { recursive: true })
  if (!fs.existsSync(to)) {
    fs.renameSync(from, to)
    return
  }
  for (const file of fs.readdirSync(from)) {
    fs.renameSync(path.join(from, file), path.join(to, file))
  }
  fs.rmSync(from, { recursive: true, force: true })
}

/** 게시물의 공개 상태에 맞춰 이미지 디렉터리 위치를 정렬 */
function alignImageDir(slug, isDraft) {
  const dirs = imageDirs(slug)
  moveImageDir(isDraft ? dirs.published : dirs.draft, isDraft ? dirs.draft : dirs.published)
}

/** 본문이 참조하지 않는 이미지를 삭제 (SAVE/PUBLISH/DEPLOY 시 호출 — 고아 이미지 방지) */
function pruneImages(slug, content) {
  const refs = referencedImages(content)
  for (const dir of Object.values(imageDirs(slug))) {
    if (!fs.existsSync(dir)) continue
    for (const file of fs.readdirSync(dir)) {
      if (refs.has(file)) continue
      fs.rmSync(path.join(dir, file))
      console.log(`[editor] 미참조 이미지 삭제: ${path.relative(ROOT, path.join(dir, file))}`)
    }
    if (fs.readdirSync(dir).length === 0) fs.rmSync(dir, { recursive: true, force: true })
  }
}

function readRawBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        reject(Object.assign(new Error('파일이 너무 큽니다 (최대 20MB).'), { status: 413 }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

/** 업로드 파일명 정리 — 이름이 없거나 전부 걸러지면(클립보드 붙여넣기) 타임스탬프 이름 */
function sanitizeImageName(name) {
  const base = path.basename(name ?? '').replace(/\.[A-Za-z0-9]+$/, '')
  const clean = base
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9가-힣._-]/g, '')
    .replace(/^[.-]+|[.-]+$/g, '')
  return clean || `paste-${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}`
}

/** 같은 이름이 있으면 -2, -3… 서픽스로 회피 */
function uniqueImageName(dir, base, ext) {
  let candidate = `${base}${ext}`
  for (let i = 2; fs.existsSync(path.join(dir, candidate)); i += 1) {
    candidate = `${base}-${i}${ext}`
  }
  return candidate
}

let sharpPromise = null
function loadSharp() {
  // vite.config가 이 모듈을 빌드 시에도 import하므로 sharp(네이티브 모듈)는 지연 로드
  sharpPromise ??= import('sharp').then((m) => m.default)
  return sharpPromise
}

/** 업로드 원본을 게시물의 이미지 디렉터리에 저장. 래스터는 WebP(q80)로 재인코딩. */
/** 게시물의 이미지 디렉터리 경로 (초안/공개 자동 판별) — 게시물이 없으면 null */
function imageDirOf(slug) {
  const found = findPost(slug)
  if (!found) return null
  return found.draft ? imageDirs(slug).draft : imageDirs(slug).published
}

function listImages(slug) {
  const dir = imageDirOf(slug)
  if (!dir || !fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir)
    .filter((f) => IMAGE_MIME[path.extname(f).toLowerCase()])
    .sort()
}

async function saveImage(slug, originalName, buffer, overwrite = false) {
  const dir = imageDirOf(slug)
  if (!dir) {
    throw Object.assign(new Error('게시물을 먼저 저장하세요.'), { status: 400 })
  }
  fs.mkdirSync(dir, { recursive: true })
  const base = sanitizeImageName(originalName)

  // SVG는 벡터 그대로 저장, 그 외 래스터는 WebP 변환(재인코딩 과정에서 EXIF도 제거된다)
  if (/\.svg$/i.test(originalName ?? '')) {
    const file = overwrite ? `${base}.svg` : uniqueImageName(dir, base, '.svg')
    fs.writeFileSync(path.join(dir, file), buffer)
    return file
  }

  const sharp = await loadSharp()
  let webp
  try {
    webp = await sharp(buffer, { animated: /\.gif$/i.test(originalName ?? '') })
      .rotate() // EXIF 회전 정규화
      .resize({ width: 1600, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer()
  } catch {
    throw Object.assign(new Error('이미지 형식을 처리할 수 없습니다.'), { status: 400 })
  }
  const file = uniqueImageName(dir, base, '.webp')
  fs.writeFileSync(path.join(dir, file), webp)
  return file
}

// ---- 게시물 CRUD -----------------------------------------------------------

function listAllPosts() {
  const stripContent = ({ content, ...meta }) => {
    void content
    return meta
  }
  const published = listPostFiles().map((file) => stripContent(parsePostFile(file)))
  const drafts = listDraftFiles().map((file) => ({
    ...stripContent(parsePostFile(file, DRAFTS_DIR)),
    draft: true,
  }))
  return [...published, ...drafts].sort((a, b) =>
    a.date < b.date ? 1 : a.date > b.date ? -1 : 0,
  )
}

// ---- 주소(slug) 변경 -----------------------------------------------------------
// 저장된 게시물의 파일명(= slug = 공개 URL)을 바꾼다. 게시물 파일·이미지 디렉터리를 새 이름으로 옮기고,
// 모든 게시물(초안 포함) 본문의 내부 링크(/post/<옛 slug>/)를 새 slug로 고쳐 쓴다.
// 이미지 파일명도 새 주소를 따라 바꾸고(renamePostImages) 본문 <img src>를 함께 고친다.

const SITE_ORIGIN = 'https://saintnephthys.github.io'
const BASE_PATH = '/nephthys-blog/'

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** 대소문자만 다른 이름 변경도 안전하게(대소문자 비구분 파일시스템 — macOS 기본 APFS) */
function renamePath(from, to) {
  if (!fs.existsSync(from)) return
  fs.mkdirSync(path.dirname(to), { recursive: true })
  if (from.toLowerCase() === to.toLowerCase()) {
    const tmp = `${to}.renaming-${process.pid}`
    fs.renameSync(from, tmp)
    fs.renameSync(tmp, to)
    return
  }
  if (fs.existsSync(to)) {
    // 이미지 디렉터리: 대상에 남은 잔재가 있으면 파일 단위 병합(moveImageDir과 같은 시맨틱)
    moveImageDir(from, to)
    return
  }
  fs.renameSync(from, to)
}

/** href 값이 이 블로그 내부를 가리키는지 — 상대 경로, 루트 경로, 사이트 절대 URL */
function isInternalHref(href) {
  if (!/^[a-z][a-z0-9+.-]*:/i.test(href) && !href.startsWith('//')) return true
  return href.startsWith(`${SITE_ORIGIN}${BASE_PATH}`) || href.startsWith(`//saintnephthys.github.io${BASE_PATH}`)
}

/**
 * 본문 HTML의 내부 게시물 링크를 옛 slug → 새 slug로 바꾼다.
 * href 속성 값 안의 `post/<slug>`(퍼센트 인코딩·원문 모두, 구 HashRouter `#/post/<slug>` 포함)만 대상 —
 * 본문 텍스트는 건드리지 않는다. 바뀐 게 없으면 입력 문자열을 그대로 돌려준다.
 */
export function rewritePostLinks(html, from, to) {
  const encoded = encodeURIComponent(from)
  const forms = [...new Set([encoded, encoded.replace(/%[0-9A-F]{2}/g, (m) => m.toLowerCase()), from])]
  const pattern = new RegExp(`(^|[/#])post/(${forms.map(escapeRegExp).join('|')})(?=[/?#]|$)`)
  return html.replace(/(\bhref\s*=\s*)(["'])(.*?)\2/gis, (whole, attr, quote, href) => {
    if (!isInternalHref(href)) return whole
    const next = href.replace(pattern, (_m, lead, matched) =>
      // 원문(비인코딩) 표기로 쓰인 링크는 원문으로, 그 외는 인코딩 표기로 쓴다
      `${lead}post/${matched === from && from !== encoded ? to : encodeURIComponent(to)}`,
    )
    return next === href ? whole : `${attr}${quote}${next}${quote}`
  })
}

/**
 * 저장된 게시물 from을 to로 이름 변경 — 게시물 파일(공개·초안 양쪽)과 이미지 디렉터리를 옮기고
 * 다른 게시물의 내부 링크를 갱신한다. 링크가 갱신된 게시물 제목 목록을 돌려준다.
 */
function renamePost(from, to) {
  assertSlug(from)
  assertSlug(to)
  if (!findPost(from)) {
    throw Object.assign(new Error(`게시물이 없습니다: ${from}`), { status: 404 })
  }
  const caseOnly = from.toLowerCase() === to.toLowerCase()
  if (!caseOnly && findPost(to)) {
    throw Object.assign(new Error(`이미 존재하는 주소입니다: ${to}`), { status: 409 })
  }
  const oldPaths = postPaths(from)
  const newPaths = postPaths(to)
  renamePath(oldPaths.published, newPaths.published)
  renamePath(oldPaths.draft, newPaths.draft)
  const oldImages = imageDirs(from)
  const newImages = imageDirs(to)
  renamePath(oldImages.published, newImages.published)
  renamePath(oldImages.draft, newImages.draft)

  const relinked = []
  const ownFile = `${to}${POST_EXT}`
  for (const { dir, file } of allPostEntries()) {
    if (file === ownFile) continue // 자기 자신은 savePost가 새 본문으로 기록한다
    const filePath = path.join(dir, file)
    const raw = fs.readFileSync(filePath, 'utf8')
    const next = rewritePostLinks(raw, from, to)
    if (next === raw) continue
    fs.writeFileSync(filePath, next)
    relinked.push(matter(raw, {}).data.title ?? file.slice(0, -POST_EXT.length))
    console.log(`[editor] 링크 갱신: ${path.relative(ROOT, filePath)} (${from} → ${to})`)
  }
  console.log(`[editor] 주소 변경: ${from} → ${to}`)
  return relinked
}

/**
 * 주소 변경에 맞춰 본문이 참조하는 이미지 파일명을 <새 slug>-<원래 이름>으로 바꾼다
 * (옛 slug 접두어가 있으면 교체 — 주소를 여러 번 바꿔도 접두어가 쌓이지 않는다).
 * 접두어는 업로드 파일명과 같은 규칙(sanitizeImageName — 소문자)으로 정리한다.
 * 디렉터리 이동(renamePost) 이후에 호출한다. 옛 이름 → 새 이름 Map을 돌려준다.
 */
function renamePostImages(from, to, content) {
  const oldPrefix = `${sanitizeImageName(`${from}.x`)}-`
  const newPrefix = `${sanitizeImageName(`${to}.x`)}-`
  const renames = new Map()
  if (oldPrefix === newPrefix) return renames
  const refs = referencedImages(content)
  for (const dir of Object.values(imageDirs(to))) {
    if (!fs.existsSync(dir)) continue
    const files = fs.readdirSync(dir).filter((f) => refs.has(f)).sort()
    const used = new Set()
    const moves = files.map((file) => {
      const ext = path.extname(file)
      const stem = path.basename(file, ext)
      const base = newPrefix + (stem.startsWith(oldPrefix) ? stem.slice(oldPrefix.length) : stem)
      let next = `${base}${ext}`
      for (let i = 2; used.has(next.toLowerCase()); i += 1) next = `${base}-${i}${ext}`
      used.add(next.toLowerCase())
      return { file, next, tmp: `.renaming-${process.pid}-${used.size}${ext}` }
    })
    // 새 이름이 아직 옮기지 않은 다른 파일의 이름과 겹쳐도 덮어쓰지 않도록 임시 이름을 거친다
    for (const m of moves) fs.renameSync(path.join(dir, m.file), path.join(dir, m.tmp))
    for (const m of moves) {
      fs.renameSync(path.join(dir, m.tmp), path.join(dir, m.next))
      renames.set(m.file, m.next)
    }
  }
  if (renames.size > 0) console.log(`[editor] 이미지 이름 변경: ${renames.size}개 (${newPrefix}…)`)
  return renames
}

/**
 * 게시물 저장. body.renameFrom이 있고 slug와 다르면 먼저 주소 변경(renamePost)을 수행한다.
 * 응답: 저장된 본문(자기 참조 링크·이미지 파일명이 고쳐졌을 수 있음), 링크가 갱신된 다른 게시물 목록,
 * 이름이 바뀐 이미지 수.
 */
async function savePost(slug, body) {
  assertSlug(slug)
  const renameFrom = body.renameFrom ? String(body.renameFrom) : null
  // 주소 변경이 파일을 옮기기 전에 확인한다
  if (body.baseVersion !== undefined && body.force !== true) assertUnchanged(renameFrom ?? slug, body.baseVersion)
  const relinked = renameFrom && renameFrom !== slug ? renamePost(renameFrom, slug) : []
  const data = {
    title: String(body.title ?? '').trim() || slug,
    date: String(body.date ?? '').slice(0, 10),
    tags: Array.isArray(body.tags) ? body.tags.map(String).filter(Boolean) : [],
    summary: String(body.summary ?? ''),
  }
  const category = String(body.category ?? '').trim()
  if (category) data.category = category
  const isDraft = body.draft === true
  if (isDraft) data.draft = true
  // BOOK 게시물의 도서 메타 — 값이 하나라도 있거나 BOOK 카테고리면 기록
  const book = body.book && typeof body.book === 'object' ? body.book : null
  if (book && (category === 'BOOK' || book.title || book.category)) {
    data.book = { title: String(book.title ?? '').trim(), category: String(book.category ?? '').trim() }
  }
  let content = String(body.content ?? '').trim()
  let renamedImages = 0
  if (renameFrom && renameFrom !== slug) {
    content = rewritePostLinks(content, renameFrom, slug)
    const renames = renamePostImages(renameFrom, slug, content)
    content = renameImageRefs(content, renames)
    renamedImages = renames.size
  }
  const md = matter.stringify(`${content}\n`, data)
  const paths = postPaths(slug)
  const target = isDraft ? paths.draft : paths.published
  const other = isDraft ? paths.published : paths.draft
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, md)
  const version = fileVersion(target)
  // 공개 상태가 바뀌면 반대편 디렉터리의 파일을 제거해 "이동" 시맨틱을 유지
  if (fs.existsSync(other)) fs.rmSync(other)
  // 이미지 디렉터리도 md와 같은 편(커밋 대상/격리 영역)에 있도록 이동
  alignImageDir(slug, isDraft)
  // 본문에서 더 이상 참조하지 않는 이미지 정리
  pruneImages(slug, content)
  await buildPosts()
  syncCategories()
  const sceneWarning = await trackScenes()
  return { content, relinked, renamedImages, version, sceneWarning }
}

/**
 * 글의 공개 상태에 맞춰 장면 코드를 git 추적에 넣거나 빼고, 조작 장면의 코드 파일(public/tokuri/scenes)도 맞춘다.
 * 실패해도 저장은 유지한다(배포가 다시 맞춘다). 공개 글에 조작할 수 없는 장면이 있으면 그 이유를 돌려준다.
 */
async function trackScenes() {
  try {
    const { add, remove } = await applySceneTracking(ROOT)
    for (const file of add) console.log(`[editor] 장면 추적 시작(공개 글이 사용): ${file}`)
    for (const file of remove) console.log(`[editor] 장면 추적 해제(초안만 사용): ${file}`)
  } catch (err) {
    console.error('[editor] 장면 추적 갱신 실패:', err.message)
  }
  try {
    const synced = await syncSceneFiles(ROOT)
    for (const id of synced.added) console.log(`[editor] 조작 장면 공개: ${id}`)
    for (const id of synced.removed) console.log(`[editor] 조작 장면 공개 취소: ${id}`)
    const warning = missingScenesMessage(synced)
    if (warning) console.warn(`[editor] ${warning}`)
    return warning
  } catch (err) {
    console.error('[editor] 조작 장면 갱신 실패:', err.message)
    return `조작 장면을 갱신하지 못했습니다: ${err.message}`
  }
}

/** content/posts에 남아 있는 draft: true 파일을 drafts 디렉터리로 이동 (서버 시작 시 1회) */
function relocateDrafts() {
  for (const file of listPostFiles()) {
    if (!parsePostFile(file).draft) continue
    fs.mkdirSync(DRAFTS_DIR, { recursive: true })
    fs.renameSync(path.join(CONTENT_DIR, file), path.join(DRAFTS_DIR, file))
    console.log(`[editor] draft 이동: content/posts/${file} → content/drafts/${file}`)
  }
  // 초안 게시물의 이미지가 커밋 영역(content/images)에 남아 있으면 함께 격리
  // (이동 실패 잔재·수동 파일 배치 등 — md 방어 로직과 대칭)
  for (const file of listDraftFiles()) {
    const slug = file.slice(0, -POST_EXT.length)
    if (!fs.existsSync(imageDirs(slug).published)) continue
    alignImageDir(slug, true)
    console.log(`[editor] draft 이미지 격리: content/images/${slug} → content/drafts/images/${slug}`)
  }
}

// ---- 카테고리 ----------------------------------------------------------------
// 게시물이 하나도 없는 카테고리도 유지할 수 있도록 content/categories.json에 저장하고,
// 게시물 frontmatter에서 파생된 카테고리와 병합해 노출한다.

function writeCategoryFile(names) {
  const sorted = [...new Set(names)].sort((a, b) => a.localeCompare(b, 'ko'))
  fs.writeFileSync(CATEGORIES_FILE, `${JSON.stringify(sorted, null, 2)}\n`)
}

function listCategories() {
  const counts = new Map()
  for (const { dir, file } of allPostEntries()) {
    const { category } = parsePostFile(file, dir)
    if (category) counts.set(category, (counts.get(category) ?? 0) + 1)
  }
  const names = new Set([...readCategoryNames(), ...counts.keys()])
  return [...names]
    .sort((a, b) => a.localeCompare(b, 'ko'))
    .map((name) => ({ name, count: counts.get(name) ?? 0 }))
}

/** (dir, file) 쌍 목록 — 게시됨 + 초안 전체 순회용 */
function allPostEntries() {
  return [
    ...listPostFiles().map((file) => ({ dir: CONTENT_DIR, file })),
    ...listDraftFiles().map((file) => ({ dir: DRAFTS_DIR, file })),
  ]
}

/** 모든 게시물(draft 포함)의 frontmatter를 고친다. change(data)가 true를 돌려준 글만 쓰고, 고친 글의 수를 돌려준다 */
function updateFrontmatter(change) {
  let updated = 0
  for (const { dir, file } of allPostEntries()) {
    const raw = fs.readFileSync(path.join(dir, file), 'utf8')
    const { data, content } = matter(raw, {})
    if (!change(data)) continue
    updated += 1
    // gray-matter는 따옴표 없는 날짜를 Date 객체로 파싱하므로 YYYY-MM-DD 문자열로 되돌린다
    if (data.date instanceof Date) data.date = data.date.toISOString().slice(0, 10)
    const before = fileVersion(path.join(dir, file))
    fs.writeFileSync(path.join(dir, file), matter.stringify(content, data))
    const after = fileVersion(path.join(dir, file))
    supersededVersions.delete(after) // 이름을 되돌리면 옛 판이 다시 현재 판이 된다
    if (after !== before) supersededVersions.set(before, after)
  }
  return updated
}

/** 카테고리 이름 변경: 사용 중인 모든 게시물의 frontmatter를 함께 갱신 */
function renameCategory(from, to) {
  updateFrontmatter((data) => {
    if (data.category !== from) return false
    data.category = to
    return true
  })
  writeCategoryFile(readCategoryNames().map((n) => (n === from ? to : n)))
}

/** 게시물에서 파생된 카테고리를 categories.json에 합쳐 파일을 항상 동기화 상태로 유지 */
function syncCategories() {
  const current = readCategoryNames()
  const merged = [...new Set([...current, ...listCategories().map((c) => c.name)])].sort(
    (a, b) => a.localeCompare(b, 'ko'),
  )
  if (JSON.stringify(merged) !== JSON.stringify(current)) writeCategoryFile(merged)
}

// ---- 태그 --------------------------------------------------------------------
// 태그는 따로 저장하지 않고 게시물 frontmatter에서만 모은다. BOOK 태그는 카테고리를 따라 에디터가 붙이고 뗀다.

const LOCKED_TAG = 'BOOK'

/** 태그마다 그 태그를 쓰는 글 — 최근 글부터 */
function listTags() {
  const tags = new Map()
  for (const { slug, title, date, draft, tags: own } of listAllPosts()) {
    for (const name of new Set(own)) {
      if (!tags.has(name)) tags.set(name, [])
      tags.get(name).push({ slug, title: String(title), date, draft })
    }
  }
  return [...tags].map(([name, posts]) => ({ name, posts })).sort((a, b) => a.name.localeCompare(b.name, 'ko'))
}

/** 태그 이름 변경. 한 글에 두 태그가 다 있으면 먼저 나온 자리에 하나만 남긴다. 고친 글의 수를 돌려준다 */
function renameTag(from, to) {
  return updateFrontmatter((data) => {
    if (!Array.isArray(data.tags)) return false
    const own = data.tags.map(String)
    if (!own.includes(from)) return false
    data.tags = [...new Set(own.map((t) => (t === from ? to : t)))]
    return true
  })
}

// ---- 프로필 이미지 ------------------------------------------------------------
// content/profile/avatar.<ext> 한 장만 유지한다(커밋 대상). 빌드가 해시를 붙여 사이드바에 싣는다.

async function saveProfileImage(originalName, buffer) {
  let file
  let data
  if (/\.svg$/i.test(originalName ?? '')) {
    file = 'avatar.svg'
    data = buffer
  } else {
    const sharp = await loadSharp()
    try {
      data = await sharp(buffer)
        .rotate() // EXIF 회전 정규화 (재인코딩 과정에서 EXIF도 제거된다)
        .resize({ width: 512, height: 512, fit: 'cover', position: 'centre', withoutEnlargement: false })
        .webp({ quality: 85 })
        .toBuffer()
    } catch {
      throw Object.assign(new Error('이미지 형식을 처리할 수 없습니다.'), { status: 400 })
    }
    file = 'avatar.webp'
  }
  removeProfileImage()
  fs.mkdirSync(PROFILE_DIR, { recursive: true })
  fs.writeFileSync(path.join(PROFILE_DIR, file), data)
  return file
}

function removeProfileImage() {
  if (!fs.existsSync(PROFILE_DIR)) return
  for (const f of fs.readdirSync(PROFILE_DIR)) {
    if (f.startsWith('avatar.')) fs.rmSync(path.join(PROFILE_DIR, f))
  }
  if (fs.readdirSync(PROFILE_DIR).length === 0) fs.rmSync(PROFILE_DIR, { recursive: true, force: true })
}

// ---- 배포 ------------------------------------------------------------------

async function resolveBaseRef() {
  for (const ref of ['origin/master', 'origin/main', 'HEAD']) {
    try {
      await git('rev-parse', '--verify', '--quiet', ref)
      return ref
    } catch {
      /* 다음 후보 시도 */
    }
  }
  return null
}

async function readPostAtRef(ref, file) {
  try {
    const raw = await git('show', `${ref}:content/posts/${file}`)
    const { data } = matter(raw, {})
    return { raw, draft: data.draft === true, title: data.title ?? file }
  } catch {
    return null
  }
}

/** 확장자를 뗀 slug — 기준 ref에 남아 있을 수 있는 구 .md 게시물과 같은 글로 대응시킨다 */
const slugOf = (file) => file.replace(/\.(html|md)$/, '')

/** 배포 기준(ref) 대비 현재 작업 트리의 게시물 공개 상태 변화를 계산 */
/** 배포가 커밋하는 폴더 — 게시물과 Tokuri 재생기·공개 장면의 코드 */
const DEPLOY_PATHS = ['content', PUBLIC_TOKURI]

/** 독자가 조작하는 장면의 코드를 공개 글에 맞춘다. 빠진 장면이 있으면 배포를 멈춘다 */
async function assertSceneFiles() {
  const warning = missingScenesMessage(await syncSceneFiles(ROOT))
  if (warning) throw Object.assign(new Error(`배포를 멈췄습니다. ${warning}`), { status: 409 })
}

/** 배포가 커밋하는 파일 — DEPLOY_PATHS 전체 + 그 밖에서 이미 스테이징된 파일(git commit이 함께 싣는다) */
async function deployFiles() {
  const entries = (await git('status', '--porcelain=v1', '-z', '--untracked-files=all')).split('\0')
  const files = []
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i]
    if (!entry) continue
    const [index, tree] = entry
    const file = entry.slice(3)
    if (index === 'R' || index === 'C') i++ // 다음 항목은 옛 이름
    if (!DEPLOY_PATHS.some((dir) => file.startsWith(`${dir}/`)) && ' ?!'.includes(index)) continue
    const codes = index + tree
    const change = /[?A]/.test(codes) ? 'add' : codes.includes('D') ? 'delete' : codes.includes('R') ? 'rename' : 'modify'
    files.push({ path: file, change })
  }
  // 배포 직전에 추적에 넣거나 뺄 장면 코드도 보여 준다
  const { add, remove } = await planSceneTracking(ROOT)
  const planned = new Set([...add, ...remove])
  return [
    ...files.filter((f) => !planned.has(f.path)),
    ...add.map((path) => ({ path, change: 'add' })),
    ...remove.map((path) => ({ path, change: 'delete' })),
  ]
}

async function deployPreview() {
  await assertSceneFiles()
  const baseRef = await resolveBaseRef()
  const current = new Map(listPostFiles().map((file) => [slugOf(file), { file, post: parsePostFile(file) }]))

  const baseFiles = new Map()
  if (baseRef) {
    try {
      // -z가 없으면 git이 한글 파일명을 이스케이프해 기존 글이 새 글로 보인다
      const out = await git('ls-tree', '-r', '-z', '--name-only', baseRef, '--', 'content/posts')
      for (const p of out.split('\0').filter(Boolean)) {
        const file = path.basename(p)
        if (/\.(html|md)$/.test(file)) baseFiles.set(slugOf(file), file)
      }
    } catch {
      /* 기준 ref 없음 — 전부 새 글로 취급 */
    }
  }

  const slugs = new Set([...current.keys(), ...baseFiles.keys()])
  const result = { publish: [], unpublish: [], update: [], rename: [], drafts: [], site: [] }
  // 주소 변경 감지용 — 기준 ref에서 공개였는데 파일이 사라진 글 / 기준 ref에 없던 새 공개 글
  const removed = []
  const added = []

  for (const slug of slugs) {
    const next = current.get(slug)?.post ?? null
    const prev = baseRef && baseFiles.has(slug) ? await readPostAtRef(baseRef, baseFiles.get(slug)) : null
    const title = next?.title ?? prev?.title ?? slug
    const wasPublic = prev !== null && !prev.draft
    const isPublic = next !== null && !next.draft

    if (!wasPublic && isPublic) {
      if (prev === null) added.push({ slug, title })
      else result.publish.push(title)
    } else if (wasPublic && !isPublic) {
      if (next === null) removed.push({ slug, title })
      else result.unpublish.push(title)
    } else if (wasPublic && isPublic) {
      const rawNow = fs.readFileSync(path.join(CONTENT_DIR, current.get(slug).file), 'utf8')
      if (prev.raw !== rawNow) result.update.push(title)
    } else if (next?.draft) result.drafts.push(title)
  }

  // 같은 제목의 "사라진 공개 글 ↔ 새 공개 글" 쌍은 주소 변경으로 보고한다(에디터의 slug 변경)
  for (const gone of removed) {
    const i = added.findIndex((a) => a.title === gone.title)
    if (i < 0) {
      result.unpublish.push(gone.title)
      continue
    }
    const [moved] = added.splice(i, 1)
    result.rename.push(`${moved.title} (${gone.slug} → ${moved.slug})`)
  }
  for (const a of added) result.publish.push(a.title)

  // 초안은 gitignore된 content/drafts/에 있으므로 배포(커밋)에 포함되지 않는다 — 안내용 목록
  for (const file of listDraftFiles()) {
    result.drafts.push(parsePostFile(file, DRAFTS_DIR).title)
  }

  // 게시물 외 사이트 설정 변경 (커밋에 함께 실린다)
  if ((await git('status', '--porcelain', '--', 'content/profile')).trim()) result.site.push('프로필 이미지')

  const files = await deployFiles()
  // 이미 커밋했지만 아직 올리지 않은 것도 이번 push에 실린다
  const commits = baseRef ? (await git('log', '--format=%s', `${baseRef}..HEAD`)).split('\n').filter(Boolean) : []
  return { ...result, files, commits }
}

async function deploy(message) {
  const log = []
  // 초안이 커밋에 섞이지 않도록 먼저 격리한다. 장면 추적을 맞추지 못하면 배포를 멈춘다
  relocateDrafts()
  await applySceneTracking(ROOT)
  await assertSceneFiles()
  // 커밋 전에 공개 게시물의 미참조 이미지를 정리 (저장소에 고아 이미지가 올라가지 않도록)
  for (const file of listPostFiles()) {
    const post = parsePostFile(file)
    pruneImages(post.slug, post.content)
  }
  await buildPosts()
  // categories.json과 조작 장면의 코드도 게시물과 함께 커밋되도록 폴더 전체를 스테이징
  await git('add', '-A', '--', ...DEPLOY_PATHS)

  const status = (await git('status', '--porcelain', '--', ...DEPLOY_PATHS)).trim()
  if (status) {
    await git('commit', '-m', message || `게시물 업데이트 (${new Date().toISOString().slice(0, 10)})`)
    log.push('커밋 완료')
  } else {
    log.push('변경 사항 없음 — 커밋 생략')
  }

  const push = await execFileAsync('git', ['push', 'origin', 'HEAD'], { cwd: ROOT })
  log.push(push.stderr.trim() || push.stdout.trim() || 'push 완료')
  log.push('GitHub Actions가 빌드·배포를 시작합니다.')
  return log
}

// ---- 미들웨어 ---------------------------------------------------------------

async function handleRequest(server, req, res) {
  const url = new URL(req.url, 'http://localhost')
  const segments = url.pathname.split('/').filter(Boolean) // ['api', ...]

  if (segments[1] === 'posts') {
    const slug = segments[2] ? decodeURIComponent(segments[2]) : null

    if (req.method === 'GET' && !slug) {
      return sendJson(res, 200, { posts: listAllPosts() })
    }
    if (req.method === 'GET' && slug) {
      const found = findPost(slug)
      if (!found) return sendJson(res, 404, { error: '게시물이 없습니다.' })
      return sendJson(res, 200, {
        ...parsePostFile(`${slug}${POST_EXT}`, found.dir),
        draft: found.draft,
        version: fileVersion(found.file),
      })
    }
    if (req.method === 'PUT' && slug) {
      const result = await savePost(slug, await readBody(req))
      return sendJson(res, 200, { ok: true, ...result })
    }
    if (req.method === 'DELETE' && slug) {
      const found = findPost(slug)
      if (found) fs.rmSync(found.file)
      // 이미지 디렉터리도 함께 삭제해 고아 이미지를 남기지 않는다
      for (const dir of Object.values(imageDirs(slug))) {
        fs.rmSync(dir, { recursive: true, force: true })
      }
      await buildPosts()
      syncCategories()
      await trackScenes()
      return sendJson(res, 200, { ok: true })
    }
  }

  if (segments[1] === 'images') {
    const slug = segments[2] ? decodeURIComponent(segments[2]) : null
    if (req.method === 'GET' && slug) {
      assertSlug(slug)
      return sendJson(res, 200, { files: listImages(slug) })
    }
    if (req.method === 'POST' && slug) {
      assertSlug(slug)
      const name = url.searchParams.get('name') ?? ''
      const overwrite = url.searchParams.get('overwrite') === '1'
      const buffer = await readRawBody(req, MAX_IMAGE_BYTES)
      if (buffer.length === 0)
        return sendJson(res, 400, { error: '이미지 데이터가 비어 있습니다.' })
      const file = await saveImage(slug, name, buffer, overwrite)
      return sendJson(res, 200, { file })
    }
  }

  if (segments[1] === 'profile' && !segments[2]) {
    if (req.method === 'GET') return sendJson(res, 200, { file: findProfileImage() })
    if (req.method === 'POST') {
      const buffer = await readRawBody(req, MAX_IMAGE_BYTES)
      if (buffer.length === 0) return sendJson(res, 400, { error: '이미지 데이터가 비어 있습니다.' })
      const file = await saveProfileImage(url.searchParams.get('name') ?? '', buffer)
      await buildPosts()
      return sendJson(res, 200, { file })
    }
    if (req.method === 'DELETE') {
      removeProfileImage()
      await buildPosts()
      return sendJson(res, 200, { file: null })
    }
  }

  if (segments[1] === 'categories') {
    const name = segments[2] ? decodeURIComponent(segments[2]) : null

    if (req.method === 'GET' && !name) {
      return sendJson(res, 200, { categories: listCategories() })
    }
    if (req.method === 'POST' && !name) {
      const body = await readBody(req)
      const newName = String(body.name ?? '').trim()
      if (!newName) return sendJson(res, 400, { error: '카테고리 이름을 입력하세요.' })
      if (listCategories().some((c) => c.name === newName))
        return sendJson(res, 409, { error: `이미 존재하는 카테고리입니다: ${newName}` })
      writeCategoryFile([...readCategoryNames(), newName])
      await buildPosts() // index.json의 categories도 갱신 (목록 즉시 반영)
      return sendJson(res, 200, { categories: listCategories() })
    }
    if (req.method === 'PUT' && name) {
      const body = await readBody(req)
      const newName = String(body.name ?? '').trim()
      if (!newName) return sendJson(res, 400, { error: '새 카테고리 이름을 입력하세요.' })
      if (!listCategories().some((c) => c.name === name))
        return sendJson(res, 404, { error: `카테고리가 없습니다: ${name}` })
      if (newName !== name && listCategories().some((c) => c.name === newName))
        return sendJson(res, 409, { error: `이미 존재하는 카테고리입니다: ${newName}` })
      if (newName !== name) {
        renameCategory(name, newName)
        await buildPosts()
      }
      return sendJson(res, 200, { categories: listCategories() })
    }
    if (req.method === 'DELETE' && name) {
      const target = listCategories().find((c) => c.name === name)
      if (target && target.count > 0)
        return sendJson(res, 409, {
          error: `게시물 ${target.count}개가 사용 중인 카테고리는 삭제할 수 없습니다.`,
        })
      writeCategoryFile(readCategoryNames().filter((n) => n !== name))
      await buildPosts()
      return sendJson(res, 200, { categories: listCategories() })
    }
  }

  if (segments[1] === 'tags') {
    const name = segments[2] ? decodeURIComponent(segments[2]) : null
    if (req.method === 'GET' && !name) return sendJson(res, 200, { tags: listTags() })
    if (req.method === 'PUT' && name) {
      const body = await readBody(req)
      const newName = String(body.name ?? '').trim()
      if (!newName) return sendJson(res, 400, { error: '새 태그 이름을 입력하세요.' })
      if (newName.includes(',')) return sendJson(res, 400, { error: '태그 이름에는 쉼표를 쓸 수 없습니다.' })
      if (name === LOCKED_TAG || newName === LOCKED_TAG)
        return sendJson(res, 400, { error: `${LOCKED_TAG} 태그는 도서 글에 자동으로 붙으므로 바꾸거나 합칠 수 없습니다.` })
      const tags = listTags()
      if (!tags.some((t) => t.name === name)) return sendJson(res, 404, { error: `태그가 없습니다: ${name}` })
      if (newName === name) return sendJson(res, 200, { tags, updated: 0 })
      if (body.merge !== true && tags.some((t) => t.name === newName))
        return sendJson(res, 409, { error: `이미 있는 태그입니다: ${newName}`, conflict: 'exists' })
      const updated = renameTag(name, newName)
      await buildPosts()
      return sendJson(res, 200, { tags: listTags(), updated })
    }
  }

  if (segments[1] === 'deploy') {
    if (req.method === 'GET' && segments[2] === 'preview') {
      return sendJson(res, 200, await deployPreview())
    }
    if (req.method === 'POST' && !segments[2]) {
      const { message } = await readBody(req)
      return sendJson(res, 200, { log: await deploy(message) })
    }
  }

  if (segments[1] === 'agent') {
    const generators = { graph: graphGenerator(server), scene: sceneGenerator(ROOT) }
    if (await handleAgentRequest(req, res, url, { readBody, sendJson, generators })) return
  }

  if (segments[1] === 'scenes') {
    if (await handleSceneRequest(ROOT, req, res, url, { readBody, sendJson, onSaved: trackScenes })) return
  }

  return sendJson(res, 404, { error: 'unknown endpoint' })
}

export function editorApiPlugin() {
  return {
    name: 'nephthys-editor-api',
    apply: 'serve',
    configureServer(server) {
      relocateDrafts() // content/posts에 남은 draft를 gitignore 디렉터리로 격리
      syncCategories()
      buildPosts().catch((err) => console.error('[editor] 빌드 실패:', err.message))
      pruneSceneCache(ROOT)
      trackScenes()
      // 에디터 밖에서 게시물 파일을 직접 수정해도 public/posts가 갱신되도록 감시.
      // 저장 한 번에 fs 이벤트가 연달아 오므로 디바운스로 모아 한 번만 재빌드하고,
      // 재빌드 실패가 dev 서버 프로세스를 죽이지 않도록 격리한다.
      server.watcher.add(CONTENT_DIR)
      server.watcher.add(DRAFTS_DIR)
      let rebuildTimer = null
      server.watcher.on('change', (file) => {
        if (!file.startsWith(CONTENT_DIR) && !file.startsWith(DRAFTS_DIR)) return
        clearTimeout(rebuildTimer)
        rebuildTimer = setTimeout(() => {
          buildPosts()
            .then(() => syncCategories())
            .then(() => trackScenes())
            .catch((err) => console.error('[editor] 재빌드 실패:', err.message))
        }, 100)
      })

      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next()
        handleRequest(server, req, res).catch((err) => {
          sendJson(res, err.status ?? 500, { error: err.message, conflict: err.conflict })
        })
      })

      // dev 이미지 서빙(게시물 이미지·프로필) — 초안 이미지는 public/에 복사되지 않고, 공개 글도 업로드 직후에는
      // 아직 public/에 없으므로 content에서 직접 제공한다 (vite 정적 서빙보다 먼저 등록됨)
      const base = server.config.base ?? '/'
      server.middlewares.use((req, res, next) => {
        if (req.method !== 'GET' || !req.url) return next()
        let pathname
        try {
          pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
        } catch {
          return next()
        }
        // base('/nephthys-blog/') 유무 모두 허용
        const rel = pathname.startsWith(base) ? pathname.slice(base.length - 1) : pathname
        // 프로필 이미지 — 교체 직후에는 vite가 public/의 새 파일을 아직 모를 수 있어 원본에서 직접 제공
        const profile = /^\/posts\/profile\/(avatar\.[a-z]+)$/.exec(rel)
        if (profile) {
          const filePath = path.join(PROFILE_DIR, profile[1])
          if (!fs.existsSync(filePath)) return next()
          res.statusCode = 200
          res.setHeader('Content-Type', IMAGE_MIME[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream')
          res.end(fs.readFileSync(filePath))
          return
        }
        // 조작 장면의 코드 — 초안과 미리보기의 것은 public/에 두지 않고 보관함에서 제공한다
        const scene = /^\/tokuri\/scenes\/([^/]+)$/.exec(rel)
        if (scene) {
          const filePath = findSceneFile(ROOT, scene[1])
          if (!filePath) return next()
          res.statusCode = 200
          res.setHeader('Content-Type', 'text/javascript; charset=utf-8')
          res.end(fs.readFileSync(filePath))
          return
        }
        const match = /^\/posts\/images\/([^/]+)\/([^/]+)$/.exec(rel)
        if (!match) return next()
        const [, slug, file] = match
        if (slug.includes('..') || file.includes('..')) return next()
        for (const dir of [path.join(IMAGES_DIR, slug), path.join(DRAFT_IMAGES_DIR, slug)]) {
          const filePath = path.join(dir, file)
          if (fs.existsSync(filePath)) {
            res.statusCode = 200
            res.setHeader(
              'Content-Type',
              IMAGE_MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
            )
            res.end(fs.readFileSync(filePath))
            return
          }
        }
        return next()
      })
    },
  }
}
