import { useDeferredValue, useState } from 'react'
import { createPortal } from 'react-dom'
import DsViz from '../post/dsviz/DsViz'

/**
 * 자료구조 시각화 삽입·편집 창 — |분류|연산 팔레트|DSL 편집 + 실시간 미리보기| 3열.
 * 그래프 작성 창(GraphComposer)과 같은 구조·스타일(graphdlg)을 쓴다.
 *
 * 자기 일관 원칙: 연산 하나만 골라도 재생 가능한 스펙이 되도록, 버퍼에 자료구조 선언이
 * 없으면 그 연산이 속한 구조의 기본 선언을 함께 넣는다. 프리셋은 버퍼 전체를 바꾼다
 * (선언은 하나뿐이므로).
 *
 * ⚠ 팔레트는 문법(src/lib/dsviz/parse.ts)과 별도 소유다 — 연산·지시문을 추가하면 여기와
 * 문법 가이드(DsVizGuide)도 함께 갱신할 것.
 */

interface Item {
  key: string
  name: string
  desc: string
  line: string
}

interface Group {
  key: string
  name: string
  /** 이 분류의 연산이 요구하는 선언 (버퍼에 선언이 없을 때 자동 동반) */
  decl?: string
  items: Item[]
  /** 프리셋 분류 — 항목이 버퍼 전체를 대체 */
  preset?: boolean
}

const ARRAY_DECL = 'array arr = [3, 1, 4, 1, 5] capacity 8'
const STACK_DECL = 'stack s = [1, 2] capacity 6'
const QUEUE_DECL = 'queue q = [1, 2] capacity 6'

const GROUPS: Group[] = [
  {
    key: 'array',
    name: '배열',
    decl: ARRAY_DECL,
    items: [
      { key: 'decl', name: '배열 선언', desc: '이름 = [초기값] capacity 용량(최대 12)', line: ARRAY_DECL },
      { key: 'get', name: '조회 get', desc: 'get 인덱스 — 칸을 바로 찾아 출력 (O(1))', line: 'get 0' },
      { key: 'set', name: '수정 set', desc: 'set 인덱스 값 — 칸의 값을 바꿈', line: 'set 2 9' },
      { key: 'insert', name: '삽입 insert', desc: 'insert 인덱스 값 — 뒤 원소를 밀고 끼워 넣기 (O(n))', line: 'insert 1 7' },
      { key: 'delete', name: '삭제 delete', desc: 'delete 인덱스 — 뒤 원소를 당겨 지우기 (O(n))', line: 'delete 2' },
      { key: 'append', name: '추가 append', desc: 'append 값 — 맨 뒤에 붙이기 (O(1))', line: 'append 6' },
      { key: 'search', name: '탐색 search', desc: 'search 값 — 앞에서부터 비교 (선형 탐색)', line: 'search 4' },
    ],
  },
  {
    key: 'stack',
    name: '스택',
    decl: STACK_DECL,
    items: [
      { key: 'decl', name: '스택 선언', desc: '아래(0번)부터 쌓인 초기값', line: STACK_DECL },
      { key: 'push', name: 'push', desc: 'push 값 — 맨 위에 쌓기', line: 'push 3' },
      { key: 'pop', name: 'pop', desc: '맨 위를 꺼내 출력 (후입선출)', line: 'pop' },
      { key: 'peek', name: 'peek', desc: '맨 위를 꺼내지 않고 확인', line: 'peek' },
    ],
  },
  {
    key: 'queue',
    name: '원형 큐',
    decl: QUEUE_DECL,
    items: [
      { key: 'decl', name: '큐 선언', desc: '앞(front)부터 들어 있는 초기값', line: QUEUE_DECL },
      { key: 'enqueue', name: 'enqueue', desc: 'enqueue 값 — rear에 넣기', line: 'enqueue 3' },
      { key: 'dequeue', name: 'dequeue', desc: 'front에서 꺼내 출력 (선입선출)', line: 'dequeue' },
      { key: 'peek', name: 'peek', desc: 'front를 꺼내지 않고 확인', line: 'peek' },
    ],
  },
  {
    key: 'option',
    name: '설정',
    items: [
      { key: 'cpp', name: 'C++ 코드', desc: 'lang cpp (기본)', line: 'lang cpp' },
      { key: 'python', name: 'Python 코드', desc: 'lang python', line: 'lang python' },
      { key: 'title', name: '제목', desc: 'title 텍스트 — 블록 머리말', line: 'title 배열의 삽입과 삭제' },
    ],
  },
  {
    key: 'preset',
    name: '프리셋',
    preset: true,
    items: [
      {
        key: 'p-array',
        name: '배열 기본 연산',
        desc: '조회·수정·삽입·삭제·추가·탐색 한 번에',
        line: ['title 배열의 기본 연산', ARRAY_DECL, 'get 0', 'set 3 7', 'insert 1 9', 'delete 2', 'append 6', 'search 7'].join('\n'),
      },
      {
        key: 'p-shift',
        name: '삽입·삭제와 원소 이동',
        desc: '앞쪽 삽입·삭제에서 원소가 밀리고 당겨지는 과정',
        line: ['title 삽입과 삭제는 왜 O(n)인가', 'array arr = [10, 20, 30, 40] capacity 6', 'insert 0 5', 'delete 0'].join('\n'),
      },
      {
        key: 'p-full',
        name: '가득 찬 배열',
        desc: '용량을 넘는 삽입이 가드 조건에서 실패하는 경로',
        line: ['title 가득 찬 배열에 넣으면', 'array arr = [1, 2, 3] capacity 4', 'append 4', 'insert 0 9'].join('\n'),
      },
      {
        key: 'p-stack',
        name: '스택 push·pop',
        desc: '후입선출 — 넣은 순서의 반대로 나온다',
        line: ['title 스택: 후입선출(LIFO)', 'stack s = [] capacity 5', 'push 1', 'push 2', 'push 3', 'pop', 'pop', 'peek'].join('\n'),
      },
      {
        key: 'p-queue',
        name: '원형 큐 순환',
        desc: 'rear·front가 끝에서 0번으로 돌아가는 모습',
        line: ['title 원형 큐: 선입선출(FIFO)', 'queue q = [1, 2, 3] capacity 4', 'dequeue', 'dequeue', 'enqueue 4', 'enqueue 5', 'enqueue 6', 'dequeue'].join('\n'),
      },
    ],
  },
]

