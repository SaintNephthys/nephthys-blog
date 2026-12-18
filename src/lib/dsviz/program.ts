import {
  DsVizError,
  type CellMark,
  type CodeLine,
  type DsLang,
  type DsOp,
  type DsProgram,
  type DsSpec,
  type Pointer,
  type Step,
} from './types'

/**
 * 코드 생성 + 실행 추적 — dsviz의 단일 원천.
 *
 * 연산마다 C++·Python 코드 템플릿을 **키가 붙은 줄**로 정의하고, 같은 연산을 JS로
 * 시뮬레이션하면서 "어느 키의 줄에서 무슨 일이 일어났는지"를 단계(Step)로 기록한다.
 * 두 언어가 한 추적을 공유하므로 코드 줄과 애니메이션이 구조적으로 어긋날 수 없다
 * (언어별로 한 줄에 합쳐진 키 — 예: C++의 `if (...) return false;` — 는 같은 줄을 가리킨다).
 */

interface TLine {
  text: string
  /** 이 줄이 대표하는 실행 지점 키들 */
  keys?: string[]
}

type Templates = Record<DsLang, (N: string) => TLine[]>

const L = (text: string, ...keys: string[]): TLine => (keys.length ? { text, keys } : { text })

// ---- 함수 템플릿 ------------------------------------------------------------------

