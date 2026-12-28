import { useEffect, useRef, useState } from 'react'
import {
  fetchAgentStatus,
  pingAgent,
  type AgentAnswer,
  type AgentChatMessage,
  type AgentId,
  type AgentInfo,
  type AgentPhase,
  type AgentRequest,
} from '../../lib/editorApi'

/**
 * 작성 창(그래프·애니메이션)의 AI 채팅 — 로컬 Claude Code / Codex CLI에 요구를 보내 DSL이나 스크립트를 받는다.
 * 받은 결과는 편집 버퍼에 바로 적용해 미리보기로 보여 주고, 답마다 적용·되돌리기를 둔다.
 * 기다리는 동안 사용자가 버퍼를 고쳤거나 오류가 남은 결과는 덮어쓰지 않고 버튼으로만 적용한다.
 */

interface ChatEntry extends AgentChatMessage {
  id: number
  /** 이 답을 적용하기 직전의 버퍼 — 되돌리기용 */
  before?: string
  /** 결과에 남은 오류 */
  sourceError?: string | null
  detail?: string | null
  /** 자동 적용을 건너뛴 이유 */
  notice?: string
  /** 답 대신 받은 요청 오류 — 다음 요청의 대화에는 싣지 않는다 */
  failed?: boolean
}

type Ping = { state: 'checking' } | { state: 'ok'; ms: number } | { state: 'fail'; error: string }

const PROVIDER_KEY = 'nephthys-graph-agent'

function storedProvider(): AgentId {
  try {
    return localStorage.getItem(PROVIDER_KEY) === 'codex' ? 'codex' : 'claude'
  } catch {
    return 'claude'
  }
}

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
      const list = (await fetchAgentStatus()).agents
      setAgents(list)
      setStatusError('')
      if (list.find((a) => a.id === id)?.state === 'ready')
        result = { state: 'ok', ms: (await pingAgent(id, abort.signal)).ms }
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
      const { reply, source, error, detail } = await ask({ provider, messages, source: sent }, setPhase, abort.signal)
      const edited = sourceRef.current() !== sent
      const applied = source !== null && !error && !edited
      if (applied) onSource(source)
      add({
        role: 'assistant',
        text: reply,
        source,
        detail,
        sourceError: error,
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
