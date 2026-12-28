import { useEffect, useRef, useState } from 'react'
import {
  fetchAgentModels,
  fetchAgentStatus,
  pingAgent,
  type AgentAnswer,
  type AgentChatMessage,
  type AgentChoice,
  type AgentId,
  type AgentInfo,
  type AgentModel,
  type AgentPhase,
  type AgentRequest,
} from '../../lib/editorApi'

/**
 * 작성 창(그래프·애니메이션)의 AI 채팅 — 로컬 Claude Code / Codex CLI에 요구를 보내 DSL이나 스크립트를 받는다.
 * 받은 결과는 편집 버퍼에 바로 적용해 미리보기로 보여 주고, 답마다 적용·되돌리기를 둔다.
 * 모델과 effort 목록은 CLI에서 받아 오고, 고른 값은 에이전트마다 기억해 두 작성 창이 함께 쓴다.
 * 기다리는 동안 사용자가 버퍼를 고쳤거나 오류가 남은 결과는 덮어쓰지 않고 버튼으로만 적용한다.
 */

interface ChatEntry extends AgentChatMessage {
  id: number
  /** 이 답을 적용하기 직전의 버퍼 — 되돌리기용 */
  before?: string
  /** 결과에 남은 오류 */
  sourceError?: string | null
  detail?: string | null
  /** 답한 모델과 effort */
  by?: string
  /** 자동 적용을 건너뛴 이유 */
  notice?: string
  /** 답 대신 받은 요청 오류 — 다음 요청의 대화에는 싣지 않는다 */
  failed?: boolean
}

type Ping = { state: 'checking' } | { state: 'ok'; ms: number } | { state: 'fail'; error: string }

const PROVIDER_KEY = 'nephthys-graph-agent'
const CHOICE_KEY = 'nephthys-agent-choice'

function storedProvider(): AgentId {
  try {
    return localStorage.getItem(PROVIDER_KEY) === 'codex' ? 'codex' : 'claude'
  } catch {
    return 'claude'
  }
}

type Choices = Record<AgentId, AgentChoice>

function storedChoices(): Choices {
  const read = (value: unknown): AgentChoice => {
    const { model, effort } = (value ?? {}) as Partial<Record<keyof AgentChoice, unknown>>
    return { model: typeof model === 'string' ? model : '', effort: typeof effort === 'string' ? effort : '' }
  }
  try {
    const saved = JSON.parse(localStorage.getItem(CHOICE_KEY) ?? '{}') as Partial<Record<AgentId, unknown>>
    return { claude: read(saved?.claude), codex: read(saved?.codex) }
  } catch {
    return { claude: read(null), codex: read(null) }
  }
}

/** 고를 수 있는 값만 남긴다 — 없어진 모델이나 그 모델이 받지 않는 effort는 기본값으로 */
function validChoice(choice: AgentChoice, models: AgentModel[]): AgentChoice {
  const model = models.find((m) => m.id === choice.model) ?? models[0]
  return { model: model?.id ?? '', effort: model?.efforts.includes(choice.effort) ? choice.effort : '' }
}

const defaultName = (model: AgentModel | undefined) => (model?.name ? `기본 (${model.name})` : '기본 모델')

/** 연결 상태 한 줄 설명 */
function describe(agent: AgentInfo | undefined, ping: Ping | undefined): string {
  if (!agent) return '연결 상태를 확인하는 중…'
  const name = `${agent.name}${agent.version ? ` ${agent.version}` : ''}`
  if (agent.state === 'missing') return `${agent.name}가 설치되어 있지 않습니다. 설치한 뒤 연결 확인을 눌러 주세요.`
  if (agent.state === 'login') return `로그인이 필요합니다. 터미널에서 ${agent.login}을 실행해 주세요.`
  if (agent.state === 'error') return `상태를 확인하지 못했습니다: ${agent.error ?? ''}`
  if (ping?.state === 'checking') return `${name} · 응답 확인 중…`
  if (ping?.state === 'ok') return `${name} · 응답 확인됨 (${(ping.ms / 1000).toFixed(1)}초)`
  if (ping?.state === 'fail') return ping.error
  return `${name} · 로그인됨`
}

function toneOf(agent: AgentInfo | undefined, ping: Ping | undefined): string {
  if (!agent || ping?.state === 'checking') return 'wait'
  if (agent.state === 'missing') return 'off'
  if (agent.state !== 'ready' || ping?.state === 'fail') return 'bad'
  return 'ok'
}