const FN: Record<string, Templates> = {
  insert: {
    cpp: (N) => [
      L('bool insert(int idx, int val) {'),
      L('    if (n == CAP || idx < 0 || idx > n) return false;', 'guard', 'fail'),
      L('    for (int i = n; i > idx; i--)', 'loop'),
      L(`        ${N}[i] = ${N}[i - 1];`, 'shift'),
      L(`    ${N}[idx] = val;`, 'place'),
      L('    n++;', 'size'),
      L('    return true;', 'ret'),
      L('}'),
    ],
    python: (N) => [
      L('def insert(idx, val):'),
      L('    global n'),
      L('    if n == CAP or idx < 0 or idx > n:', 'guard'),
      L('        return False', 'fail'),
      L('    for i in range(n, idx, -1):', 'loop'),
      L(`        ${N}[i] = ${N}[i - 1]`, 'shift'),
      L(`    ${N}[idx] = val`, 'place'),
      L('    n += 1', 'size'),
      L('    return True', 'ret'),
    ],
  },
  delete: {
    cpp: (N) => [
      L('bool remove(int idx) {'),
      L('    if (idx < 0 || idx >= n) return false;', 'guard', 'fail'),
      L('    for (int i = idx; i < n - 1; i++)', 'loop'),
      L(`        ${N}[i] = ${N}[i + 1];`, 'shift'),
      L('    n--;', 'size'),
      L('    return true;', 'ret'),
      L('}'),
    ],
    python: (N) => [
      L('def remove(idx):'),
      L('    global n'),
      L('    if idx < 0 or idx >= n:', 'guard'),
      L('        return False', 'fail'),
      L('    for i in range(idx, n - 1):', 'loop'),
      L(`        ${N}[i] = ${N}[i + 1]`, 'shift'),
      L('    n -= 1', 'size'),
      L('    return True', 'ret'),
    ],
  },
  append: {
    cpp: (N) => [
      L('bool append(int val) {'),
      L('    if (n == CAP) return false;', 'guard', 'fail'),
      L(`    ${N}[n] = val;`, 'place'),
      L('    n++;', 'size'),
      L('    return true;', 'ret'),
      L('}'),
    ],
    python: (N) => [
      L('def append(val):'),
      L('    global n'),
      L('    if n == CAP:', 'guard'),
      L('        return False', 'fail'),
      L(`    ${N}[n] = val`, 'place'),
      L('    n += 1', 'size'),
      L('    return True', 'ret'),
    ],
  },
  search: {
    cpp: (N) => [
      L('int search(int val) {'),
      L('    for (int i = 0; i < n; i++)', 'loop'),
      L(`        if (${N}[i] == val) return i;`, 'cmp', 'found'),
      L('    return -1;', 'notfound'),
      L('}'),
    ],
    python: (N) => [
      L('def search(val):'),
      L('    for i in range(n):', 'loop'),
      L(`        if ${N}[i] == val:`, 'cmp'),
      L('            return i', 'found'),
      L('    return -1', 'notfound'),
    ],
  },
  push: {
    cpp: (N) => [
      L('bool push(int val) {'),
      L('    if (top == CAP - 1) return false;', 'guard', 'fail'),
      L('    top++;', 'move'),
      L(`    ${N}[top] = val;`, 'place'),
      L('    return true;', 'ret'),
      L('}'),
    ],
    python: (N) => [
      L('def push(val):'),
      L('    global top'),
      L('    if top == CAP - 1:', 'guard'),
      L('        return False', 'fail'),
      L('    top += 1', 'move'),
      L(`    ${N}[top] = val`, 'place'),
      L('    return True', 'ret'),
    ],
  },
  pop: {
    cpp: (N) => [
      L('int pop() {'),
      L('    if (top == -1) return -1;', 'guard', 'fail'),
      L(`    int val = ${N}[top];`, 'read'),
      L('    top--;', 'move'),
      L('    return val;', 'ret'),
      L('}'),
    ],
    python: (N) => [
      L('def pop():'),
      L('    global top'),
      L('    if top == -1:', 'guard'),
      L('        return -1', 'fail'),
      L(`    val = ${N}[top]`, 'read'),
      L('    top -= 1', 'move'),
      L('    return val', 'ret'),
    ],
  },
  'stack.peek': {
    cpp: (N) => [
      L('int peek() {'),
      L('    if (top == -1) return -1;', 'guard', 'fail'),
      L(`    return ${N}[top];`, 'ret'),
      L('}'),
    ],
    python: (N) => [
      L('def peek():'),
      L('    if top == -1:', 'guard'),
      L('        return -1', 'fail'),
      L(`    return ${N}[top]`, 'ret'),
    ],
  },
  enqueue: {
    cpp: (N) => [
      L('bool enqueue(int val) {'),
      L('    if (cnt == CAP) return false;', 'guard', 'fail'),
      L(`    ${N}[rear] = val;`, 'place'),
      L('    rear = (rear + 1) % CAP;', 'move'),
      L('    cnt++;', 'size'),
      L('    return true;', 'ret'),
      L('}'),
    ],
    python: (N) => [
      L('def enqueue(val):'),
      L('    global rear, cnt'),
      L('    if cnt == CAP:', 'guard'),
      L('        return False', 'fail'),
      L(`    ${N}[rear] = val`, 'place'),
      L('    rear = (rear + 1) % CAP', 'move'),
      L('    cnt += 1', 'size'),
      L('    return True', 'ret'),
    ],
  },
  dequeue: {
    cpp: (N) => [
      L('int dequeue() {'),
      L('    if (cnt == 0) return -1;', 'guard', 'fail'),
      L(`    int val = ${N}[front];`, 'read'),
      L('    front = (front + 1) % CAP;', 'move'),
      L('    cnt--;', 'size'),
      L('    return val;', 'ret'),
      L('}'),
    ],
    python: (N) => [
      L('def dequeue():'),
      L('    global front, cnt'),
      L('    if cnt == 0:', 'guard'),
      L('        return -1', 'fail'),
      L(`    val = ${N}[front]`, 'read'),
      L('    front = (front + 1) % CAP', 'move'),
      L('    cnt -= 1', 'size'),
      L('    return val', 'ret'),
    ],
  },
  'queue.peek': {
    cpp: (N) => [
      L('int peek() {'),
      L('    if (cnt == 0) return -1;', 'guard', 'fail'),
      L(`    return ${N}[front];`, 'ret'),
      L('}'),
    ],
    python: (N) => [
      L('def peek():'),
      L('    if cnt == 0:', 'guard'),
      L('        return -1', 'fail'),
      L(`    return ${N}[front]`, 'ret'),
    ],
  },
}

