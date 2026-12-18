import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { compileDsViz, highlightLine, type DsProgram, type Step } from '../../../lib/dsviz'

/**
 * 자료구조 시각화 블록 — 좌측 코드(현재 줄 강조 + 호출한 main 줄 표시), 우측 칸 애니메이션
 * (선택 칸 빛남·원소 이동·인덱스 포인터)과 변수·설명·출력, 하단 재생 컨트롤(자동 재생·한 단계씩).
 * 게시물 본문의 dsviz 노드(<pre data-dsviz> → 공개 HTML의 .dsviz-embed)와 에디터가 공용으로 쓴다.
 * 키보드: ←/→ 이전·다음 단계, Space 재생/일시정지(블록에 포커스가 있을 때).
 */

interface DsVizProps {
  /** dsviz DSL 텍스트 */
  spec: string
}

const BASE_DELAY = 1100 // 1× 속도의 단계 간격(ms)
const SPEEDS = [0.5, 1, 2] as const
const KIND_LABEL = { array: '배열', stack: '스택', queue: '큐' } as const
const LANG_LABEL = { cpp: 'C++', python: 'Python' } as const

function compile(spec: string): { program: DsProgram } | { error: string } {
  try {
    return { program: compileDsViz(spec) }
  } catch (err) {
    return { error: (err as Error).message }
  }
}

