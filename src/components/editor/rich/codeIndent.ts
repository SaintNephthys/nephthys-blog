/**
 * 코드 블록 들여쓰기 규칙 — VS Code 등 코드 에디터의 동작을 따르는 순수 함수 모음(에디터·DOM 비의존).
 * 위치는 모두 코드 텍스트 안의 오프셋이고, 결과는 텍스트 교체(CodeEdit)로 돌려준다.
 * lang은 정식 언어 이름(codeBlock.ts의 normalizeCodeLang 결과), 미지정이면 ''.
 */
export interface CodeEdit {
  from: number
  to: number
  insert: string
  /** 교체 후 캐럿 위치 */
  caret: number
}

const TAB_WIDTH = 4
const OPEN_BRACKET = /[{[(]$/
const PAIRS: Record<string, string> = { '}': '{', ']': '[', ')': '(' }

const HASH_COMMENT = new Set(['python', 'bash', 'yaml'])
const SLASH_COMMENT = new Set([
  'c', 'cpp', 'csharp', 'go', 'java', 'javascript', 'json', 'kotlin', 'rust', 'swift', 'typescript',
])
/** 작은따옴표가 문자 리터럴에만 쓰이는 언어 (Rust 수명 'a, C++ 자릿수 구분 1'000과 구별) */
const CHAR_LITERAL = new Set(['c', 'cpp', 'csharp', 'go', 'java', 'kotlin', 'rust', 'swift'])
/** 기호에 따른 증감 없이 앞줄 들여쓰기만 유지하는 언어 */
const KEEP_ONLY = new Set(['markdown', 'diff'])
const CASE_LABEL = new Set(['c', 'cpp', 'csharp', 'java', 'javascript', 'typescript'])

const VOID_TAG = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i
const OPEN_TAG = /<([A-Za-z][\w:.-]*)(?:\s[^<>]*)?>$/

const leading = (line: string) => /^[ \t]*/.exec(line)![0]

function width(ws: string): number {
  let w = 0
  for (const ch of ws) w += ch === '\t' ? TAB_WIDTH - (w % TAB_WIDTH) : 1
  return w
}

/** 문자열은 x, 주석은 공백으로 가린다(길이·줄바꿈 보존) — 그 안의 괄호를 기호로 오인하지 않도록 */
function mask(text: string, lang: string): string {
  const rules: [RegExp, string][] = []
  if (lang === 'xml') rules.push([/<!--[\s\S]*?(?:-->|$)/y, ' '])
  else {
    if (lang === 'python') rules.push([/("""|''')[\s\S]*?(?:\1|$)/y, 'x'])
    if (SLASH_COMMENT.has(lang) || lang === 'css' || lang === 'sql') rules.push([/\/\*[\s\S]*?(?:\*\/|$)/y, ' '])
    if (SLASH_COMMENT.has(lang)) rules.push([/\/\/[^\n]*/y, ' '])
    if (HASH_COMMENT.has(lang)) rules.push([/(?<![^\s;])#[^\n]*/y, ' '])
    if (lang === 'python') rules.push([/#[^\n]*/y, ' '])
    if (lang === 'sql') rules.push([/--[^\n]*/y, ' '])
    rules.push([/"(?:\\.|[^"\\\n])*"/y, 'x'])
    rules.push([CHAR_LITERAL.has(lang) ? /'(?:\\[^'\n]+|\\'|[^'\\\n])'/y : /'(?:\\.|[^'\\\n])*'/y, 'x'])
    if (lang === 'javascript' || lang === 'typescript' || lang === 'go') rules.push([/`(?:\\[\s\S]|[^`\\])*(?:`|$)/y, 'x'])
  }
  let out = ''
  let i = 0
  scan: while (i < text.length) {
    for (const [re, fill] of rules) {
      re.lastIndex = i
      const m = re.exec(text)
      if (!m || m[0] === '') continue
      out += m[0].replace(/[^\n]/g, fill)
      i += m[0].length
      continue scan
    }
    out += text[i]
    i += 1
  }
  return out
}

/** 들여쓰기 한 단계 — 이미 쓰인 방식(탭·2칸·4칸)을 따르고, 없으면 4칸(YAML은 2칸) */
export function indentUnit(text: string, lang: string): string {
  let min = Infinity
  for (const line of text.split('\n')) {
    if (!line.trim()) continue
    const ws = leading(line)
    if (ws.startsWith('\t')) return '\t'
    if (ws.length >= 2) min = Math.min(min, ws.length)
  }
  if (min === 2 || min === 4) return ' '.repeat(min)
  return lang === 'yaml' ? '  ' : ' '.repeat(TAB_WIDTH)
}

/** 들여쓰기 끝에서 한 단계를 지울 때 없앨 글자 수 — 공백은 이전 탭 위치까지, 탭 문자는 하나 */
function stepBack(ws: string, unit: string): number {
  if (ws === '') return 0
  if (ws.endsWith('\t')) return 1
  const size = width(unit)
  const spaces = / *$/.exec(ws)![0].length
  return Math.min(spaces, width(ws) % size || size)
}

const outdent = (ws: string, unit: string) => ws.slice(0, ws.length - stepBack(ws, unit))

/** 이 줄(캐럿 앞까지, 가림 처리됨) 다음 줄을 한 단계 들여써야 하는가 */
function opensBlock(line: string, lang: string): boolean {
  const code = line.trim()
  if (KEEP_ONLY.has(lang)) return false
  if (lang === 'xml') {
    const tag = OPEN_TAG.exec(code)
    return tag !== null && !tag[0].endsWith('/>') && !VOID_TAG.test(tag[1])
  }
  if (OPEN_BRACKET.test(code)) return true
  if (lang === 'python')
    return /^(?:(?:async|def|class|for|if|elif|else|while|try|with|finally|except|match|case)\b|\)).*:$/.test(code)
  if (lang === 'yaml') return /(?:^|\S)(?::|:\s+[|>][+-]?\d?)$/.test(code)
  if (lang === 'bash') return /(?:^|[\s;])(?:then|do|else)$|^case\b.*\bin$/.test(code)
  if (CASE_LABEL.has(lang) && /^(?:case\b.*|default\s*):$/.test(code)) return true
  return lang === 'cpp' && /^(?:public|private|protected)\s*:$/.test(code)
}

/** 짝이 되는 앞줄에 맞춰 내어쓰는 줄: [이 줄의 형태, 짝이 되는 줄의 형태] */
function closerRules(lang: string): [RegExp, RegExp][] {
  if (lang === 'python')
    return [
      [/^else\s*:$/, /^(?:if|elif|for|async for|while|try|except)\b/],
      [/^elif\b.*:$/, /^(?:if|elif)\b/],
      [/^except\b.*:$/, /^(?:try|except)\b/],
      [/^finally\s*:$/, /^(?:try|except|else)\b/],
    ]
  if (lang === 'bash')
    return [
      [/^fi\b/, /^(?:if|elif|else)\b/],
      [/^(?:else|elif)\b/, /^(?:if|elif)\b/],
      [/^done\b/, /^(?:for|while|until|do)\b/],
      [/^esac\b/, /^case\b/],
    ]
  const rules: [RegExp, RegExp][] = []
  if (CASE_LABEL.has(lang)) rules.push([/^(?:case\b.*|default\s*):$/, /^(?:case\b|default\s*:)/])
  if (lang === 'cpp') rules.push([/^(?:public|private|protected)\s*:$/, /^(?:public|private|protected)\s*:/])
  return rules
}

/** 줄을 짝이 되는 앞줄에 맞춘 들여쓰기 — 바꿀 필요가 없으면 null */
function closerIndent(above: string[], line: string, lang: string): string | null {
  const code = line.trim()
  let opener: RegExp | undefined
  if (lang === 'xml') {
    const tag = /^<\/([A-Za-z][\w:.-]*)\s*>$/.exec(code)
    if (tag) opener = new RegExp(`^<${tag[1].replace(/[.]/g, '\\.')}(?=[\\s>]|$)`)
  } else opener = closerRules(lang).find(([self]) => self.test(code))?.[1]
  if (!opener) return null

  const current = width(leading(line))
  for (let i = above.length - 1; i >= 0; i -= 1) {
    if (!above[i].trim()) continue
    const ws = leading(above[i])
    if (width(ws) > current) continue
    if (opener.test(above[i].trim())) return width(ws) === current ? null : ws
    if (width(ws) < current) return null // 바깥 블록에 닿았다 — 짝이 없다
  }
  return null
}

/** Enter — 앞줄 들여쓰기 유지, 여는 기호 뒤 한 단계 증가, 괄호·태그 쌍 사이면 닫는 쪽을 아랫줄로 */
export function enterEdit(text: string, from: number, to: number, lang: string): CodeEdit {
  const unit = indentUnit(text, lang)
  const lineStart = text.lastIndexOf('\n', from - 1) + 1
  const raw = text.slice(lineStart, from)
  const masked = mask(text.slice(0, from), lang).split('\n')
  const line = masked.pop()!
  const after = text.slice(to)
  let indent = leading(raw)

  // 공백뿐인 줄에서 Enter — 남은 자동 들여쓰기 공백은 지우고 다음 줄로 넘긴다
  if (raw !== '' && raw === indent && /^(?:\n|$)/.test(after)) {
    return { from: lineStart, to, insert: `\n${indent}`, caret: lineStart + 1 + indent.length }
  }

  // bash의 fi·done 등은 낱말이 끝난 시점(Enter)에 내어쓴다
  let head = raw
  let start = from
  if (lang === 'bash') {
    const aligned = closerIndent(masked, line, lang)
    if (aligned !== null) {
      head = aligned + raw.slice(indent.length)
      indent = aligned
      start = lineStart
    }
  }
  const prefix = start === lineStart ? head : ''

  if (opensBlock(line, lang)) {
    const inner = `${prefix}\n${indent}${unit}`
    const gap = /^[ \t]*/.exec(after)![0].length
    const rest = after.slice(gap)
    const last = line.trim().slice(-1)
    const paired = lang === 'xml' ? rest.startsWith('</') : rest !== '' && PAIRS[rest[0]] === last
    return {
      from: start,
      to: to + gap,
      insert: paired ? `${inner}\n${indent}` : inner,
      caret: start + inner.length,
    }
  }
  if (lang === 'python' && /^(?:return|pass|break|continue|raise)\b/.test(line.trim()) && !/[,\\]$/.test(line.trim())) {
    indent = outdent(indent, unit)
  }
  const insert = `${prefix}\n${indent}`
  return { from: start, to, insert, caret: start + insert.length }
}

/** 글자 입력 — 닫는 괄호·태그, else: 등이 완성되면 그 줄을 짝에 맞춰 내어쓴다. 해당 없으면 null */
export function typeEdit(text: string, from: number, to: number, ch: string, lang: string): CodeEdit | null {
  if (!/^[}\]):>]$/.test(ch) || KEEP_ONLY.has(lang)) return null
  const lineStart = text.lastIndexOf('\n', from - 1) + 1
  const raw = text.slice(lineStart, from)
  const ws = leading(raw)
  let target: string | null = null

  if (ch in PAIRS) {
    if (raw !== ws || ws === '') return null
    const masked = mask(text.slice(0, from), lang)
    let depth = 0
    for (let i = masked.length - 1; i >= 0 && target === null; i -= 1) {
      if (masked[i] === ch) depth += 1
      else if (masked[i] === PAIRS[ch] && depth-- === 0) {
        target = leading(text.slice(text.lastIndexOf('\n', i - 1) + 1, i))
      }
    }
  } else if (ch === ':' ? lang !== 'bash' && lang !== 'xml' : lang === 'xml') {
    const lines = mask(text.slice(0, from) + ch, lang).split('\n')
    const line = lines.pop()!
    target = closerIndent(lines, line, lang)
  }
  if (target === null || target === ws) return null
  const insert = target + raw.slice(ws.length) + ch
  return { from: lineStart, to, insert, caret: lineStart + insert.length }
}

/** Backspace — 캐럿 앞이 들여쓰기뿐이면 한 단계를 통째로 지운다. 해당 없으면 null(기본 동작) */
export function backspaceEdit(text: string, pos: number, lang: string): CodeEdit | null {
  const raw = text.slice(text.lastIndexOf('\n', pos - 1) + 1, pos)
  if (raw === '' || raw !== leading(raw)) return null
  const from = pos - stepBack(raw, indentUnit(text, lang))
  return { from, to: pos, insert: '', caret: from }
}

/** Tab(선택 없음) — 다음 탭 위치까지 채운다 */
export function tabEdit(text: string, pos: number, lang: string): CodeEdit {
  const unit = indentUnit(text, lang)
  const col = width(text.slice(text.lastIndexOf('\n', pos - 1) + 1, pos))
  const insert = unit === '\t' ? unit : ' '.repeat(unit.length - (col % unit.length))
  return { from: pos, to: pos, insert, caret: pos + insert.length }
}

/** 선택이 걸친 줄 전체를 한 단계 들여쓰기/내어쓰기 — 줄별 교체 목록(앞에서부터) */
export function shiftLines(
  text: string,
  from: number,
  to: number,
  lang: string,
  dir: 'in' | 'out',
): { from: number; to: number; insert: string }[] {
  const unit = indentUnit(text, lang)
  // 다음 줄 맨 앞에서 끝난 선택은 그 줄을 포함하지 않는다
  const end = to > from && text[to - 1] === '\n' ? to - 1 : to
  const edits: { from: number; to: number; insert: string }[] = []
  let start = text.lastIndexOf('\n', from - 1) + 1
  while (start <= end) {
    const nl = text.indexOf('\n', start)
    const stop = nl < 0 ? text.length : nl
    const line = text.slice(start, stop)
    if (dir === 'in') {
      if (line.trim()) edits.push({ from: start, to: start, insert: unit })
    } else {
      const ws = leading(line)
      const n = stepBack(ws, unit)
      if (n > 0) edits.push({ from: start + ws.length - n, to: start + ws.length, insert: '' })
    }
    start = stop + 1
  }
  return edits
}

/** 코드 끝에 빈 줄이 두 번 이어졌으면 그 시작 위치(Enter 세 번으로 블록을 빠져나갈 때 지울 곳), 아니면 -1 */
export function exitPoint(text: string, pos: number): number {
  return pos === text.length ? text.search(/\n[ \t]*\n[ \t]*$/) : -1
}