/** 연산 → 함수 템플릿 키 (get·set은 main에서 직접 접근하므로 함수가 없다) */
function fnKey(spec: DsSpec, op: string): string | null {
  if (op === 'get' || op === 'set') return null
  if (op === 'peek') return `${spec.kind}.peek`
  return op
}

/** 코드에서 함수 이름 (delete는 C++ 예약어라 remove) */
const callName = (op: string) => (op === 'delete' ? 'remove' : op)

/** 반환값을 출력하는 연산 */
const PRINTS = new Set(['get', 'search', 'pop', 'peek', 'dequeue'])

function mainLine(spec: DsSpec, op: DsOp): string {
  const N = spec.name
  const cpp = spec.lang === 'cpp'
  const print = (expr: string) => (cpp ? `cout << ${expr} << '\\n';` : `print(${expr})`)
  const end = cpp ? ';' : ''
  switch (op.name) {
    case 'get':
      return print(`${N}[${op.args[0]}]`)
    case 'set':
      return `${N}[${op.args[0]}] = ${op.args[1]}${end}`
    default: {
      const call = `${callName(op.name)}(${op.args.join(', ')})`
      return PRINTS.has(op.name) ? print(call) : `${call}${end}`
    }
  }
}

function globalLines(spec: DsSpec): TLine[] {
  const { name: N, capacity: CAP, values, lang } = spec
  const cpp = lang === 'cpp'
  const init = cpp
    ? `int ${N}[CAP] = {${values.join(', ')}};`
    : `${N} = [${[...values, ...Array(CAP - values.length).fill('None')].join(', ')}]`
  const lines: TLine[] = [L(cpp ? `const int CAP = ${CAP};` : `CAP = ${CAP}`), L(init, 'decl')]
  const len = values.length
  const c = cpp ? '//' : '#'
  if (spec.kind === 'array') lines.push(L(cpp ? `int n = ${len};  ${c} 원소 수` : `n = ${len}  ${c} 원소 수`, 'state'))
  if (spec.kind === 'stack')
    lines.push(L(cpp ? `int top = ${len - 1};  ${c} 맨 위 인덱스` : `top = ${len - 1}  ${c} 맨 위 인덱스`, 'state'))
  if (spec.kind === 'queue')
    lines.push(
      L(
        cpp
          ? `int front = 0, rear = ${len % CAP}, cnt = ${len};`
          : `front, rear, cnt = 0, ${len % CAP}, ${len}`,
        'state',
      ),
    )
  return lines
}

/** 코드 목록 조립 — 블록별 키 → 줄 번호 표도 함께 만든다 */
function assemble(spec: DsSpec) {
  const code: CodeLine[] = []
  const at = new Map<string, number>()
  const push = (block: string, l: TLine) => {
    for (const k of l.keys ?? []) at.set(`${block}:${k}`, code.length)
    code.push({ text: l.text })
  }
  const blank = () => code.push({ text: '' })
  const cpp = spec.lang === 'cpp'

  if (cpp) {
    push('head', L('#include <iostream>'))
    push('head', L('using namespace std;'))
    blank()
  }
  globalLines(spec).forEach((l) => push('global', l))

  const used: string[] = []
  for (const op of spec.ops) {
    const key = fnKey(spec, op.name)
    if (key && !used.includes(key)) used.push(key)
  }
  for (const key of used) {
    blank()
    FN[key][spec.lang](spec.name).forEach((l) => push(key, l))
  }

  blank()
  if (cpp) push('main', L('int main() {'))
  else push('main', L('# 실행'))
  const indent = cpp ? '    ' : ''
  spec.ops.forEach((op, i) => push('main', L(indent + mainLine(spec, op), `op${i}`)))
  if (cpp) {
    push('main', L('    return 0;', 'end'))
    push('main', L('}'))
  }
  return { code, at }
}

