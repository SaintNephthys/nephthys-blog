import { useEffect, useSyncExternalStore } from 'react'
import {
  fetchAgentModels,
  fetchAgentStatus,
  type AgentChoice,
  type AgentId,
  type AgentInfo,
  type AgentModel,
} from '../../lib/editorApi'

/**
 * AI 에이전트(Claude Code / Codex)의 연결 상태와 고른 모델 — 작성 창의 채팅과 도구바의 애니메이션 생성이 함께 쓴다.
 * 한쪽에서 바꾸면 다른 쪽에도 바로 반영되고, 고른 값은 localStorage에 남는다.
 */

const PROVIDER_KEY = 'nephthys-graph-agent'
const CHOICE_KEY = 'nephthys-agent-choice'

interface AgentState {
  provider: AgentId
  choices: Record<AgentId, AgentChoice>
  agents: AgentInfo[] | null
  statusError: string
  models: Partial<Record<AgentId, AgentModel[] | { error: string }>>
}

function stored(): Pick<AgentState, 'provider' | 'choices'> {
  const read = (value: unknown): AgentChoice => {
    const { model, effort } = (value ?? {}) as Partial<Record<keyof AgentChoice, unknown>>
    return { model: typeof model === 'string' ? model : '', effort: typeof effort === 'string' ? effort : '' }
  }
  try {
    const saved = JSON.parse(localStorage.getItem(CHOICE_KEY) ?? '{}') as Partial<Record<AgentId, unknown>> | null
    return {
      provider: localStorage.getItem(PROVIDER_KEY) === 'codex' ? 'codex' : 'claude',
      choices: { claude: read(saved?.claude), codex: read(saved?.codex) },
    }
  } catch {
    return { provider: 'claude', choices: { claude: read(null), codex: read(null) } }
  }
}

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* 저장소를 쓸 수 없으면 새로고침 전까지만 기억한다 */
  }
}

let state: AgentState | null = null
const listeners = new Set<() => void>()
const get = () => (state ??= { ...stored(), agents: null, statusError: '', models: {} })
function set(patch: Partial<AgentState>) {
  state = { ...get(), ...patch }
  for (const listener of listeners) listener()
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const modelsOf = (s: AgentState, id: AgentId): AgentModel[] => {
  const found = s.models[id]
  return Array.isArray(found) ? found : []
}

/** 고를 수 있는 값만 남긴다 — 없어진 모델이나 그 모델이 받지 않는 effort는 기본값으로 */
function validChoice(choice: AgentChoice, models: AgentModel[]): AgentChoice {
  const model = models.find((m) => m.id === choice.model) ?? models[0]
  return { model: model?.id ?? '', effort: model?.efforts.includes(choice.effort) ? choice.effort : '' }
}

/** 요청에 쓸 모델과 effort. 목록을 받기 전에는 저장해 둔 값을 그대로 쓰고, 받지 못했으면 기본값만 쓴다 */
const choiceOf = (s: AgentState, id: AgentId) => (s.models[id] ? validChoice(s.choices[id], modelsOf(s, id)) : s.choices[id])

export const agentName = (id: AgentId) => (id === 'claude' ? 'Claude Code' : 'Codex')

/** 지금 고른 에이전트와 모델 — 이름은 화면에 보일 때 쓴다 */
export function currentAgent(s: AgentState = get()) {
  const { provider } = s
  const choice = choiceOf(s, provider)
  const model = modelsOf(s, provider).find((m) => m.id === choice.model)
  return {
    provider,
    choice,
    model,
    agent: s.agents?.find((a) => a.id === provider),
    label: [model?.name ?? (choice.model || `${agentName(provider)} 기본 모델`), choice.effort].filter(Boolean).join(' · '),
    /** 에이전트 이름까지 붙인 것 */
    fullLabel: [`${agentName(provider)} ${model?.name ?? (choice.model || '기본 모델')}`, choice.effort].filter(Boolean).join(' · '),
  }
}

export function chooseProvider(provider: AgentId) {
  set({ provider })
  store(PROVIDER_KEY, provider)
}

export function chooseModel(provider: AgentId, choice: AgentChoice) {
  const choices = { ...get().choices, [provider]: validChoice(choice, modelsOf(get(), provider)) }
  set({ choices })
  store(CHOICE_KEY, JSON.stringify(choices))
}

/** 모델 목록을 받는다. refresh면 서버의 사본도 쓰지 않는다 */
export async function loadModels(id: AgentId, refresh = false) {
  const next = await fetchAgentModels(id, refresh).then(
    (res) => res.models,
    (err: Error) => ({ error: err.message }),
  )
  set({ models: { ...get().models, [id]: next } })
}

/** 설치·로그인 확인 — 고른 쪽을 쓸 수 없고 다른 쪽이 되면 그쪽으로 바꾼다. 실패하면 이유를 남기고 던진다 */
export async function refreshAgents(): Promise<AgentInfo[]> {
  try {
    const { agents } = await fetchAgentStatus()
    const ready = agents.filter((a) => a.state === 'ready').map((a) => a.id)
    const { provider } = get()
    set({ agents, statusError: '', provider: ready.includes(provider) ? provider : (ready[0] ?? provider) })
    for (const id of ready) if (modelsOf(get(), id).length === 0) void loadModels(id)
    return agents
  } catch (err) {
    set({ statusError: (err as Error).message })
    throw err
  }
}

let loading: Promise<unknown> | null = null

/** 연결 상태를 읽는다. fresh면 처음 붙을 때 다시 확인하고, 아니면 페이지에서 한 번만 확인한다 */
export function useAgents(fresh = false): AgentState {
  useEffect(() => {
    if (fresh) void refreshAgents().catch(() => {})
    else
      loading ??= refreshAgents().catch(() => {
        loading = null
      })
  }, [fresh])
  return useSyncExternalStore(subscribe, get)
}
