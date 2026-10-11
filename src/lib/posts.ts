export interface PostMeta {
  slug: string
  title: string
  date: string
  category: string
  tags: string[]
  summary: string
  /** 본문 글자 수 기반 읽기 시간(분) — 빌드 시 계산 */
  readMinutes: number
  /** 검색용: 본문의 모든 헤더와 목록 항목 텍스트 (빌드 시 추출) */
  searchText: string
  /** frontmatter book — BOOK 게시물의 도서 메타 */
  book?: { title: string; category: string }
}

export interface PostIndex {
  posts: PostMeta[]
  /** 전체 카테고리 이름 목록 (게시물이 0개인 카테고리 포함, 빌드 시 categories.json과 병합) */
  categories: string[]
  /** 사이트 설정 — 빌드가 content/profile에서 만든다 */
  site: SiteInfo
}

export interface SiteInfo {
  /** 프로필 이미지 경로(BASE_URL 기준 상대, 캐시 무효화 해시 포함) — null이면 기본 이미지 */
  avatar: string | null
}

/** 프로필 이미지 URL — 교체한 이미지가 없으면 기본 이미지(favicon.svg) */
export function avatarUrl(site: SiteInfo | undefined): string {
  return `${import.meta.env.BASE_URL}${site?.avatar ?? 'favicon.svg'}`
}

export interface TocEntry {
  id: string
  text: string
  /** 1 = H1(최상위 섹션 컨벤션), 2 = H2 하위 항목 */
  level: number
}

/** 빌드가 렌더한 공개 본문 — 수식·코드 하이라이팅이 끝난 HTML + 목차 */
export interface PostBody {
  html: string
  toc: TocEntry[]
}

const BASE = import.meta.env.BASE_URL

/*
 * 모듈 캐시 — 정적 프리렌더(SSR)와 hydration이 같은 첫 렌더를 내도록 데이터를
 * 동기로 공급하는 통로다. 서버는 렌더 전에 prime*으로 채우고, 클라이언트는
 * 페이지에 임베드된 데이터(main.tsx)로 채운 뒤 hydrate한다.
 */
let indexCache: PostIndex | null = null
const bodyCache = new Map<string, PostBody>()
const indexListeners = new Set<() => void>()

export function primePostIndex(index: PostIndex): void {
  indexCache = index
}

export function primePostBody(slug: string, body: PostBody): void {
  bodyCache.set(slug, body)
}

export function getCachedPostIndex(): PostIndex | null {
  return indexCache
}

export function getCachedPostBody(slug: string): PostBody | null {
  return bodyCache.get(slug) ?? null
}

/**
 * index.json 캐시를 비우고 구독자(usePostIndex)에게 재조회를 알린다.
 * 로컬 에디터에서 게시물/카테고리를 변경했을 때 목록 등이 새로고침 없이 갱신되도록 한다.
 */
export function invalidatePostIndex(): void {
  indexCache = null
  searchIndexCache = null
  bodyCache.clear()
  indexListeners.forEach((listener) => listener())
}

export function subscribePostIndex(listener: () => void): () => void {
  indexListeners.add(listener)
  return () => {
    indexListeners.delete(listener)
  }
}

export async function fetchPostIndex(): Promise<PostIndex> {
  if (indexCache) return indexCache
  const res = await fetch(`${BASE}posts/index.json`)
  if (!res.ok) throw new Error(`게시물 목록을 불러오지 못했습니다 (${res.status})`)
  const data = (await res.json()) as { posts: PostMeta[]; categories?: string[]; site?: SiteInfo }
  const index: PostIndex = {
    posts: data.posts,
    categories: data.categories ?? [],
    site: { avatar: data.site?.avatar ?? null },
  }
  indexCache = index
  return index
}

let searchIndexCache: Promise<PostMeta[]> | null = null

/**
 * 검색용 전체 인덱스 — 정적 페이지에 임베드되는 인덱스는 용량 절감을 위해
 * searchText를 뺀 사본이므로, 검색은 index.json 원본을 따로 받는다.
 */
export function fetchSearchIndex(): Promise<PostMeta[]> {
  searchIndexCache ??= fetch(`${BASE}posts/index.json`)
    .then((res) => {
      if (!res.ok) throw new Error(`게시물 목록을 불러오지 못했습니다 (${res.status})`)
      return res.json() as Promise<{ posts: PostMeta[] }>
    })
    .then((data) => data.posts)
    .catch((err: Error) => {
      searchIndexCache = null
      throw err
    })
  return searchIndexCache
}

export async function fetchPostBody(slug: string): Promise<PostBody> {
  const cached = bodyCache.get(slug)
  if (cached) return cached
  const res = await fetch(`${BASE}posts/${encodeURIComponent(slug)}.json`)
  if (!res.ok) throw new Error(`게시물을 불러오지 못했습니다 (${res.status})`)
  const body = (await res.json()) as PostBody
  bodyCache.set(slug, body)
  return body
}

export function collectCategories(
  posts: PostMeta[],
  allNames: string[] = [],
): Map<string, number> {
  // 게시물이 없는 카테고리도 0개로 노출되도록 전체 이름 목록으로 먼저 채운다
  const categories = new Map<string, number>(allNames.map((name) => [name, 0]))
  for (const post of posts) {
    if (!post.category) continue
    categories.set(post.category, (categories.get(post.category) ?? 0) + 1)
  }
  return new Map(
    [...categories.entries()].sort((a, b) => a[0].localeCompare(b[0], 'ko')),
  )
}

export function collectTags(posts: PostMeta[]): Map<string, number> {
  const tags = new Map<string, number>()
  for (const post of posts) {
    for (const tag of post.tags) {
      tags.set(tag, (tags.get(tag) ?? 0) + 1)
    }
  }
  return new Map([...tags.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko')))
}

/** 'YYYY-MM-DD' → 'YYYY. M. D.' (로케일·타임존 무관 — SSR/hydration 일치) */
export function formatDate(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date)
  return m ? `${m[1]}. ${Number(m[2])}. ${Number(m[3])}.` : date
}

/** 라우트 경로 빌더 — 정적 페이지 디렉터리 구조(…/index.html)와 같은 트레일링 슬래시 형태 */
export const paths = {
  home: '/',
  posts: '/posts/',
  post: (slug: string) => `/post/${encodeURIComponent(slug)}/`,
  categories: '/categories/',
  category: (name: string) => `/category/${encodeURIComponent(name)}/`,
  tags: '/tags/',
  tag: (name: string) => `/tag/${encodeURIComponent(name)}/`,
  books: '/books/',
  search: (q: string) => `/search/?q=${encodeURIComponent(q)}`,
}