// ---- 실행 추적 ------------------------------------------------------------------

class Tracer {
  readonly steps: Step[] = []
  cells: (number | null)[]
  /** 전역 상태 — array: n / stack: top / queue: front·rear·cnt */
  g: Record<string, number>
  locals: [string, number][] = []
  output: string[] = []
  caller: number | null = null
  private readonly spec: DsSpec
  private readonly at: Map<string, number>

  constructor(spec: DsSpec, at: Map<string, number>) {
    this.spec = spec
    this.at = at
    const { capacity, values, kind } = spec
    this.cells = [...values, ...Array<null>(capacity - values.length).fill(null)]
    const len = values.length
    this.g =
      kind === 'array' ? { n: len } : kind === 'stack' ? { top: len - 1 } : { front: 0, rear: len % capacity, cnt: len }
  }

  line(block: string, key: string): number {
    const i = this.at.get(`${block}:${key}`)
    if (i === undefined) throw new Error(`dsviz 템플릿 누락: ${block}:${key}`)
    return i
  }

  local(name: string): number | undefined {
    return this.locals.find(([k]) => k === name)?.[1]
  }

  setLocal(name: string, v: number) {
    const hit = this.locals.find(([k]) => k === name)
    if (hit) hit[1] = v
    else this.locals.push([name, v])
  }

  private active(): boolean[] {
    const { capacity } = this.spec
    const a = Array<boolean>(capacity).fill(false)
    if (this.spec.kind === 'array') for (let k = 0; k < this.g.n; k++) a[k] = true
    else if (this.spec.kind === 'stack') for (let k = 0; k <= this.g.top; k++) a[k] = true
    else for (let k = 0; k < this.g.cnt; k++) a[(this.g.front + k) % capacity] = true
    return a
  }

  private pointers(): Pointer[] {
    const cap = this.spec.capacity
    const out: Pointer[] = []
    const add = (label: string, v: number | undefined) => {
      if (v !== undefined && v >= 0 && v < cap) out.push({ label, index: v })
    }
    if (this.spec.kind === 'array') {
      add('idx', this.local('idx'))
      add('i', this.local('i'))
    } else if (this.spec.kind === 'stack') {
      add('top', this.g.top)
    } else {
      add('front', this.g.front)
      add('rear', this.g.rear)
    }
    return out
  }

  emit(
    line: number,
    desc: string,
    o: { marks?: Partial<Record<number, CellMark>>; move?: Step['move']; tone?: Step['tone'] } = {},
  ) {
    this.steps.push({
      line,
      caller: this.caller,
      desc,
      tone: o.tone,
      cells: [...this.cells],
      active: this.active(),
      pointers: this.pointers(),
      vars: [
        ...Object.entries(this.g).map(([k, v]): [string, string] => [k, String(v)]),
        ...this.locals.map(([k, v]): [string, string] => [k, String(v)]),
      ],
      marks: o.marks ?? {},
      move: o.move,
      output: [...this.output],
    })
  }

  /** 함수 진입 — main 호출 줄 단계 + 지역 변수(매개변수) 설정 */
  enter(mainLine: number, desc: string, params: [string, number][], marks?: Step['marks']) {
    this.caller = null
    this.locals = []
    params.forEach(([k, v]) => this.setLocal(k, v))
    this.emit(mainLine, desc, { marks })
    this.caller = mainLine
  }

  /** 함수 종료 — 지역 변수를 비우고 main으로 복귀 */
  leave() {
    this.caller = null
    this.locals = []
  }
}

const v = (x: number | null) => (x === null ? '빈 칸' : String(x))

