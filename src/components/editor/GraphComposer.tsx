import { useCallback, useDeferredValue, useState } from 'react'
import { createPortal } from 'react-dom'
import { askGraphAgent } from '../../lib/editorApi'
import FunctionGraph from '../post/graph/FunctionGraph'
import AgentChat, { type AgentChatLabels } from './AgentChat'
import { PRESET_TOPICS } from './graphPresets'
import { useBackdropClose } from './useBackdropClose'

/**
 * 그래프 삽입·편집 창 — |분류|문장 팔레트|DSL 편집 + 실시간 그래프 미리보기| 3열.
 * DSL(수학 문장) 개정에 맞춰 속성 조합 폼이 아니라 **문장 템플릿 팔레트**다:
 * 항목을 클릭하면 편집 버퍼에 문장이 추가되고, 버퍼는 직접 편집할 수 있으며
 * 아래 미리보기가 게시물과 같은 FunctionGraph로 즉시 그려진다.
 * 제목 줄의 'AI 채팅' 토글은 오른쪽에 채팅 열(AgentChat)을 펼친다 — 로컬 에이전트가 버퍼를 대신 작성한다.
 * 적용 시 DSL 텍스트를 넘기고, 에디터가 그래프 노드(<pre data-graph>)로 삽입·갱신한다.
 *
 * 자기 일관 원칙(구 카탈로그에서 계승): 항목 하나만 넣어도 파싱 가능한 문장이
 * 되도록, f나 param을 참조하는 템플릿은 버퍼에 해당 선언이 없으면 함께 추가한다.
 *
 * ⚠ 이 카탈로그는 문법(src/lib/scene/)과 **별도 소유**다 — 새 문장 형태·도구를
 * 문법에 추가하면 반드시 여기 팔레트에도 반영할 것 (devnotes 절차 참조).
 */

interface StmtDef {
  key: string
  name: string
  desc: string
  lines: string[]
  /** 버퍼에 f(x) 정의가 없으면 이 줄을 먼저 추가 */
  needsFn?: string
  /** 버퍼에 이 param 선언이 없으면 함께 추가 — [이름, 선언 줄] */
  needsParam?: [string, string]
  /** 완성된 그래프(graphPresets.ts) — 문장이 아니라 버퍼 전체를 채운다 */
  preset?: boolean
}

interface GroupDef {
  key: string
  name: string
  items: StmtDef[]
}

