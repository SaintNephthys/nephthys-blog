import { Arrow, DARK_GRAY, Line, Path, Text, VGroup, WHITE, type Vec } from 'tokuri'

/** [[a, b], [c, d]] */
export type Matrix = readonly [readonly [number, number], readonly [number, number]]
/** 수학 좌표 1이 화면에서 차지하는 길이 */
export const UNIT = 1.2

export const apply = (m: Matrix, [x, y]: Vec): Vec => [m[0][0] * x + m[0][1] * y, m[1][0] * x + m[1][1] * y]
export const multiply = (a: Matrix, b: Matrix): Matrix => [
  [a[0][0] * b[0][0] + a[0][1] * b[1][0], a[0][0] * b[0][1] + a[0][1] * b[1][1]],
  [a[1][0] * b[0][0] + a[1][1] * b[1][0], a[1][0] * b[0][1] + a[1][1] * b[1][1]],
]
/** 수학 좌표를 화면 좌표로 바꾼다. origin은 원점을 둘 화면 위치 */
export const at = ([x, y]: Vec, origin: Vec = [0, 0]): Vec => [origin[0] + x * UNIT, origin[1] + y * UNIT]

export const vector = (v: Vec, color: string, origin: Vec = [0, 0], from: Vec = [0, 0]) =>
  Arrow({ start: at(from, origin), end: at([from[0] + v[0], from[1] + v[1]], origin), color, buff: 0 })

/** 행렬 m으로 옮긴 격자. 같은 size로 만든 격자끼리는 Transform으로 이어진다. */
export function grid(m: Matrix = [[1, 0], [0, 1]], size = 8, origin: Vec = [0, 0]) {
  const lines = []
  for (let i = -size; i <= size; i++) {
    const style = i === 0 ? { color: WHITE, strokeWidth: 3 } : { color: DARK_GRAY, strokeWidth: 2 }
    lines.push(
      Line({ start: at(apply(m, [i, -size]), origin), end: at(apply(m, [i, size]), origin), ...style }),
      Line({ start: at(apply(m, [-size, i]), origin), end: at(apply(m, [size, i]), origin), ...style }),
    )
  }
  return VGroup(...lines)
}

/** 대괄호가 있는 행렬. columns는 열마다의 색 */
export function matrix(rows: readonly (readonly (number | string)[])[], columns: readonly string[] = [], fontSize = 44) {
  const w = fontSize / 72
  const cells = rows.flatMap((row, r) => row.map((v, c) =>
    Text(String(v).replace('-', '−'), { fontSize, color: columns[c] ?? WHITE }).moveTo([(c - (row.length - 1) / 2) * w * 1.9, ((rows.length - 1) / 2 - r) * w * 1.35])))
  const h = (rows.length * w * 1.35) / 2 + 0.05, x = (rows[0]!.length * w * 1.9) / 2 + 0.05, tip = 0.16
  const bracket = (side: number) => Path({ corners: [[side * (x - tip), h], [side * x, h], [side * x, -h], [side * (x - tip), -h]], strokeWidth: 4 })
  return VGroup(bracket(-1), VGroup(...cells), bracket(1))
}