function traceOp(t: Tracer, spec: DsSpec, op: DsOp, index: number) {
  const N = spec.name
  const CAP = spec.capacity
  const main = t.line('main', `op${index}`)
  const fn = fnKey(spec, op.name) ?? ''
  const at = (key: string) => t.line(fn, key)
  const [a0, a1] = op.args

  /** 가드 실패 경로 — 조건 줄 → (언어에 따라 같은 줄인) 반환 줄 */
  const fail = (cond: string, ret: string) => {
    t.emit(at('guard'), `조건 검사: ${cond} → 참`, { tone: 'fail' })
    if (at('fail') !== at('guard')) t.emit(at('fail'), `${ret} 반환 — 연산을 수행하지 않습니다`, { tone: 'fail' })
    else t.steps[t.steps.length - 1].desc += ` → ${ret} 반환, 연산을 수행하지 않습니다`
    t.leave()
  }
  const printResult = (r: number, what: string) => {
    t.output.push(String(r))
    t.emit(main, `${what} 결과 ${r}을(를) 출력합니다`)
  }

  switch (op.name) {
    case 'get': {
      const n = t.g.n
      if (a0 < 0 || a0 >= n)
        throw new DsVizError(op.line, `${N}[${a0}]은(는) 유효 범위(0~${n - 1}) 밖이라 접근할 수 없습니다.`)
      t.leave()
      t.output.push(String(t.cells[a0]))
      t.emit(main, `${N}[${a0}]에 접근 — 인덱스로 칸을 바로 찾아(O(1)) 값 ${v(t.cells[a0])}을(를) 출력합니다`, {
        marks: { [a0]: 'select' },
      })
      return
    }
    case 'set': {
      const n = t.g.n
      if (a0 < 0 || a0 >= n)
        throw new DsVizError(op.line, `${N}[${a0}]은(는) 유효 범위(0~${n - 1}) 밖이라 쓸 수 없습니다.`)
      t.leave()
      const old = t.cells[a0]
      t.cells[a0] = a1
      t.emit(main, `${N}[${a0}]의 값을 ${v(old)} → ${a1}(으)로 바꿉니다 (O(1))`, { marks: { [a0]: 'write' } })
      return
    }
    case 'insert': {
      const [idx, val] = [a0, a1]
      t.enter(main, `insert(${idx}, ${val}) 호출 — ${idx}번 자리에 ${val}을(를) 끼워 넣습니다`, [
        ['idx', idx],
        ['val', val],
      ])
      const n = t.g.n
      if (n === CAP) return fail(`n(${n}) == CAP(${CAP}), 배열이 가득 참`, 'false')
      if (idx < 0 || idx > n) return fail(`idx(${idx})가 0~n(${n}) 범위 밖`, 'false')
      t.emit(at('guard'), `조건 검사: 공간이 남아 있고 0 ≤ idx(${idx}) ≤ n(${n}) → 통과`)
      for (let i = n; i > idx; i--) {
        t.setLocal('i', i)
        t.emit(at('loop'), `i = ${i}: i > idx(${idx}) 참 → 반복 (뒤에서부터 한 칸씩 밀기)`, {
          marks: { [i]: 'compare' },
        })
        const moved = t.cells[i - 1] as number
        t.cells[i] = moved
        t.emit(at('shift'), `${N}[${i}] = ${N}[${i - 1}] — 값 ${moved}을(를) 오른쪽으로 한 칸 이동`, {
          marks: { [i - 1]: 'read', [i]: 'write' },
          move: { from: i - 1, to: i, value: moved },
        })
      }
      t.setLocal('i', idx)
      t.emit(at('loop'), `i = ${idx}: i > idx 거짓 → 반복 종료 (${idx}번 자리가 비었습니다)`, {
        marks: { [idx]: 'select' },
      })
      t.cells[idx] = val
      t.emit(at('place'), `${N}[${idx}] = ${val} — 비운 자리에 새 값을 씁니다`, { marks: { [idx]: 'write' } })
      t.g.n = n + 1
      t.emit(at('size'), `원소 수 n: ${n} → ${n + 1}`)
      t.emit(at('ret'), `true 반환 — 삽입 완료 (원소 ${n - idx}개 이동: O(n))`, { tone: 'done' })
      return t.leave()
    }
    case 'delete': {
      const idx = a0
      const n = t.g.n
      t.enter(
        main,
        `remove(${idx}) 호출 — ${idx}번 원소를 지웁니다`,
        [['idx', idx]],
        idx >= 0 && idx < n ? { [idx]: 'remove' } : undefined,
      )
      if (idx < 0 || idx >= n) return fail(`idx(${idx})가 0~n-1(${n - 1}) 범위 밖`, 'false')
      t.emit(at('guard'), `조건 검사: 0 ≤ idx(${idx}) < n(${n}) → 통과`, { marks: { [idx]: 'remove' } })
      for (let i = idx; i < n - 1; i++) {
        t.setLocal('i', i)
        t.emit(at('loop'), `i = ${i}: i < n - 1(${n - 1}) 참 → 반복 (뒤 원소를 앞으로 당기기)`, {
          marks: { [i]: 'compare' },
        })
        const moved = t.cells[i + 1] as number
        t.cells[i] = moved
        t.emit(at('shift'), `${N}[${i}] = ${N}[${i + 1}] — 값 ${moved}을(를) 왼쪽으로 한 칸 이동`, {
          marks: { [i + 1]: 'read', [i]: 'write' },
          move: { from: i + 1, to: i, value: moved },
        })
      }
      t.setLocal('i', n - 1)
      t.emit(at('loop'), `i = ${n - 1}: i < n - 1 거짓 → 반복 종료`)
      t.g.n = n - 1
      t.emit(at('size'), `원소 수 n: ${n} → ${n - 1} — 마지막 칸은 이제 유효 범위 밖입니다`, {
        marks: { [n - 1]: 'remove' },
      })
      t.emit(at('ret'), `true 반환 — 삭제 완료 (원소 ${n - 1 - idx}개 이동: O(n))`, { tone: 'done' })
      return t.leave()
    }
    case 'append': {
      const val = a0
      t.enter(main, `append(${val}) 호출 — 맨 뒤에 ${val}을(를) 추가합니다`, [['val', val]])
      const n = t.g.n
      if (n === CAP) return fail(`n(${n}) == CAP(${CAP}), 배열이 가득 참`, 'false')
      t.emit(at('guard'), `조건 검사: n(${n}) < CAP(${CAP}) → 통과`, { marks: { [n]: 'select' } })
      t.cells[n] = val
      t.emit(at('place'), `${N}[${n}] = ${val} — 맨 뒤 빈 칸에 씁니다 (이동 없음: O(1))`, { marks: { [n]: 'write' } })
      t.g.n = n + 1
      t.emit(at('size'), `원소 수 n: ${n} → ${n + 1}`)
      t.emit(at('ret'), 'true 반환 — 추가 완료', { tone: 'done' })
      return t.leave()
    }
    case 'search': {
      const val = a0
      t.enter(main, `search(${val}) 호출 — 앞에서부터 ${val}을(를) 찾습니다 (선형 탐색)`, [['val', val]])
      const n = t.g.n
      let found = -1
      for (let i = 0; i < n; i++) {
        t.setLocal('i', i)
        t.emit(at('loop'), `i = ${i}: i < n(${n}) 참 → 반복`)
        if (t.cells[i] === val) {
          found = i
          if (at('found') === at('cmp')) {
            t.emit(at('cmp'), `${N}[${i}](${v(t.cells[i])}) == ${val} → 같음! ${i} 반환`, {
              marks: { [i]: 'found' },
              tone: 'done',
            })
          } else {
            t.emit(at('cmp'), `${N}[${i}](${v(t.cells[i])}) == ${val} → 같음`, { marks: { [i]: 'found' } })
            t.emit(at('found'), `${i} 반환 — ${i + 1}번 비교 만에 찾았습니다`, { marks: { [i]: 'found' }, tone: 'done' })
          }
          break
        }
        t.emit(at('cmp'), `${N}[${i}](${v(t.cells[i])}) == ${val} → 다름, 다음 칸으로`, { marks: { [i]: 'compare' } })
      }
      if (found === -1) {
        t.setLocal('i', n)
        t.emit(at('loop'), `i = ${n}: i < n 거짓 → 반복 종료`)
        t.emit(at('notfound'), `끝까지 없음 → -1 반환 (${n}번 비교: O(n))`, { tone: 'fail' })
      }
      t.leave()
      return printResult(found, 'search')
    }
    case 'push': {
      const val = a0
      t.enter(main, `push(${val}) 호출 — 맨 위에 ${val}을(를) 쌓습니다`, [['val', val]])
      const top = t.g.top
      if (top === CAP - 1) return fail(`top(${top}) == CAP - 1, 스택이 가득 참`, 'false')
      t.emit(at('guard'), `조건 검사: top(${top}) < CAP - 1(${CAP - 1}) → 통과`)
      t.g.top = top + 1
      t.emit(at('move'), `top: ${top} → ${top + 1} — 맨 위 위치를 한 칸 올립니다`, { marks: { [top + 1]: 'select' } })
      t.cells[top + 1] = val
      t.emit(at('place'), `${N}[${top + 1}] = ${val} — 새 맨 위에 씁니다 (O(1))`, { marks: { [top + 1]: 'write' } })
      t.emit(at('ret'), 'true 반환 — push 완료', { tone: 'done' })
      return t.leave()
    }
    case 'pop': {
      t.enter(main, 'pop() 호출 — 맨 위 원소를 꺼냅니다 (후입선출)', [])
      const top = t.g.top
      if (top === -1) {
        fail('top == -1, 스택이 비어 있음', '-1')
        return printResult(-1, 'pop')
      }
      t.emit(at('guard'), `조건 검사: top(${top}) != -1 → 통과`)
      const val = t.cells[top] as number
      t.setLocal('val', val)
      t.emit(at('read'), `val = ${N}[${top}] — 맨 위 값 ${val}을(를) 읽습니다`, { marks: { [top]: 'read' } })
      t.g.top = top - 1
      t.emit(at('move'), `top: ${top} → ${top - 1} — 꺼낸 칸은 유효 범위에서 빠집니다`, { marks: { [top]: 'remove' } })
      t.emit(at('ret'), `${val} 반환 (O(1))`, { tone: 'done' })
      t.leave()
      return printResult(val, 'pop')
    }
    case 'peek': {
      t.enter(main, `peek() 호출 — ${spec.kind === 'stack' ? '맨 위' : '맨 앞'} 원소를 꺼내지 않고 확인합니다`, [])
      const empty = spec.kind === 'stack' ? t.g.top === -1 : t.g.cnt === 0
      if (empty) {
        fail(spec.kind === 'stack' ? 'top == -1, 스택이 비어 있음' : 'cnt == 0, 큐가 비어 있음', '-1')
        return printResult(-1, 'peek')
      }
      const k = spec.kind === 'stack' ? t.g.top : t.g.front
      t.emit(at('guard'), '조건 검사: 비어 있지 않음 → 통과')
      const val = t.cells[k] as number
      t.emit(at('ret'), `${N}[${k}] = ${val} 반환 — 상태는 그대로입니다 (O(1))`, { marks: { [k]: 'select' }, tone: 'done' })
      t.leave()
      return printResult(val, 'peek')
    }
    case 'enqueue': {
      const val = a0
      t.enter(main, `enqueue(${val}) 호출 — 맨 뒤(rear)에 ${val}을(를) 넣습니다`, [['val', val]])
      const { rear, cnt } = t.g
      if (cnt === CAP) return fail(`cnt(${cnt}) == CAP(${CAP}), 큐가 가득 참`, 'false')
      t.emit(at('guard'), `조건 검사: cnt(${cnt}) < CAP(${CAP}) → 통과`, { marks: { [rear]: 'select' } })
      t.cells[rear] = val
      t.emit(at('place'), `${N}[${rear}] = ${val} — rear 칸에 씁니다`, { marks: { [rear]: 'write' } })
      const next = (rear + 1) % CAP
      t.g.rear = next
      t.emit(
        at('move'),
        `rear: ${rear} → ${next}${next < rear ? ' — 끝에 닿아 0번으로 순환합니다(원형 큐)' : ''}`,
      )
      t.g.cnt = cnt + 1
      t.emit(at('size'), `원소 수 cnt: ${cnt} → ${cnt + 1}`)
      t.emit(at('ret'), 'true 반환 — enqueue 완료 (O(1))', { tone: 'done' })
      return t.leave()
    }
    case 'dequeue': {
      t.enter(main, 'dequeue() 호출 — 맨 앞(front) 원소를 꺼냅니다 (선입선출)', [])
      const { front, cnt } = t.g
      if (cnt === 0) {
        fail('cnt == 0, 큐가 비어 있음', '-1')
        return printResult(-1, 'dequeue')
      }
      t.emit(at('guard'), `조건 검사: cnt(${cnt}) != 0 → 통과`)
      const val = t.cells[front] as number
      t.setLocal('val', val)
      t.emit(at('read'), `val = ${N}[${front}] — 맨 앞 값 ${val}을(를) 읽습니다`, { marks: { [front]: 'read' } })
      const next = (front + 1) % CAP
      t.g.front = next
      t.emit(
        at('move'),
        `front: ${front} → ${next}${next < front ? ' — 끝에 닿아 0번으로 순환합니다(원형 큐)' : ''} — 꺼낸 칸은 유효 범위에서 빠집니다`,
        { marks: { [front]: 'remove' } },
      )
      t.g.cnt = cnt - 1
      t.emit(at('size'), `원소 수 cnt: ${cnt} → ${cnt - 1}`)
      t.emit(at('ret'), `${val} 반환 (O(1))`, { tone: 'done' })
      t.leave()
      return printResult(val, 'dequeue')
    }
  }
}