const GROUPS: GroupDef[] = [
  {
    key: 'curve',
    name: '곡선·방정식',
    items: [
      { key: 'fn', name: '함수 곡선', desc: 'f(x) = 식 — 이름으로 도구에서 참조 가능', lines: ['f(x) = x^2'] },
      { key: 'anon', name: '익명 곡선', desc: 'y = 식 (이름 없이 그리기만)', lines: ['y = sin(x)'] },
      {
        key: 'deriv',
        name: '도함수 곡선',
        desc: "f' — 정의한 함수의 기호 미분 곡선",
        lines: ["f'"],
        needsFn: 'f(x) = x^3 - 3x',
      },
      { key: 'implicit', name: '음함수 곡선', desc: '방정식 (x·y 포함) — 원·이차곡선', lines: ['x^2 + y^2 = 4'] },
      { key: 'vline', name: '세로선', desc: 'x = 식 — 세로선·옆으로 누운 곡선(x = y^2)', lines: ['x = 2'] },
      { key: 'region', name: '부등식 영역', desc: '부등식의 참 영역을 음영으로', lines: ['y <= x'] },
      { key: 'polar', name: '극곡선', desc: 'r = theta의 식', lines: ['r = 1 + cos(theta)'] },
      {
        key: 'parametric',
        name: '매개변수 곡선',
        desc: '(x식, y식), s in [구간]',
        lines: ['(2cos(s), sin(s)), s in [0, 2pi]'],
      },
      { key: 'seq', name: '수열', desc: '이름_n = 식, n in [구간] — 정수 점열', lines: ['a_n = 1/n, n in [1, 30]'] },
      { key: 'field', name: '방향장', desc: "y' = x·y의 식 — 기울기장", lines: ["y' = x - y"] },
    ],
  },
  {
    key: 'tool',
    name: '도구',
    items: [
      {
        key: 'tangent',
        name: '접선',
        desc: 'tangent(f, 접점x) — 기울기 readout 포함',
        lines: ['tangent(f, t)'],
        needsFn: 'f(x) = x^3 - 3x',
        needsParam: ['t', 't = 1 : [-2.5, 2.5]'],
      },
      {
        key: 'secant',
        name: '할선',
        desc: 'secant(f, a, b) — 평균변화율',
        lines: ['secant(f, 1, 1 + h)'],
        needsFn: 'f(x) = x^2',
        needsParam: ['h', 'h = 1 : [0.01, 2, 0.01]'],
      },
      {
        key: 'integral',
        name: '정적분',
        desc: 'integral(f, [a, b]) — 음영 + ∫ 값',
        lines: ['integral(f, [0, t])'],
        needsFn: 'f(x) = x^2',
        needsParam: ['t', 't = 1 : [0, 2]'],
      },
      {
        key: 'riemann',
        name: '리만합',
        desc: 'riemann(f, [a, b], n, left|mid|right)',
        lines: ['riemann(f, [0, 2], n, mid)'],
        needsFn: 'f(x) = x^2',
        needsParam: ['n', 'n = 4 : [1, 100, 1]'],
      },
      {
        key: 'area',
        name: '곡선 사이 넓이',
        desc: 'area(f, g, [a, b])',
        lines: ['g(x) = x', 'area(f, g, [0, 1])'],
        needsFn: 'f(x) = x^2',
      },
      {
        key: 'intersect',
        name: '교점',
        desc: 'intersect(A, B) — 함수×함수/음함수',
        lines: ['C: x^2 + y^2 = 4', 'l: y = x', 'intersect(C, l)'],
      },
      {
        key: 'point',
        name: '추적점',
        desc: 'point(f, x위치) 또는 point(x식, y식)',
        lines: ['point(f, t)'],
        needsFn: 'f(x) = sin(x)',
        needsParam: ['t', 't = 1 : [0, 6.28]'],
      },
      { key: 'vector', name: '벡터', desc: 'vector(시점, 종점) — 화살표', lines: ['vector((0, 0), (2, 1))'] },
      { key: 'segment', name: '선분', desc: 'segment(점, 점) — 점선 보조선', lines: ['segment((0, 0), (2, 1))'] },
      { key: 'line', name: '직선', desc: 'line((x, y), 기울기) — 점근선 등', lines: ['line((0, 1), 0)'] },
      { key: 'label', name: '텍스트', desc: 'label((x, y), "메모")', lines: ['label((1, 1), "메모")'] },
      { key: 'polygon', name: '다각형', desc: 'polygon(점, 점, 점, …) — 반투명 채움', lines: ['polygon((0, 0), (3, 1), (4, 4), (1, 3))'] },
      { key: 'value', name: '값 표시', desc: 'value("이름", 식) — 계산값을 그래프 아래에 표시', lines: ['value("|a|", sqrt(3^2 + 1^2))'] },
    ],
  },
  {
    key: 'space',
    name: '공간 (3차원)',
    items: [
      { key: 's-vector', name: '공간 벡터', desc: 'vector(시점, 종점) — 좌표를 3개씩', lines: ['vector((0, 0, 0), (2, 3, 3))'] },
      { key: 's-segment', name: '공간 선분', desc: 'segment(점, 점) — 점선 보조선', lines: ['segment((2, 3, 3), (2, 3, 0))'] },
      { key: 's-point', name: '공간 점', desc: 'point(x식, y식, z식)', lines: ['point(1, 2, 3)'] },
      { key: 's-line', name: '공간 직선', desc: 'line((지나는 점), (방향))', lines: ['line((1, 1, 0), (1, 2, 1))'] },
      { key: 's-plane', name: '평면', desc: 'plane((지나는 점), (법선))', lines: ['plane((1, 1, 1), (1, 1, 1))'] },
      { key: 's-polygon', name: '공간 다각형', desc: 'polygon(점, 점, 점, …) — 한 평면 위의 볼록 다각형', lines: ['polygon((0, 0, 0), (2, 0, 0), (3, 2, 0), (1, 2, 0))'] },
      { key: 's-label', name: '공간 텍스트', desc: 'label((x, y, z), "메모")', lines: ['label((2, 3, 3), "a")'] },
      {
        key: 's-view',
        name: '공간 좌표계',
        desc: 'view x[] y[] z[] angle[방위각, 고도각]',
        lines: ['view x[-1, 4] y[-1, 4] z[-1, 4] angle[35, 22]'],
      },
    ],
  },
  {
    key: 'ctrl',
    name: 'param·지시문',
    items: [
      { key: 'param', name: 'param 슬라이더', desc: '이름 = 기본값 : [최소, 최대, 스텝?]', lines: ['t = 1 : [0, 10, 0.1]'] },
      { key: 'const', name: '상수', desc: '이름 = 숫자 식 (슬라이더 없음)', lines: ['k = 2'] },
      { key: 'view', name: '좌표계', desc: 'view x[a, b] y[c, d] — 생략 시 자동', lines: ['view x[-10, 10] y[-5, 5]'] },
      { key: 'equal', name: '종횡비 등화', desc: 'view … equal — 원이 원으로 보이게', lines: ['view x[-4, 4] y[-4, 4] equal'] },
      {
        key: 'animate',
        name: '애니메이션',
        desc: 'animate 이름: 시작 -> 끝, 초s, loop|once',
        lines: ['animate t: 0 -> 10, 6s, loop'],
        needsParam: ['t', 't = 0 : [0, 10]'],
      },
      {
        key: 'style',
        name: '색 지정',
        desc: 'style 이름: 색 — blue·red·green·purple·black·gray',
        lines: ['v: vector((0, 0), (3, 1))', 'style v: red'],
      },
      { key: 'hide', name: '표시 끄기', desc: 'hide 아이템[.슬롯] / hide hover', lines: ['# hide f.hover  ← 주석을 풀어 사용'] },
      { key: 'section', name: '구역 분할', desc: '--- 제목 (1~4개, 2×1/2×2 배치)', lines: ['--- 제목'] },
    ],
  },
  ...PRESET_TOPICS.map((topic) => ({
    key: `preset-${topic.key}`,
    name: `프리셋 · ${topic.name}`,
    items: topic.items.map(({ spec, ...rest }) => ({ ...rest, lines: spec.split('\n'), preset: true })),
  })),
]

