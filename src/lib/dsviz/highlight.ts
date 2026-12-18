import type { DsLang } from './types'

/**
 * 생성 코드 전용 경량 하이라이터 — 엔진이 만드는 코드는 형태가 정해져 있어 범용 하이라이터
 * (highlight.js) 대신 토큰 몇 종으로 충분하다. 클래스는 hljs-* 이름을 써서 본문 코드 블록과
 * 같은 GitHub Light 팔레트(light.css)를 그대로 받는다.
 */

export interface Token {
  text: string
  cls?: string
}

const KEYWORDS: Record<DsLang, Set<string>> = {
  cpp: new Set(['const', 'int', 'bool', 'return', 'if', 'for', 'while', 'true', 'false', 'using', 'namespace', 'void']),
  python: new Set(['def', 'global', 'return', 'if', 'for', 'in', 'or', 'and', 'not', 'True', 'False', 'None']),
}
const BUILTINS = new Set(['cout', 'print', 'range', 'std'])

const TOKEN_RE =
  /(\/\/.*$|#(?!include).*$)|(#include\s*<[^>]*>)|('(?:\\.|[^'])*'|"(?:\\.|[^"])*")|(\b\d+\b)|([A-Za-z_]\w*)|(\s+)|([^\sA-Za-z_\d])/g

export function highlightLine(line: string, lang: DsLang): Token[] {
  const out: Token[] = []
  for (const m of line.matchAll(TOKEN_RE)) {
    const [text, comment, include, str, num, ident] = m
    if (comment) out.push({ text, cls: 'hljs-comment' })
    else if (include) out.push({ text, cls: 'hljs-meta' })
    else if (str) out.push({ text, cls: 'hljs-string' })
    else if (num) out.push({ text, cls: 'hljs-number' })
    else if (ident) {
      const next = line.slice((m.index ?? 0) + text.length).trimStart()[0]
      if (KEYWORDS[lang].has(ident)) out.push({ text, cls: 'hljs-keyword' })
      else if (BUILTINS.has(ident)) out.push({ text, cls: 'hljs-built_in' })
      else if (next === '(') out.push({ text, cls: 'hljs-title function_' })
      else out.push({ text })
    } else out.push({ text })
  }
  return out
}