const KIND_LABEL = { array: '배열', stack: '스택', queue: '큐' } as const

/** DSL 명세 → 코드 목록 + 실행 단계 */
export function buildProgram(spec: DsSpec): DsProgram {
  const { code, at } = assemble(spec)
  const t = new Tracer(spec, at)
  const len = spec.values.length
  const initMarks = Object.fromEntries(spec.values.map((_, k): [number, CellMark] => [k, 'init']))

  t.emit(
    t.line('global', 'decl'),
    `${KIND_LABEL[spec.kind]} ${spec.name} 선언 — 용량 CAP = ${spec.capacity}칸 중 ${len}칸에 초기값을 넣습니다`,
    { marks: initMarks },
  )
  const stateDesc =
    spec.kind === 'array'
      ? `n = ${len} — 지금까지 채운 원소 수 (0 ~ n-1번이 유효)`
      : spec.kind === 'stack'
        ? `top = ${len - 1} — 맨 위 원소의 인덱스${len === 0 ? ' (-1 = 비어 있음)' : ''}`
        : `front = 0, rear = ${len % spec.capacity}, cnt = ${len} — 꺼낼 위치·넣을 위치·원소 수`
  t.emit(t.line('global', 'state'), stateDesc)

  spec.ops.forEach((op, i) => traceOp(t, spec, op, i))

  t.leave()
  const end = at.get('main:end')
  t.emit(end ?? -1, '모든 연산을 실행했습니다', { tone: 'done' })
  return { spec, code, steps: t.steps }
}
