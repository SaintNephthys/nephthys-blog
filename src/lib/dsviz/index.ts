/**
 * 자료구조 시각화(dsviz) — 코드와 동작을 함께 보여 주는 블록의 순수 로직(DOM 비의존).
 * 게시물 HTML 원본의 <pre data-dsviz>DSL</pre>이 이 엔진을 거쳐 DsViz 컴포넌트로 재생된다.
 */
import { parseDsViz } from './parse'
import { buildProgram } from './program'
import type { DsProgram } from './types'

export { MAX_CAPACITY, OPS, parseDsViz } from './parse'
export { buildProgram } from './program'
export { highlightLine, type Token } from './highlight'
export * from './types'

/** DSL 텍스트 → 코드 목록 + 실행 단계 (오류는 DsVizError로 던진다) */
export function compileDsViz(source: string): DsProgram {
  return buildProgram(parseDsViz(source))
}
