import { DsVizError, type DsKind, type DsLang, type DsOp, type DsSpec } from './types'

/**
 * dsviz DSL 파서 — 줄 하나 = 문장 하나, `#` 주석.
 *
 *   array arr = [3, 1, 4, 1, 5] capacity 8     ← 선언(첫 문장, 필수). stack·queue도 같은 형태
 *   lang cpp | python                          ← 코드 언어 (기본 cpp)
 *   title 배열 삽입과 삭제                       ← 제목 (선택)
 *   get 2 · set 3 7 · insert 1 7 · delete 3 · append 9 · search 4     (array)
 *   push 5 · pop · peek                                                (stack)
 *   enqueue 5 · dequeue · peek                                         (queue)
 *
 * 문법은 게시물에 영속되므로 widening만 허용한다. 판별 불능은 행 번호를 짚는 오류.
 */

export const MAX_CAPACITY = 12
export const MAX_OPS = 30
const VALUE_MIN = -999
const VALUE_MAX = 999

/** 구조별 연산 → 인자 이름 (인자 개수 검증·안내용) */
export const OPS: Record<DsKind, Record<string, string[]>> = {
  array: {
    get: ['인덱스'],
    set: ['인덱스', '값'],
    insert: ['인덱스', '값'],
    delete: ['인덱스'],
    append: ['값'],
    search: ['값'],
  },
  stack: { push: ['값'], pop: [], peek: [] },
  queue: { enqueue: ['값'], dequeue: [], peek: [] },
}

/** 연산 별칭 → 정규 이름 */
const ALIASES: Record<string, string> = { remove: 'delete', access: 'get', update: 'set', find: 'search' }

const KEYWORDS = new Set([
  'int', 'bool', 'return', 'if', 'for', 'while', 'const', 'void', 'true', 'false', 'def', 'global',
  'in', 'range', 'not', 'and', 'or', 'None', 'True', 'False', 'n', 'i', 'idx', 'val', 'top', 'front',
  'rear', 'cnt', 'CAP', 'main', 'print', 'cout',
])

function parseInt32(raw: string, line: number, what: string): number {
  if (!/^-?\d+$/.test(raw)) throw new DsVizError(line, `${what}은(는) 정수여야 합니다: "${raw}"`)
  const v = Number(raw)
  if (v < VALUE_MIN || v > VALUE_MAX)
    throw new DsVizError(line, `${what}은(는) ${VALUE_MIN}~${VALUE_MAX} 범위여야 합니다: ${v}`)
  return v
}

const DECL_RE = /^(array|stack|queue)\s+([A-Za-z_]\w*)\s*(?:=\s*\[([^\]]*)\])?\s*(?:capacity\s+(\S+))?\s*$/

export function parseDsViz(source: string): DsSpec {
  let spec: DsSpec | null = null
  let lang: DsLang = 'cpp'
  let title = ''
  const ops: DsOp[] = []

  const lines = source.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1
    const text = lines[i].replace(/#.*$/, '').trim()
    if (!text) continue

    const decl = DECL_RE.exec(text)
    if (decl) {
      if (spec) throw new DsVizError(lineNo, '자료구조 선언은 한 번만 할 수 있습니다.')
      const [, kind, name, list, cap] = decl
      if (KEYWORDS.has(name))
        throw new DsVizError(lineNo, `"${name}"은(는) 코드에서 쓰는 예약 이름이라 변수 이름으로 쓸 수 없습니다.`)
      const values = (list ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => parseInt32(s, lineNo, '초기값'))
      const capacity = cap !== undefined ? parseInt32(cap, lineNo, 'capacity') : Math.max(values.length + 3, 6)
      if (capacity < 1 || capacity > MAX_CAPACITY)
        throw new DsVizError(lineNo, `capacity는 1~${MAX_CAPACITY} 범위여야 합니다.`)
      if (values.length > capacity)
        throw new DsVizError(lineNo, `초기값 ${values.length}개가 capacity ${capacity}보다 많습니다.`)
      spec = { kind: kind as DsKind, name, values, capacity, lang, title, ops }
      continue
    }

    const [word, ...rest] = text.split(/\s+/)
    if (word === 'lang') {
      if (rest[0] !== 'cpp' && rest[0] !== 'python')
        throw new DsVizError(lineNo, 'lang은 cpp 또는 python입니다.')
      lang = rest[0]
      continue
    }
    if (word === 'title') {
      title = rest.join(' ')
      continue
    }

    if (!spec)
      throw new DsVizError(lineNo, '먼저 자료구조를 선언하세요 — 예: array arr = [3, 1, 4] capacity 8')
    const current = spec
    const name = ALIASES[word] ?? word
    const table = OPS[current.kind]
    if (!(name in table)) {
      const known = Object.keys(table).join(', ')
      throw new DsVizError(lineNo, `${current.kind}에 없는 연산입니다: "${word}" (가능: ${known})`)
    }
    // set 3 = 7 표기도 허용
    const args = rest.filter((t) => t !== '=')
    const want = table[name]
    if (args.length !== want.length) {
      const usage = [name, ...want.map((a) => `<${a}>`)].join(' ')
      throw new DsVizError(lineNo, `인자 개수가 맞지 않습니다 — 사용법: ${usage}`)
    }
    ops.push({ name, args: args.map((a, k) => parseInt32(a, lineNo, want[k])), line: lineNo })
  }

  if (!spec) throw new DsVizError(0, '자료구조 선언이 없습니다 — 예: array arr = [3, 1, 4] capacity 8')
  if (ops.length > MAX_OPS) throw new DsVizError(0, `연산은 최대 ${MAX_OPS}개까지입니다.`)
  return { ...spec, lang, title, ops }
}
