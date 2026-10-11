/**
 * 로컬 dev 서버의 에디터 API 클라이언트.
 * 배포된 정적 사이트에는 /api 엔드포인트가 없으므로 항상 실패한다 —
 * EditorPage는 DEV 모드가 아니면 이 모듈을 호출하지 않는다.
 */

export interface EditorPostMeta {
  slug: string
  title: string
  date: string
  category: string
  tags: string[]
  summary: string
  draft: boolean
  /** BOOK 게시물의 도서 메타 (frontmatter book) */
  book?: { title: string; category: string } | null
}

export interface EditorPost extends EditorPostMeta {
  /** 본문 HTML (HTML 원본 규격 — scripts/post-html.mjs) */
  content: string
}

export interface DeployPreview {
  publish: string[]
  unpublish: string[]
  update: string[]
  drafts: string[]
  /** 게시물 외 사이트 설정 변경 (예: 프로필 이미지) */
  site: string[]
  hasChanges: boolean
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  const data = (await res.json()) as T & { error?: string }
  if (!res.ok) throw new Error(data.error ?? `요청 실패 (${res.status})`)
  return data
}

export function listPosts(): Promise<{ posts: EditorPostMeta[] }> {
  return request('/api/posts')
}

export function getPost(slug: string): Promise<EditorPost> {
  return request(`/api/posts/${encodeURIComponent(slug)}`)
}

export function savePost(post: EditorPost): Promise<{ ok: boolean }> {
  return request(`/api/posts/${encodeURIComponent(post.slug)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(post),
  })
}

export function deletePost(slug: string): Promise<{ ok: boolean }> {
  return request(`/api/posts/${encodeURIComponent(slug)}`, { method: 'DELETE' })
}

export interface CategoryInfo {
  name: string
  count: number
}

export function listCategories(): Promise<{ categories: CategoryInfo[] }> {
  return request('/api/categories')
}

export function addCategory(name: string): Promise<{ categories: CategoryInfo[] }> {
  return request('/api/categories', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })
}

export function renameCategory(
  name: string,
  newName: string,
): Promise<{ categories: CategoryInfo[] }> {
  return request(`/api/categories/${encodeURIComponent(name)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: newName }),
  })
}

export function deleteCategory(name: string): Promise<{ categories: CategoryInfo[] }> {
  return request(`/api/categories/${encodeURIComponent(name)}`, { method: 'DELETE' })
}

/** 이미지 업로드 — 서버가 WebP(q80)로 변환해 게시물의 이미지 디렉터리에 저장한다 */
export function uploadImage(
  slug: string,
  file: File,
  overwrite = false,
): Promise<{ file: string }> {
  return request(
    `/api/images/${encodeURIComponent(slug)}?name=${encodeURIComponent(file.name)}${overwrite ? '&overwrite=1' : ''}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: file,
    },
  )
}

export function listImages(slug: string): Promise<{ files: string[] }> {
  return request(`/api/images/${encodeURIComponent(slug)}`)
}

/** 현재 프로필 이미지 파일명 (content/profile) — null이면 기본 이미지 */
export function getProfileImage(): Promise<{ file: string | null }> {
  return request('/api/profile')
}

/** 프로필 이미지 교체 — 서버가 정사각 512px WebP로 변환한다(SVG는 원본 유지) */
export function uploadProfileImage(file: File): Promise<{ file: string }> {
  return request(`/api/profile?name=${encodeURIComponent(file.name)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: file,
  })
}

export function deleteProfileImage(): Promise<{ file: null }> {
  return request('/api/profile', { method: 'DELETE' })
}

export function fetchDeployPreview(): Promise<DeployPreview> {
  return request('/api/deploy/preview')
}

export function deploy(message: string): Promise<{ log: string[] }> {
  return request('/api/deploy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
  })
}
