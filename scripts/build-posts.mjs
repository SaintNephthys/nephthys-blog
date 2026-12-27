/**
 * content/posts/*.html → public/posts/ 변환 스크립트.
 *
 * - 게시물 원본은 YAML frontmatter + HTML 본문(Jekyll 관례)이다. 본문 규격은
 *   scripts/post-html.mjs 상단 주석 참조 (에디터(TipTap)가 생성).
 * - frontmatter(title, date, category, tags, summary, draft, book)를 파싱해
 *   public/posts/index.json (게시물 메타데이터 + searchText, 날짜 역순)을 생성한다.
 * - content/categories.json + 게시물 파생 카테고리를 병합한 categories 배열도
 *   index.json에 포함한다 → 게시물이 0개인 카테고리도 노출된다.
 * - 사이트 설정 site: 프로필 이미지(content/profile/avatar.*)를 public/posts/profile/로
 *   복사하고 내용 해시를 붙인 경로를 site.avatar로 싣는다(교체 시 브라우저 캐시 무효화).
 *   없으면 null — 사이드바가 기본 이미지(favicon.svg)를 쓴다.
 * - 본문은 public/posts/<slug>.json ({ html, toc })으로 렌더한다 — 수식(KaTeX)·코드
 *   하이라이팅이 빌드 시점에 끝난 공개 HTML. 정적 페이지 프리렌더(scripts/prerender.mjs)와
 *   클라이언트 라우팅이 같은 산출물을 쓴다.
 * - draft 게시물은 content/drafts/(gitignore)에 저장되어 저장소에 올라가지 않는다.
 *   content/posts/에 draft: true 파일이 남아 있어도 산출물에서는 방어적으로 제외된다.
 *
 * 실행: node scripts/build-posts.mjs (빌드 prebuild / dev 플러그인에서 호출)
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import matter from 'gray-matter'
import { renderPostHtml } from './post-html.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const CONTENT_DIR = path.join(ROOT, 'content', 'posts')
// draft 게시물 저장소 — gitignore되어 어떤 커밋 경로로도 저장소에 올라가지 않는다
export const DRAFTS_DIR = path.join(ROOT, 'content', 'drafts')
export const CATEGORIES_FILE = path.join(ROOT, 'content', 'categories.json')
// 게시물별 이미지: 공개 글은 content/images/<slug>/(커밋 대상),
// 초안은 content/drafts/images/<slug>/(drafts 전체가 gitignore라 함께 격리)
export const IMAGES_DIR = path.join(ROOT, 'content', 'images')
export const DRAFT_IMAGES_DIR = path.join(ROOT, 'content', 'drafts', 'images')
export const OUT_DIR = path.join(ROOT, 'public', 'posts')
// 사이트 프로필 이미지 — 에디터 '프로필' 탭이 교체한다 (커밋 대상)
export const PROFILE_DIR = path.join(ROOT, 'content', 'profile')
export const PROFILE_EXTS = ['.webp', '.png', '.jpg', '.jpeg', '.gif', '.svg']

/** 현재 프로필 이미지 파일명 (content/profile/avatar.<ext>) — 없으면 null */
export function findProfileImage() {
  if (!fs.existsSync(PROFILE_DIR)) return null
  return (
    fs
      .readdirSync(PROFILE_DIR)
      .find((f) => f.startsWith('avatar.') && PROFILE_EXTS.includes(path.extname(f).toLowerCase())) ??
    null
  )
}

/** 프로필 이미지를 산출물로 복사하고 캐시 무효화 해시를 붙인 상대 경로를 돌려준다 */
function buildProfile() {
  const file = findProfileImage()
  if (!file) return null
  const buf = fs.readFileSync(path.join(PROFILE_DIR, file))
  const hash = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8)
  fs.mkdirSync(path.join(OUT_DIR, 'profile'), { recursive: true })
  fs.writeFileSync(path.join(OUT_DIR, 'profile', file), buf)
  return `posts/profile/${file}?v=${hash}`
}
export const POST_EXT = '.html'

export function readCategoryNames() {
  try {
    const parsed = JSON.parse(fs.readFileSync(CATEGORIES_FILE, 'utf8'))
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : []
  } catch {
    return []
  }
}

