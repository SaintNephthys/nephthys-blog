/**
 * 도형 팔레트 — Light 테마(GitHub Primer 계열) 다이어그램 색 대응표.
 * 도형은 색 hex가 아니라 role 키를 저장하므로, 여기 값을 조정하면
 * 새로 내보내는 SVG에 일괄 반영된다(이미 내보낸 SVG는 hex 고정 — 게시물 안정성).
 * role 키는 문서(DrawDoc)에 영속되므로 이름·값만 바꾸고 키는 유지한다(widening만).
 * 이전 CITYRUIN(NieR 세피아) 값은 themes/cityruin/source/draw-palette.ts에 보존.
 *
 * fill은 흰 바탕 위 옅은 틴트, label은 채움 위 글자색(대비 4.5:1 이상).
 */

export interface RoleDef {
  key: RoleKey
  name: string
  stroke: string
  /** 'none'이면 윤곽선만 */
  fill: string
  /** 도형 내부 라벨 글자색 */
  label: string
}

export type RoleKey =
  | 'plain'
  | 'alert'
  | 'teal'
  | 'dark'
  | 'orange'
  | 'olive'
  | 'free'
  | 'danger'
  | 'note'

export const ROLES: RoleDef[] = [
  { key: 'plain', name: '기본(윤곽)', stroke: '#24292f', fill: 'none', label: '#1f2328' },
  { key: 'alert', name: '빨강', stroke: '#cf222e', fill: '#ffebe9', label: '#1f2328' },
  { key: 'teal', name: '청록', stroke: '#0e7c86', fill: '#d4f2f4', label: '#1f2328' },
  { key: 'dark', name: '회색', stroke: '#57606a', fill: '#eaeef2', label: '#1f2328' },
  { key: 'orange', name: '주황', stroke: '#bc4c00', fill: '#fff1e5', label: '#1f2328' },
  { key: 'olive', name: '초록', stroke: '#1a7f37', fill: '#dafbe1', label: '#1f2328' },
  { key: 'free', name: '중립(점선)', stroke: '#8c959f', fill: '#f6f8fa', label: '#57606a' },
  { key: 'danger', name: '경고(반전)', stroke: '#a40e26', fill: '#cf222e', label: '#ffffff' },
  { key: 'note', name: '패널', stroke: '#d0d7de', fill: '#f6f8fa', label: '#1f2328' },
]

const BY_KEY = new Map(ROLES.map((r) => [r.key, r]))

export function roleDef(key: RoleKey): RoleDef {
  const def = BY_KEY.get(key)
  if (!def) throw new Error(`알 수 없는 팔레트 role: ${key}`)
  return def
}

export function isRoleKey(value: unknown): value is RoleKey {
  return typeof value === 'string' && BY_KEY.has(value as RoleKey)
}

/** 내보내기 SVG의 글꼴 — 게시물 본문과 동일 계열 */
export const DRAW_FONT = "'Noto Sans KR', 'Apple SD Gothic Neo', sans-serif"

/** 코드체 라벨용 글꼴 — 테마 --font-mono와 동일 계열 */
export const DRAW_FONT_MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