/** 손대지 않은 프리셋인지 — 다른 프리셋을 고르면 덧붙이지 않고 바꿔 넣어도 잃는 내용이 없다 */
const PRESET_SPECS = new Set(PRESET_TOPICS.flatMap((t) => t.items.map((p) => p.spec)))

const CHAT_LABELS: AgentChatLabels = {
  sourceObject: 'DSL을',
  error: '문법 오류',
  detail: 'DSL 보기',
  intro: '그리고 싶은 그래프를 말로 설명하면 DSL을 작성해 미리보기에 적용합니다. 지금 DSL을 고쳐 달라고 할 수도 있습니다.',
  placeholder: '예: 원 위를 도는 점과 sin 곡선을 나란히 보여줘',
  examples: [
    'sin x와 cos x를 한 화면에 그리고, 슬라이더로 위상을 바꾸게 해줘',
    '포물선 위의 점을 움직이며 접선과 기울기를 보여줘',
    '두 공간 벡터의 외적을 3차원으로 보여줘',
  ],
}

const CHAT_OPEN_KEY = 'nephthys-graph-chat-open'

function storedChatOpen(): boolean {
  try {
    return localStorage.getItem(CHAT_OPEN_KEY) === '1'
  } catch {
    return false
  }
}

interface GraphComposerProps {
  /** 기존 그래프 편집 시 현재 DSL — 없으면 새 그래프 삽입 */
  initialSpec?: string
  onApply: (spec: string) => void
  onClose: () => void
}

