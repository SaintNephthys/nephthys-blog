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

/** 서버에 저장된 글 — version은 파일의 판. 저장할 때 돌려보내 그사이 파일이 바뀌었는지 확인한다 */
export interface LoadedPost extends EditorPost {
  version: string
}

export interface DeployFile {
  path: string
  change: 'add' | 'modify' | 'delete' | 'rename'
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
  /** 배포가 커밋하는 모든 파일 (content와 public/tokuri 전체) */
  files: DeployFile[]
  /** 커밋했지만 아직 올리지 않은 커밋의 제목 */
  commits: string[]
}

/** changed 연 뒤에 파일이 바뀜 · missing 파일이 없어짐 · exists 새 글의 주소를 이미 다른 글이 씀 */
export type SaveConflict = 'changed' | 'missing' | 'exists'

export class ApiError extends Error {
  status: number
  conflict?: SaveConflict
  constructor(message: string, status: number, conflict?: SaveConflict) {
    super(message)
    this.status = status
    this.conflict = conflict
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  const data = (await res.json()) as T & { error?: string; conflict?: SaveConflict }
  if (!res.ok) throw new ApiError(data.error ?? `요청 실패 (${res.status})`, res.status, data.conflict)
  return data
}

export function listPosts(): Promise<{ posts: EditorPostMeta[] }> {
  return request('/api/posts')
}

export function getPost(slug: string): Promise<LoadedPost> {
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
  /** 공개 글에 독자가 조작할 수 없는 장면이 있으면 그 이유 */
  sceneWarning: string | null
  /** 저장된 파일의 판 */
  version: string
}

export interface SavePostOptions {
  /** 저장된 옛 slug — post.slug와 다르면 주소 변경 */
  renameFrom?: string | null
  /** 글을 열 때 받은 판, 새 글은 null */
  baseVersion: string | null
  /** 파일이 바뀌었어도 덮어쓴다 */
  force?: boolean
}

/**
 * 게시물 저장. renameFrom(저장된 옛 slug)이 post.slug와 다르면 서버가 주소 변경을 함께 수행한다 —
 * 게시물 파일·이미지 디렉터리 이동 + 이미지 파일명 변경(<새 slug>-<원래 이름>) + 모든 게시물의 내부 링크(/post/<옛 slug>/) 갱신.
 */
export function savePost(post: EditorPost, { renameFrom, ...options }: SavePostOptions): Promise<SavePostResult> {
  return request(`/api/posts/${encodeURIComponent(post.slug)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...post, ...options, ...(renameFrom && renameFrom !== post.slug ? { renameFrom } : {}) }),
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

export interface TagInfo {
  name: string
  /** 이 태그를 쓰는 글(초안 포함) — 최근 글부터 */
  posts: { slug: string; title: string; date: string; draft: boolean }[]
}

export function listTags(): Promise<{ tags: TagInfo[] }> {
  return request('/api/tags')
}

/** 태그 이름 수정 — 쓰는 글을 모두 고친다. 이미 있는 이름이면 merge일 때만 합친다(아니면 conflict: 'exists') */
export function renameTag(name: string, newName: string, merge: boolean): Promise<{ tags: TagInfo[]; updated: number }> {
  return request(`/api/tags/${encodeURIComponent(name)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: newName, merge }),
  })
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

// ---- AI 채팅 (scripts/agent-cli.mjs) ------------------------------------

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

export interface AgentModel {
  /** CLI에 넘기는 이름 — 빈 문자열이면 지정하지 않고 기본 모델을 쓴다 */
  id: string
  /** 기본 모델의 이름을 알 수 없으면 null */
  name: string | null
  description: string
  /** 이 모델이 받는 effort — 없으면 고를 수 없다 */
  efforts: string[]
  /** 고르지 않았을 때 쓰는 effort. 알 수 없으면 null */
  defaultEffort: string | null
  /** 이전 세대 모델 */
  older: boolean
}

/** 사용자가 고른 모델과 effort — 빈 문자열은 기본값 */
export interface AgentChoice {
  model: string
  effort: string
}

/** CLI가 알려 주는 모델 목록 — 모델을 부르지 않는다. refresh면 서버의 사본을 쓰지 않고 다시 받는다 */
export function fetchAgentModels(provider: AgentId, refresh = false): Promise<{ models: AgentModel[] }> {
  return request(`/api/agent/models?provider=${provider}${refresh ? '&refresh=1' : ''}`)
}

/** 짧은 요청을 실제로 보내 응답 시간(ms)을 잰다 */
export function pingAgent(provider: AgentId, choice: AgentChoice, signal: AbortSignal): Promise<{ ms: number }> {
  return request('/api/agent/ping', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider, ...choice }),
    signal,
  })
}

export interface AgentChatMessage {
  role: 'user' | 'assistant'
  text: string
  /** 도우미가 작성한 결과 전문 (그래프 DSL 또는 장면 스크립트) */
  source?: string | null
}

/** 채팅의 답 — source는 고친 결과 전문, 바꿀 필요가 없는 답이면 null */
export interface AgentAnswer {
  reply: string
  source: string | null
  /** 고치기를 반복해도 남은 오류 */
  error: string | null
  /** 답에 펼쳐 볼 내용 — 없으면 source */
  detail?: string | null
}