const DECL_RE = /^\s*(array|stack|queue)\s/m

interface DsVizComposerProps {
  /** 기존 블록 편집 시 현재 DSL — 없으면 새 블록 삽입 */
  initialSpec?: string
  onApply: (spec: string) => void
  onClose: () => void
}

function DsVizComposer({ initialSpec, onApply, onClose }: DsVizComposerProps) {
  const [groupKey, setGroupKey] = useState(GROUPS[0].key)
  const [buffer, setBuffer] = useState(initialSpec ?? '')
  const [alertOpen, setAlertOpen] = useState(false)
  const preview = useDeferredValue(buffer.trim())
  const editing = initialSpec !== undefined
  const group = GROUPS.find((g) => g.key === groupKey) ?? GROUPS[0]

  const add = (item: Item) => {
    if (group.preset) {
      setBuffer(item.line)
      return
    }
    setBuffer((prev) => {
      const lines: string[] = []
      const isDecl = item.key === 'decl'
      // 자기 일관: 연산을 골랐는데 선언이 없으면 이 분류의 기본 선언을 함께 넣는다
      if (!isDecl && group.decl && !DECL_RE.test(prev)) lines.push(group.decl)
      // 선언은 하나뿐 — 이미 있으면 교체
      if (isDecl && DECL_RE.test(prev)) return prev.replace(/^\s*(array|stack|queue)\s.*$/m, item.line)
      lines.push(item.line)
      const added = lines.join('\n')
      return prev.trim() ? `${prev.replace(/\n+$/, '')}\n${added}` : added
    })
  }

  const apply = () => {
    if (!buffer.trim()) {
      setAlertOpen(true)
      return
    }
    onApply(buffer.trim())
    onClose()
  }

  return createPortal(
    <div className="graphdlg-backdrop" onClick={onClose}>
      <div
        className="graphdlg"
        role="dialog"
        aria-label={editing ? '자료구조 시각화 편집' : '자료구조 시각화 삽입'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="graphdlg__title">
          {editing ? '자료구조 시각화 편집' : '자료구조 시각화 삽입'}
          <button type="button" className="graphdlg__close" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>
        <div className="graphdlg__cols">
          <section className="graphdlg__col">
            <h4>분류</h4>
            {GROUPS.map((g) => (
              <button
                type="button"
                key={g.key}
                className={groupKey === g.key ? 'graphdlg__item graphdlg__item--on' : 'graphdlg__item'}
                onClick={() => setGroupKey(g.key)}
              >
                <strong>{g.name}</strong>
                <span>{g.preset ? `${g.items.length}개 예제 — 버퍼를 바꿉니다` : `${g.items.length}개 항목`}</span>
              </button>
            ))}
          </section>
          <section className="graphdlg__col">
            <h4>{group.preset ? '프리셋 — 클릭하면 통째로 불러옵니다' : '연산 팔레트 — 클릭해서 추가'}</h4>
            {group.items.map((item) => (
              <button type="button" key={item.key} className="graphdlg__item" onClick={() => add(item)}>
                <strong>{item.name}</strong>
                <span>{item.desc}</span>
              </button>
            ))}
          </section>
          <section className="graphdlg__col">
            <h4>DSL — 직접 편집 가능 (한 줄에 연산 하나)</h4>
            <textarea
              className="graphdlg__preview"
              value={buffer}
              placeholder={'예)\narray arr = [3, 1, 4, 1, 5] capacity 8\nget 0\ninsert 1 7'}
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
                <DsViz spec={preview} />
              ) : (
                <p className="graphdlg__live-empty">연산을 추가하면 여기에서 바로 재생해 볼 수 있습니다.</p>
              )}
            </div>
          </section>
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
              <p>자료구조 선언과 연산을 먼저 추가해 주세요.</p>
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

export default DsVizComposer
