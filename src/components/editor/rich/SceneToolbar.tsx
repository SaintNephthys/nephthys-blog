import { useEffect, useState, type ReactNode } from 'react'
import type { AgentId } from '../../../lib/editorApi'
import { agentName, chooseModel, chooseProvider, currentAgent, modelsOf, useAgents } from '../agentStore'
import type { GenerationStatus } from './useSceneGeneration'

interface SceneToolbarProps {
  icon: ReactNode
  onInsertScene: () => void
  onInsertDraft: () => void
  generation: GenerationStatus
  onGenerate: () => void
  onStop: () => void
}

/** 도구바의 애니메이션 구역 — 작성 창 열기, 블록 삽입, 블록을 차례로 생성, 생성에 쓸 모델과 effort */
function SceneToolbar({ icon, onInsertScene, onInsertDraft, generation, onGenerate, onStop }: SceneToolbarProps) {
  const agents = useAgents()
  const { provider, choice, model } = currentAgent(agents)
  const ready = (agents.agents ?? []).filter((a) => a.state === 'ready').map((a) => a.id)
  const { running, current, total, message, error } = generation

  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    if (!running) return
    const started = Date.now()
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 500)
    return () => {
      clearInterval(timer)
      setElapsed(0)
    }
  }, [running, current])

  const button = (label: ReactNode, title: string, onClick: () => void) => (
    <button type="button" title={title} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
      {label}
    </button>
  )

  const options = (id: AgentId, older: boolean) =>
    modelsOf(agents, id)
      .filter((m) => m.older === older)
      .map((m) => (
        <option key={m.id} value={`${id}|${m.id}`} title={m.description}>
          {m.id ? m.name : `${agentName(id)} 기본${m.name ? ` (${m.name})` : ' 모델'}`}
        </option>
      ))

  return (
    <div className="rtoolbar__section" role="group" aria-label="애니메이션">
      {button(<>{icon} 애니메이션</>, '커서 위치에 애니메이션 추가', onInsertScene)}
      {button('애니메이션 블록 삽입', '작업 목록을 적는 블록을 커서 위치에 넣습니다', onInsertDraft)}
      {running
        ? button('생성 중지', '만들던 것을 멈추고 나머지 블록은 그대로 둡니다', onStop)
        : button('애니메이션 생성', '글의 애니메이션 블록을 차례로 애니메이션으로 만듭니다', onGenerate)}
      <label>
        Model
        <select
          className="rtoolbar__select"
          value={`${provider}|${choice.model}`}
          title={model?.description}
          disabled={running || ready.length === 0}
          onChange={(e) => {
            const [id, name] = e.target.value.split('|') as [AgentId, string]
            chooseProvider(id)
            chooseModel(id, { model: name, effort: id === provider ? choice.effort : agents.choices[id].effort })
          }}
        >
          {modelsOf(agents, provider).length === 0 && (
            <option value={`${provider}|${choice.model}`}>
              {ready.length > 0
                ? `${agentName(provider)} 기본 모델`
                : agents.agents || agents.statusError
                  ? '연결 없음'
                  : '확인하는 중…'}
            </option>
          )}
          {ready.map((id) => (
            <optgroup key={id} label={agentName(id)}>
              {options(id, false)}
            </optgroup>
          ))}
          {ready
            .filter((id) => modelsOf(agents, id).some((m) => m.older))
            .map((id) => (
              <optgroup key={id} label={`${agentName(id)} 이전 모델`}>
                {options(id, true)}
              </optgroup>
            ))}
        </select>
      </label>
      <label>
        Effort
        <select
          className="rtoolbar__select"
          value={choice.effort}
          disabled={running || !model || model.efforts.length === 0}
          onChange={(e) => chooseModel(provider, { ...choice, effort: e.target.value })}
        >
          <option value="">
            {model && model.efforts.length === 0
              ? '지원 안 함'
              : model?.defaultEffort
                ? `기본 (${model.defaultEffort})`
                : '기본'}
          </option>
          {model?.efforts.map((level) => (
            <option key={level} value={level}>
              {level}
            </option>
          ))}
        </select>
      </label>
      {(running || message) && (
        <p className={`rtoolbar__status${error ? ' rtoolbar__status--error' : ''}`} role="status">
          {running ? `${total}개 중 ${current}번째를 만드는 중… ${elapsed}초` : message}
        </p>
      )}
    </div>
  )
}

export default SceneToolbar