export type AgentPhase = { phase: 'generate' } | { phase: 'repair'; attempt: number }

export interface AgentRequest extends AgentChoice {
  provider: AgentId
  messages: AgentChatMessage[]
  /** 지금 편집 중인 내용 */
  source: string
}

/** NDJSON 요청 — 진행 단계는 onPhase로, 결과는 반환값으로 받는다. signal로 중지하면 CLI도 끝난다 */
async function askAgent<T>(kind: string, body: object, onPhase: (phase: AgentPhase) => void, signal: AbortSignal): Promise<T> {
  const res = await fetch(`/api/agent/${kind}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
  if (!res.ok || !res.body) {
    const data = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(data.error ?? `요청 실패 (${res.status})`)
  }
  type Event = ({ type: 'status' } & AgentPhase) | ({ type: 'result' } & T) | { type: 'error'; error: string }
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

/** 요구 → 그래프 DSL (scripts/graph-agent.mjs) */
export async function askGraphAgent(
  { provider, model, effort, messages, source }: AgentRequest,
  onPhase: (phase: AgentPhase) => void,
  signal: AbortSignal,
): Promise<AgentAnswer> {
  const { reply, dsl, error } = await askAgent<{ reply: string; dsl: string | null; error: string | null }>(
    'graph',
    { provider, model, effort, messages: messages.map(({ role, text, source: dsl }) => ({ role, text, dsl })), spec: source },
    onPhase,
    signal,
  )
  return { reply, source: dsl, error }
}

/** 요구 → 고친 장면 스크립트 (scripts/scene-agent.mjs). problems는 지금 스크립트의 검사 결과 */
export async function askSceneAgent(
  { messages, source, ...rest }: AgentRequest & { file: string; name: string; problems: string },
  onPhase: (phase: AgentPhase) => void,
  signal: AbortSignal,
): Promise<AgentAnswer> {
  const { reply, code, diff, error } = await askAgent<{
    reply: string
    code: string | null
    diff: string | null
    error: string | null
  }>(
    'scene',
    // 지금 스크립트를 함께 보내므로 이전 답의 전문은 싣지 않는다
    { ...rest, messages: messages.map(({ role, text }) => ({ role, text })), code: source },
    onPhase,
    signal,
  )
  return { reply, source: code, error, detail: diff }
}

// ---- 애니메이션 작성 창 (scripts/scene-editor.mjs) ----------------------------------

export interface SceneFile {
  /** content/scenes 기준 경로 */
  file: string
  scenes: { name: string; line: number; description: string }[]
  /** 저장된 글(초안 포함) 가운데 이 스크립트의 장면을 쓰는 글 — 최근 글부터 */
  posts: { slug: string; title: string }[]
}

/** 그림을 정하는 태그 속성 */
export interface SceneTag {
  name: string
  background: string | null
}

export interface SceneProblem {
  code: string
  severity: 'error' | 'warning' | 'info'
  message: string
  hint?: string
  file?: string
  line?: number
  /** 공용 함수에서 난 문제면 장면에서 그 함수를 부른 자리 */
  caller?: { file: string; line: number }
}

export interface ScenePreview {
  ok: boolean
  /** 그림과 재생 데이터가 든 <tokuri-scene> 태그 */
  html: string | null
  /** 길이(초) — 정지 그림이면 null */
  duration: number | null
  diagnostics: SceneProblem[]
}

export interface SceneBuild {
  ok: boolean
  version: string | null
  /** 요청한 태그 순서대로. 만들지 않은 것은 null */
  built: (string | null)[]
  diagnostics: SceneProblem[]
}

export interface StalePosts {
  ok: boolean
  posts: { slug: string; title: string }[]
  diagnostics: SceneProblem[]
}

const postJson = <T>(url: string, body: object, signal?: AbortSignal): Promise<T> =>
  request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })

export function listScenes(): Promise<{ files: SceneFile[] }> {
  return request('/api/scenes')
}

export function getSceneFile(file: string): Promise<{ code: string; version: string }> {
  return request(`/api/scenes/file?path=${encodeURIComponent(file)}`)
}

/** 저장하지 않고 실행해 본다. tag가 null이면 검사만 한다 */
export function previewScene(
  body: { file: string; code: string; tag: SceneTag | null },
  signal: AbortSignal,
): Promise<ScenePreview> {
  return postJson('/api/scenes/preview', body, signal)
}

/** 검사를 통과하면 스크립트를 저장하고 태그마다 장면을 만든다 */
export function buildScenes(body: {
  file: string
  code: string
  baseVersion: string | null
  force?: boolean
  tags: SceneTag[]
}): Promise<SceneBuild> {
  return postJson('/api/scenes/build', body)
}

/** 저장된 스크립트와 그림이 다른 글 목록. write면 다시 만든다. exclude는 열려 있는 글의 주소 */
export function rebuildPosts(body: { exclude: string | null; write: boolean }): Promise<StalePosts> {
  return postJson('/api/scenes/posts', body)
}
