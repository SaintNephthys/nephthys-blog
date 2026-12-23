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
  /** 주소(slug)가 바뀐 공개 게시물 — "제목 (옛 slug → 새 slug)" */
  rename: string[]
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

export interface SavePostResult {
  ok: boolean
  /** 서버가 기록한 본문 — 주소 변경 시 자기 참조 링크·이미지 파일명이 고쳐졌을 수 있다 */
  content: string
  /** 주소 변경으로 내부 링크가 갱신된 다른 게시물의 제목 */
  relinked: string[]
  /** 주소 변경으로 이름이 바뀐 이미지 파일 수 */
  renamedImages: number
}

/**
 * 게시물 저장. renameFrom(저장된 옛 slug)이 post.slug와 다르면 서버가 주소 변경을 함께 수행한다 —
 * 게시물 파일·이미지 디렉터리 이동 + 이미지 파일명 변경(<새 slug>-<원래 이름>) + 모든 게시물의 내부 링크(/post/<옛 slug>/) 갱신.
 */
export function savePost(post: EditorPost, renameFrom?: string | null): Promise<SavePostResult> {
  return request(`/api/posts/${encodeURIComponent(post.slug)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(renameFrom && renameFrom !== post.slug ? { ...post, renameFrom } : post),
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

// ---- 그래프 AI 채팅 (scripts/graph-agent.mjs) ------------------------------------

export type AgentId = 'claude' | 'codex'

export interface AgentInfo {
  id: AgentId
  name: string
  /** ready 로그인됨 · login 로그인 필요 · missing 미설치 · error 확인 실패 */
  state: 'ready' | 'login' | 'missing' | 'error'
  version: string
  /** 터미널에서 로그인할 때 쓰는 명령 */
  login: string
  error?: string
}

/** 설치·로그인 상태 — 모델을 부르지 않는다 */
export function fetchAgentStatus(): Promise<{ agents: AgentInfo[] }> {
  return request('/api/agent/status')
}

/** 짧은 요청을 실제로 보내 응답 시간(ms)을 잰다 */
export function pingAgent(provider: AgentId, signal: AbortSignal): Promise<{ ms: number }> {
  return request('/api/agent/ping', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider }),
    signal,
  })
}

export interface AgentChatMessage {
  role: 'user' | 'assistant'
  text: string
  dsl?: string | null
}

export interface AgentGraphResult {
  reply: string
  /** 그래프를 바꿀 필요가 없는 답이면 null */
  dsl: string | null
  /** 고치기를 반복해도 남은 문법 오류 */
  error: string | null
}

export type AgentPhase = { phase: 'generate' } | { phase: 'repair'; attempt: number }

/** 요구 → DSL. 진행 단계는 onPhase로, 결과는 반환값으로 받는다. signal로 중지하면 CLI도 끝난다 */
export async function askGraphAgent(
  body: { provider: AgentId; messages: AgentChatMessage[]; spec: string },
  onPhase: (phase: AgentPhase) => void,
  signal: AbortSignal,
): Promise<AgentGraphResult> {
  const res = await fetch('/api/agent/graph', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
  if (!res.ok || !res.body) {
    const data = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(data.error ?? `요청 실패 (${res.status})`)
  }
  type Event =
    | ({ type: 'status' } & AgentPhase)
    | ({ type: 'result' } & AgentGraphResult)
    | { type: 'error'; error: string }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let rest = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) throw new Error('응답이 끝나기 전에 연결이 끊겼습니다.')
    const lines = (rest + value).split('\n')
    rest = lines.pop() ?? ''
    for (const line of lines) {
      const event = JSON.parse(line) as Event
      if (event.type === 'status') onPhase(event)
      else if (event.type === 'error') throw new Error(event.error)
      else return event
    }
  }
}
