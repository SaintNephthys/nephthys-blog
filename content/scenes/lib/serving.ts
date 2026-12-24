import { add, BLACK, BLUE, Circle, DARK_GRAY, Dot, GRAY, GREEN, Line, Path, random, Rectangle, Square, Text, VGroup, WHITE, YELLOW, type Vec } from 'tokuri'

interface BoxOptions { at?: Vec; w: number; h: number; color?: string; fill?: number }

/** 가운데에 글자가 있는 상자 */
export function card(text: string, { at = [0, 0], w, h, color = WHITE, fill = 0.22, size = 44, weight = 400 }: BoxOptions & { size?: number; weight?: number }) {
  return VGroup(Rectangle({ width: w, height: h, color, fillOpacity: fill, strokeWidth: 4 }), Text(text, { fontSize: size, weight, textAlign: 'center' })).moveTo(at)
}

/** 제목이 왼쪽 위에 적힌 틀 */
export function frame(title: string, { at = [0, 0], w, h, color = GRAY, fill = 0.08, size = 42 }: BoxOptions & { size?: number }) {
  const words = Text(title, { fontSize: size, color })
  words.moveTo([at[0] - w / 2 + 0.25 + words.getWidth() / 2, at[1] + h / 2 - 0.45])
  return VGroup(Rectangle({ width: w, height: h, color, fillOpacity: fill, strokeWidth: 4 }).moveTo(at), words)
}

/** 같은 크기의 칸을 왼쪽 위부터 줄지어 놓는다 */
export function cells(n: number, { at = [0, 0], w, h, gap = 0.06, perRow = n, color = GREEN, fill = 0.7, stroke = 0 }: BoxOptions & { gap?: number; perRow?: number; stroke?: number }) {
  const rows = Math.ceil(n / perRow), left = at[0] - ((perRow - 1) * (w + gap)) / 2, top = at[1] + ((rows - 1) * (h + gap)) / 2
  return VGroup(...Array.from({ length: n }, (_, i) => Rectangle({ width: w, height: h, color, fillOpacity: fill, strokeWidth: stroke }).moveTo([left + (i % perRow) * (w + gap), top - Math.floor(i / perRow) * (h + gap)])))
}

/** 숫자 묶음을 나타내는 칸. 진하기는 예시이며 seed가 같으면 늘 같다 */
export function numbers(rows: number, cols: number, seed: number, options: BoxOptions & { gap?: number }) {
  const next = random(seed), group = cells(rows * cols, { ...options, perRow: cols })
  for (const cell of group.children) cell.setFill({ opacity: 0.3 + next() * 0.65 })
  return group
}

/** GPU 칩 */
export function chip(at: Vec, size = 2, color: string = BLUE) {
  const h = size / 2, pins = [-0.6, -0.2, 0.2, 0.6].flatMap((k) => ([[[k * h, h], [k * h, h * 1.25]], [[k * h, -h], [k * h, -h * 1.25]], [[h, k * h], [h * 1.25, k * h]], [[-h, k * h], [-h * 1.25, k * h]]] as [Vec, Vec][]).map(([a, b]) => Line({ start: add(at, a), end: add(at, b), color, strokeWidth: 6 })))
  return VGroup(...pins, Square({ sideLength: size, color, fillOpacity: 0.25, strokeWidth: 5 }).moveTo(at), Text('GPU', { fontSize: size * 26, weight: 700 }).moveTo(at))
}

/** 채팅창 */
export function chat(at: Vec, w: number, h: number) {
  const top = at[1] + h / 2, left = at[0] - w / 2
  return VGroup(
    Rectangle({ width: w, height: h, color: GRAY, fillOpacity: 0.08, strokeWidth: 4 }).moveTo(at),
    Line({ start: [left, top - 0.6], end: [left + w, top - 0.6], color: GRAY, strokeWidth: 3 }),
    ...[0, 1, 2].map((i) => Dot({ point: [left + 0.4 + i * 0.35, top - 0.3], radius: 0.1, color: GRAY })),
  )
}

/** 보내기 단추 */
export const sendButton = (at: Vec) => VGroup(Circle({ radius: 0.45, color: YELLOW, fillOpacity: 1, strokeWidth: 0 }).moveTo(at), ...([[[0, -0.22], [0, 0.22]], [[-0.17, 0.05], [0, 0.22]], [[0.17, 0.05], [0, 0.22]]] as [Vec, Vec][]).map(([a, b]) => Line({ start: add(at, a), end: add(at, b), color: BLACK, strokeWidth: 7 })))

/** 0~7번 캐시 블록. 블록 하나에 토큰 16개가 들어간다 */
export function cacheBlocks(at: Vec) {
  const center = (k: number): Vec => [at[0] + ((k % 4) - 1.5) * 1.75, at[1] + (k < 4 ? 1.1 : -1.1)]
  const box = (k: number) => Rectangle({ width: 1.55, height: 2, color: DARK_GRAY, strokeWidth: 4 }).moveTo(center(k))
  const boxes = Array.from({ length: 8 }, (_, k) => box(k))
  const names = boxes.map((_, k) => Text(String(k), { fontSize: 40, color: GRAY }).moveTo(add(center(k), [0, 0.68])))
  return { center, boxes, names, slots: (k: number, n: number, color: string) => { const all = cells(16, { at: add(center(k), [0, -0.27]), w: 0.29, h: 0.26, perRow: 4, color, fill: 0.85 }); return VGroup(...all.children.slice(0, n)) } }
}

/** 토큰 앞의 공백을 나타내는 ␣ 모양 */
export const blank = ([x, y]: Vec, w = 0.32, color: string = GRAY) => Path({ corners: [[x - w / 2, y + 0.14], [x - w / 2, y - 0.06], [x + w / 2, y - 0.06], [x + w / 2, y + 0.14]], color, strokeWidth: 5 })