function DsViz({ spec }: DsVizProps) {
  const compiled = useMemo(() => compile(spec), [spec])
  // 스펙이 바뀌면 저장된 위치·재생 상태를 무시하도록 키를 함께 저장 (stale 상태 필터링 패턴)
  const [view, setView] = useState({ key: spec, index: 0, playing: false })
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1)
  const codeRef = useRef<HTMLDivElement>(null)

  const program = 'program' in compiled ? compiled.program : null
  const total = program?.steps.length ?? 0
  const cur = view.key === spec ? view : { key: spec, index: 0, playing: false }
  const index = Math.min(cur.index, Math.max(0, total - 1))
  const playing = cur.playing && index < total - 1

  const go = (next: number, play = false) =>
    setView({ key: spec, index: Math.max(0, Math.min(total - 1, next)), playing: play })
  const togglePlay = () => {
    if (playing) go(index)
    else go(index >= total - 1 ? 0 : index, true) // 끝에서 재생하면 처음부터
  }

  // 자동 재생 — 다음 단계로 넘기는 일은 타이머 콜백에서
  useEffect(() => {
    if (!playing) return
    const id = window.setTimeout(() => {
      setView((v) => (v.key === spec ? { ...v, index: v.index + 1, playing: v.index + 1 < total - 1 } : v))
    }, BASE_DELAY / speed)
    return () => window.clearTimeout(id)
  }, [playing, index, speed, spec, total])

  // 현재 줄이 코드 패널 안에 보이도록 패널만 스크롤 (페이지는 움직이지 않는다)
  useEffect(() => {
    const box = codeRef.current
    const active = box?.querySelector<HTMLElement>('.is-active')
    if (!box || !active) return
    const top = active.offsetTop - box.offsetTop
    if (top < box.scrollTop + 8 || top + active.offsetHeight > box.scrollTop + box.clientHeight - 8) {
      box.scrollTo({ top: Math.max(0, top - box.clientHeight / 3), behavior: 'smooth' })
    }
  }, [index, spec])

  if (!program) {
    return (
      <div className="dsviz dsviz--error" role="alert">
        <div className="dsviz__head">
          <span className="dsviz__title">자료구조 시각화 — 문법 오류</span>
        </div>
        <p className="dsviz__error">{'error' in compiled ? compiled.error : ''}</p>
      </div>
    )
  }

  const { spec: ds, code } = program
  const step = program.steps[index]
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('select, input, button')) return
    if (e.key === 'ArrowRight') go(index + 1)
    else if (e.key === 'ArrowLeft') go(index - 1)
    else if (e.key === ' ') togglePlay()
    else return
    e.preventDefault()
  }

  return (
    <div className="dsviz" tabIndex={0} onKeyDown={onKey} aria-label="자료구조 시각화">
      <div className="dsviz__head">
        <span className="dsviz__title">{ds.title || `${KIND_LABEL[ds.kind]} ${ds.name} — 코드와 동작`}</span>
        <span className="dsviz__badge">{LANG_LABEL[ds.lang]}</span>
      </div>

      <div className="dsviz__body">
        <div className="dsviz__code" ref={codeRef} aria-label="코드">
          {code.map((line, i) => (
            <div
              key={i}
              className={`dsviz__line${i === step.line ? ' is-active' : ''}${i === step.caller ? ' is-caller' : ''}`}
            >
              <span className="dsviz__ln">{i + 1}</span>
              <code>
                {highlightLine(line.text, ds.lang).map((t, k) =>
                  t.cls ? (
                    <span key={k} className={t.cls}>
                      {t.text}
                    </span>
                  ) : (
                    t.text
                  ),
                )}
                {line.text === '' && ' '}
              </code>
            </div>
          ))}
        </div>

        <div className="dsviz__stage">
          <Cells step={step} kind={ds.kind} name={ds.name} stepKey={index} />
          <div className="dsviz__vars" aria-label="변수">
            {step.vars.map(([k, v]) => (
              <span key={k} className="dsviz__var">
                <span className="dsviz__var-name">{k}</span>
                {v}
              </span>
            ))}
          </div>
          <p className={`dsviz__desc${step.tone ? ` dsviz__desc--${step.tone}` : ''}`} aria-live="polite">
            {step.desc}
          </p>
          <div className="dsviz__out">
            <span className="dsviz__out-label">출력</span>
            {step.output.length ? step.output.join('  ') : <span className="dsviz__out-empty">—</span>}
          </div>
        </div>
      </div>

      <div className="dsviz__controls">
        <button type="button" onClick={() => go(0)} disabled={index === 0} aria-label="처음으로" title="처음으로">
          ⏮
        </button>
        <button type="button" onClick={() => go(index - 1)} disabled={index === 0} aria-label="이전 단계" title="이전 단계 (←)">
          ◀
        </button>
        <button
          type="button"
          className="dsviz__play"
          onClick={togglePlay}
          aria-label={playing ? '일시정지' : '자동 재생'}
          title={playing ? '일시정지 (Space)' : '자동 재생 (Space)'}
        >
          {playing ? '❚❚' : '▶'}
        </button>
        <button
          type="button"
          onClick={() => go(index + 1)}
          disabled={index >= total - 1}
          aria-label="다음 단계"
          title="다음 단계 (→)"
        >
          ▶︎|
        </button>
        <input
          className="dsviz__scrub"
          type="range"
          min={0}
          max={total - 1}
          value={index}
          onChange={(e) => go(Number(e.target.value))}
          aria-label="단계 이동"
        />
        <span className="dsviz__count">
          {index + 1} / {total}
        </span>
        <select
          className="dsviz__speed"
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value) as (typeof SPEEDS)[number])}
          aria-label="재생 속도"
        >
          {SPEEDS.map((s) => (
            <option key={s} value={s}>
              {s}×
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}

/**
 * 칸 그리드 — 포인터 행 / 칸 행 / 인덱스 행을 같은 열 폭으로 정렬한다.
 * 스택은 아래에서 위로 쌓이는 세로 배치(--v). 원소 이동은 원래 칸에서 출발하는 유령 칸이
 * 대상 칸까지 미끄러지고, 대상 칸의 새 값은 도착 시점에 나타난다.
 */
function Cells({ step, kind, name, stepKey }: { step: Step; kind: 'array' | 'stack' | 'queue'; name: string; stepKey: number }) {
  const vertical = kind === 'stack'
  const cap = step.cells.length
  const place = (k: number, lane: 1 | 2 | 3): CSSProperties =>
    vertical ? { gridRow: cap - k, gridColumn: lane } : { gridColumn: k + 1, gridRow: lane }

  const labels = new Map<number, string[]>()
  for (const p of step.pointers) labels.set(p.index, [...(labels.get(p.index) ?? []), p.label])

  return (
    <div className="dsviz__scroll">
      <div
        className={`dsviz__grid${vertical ? ' dsviz__grid--v' : ''}`}
        style={{ '--n': cap } as CSSProperties}
        aria-label={`${name}의 칸 ${cap}개`}
      >
        {step.cells.map((value, k) => {
          const mark = step.marks[k]
          const arriving = step.move?.to === k
          return (
            <div
              // 같은 강조가 연달아 와도 애니메이션이 다시 돌도록, 강조된 칸은 단계마다 새 요소
              key={mark || arriving ? `c${k}-${stepKey}` : `c${k}`}
              className={`dsviz__cell${step.active[k] ? '' : ' is-inactive'}${mark ? ` is-${mark}` : ''}${
                arriving ? ' is-arriving' : ''
              }`}
              style={place(k, 2)}
            >
              <span className="dsviz__value">{value ?? ''}</span>
            </div>
          )
        })}
        {step.cells.map((_, k) => (
          <span key={`i${k}`} className="dsviz__index" style={place(k, vertical ? 1 : 3)}>
            [{k}]
          </span>
        ))}
        {[...labels.entries()].map(([k, names]) => (
          <span key={`p${k}`} className="dsviz__ptr" style={place(k, vertical ? 3 : 1)}>
            {names.join(' · ')}
          </span>
        ))}
        {step.move && (
          <span
            key={`m${stepKey}`}
            className="dsviz__ghost"
            style={
              {
                ...place(step.move.from, 2),
                '--dx': `calc(${step.move.to - step.move.from} * (var(--cell) + var(--gap)))`,
              } as CSSProperties
            }
            aria-hidden="true"
          >
            {step.move.value}
          </span>
        )}
      </div>
    </div>
  )
}

export default DsViz