function GraphComposer({ initialSpec, onApply, onClose }: GraphComposerProps) {
  const [groupKey, setGroupKey] = useState(GROUPS[0].key)
  const [buffer, setBuffer] = useState(initialSpec ?? '')
  const [alertOpen, setAlertOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(storedChatOpen)
  // 처음 펼칠 때 마운트(그때 연결 확인)하고, 접어도 대화와 진행 중인 요청은 유지한다
  const [chatMounted, setChatMounted] = useState(chatOpen)
  // 타이핑 중 매 키 입력마다 그래프를 다시 그리지 않도록 미리보기는 지연 값으로
  const preview = useDeferredValue(buffer.trim())
  const editing = initialSpec !== undefined
  const getSource = useCallback(() => buffer, [buffer])
  const backdrop = useBackdropClose(onClose)

  const group = GROUPS.find((g) => g.key === groupKey) ?? GROUPS[0]

  const addStmt = (item: StmtDef) => {
    setBuffer((prev) => {
      if (item.preset && PRESET_SPECS.has(prev.trim())) return item.lines.join('\n')
      const pre: string[] = []
      // 자기 일관: 참조하는 선언이 버퍼에 없으면 함께 추가
      if (item.needsFn && !/^f\s*\(\s*x\s*\)\s*=/m.test(prev)) pre.push(item.needsFn)
      if (item.needsParam && !new RegExp(`^${item.needsParam[0]}\\s*=`, 'm').test(prev))
        pre.push(item.needsParam[1])
      const added = [...pre, ...item.lines].join('\n')
      return prev ? `${prev}\n${added}` : added
    })
  }

  const toggleChat = () => {
    const next = !chatOpen
    setChatOpen(next)
    if (next) setChatMounted(true)
    try {
      localStorage.setItem(CHAT_OPEN_KEY, next ? '1' : '0')
    } catch {
      /* 저장소를 쓸 수 없으면 이번 창에서만 기억한다 */
    }
  }

  const apply = () => {
    if (!buffer.trim()) {
      setAlertOpen(true)
      return
    }
    onApply(buffer.trim())
    onClose()
  }

  // portal로 body에 렌더 — .app-content(z-index: 1) 스태킹 컨텍스트 안에 갇히면
  // z-index 40이어도 상단바(z-index: 20) 등 상위 레이어 뒤로 숨는다
  return createPortal(
    <div className="graphdlg-backdrop" {...backdrop}>
      <div
        className={chatOpen ? 'graphdlg graphdlg--chat' : 'graphdlg'}
        role="dialog"
        aria-label={editing ? '그래프 편집' : '그래프 삽입'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="graphdlg__title">
          {editing ? '그래프 편집' : '그래프 삽입'}
          <div className="graphdlg__title-actions">
            <button
              type="button"
              className={chatOpen ? 'btn graphdlg__toggle graphdlg__toggle--on' : 'btn graphdlg__toggle'}
              aria-expanded={chatOpen}
              onClick={toggleChat}
            >
              AI 채팅
            </button>
            <button type="button" className="graphdlg__close" onClick={onClose} aria-label="닫기">
              ✕
            </button>
          </div>
        </div>
        <div className="graphdlg__cols">
          <section className="graphdlg__col">
            <h4>분류</h4>
            {GROUPS.map((g) => (
              <button
                type="button"
                key={g.key}
                className={
                  groupKey === g.key ? 'graphdlg__item graphdlg__item--on' : 'graphdlg__item'
                }
                onClick={() => setGroupKey(g.key)}
              >
                <strong>{g.name}</strong>
                <span>{g.items.length}개 항목</span>
              </button>
            ))}
          </section>
          <section className="graphdlg__col">
            <h4>문장 팔레트 — 클릭해서 추가</h4>
            {group.items.map((item) => (
              <button
                type="button"
                key={item.key}
                className="graphdlg__item"
                onClick={() => addStmt(item)}
              >
                <strong>{item.name}</strong>
                <span>{item.desc}</span>
              </button>
            ))}
          </section>
          <section className="graphdlg__col graphdlg__col--dsl">
            <h4>DSL — 직접 편집 가능</h4>
            <textarea
              className="graphdlg__preview"
              value={buffer}
              placeholder="팔레트에서 문장을 고르거나 직접 입력하세요"
              onChange={(e) => setBuffer(e.target.value)}
              spellCheck={false}
            />
            {buffer && (
              <button type="button" className="btn graphdlg__clear" onClick={() => setBuffer('')}>
                비우기
              </button>
            )}
            <div className="graphdlg__live">
              {preview ? (
                <FunctionGraph spec={preview} />
              ) : (
                <p className="graphdlg__live-empty">문장을 추가하면 여기에 그래프가 그려집니다.</p>
              )}
            </div>
          </section>
          {chatMounted && (
            <AgentChat
              hidden={!chatOpen}
              labels={CHAT_LABELS}
              getSource={getSource}
              onSource={setBuffer}
              ask={askGraphAgent}
            />
          )}
        </div>
        <div className="graphdlg__footer">
          <button type="button" className="btn" onClick={onClose}>
            취소
          </button>
          <button type="button" className="btn btn--primary" onClick={apply}>
            {editing ? '변경 적용' : '삽입'}
          </button>
        </div>
        {alertOpen && (
          <div className="graphdlg__alert-backdrop">
            <div className="graphdlg__alert" role="alertdialog">
              <p>삽입할 문장을 먼저 추가해 주세요.</p>
              <button type="button" className="btn" onClick={() => setAlertOpen(false)}>
                확인
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

export default GraphComposer
