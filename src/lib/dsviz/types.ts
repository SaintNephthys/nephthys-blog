/**
 * 자료구조 시각화(dsviz) 공용 타입.
 *
 * 흐름: DSL 텍스트 → parse(DsSpec) → trace(코드 목록 + 실행 단계) → 컴포넌트가 재생.
 * 단계(Step)는 화면 한 장의 완전한 스냅샷이라 앞·뒤 이동이 상태 재계산 없이 인덱스 이동만으로 된다.
 */

export type DsKind = 'array' | 'stack' | 'queue'
export type DsLang = 'cpp' | 'python'

export interface DsOp {
  /** 연산 이름 (get·set·insert·delete·append·search / push·pop·peek / enqueue·dequeue·peek) */
  name: string
  args: number[]
  /** DSL 원문 행 번호(1부터) — 오류 보고용 */
  line: number
}

export interface DsSpec {
  kind: DsKind
  /** 코드에 쓰이는 변수 이름 (arr, s, q …) */
  name: string
  values: number[]
  capacity: number
  lang: DsLang
  title: string
  ops: DsOp[]
}

/** 칸 강조 종류 — select: 선택(빛남) · read: 읽기 · write: 쓰기 · compare: 비교 · found: 찾음 · remove: 삭제 대상 · init: 초기화 */
export type CellMark = 'select' | 'read' | 'write' | 'compare' | 'found' | 'remove' | 'init'

export interface Pointer {
  label: string
  index: number
}

export interface Step {
  /** 코드 목록에서 현재 실행 중인 줄 (0부터) */
  line: number
  /** 함수 안을 실행 중이면 그 함수를 부른 main 줄, 아니면 null */
  caller: number | null
  /** 이 단계에서 일어난 일 (한국어 설명) */
  desc: string
  /** 실패 경로(가드 조건 성립 등) 표시 */
  tone?: 'fail' | 'done'
  cells: (number | null)[]
  /** 유효 범위 칸 (배열: < n, 스택: ≤ top, 큐: front부터 cnt개) */
  active: boolean[]
  pointers: Pointer[]
  /** 변수 표 — [이름, 값] (전역 → 지역 순) */
  vars: [string, string][]
  marks: Partial<Record<number, CellMark>>
  /** 원소 이동 애니메이션 (from 칸의 값이 to 칸으로) */
  move?: { from: number; to: number; value: number }
  /** 지금까지의 출력 */
  output: string[]
}

export interface CodeLine {
  text: string
}

export interface DsProgram {
  spec: DsSpec
  code: CodeLine[]
  steps: Step[]
}

/** DSL·실행 오류 — line은 DSL 원문 행 번호(1부터, 0이면 전체) */
export class DsVizError extends Error {
  readonly line: number
  constructor(line: number, message: string) {
    super(line > 0 ? `${line}행: ${message}` : message)
    this.line = line
  }
}