function normalizeDate(value) {
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  if (typeof value === 'string') return value.slice(0, 10)
  return ''
}

export function parsePostFile(file, dir = CONTENT_DIR) {
  const raw = fs.readFileSync(path.join(dir, file), 'utf8')
  // 옵션을 넘기면 gray-matter가 캐시하지 않는다 — 캐시는 읽은 글을 모두 메모리에 남기고, 고친 data도 공유한다
  const { data, content } = matter(raw, {})
  const slug = file.slice(0, -POST_EXT.length)
  const book =
    data.book && typeof data.book === 'object'
      ? { title: String(data.book.title ?? ''), category: String(data.book.category ?? '') }
      : null
  return {
    slug,
    title: data.title ?? slug,
    date: normalizeDate(data.date),
    category: typeof data.category === 'string' ? data.category : '',
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    summary: data.summary ?? '',
    draft: data.draft === true,
    book,
    content,
  }
}

export function listPostFiles() {
  if (!fs.existsSync(CONTENT_DIR)) return []
  return fs.readdirSync(CONTENT_DIR).filter((f) => f.endsWith(POST_EXT))
}

export function listDraftFiles() {
  if (!fs.existsSync(DRAFTS_DIR)) return []
  return fs.readdirSync(DRAFTS_DIR).filter((f) => f.endsWith(POST_EXT))
}

export async function buildPosts() {
  // maxRetries: 직전 빌드가 막 쓴 디렉터리를 지울 때 발생하는 일시적 ENOTEMPTY(macOS) 회피
  fs.rmSync(OUT_DIR, { recursive: true, force: true, maxRetries: 3 })
  fs.mkdirSync(OUT_DIR, { recursive: true })

  const base = process.env.BASE_URL ?? '/nephthys-blog/'
  const posts = []
  let drafts = 0

  for (const file of listPostFiles()) {
    const post = parsePostFile(file)
    if (post.draft) {
      drafts += 1
      continue
    }
    const rendered = await renderPostHtml(post.content, {
      imageBase: `${base}posts/images/${encodeURIComponent(post.slug)}/`,
      imageDir: path.join(IMAGES_DIR, post.slug),
    })
    fs.writeFileSync(
      path.join(OUT_DIR, `${post.slug}.json`),
      JSON.stringify({ html: rendered.html, toc: rendered.toc }),
    )
    posts.push({
      slug: post.slug,
      title: post.title,
      date: post.date,
      category: post.category,
      tags: post.tags,
      summary: post.summary,
      readMinutes: rendered.readMinutes,
      searchText: rendered.searchText,
      ...(post.book ? { book: post.book } : {}),
    })
  }

  // 공개 게시물의 이미지만 산출물로 복사 — 초안 이미지(content/drafts/images)는
  // 어떤 환경에서도 public/에 들어가지 않는다 (dev 프리뷰는 에디터 플러그인이 직접 서빙)
  if (fs.existsSync(IMAGES_DIR)) {
    const publishedSlugs = new Set(posts.map((p) => p.slug))
    for (const slug of fs.readdirSync(IMAGES_DIR)) {
      const src = path.join(IMAGES_DIR, slug)
      if (!fs.statSync(src).isDirectory()) continue
      if (!publishedSlugs.has(slug)) {
        console.warn(`[build-posts] 공개 게시물이 없는 이미지 디렉터리 제외: content/images/${slug}`)
        continue
      }
      fs.cpSync(src, path.join(OUT_DIR, 'images', slug), { recursive: true })
    }
  }

  posts.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  const categories = [
    ...new Set([...readCategoryNames(), ...posts.map((p) => p.category).filter(Boolean)]),
  ].sort((a, b) => a.localeCompare(b, 'ko'))
  fs.writeFileSync(
    path.join(OUT_DIR, 'index.json'),
    JSON.stringify({ posts, categories, site: { avatar: buildProfile() } }, null, 2),
  )

  return { published: posts.length, drafts }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { published, drafts } = await buildPosts()
  console.log(`[build-posts] published: ${published}, drafts excluded: ${drafts}`)
}