/** 작성 창마다 다른 문구 */
export interface AgentChatLabels {
  /** 조사까지 붙인 이름 — "DSL을", "스크립트를" */
  sourceObject: string
  /** 오류의 종류 — "문법 오류", "오류" */
  error: string
  detail: string
  intro: string
  placeholder: string
  examples: readonly string[]
}

interface AgentChatProps {
  hidden: boolean
  labels: AgentChatLabels
  /**
   * 현재 편집 버퍼. 문자열 대신 함수로 받는다 — 입력마다 바뀌는 큰 문자열을 prop으로 넘기면
   * 개발용 React가 이전·새 값을 성능 기록에 통째로 쌓는다. 버퍼가 바뀌면 함수도 바뀌어야 한다(useCallback)
   */
  getSource: () => string
  onSource: (source: string) => void
  ask: (request: AgentRequest, onPhase: (phase: AgentPhase) => void, signal: AbortSignal) => Promise<AgentAnswer>
}

function AgentChat({ hidden, labels, getSource, onSource, ask }: AgentChatProps) {
  const [provider, setProvider] = useState<AgentId>(storedProvider)
  const [agents, setAgents] = useState<AgentInfo[] | null>(null)
  const [statusError, setStatusError] = useState('')
  const [pings, setPings] = useState<Partial<Record<AgentId, Ping>>>({})
  const [choices, setChoices] = useState<Choices>(storedChoices)
  const [models, setModels] = useState<Partial<Record<AgentId, AgentModel[] | { error: string }>>>({})
  const [entries, setEntries] = useState<ChatEntry[]>([])
  const [input, setInput] = useState('')
  const [phase, setPhase] = useState<AgentPhase | null>(null)
  const [elapsed, setElapsed] = useState(0)

  const sourceRef = useRef(getSource)
  const nextId = useRef(1)
  const askAbort = useRef<AbortController | null>(null)
  const pingAbort = useRef<AbortController | null>(null)
  const logRef = useRef<HTMLDivElement>(null)

  const agent = agents?.find((a) => a.id === provider)
  const ping = pings[provider]
  const busy = phase !== null
  const listed = models[provider]
  const list = Array.isArray(listed) ? listed : []
  // 목록을 받기 전에는 저장해 둔 값을 그대로 쓰고, 받지 못했으면 기본값만 쓴다
  const choice = listed ? validChoice(choices[provider], list) : choices[provider]
  const model = list.find((m) => m.id === choice.model)

  useEffect(() => {
    sourceRef.current = getSource
  }, [getSource])

  // 처음 펼칠 때 설치·로그인 확인 — 고른 쪽을 쓸 수 없고 다른 쪽이 되면 그쪽으로 바꿔 시작한다
  useEffect(() => {
    let alive = true
    fetchAgentStatus()
      .then(({ agents: list }) => {
        if (!alive) return
        setAgents(list)
        setProvider((prev) =>
          list.find((a) => a.id === prev)?.state === 'ready'
            ? prev
            : (list.find((a) => a.state === 'ready')?.id ?? prev),
        )
      })
      .catch((err: Error) => {
        if (alive) setStatusError(err.message)
      })
    return () => {
      alive = false
    }
  }, [])

  // 창을 닫으면 진행 중인 요청(과 서버의 CLI 프로세스)도 끝낸다
  useEffect(
    () => () => {
      askAbort.current?.abort()
      pingAbort.current?.abort()
    },
    [],
  )

  useEffect(() => {
    if (!busy) return
    const started = Date.now()
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 500)
    return () => clearInterval(timer)
  }, [busy])

  useEffect(() => {
    const log = logRef.current
    if (log && !hidden) log.scrollTop = log.scrollHeight
  }, [entries, busy, hidden])

  const loadModels = async (id: AgentId, refresh = false) => {
    const next = await fetchAgentModels(id, refresh).then(
      (res) => res.models,
      (err: Error) => ({ error: err.message }),
    )
    setModels((prev) => ({ ...prev, [id]: next }))
  }

  // 로그인된 쪽의 모델 목록을 미리 받아 둔다
  const loadModelsRef = useRef(loadModels)
  const ready = (agents ?? []).filter((a) => a.state === 'ready').map((a) => a.id).join()
  useEffect(() => {
    for (const id of ready.split(',').filter(Boolean)) void loadModelsRef.current(id as AgentId)
  }, [ready])

  const pick = (next: AgentChoice) => {
    const all = { ...choices, [provider]: validChoice(next, list) }
    setChoices(all)
    // 앞서 확인한 응답은 다른 모델의 것이다
    setPings((prev) => ({ ...prev, [provider]: undefined }))
    try {
      localStorage.setItem(CHOICE_KEY, JSON.stringify(all))
    } catch {
      /* 저장소를 쓸 수 없으면 이번 창에서만 기억한다 */
    }
  }

  const choose = (id: AgentId) => {
    setProvider(id)
    try {
      localStorage.setItem(PROVIDER_KEY, id)
    } catch {
      /* 저장소를 쓸 수 없으면 이번 창에서만 기억한다 */
    }
  }

  const checkConnection = async () => {
    const id = provider
    const abort = new AbortController()
    pingAbort.current = abort
    setPings((prev) => ({ ...prev, [id]: { state: 'checking' } }))
    let result: Ping | undefined
    try {
      const found = (await fetchAgentStatus()).agents
      setAgents(found)
      setStatusError('')
      if (found.find((a) => a.id === id)?.state === 'ready') {
        void loadModels(id, true)
        result = { state: 'ok', ms: (await pingAgent(id, choice, abort.signal)).ms }
      }
    } catch (err) {
      result = { state: 'fail', error: (err as Error).message }
    }
    if (!abort.signal.aborted) setPings((prev) => ({ ...prev, [id]: result }))
  }

  const send = async () => {
    const text = input.trim()
    if (!text || busy || agent?.state !== 'ready') return
    const add = (entry: Omit<ChatEntry, 'id'>) => {
      const id = nextId.current++
      setEntries((prev) => [...prev, { ...entry, id }])
    }
    const sent = sourceRef.current()
    // 실패한 요청과 그 오류는 대화 맥락에서 뺀다
    const history = entries.filter((e, i) => !e.failed && !entries[i + 1]?.failed)
    const messages: AgentChatMessage[] = [
      ...history.map(({ role, text: t, source }) => ({ role, text: t, source })),
      { role: 'user', text },
    ]
    const abort = new AbortController()
    askAbort.current = abort
    add({ role: 'user', text })
    setInput('')
    setElapsed(0)
    setPhase({ phase: 'generate' })
    try {
      const { reply, source, error, detail } = await ask({ provider, ...choice, messages, source: sent }, setPhase, abort.signal)
      const edited = sourceRef.current() !== sent
      const applied = source !== null && !error && !edited
      if (applied) onSource(source)
      add({
        role: 'assistant',
        text: reply,
        source,
        detail,
        sourceError: error,
        by: [model?.name ?? (choice.model || `${agent.name} 기본 모델`), choice.effort].filter(Boolean).join(' · '),
        before: applied ? sent : undefined,
        notice: source && !error && edited ? `기다리는 동안 ${labels.sourceObject} 고치셔서 자동으로 덮어쓰지 않았습니다.` : undefined,
      })
      setPings((prev) => (prev[provider]?.state === 'fail' ? { ...prev, [provider]: undefined } : prev))
    } catch (err) {
      const text = abort.signal.aborted ? '중지했습니다.' : (err as Error).message
      add({ role: 'assistant', text, failed: true })
    } finally {
      setPhase(null)
    }
  }

  const apply = (entry: ChatEntry) => {
    if (!entry.source) return
    const before = sourceRef.current()
    setEntries((prev) => prev.map((e) => (e.id === entry.id ? { ...e, before, notice: undefined } : e)))
    onSource(entry.source)
  }

  return (
    <section className="graphdlg__chat" hidden={hidden} aria-label="AI 채팅">
      <div className="graphdlg__chat-head">
        <div className="graphdlg__agents" role="radiogroup" aria-label="에이전트">
          {(['claude', 'codex'] as const).map((id) => (
            <button
              type="button"
              key={id}
              role="radio"
              aria-checked={provider === id}
              className={provider === id ? 'graphdlg__agent graphdlg__agent--on' : 'graphdlg__agent'}
              disabled={busy}
              onClick={() => choose(id)}
            >
              <span
                className={`graphdlg__dot graphdlg__dot--${toneOf(agents?.find((a) => a.id === id), pings[id])}`}
              />
              {id === 'claude' ? 'Claude Code' : 'Codex'}
            </button>
          ))}
        </div>
        {agent?.state === 'ready' && (
          <div className="graphdlg__choice">
            <label>
              모델
              <select
                value={choice.model}
                title={model?.description}
                disabled={busy || list.length === 0}
                onChange={(e) => pick({ ...choice, model: e.target.value })}
              >
                {list.length === 0 && <option value={choice.model}>{listed ? '기본 모델' : '불러오는 중…'}</option>}
                {list
                  .filter((m) => !m.older)
                  .map((m) => (
                    <option key={m.id} value={m.id} title={m.description}>
                      {m.id ? m.name : defaultName(m)}
                    </option>
                  ))}
                {list.some((m) => m.older) && (
                  <optgroup label="이전 모델">
                    {list
                      .filter((m) => m.older)
                      .map((m) => (
                        <option key={m.id} value={m.id} title={m.description}>
                          {m.name}
                        </option>
                      ))}
                  </optgroup>
                )}
              </select>
            </label>
            <label>
              Effort
              <select
                value={choice.effort}
                disabled={busy || !model || model.efforts.length === 0}
                onChange={(e) => pick({ ...choice, effort: e.target.value })}
              >
                <option value="">
                  {model && model.efforts.length === 0 ? '지원 안 함' : model?.defaultEffort ? `기본 (${model.defaultEffort})` : '기본'}
                </option>
                {model?.efforts.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        {listed && 'error' in listed && (
          <p className="graphdlg__choice-error">{listed.error} 기본 모델로는 쓸 수 있습니다.</p>
        )}
        <div className="graphdlg__conn">
          <span role="status">{statusError || describe(agent, ping)}</span>
          <button
            type="button"
            className="btn graphdlg__mini"
            title="짧은 요청을 실제로 보내 응답을 확인합니다"
            disabled={busy || ping?.state === 'checking'}
            onClick={() => void checkConnection()}
          >
            연결 확인
          </button>
        </div>
      </div>

      <div className="graphdlg__log" ref={logRef} aria-live="polite">
        {entries.length === 0 && (
          <div className="graphdlg__chat-empty">
            <p>{labels.intro}</p>
            {labels.examples.map((text) => (
              <button type="button" key={text} className="graphdlg__example" onClick={() => setInput(text)}>
                {text}
              </button>
            ))}
          </div>
        )}
        {entries.map((entry) => {
          const current = Boolean(entry.source) && getSource().trim() === entry.source?.trim()
          return (
            <div
              key={entry.id}
              className={`graphdlg__msg graphdlg__msg--${entry.failed ? 'error' : entry.role}`}
            >
              <p>{entry.text}</p>
              {entry.by && <p className="graphdlg__msg-by">{entry.by}</p>}
              {entry.notice && <p className="graphdlg__msg-note">{entry.notice}</p>}
              {entry.sourceError && (
                <p className="graphdlg__msg-note graphdlg__msg-note--bad">
                  {`${labels.error}가 남아 적용하지 않았습니다.\n${entry.sourceError}`}
                </p>
              )}
              {entry.source && (
                <>
                  <details>
                    <summary>{labels.detail}</summary>
                    <pre>{entry.detail ?? entry.source}</pre>
                  </details>
                  <div className="graphdlg__msg-actions">
                    {current ? (
                      <>
                        <span className="graphdlg__applied">적용됨</span>
                        {entry.before !== undefined && (
                          <button
                            type="button"
                            className="btn graphdlg__mini"
                            onClick={() => onSource(entry.before ?? '')}
                          >
                            되돌리기
                          </button>
                        )}
                      </>
                    ) : (
                      <button type="button" className="btn graphdlg__mini" onClick={() => apply(entry)}>
                        적용
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )
        })}
        {phase && (
          <div className="graphdlg__msg graphdlg__msg--wait">
            {phase.phase === 'generate' ? '작성하는 중…' : `${labels.error}를 고치는 중… (${phase.attempt}번째)`} {elapsed}초
          </div>
        )}
      </div>

      <form
        className="graphdlg__ask"
        onSubmit={(e) => {
          e.preventDefault()
          void send()
        }}
      >
        <textarea
          value={input}
          rows={3}
          placeholder={labels.placeholder}
          aria-label="요구 사항"
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            // 한글 조합을 끝내는 Enter(isComposing, Safari는 keyCode 229)는 전송이 아니다
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return
            e.preventDefault()
            void send()
          }}
        />
        <div className="graphdlg__ask-row">
          <button
            type="button"
            className="btn graphdlg__mini"
            disabled={busy || entries.length === 0}
            onClick={() => setEntries([])}
          >
            새 대화
          </button>
          <span className="graphdlg__ask-hint">Enter 전송 · Shift+Enter 줄바꿈</span>
          {busy ? (
            <button type="button" className="btn" onClick={() => askAbort.current?.abort()}>
              중지
            </button>
          ) : (
            <button
              type="submit"
              className="btn btn--primary"
              disabled={!input.trim() || agent?.state !== 'ready'}
            >
              보내기
            </button>
          )}
        </div>
      </form>
    </section>
  )
}

export default AgentChat
