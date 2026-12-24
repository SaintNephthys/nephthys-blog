// "그림으로 보는 선형대수학"(content/posts/linear-algebra-visual.html)의 장면
import { add, BLACK, BLUE, Create, DEGREES, DOWN, FadeIn, FadeOut, GREEN, GrowArrow, LaggedStart, Line, ORANGE, Path, Polygon, Rectangle, RED, ReplacementTransform, Rotate, scene, sub, Text, Transform, VGroup, WHITE, YELLOW, type Vec } from 'tokuri'
import { apply, at, grid, matrix, multiply, vector as arrow, type Matrix } from './lib/linear.ts'

const E1: Vec = [1, 0], E2: Vec = [0, 1]
const IDENTITY: Matrix = [[1, 0], [0, 1]]
const SHEAR: Matrix = [[1, 1], [0, 1]]
const TURN: Matrix = [[0, -1], [1, 0]]

/** 화면에 적는 숫자는 모두 계산한 값에서 만든다 */
const num = (n: number) => String(Math.round(n * 100) / 100).replace('-', '−')
const coord = ([x, y]: Vec) => `(${num(x)}, ${num(y)})`
const det = (m: Matrix) => m[0][0] * m[1][1] - m[0][1] * m[1][0]

const mul2 = ([x, y]: Vec, k: number): Vec => [x * k, y * k]

// 겹치는 순서: 격자 0, 축 1, 도형과 화살표 2, 이름표 10
const vector = (...args: Parameters<typeof arrow>) => arrow(...args).setZIndex(2)
function space(m: Matrix = IDENTITY, size = 8, origin: Vec = [0, 0]) {
  const plane = grid(m, size, origin)
  for (const axis of [0, 1]) plane.children[size * 2 + axis]!.setZIndex(1)
  return plane
}

/** 격자 위에서도 읽히도록 검은 바탕을 깐 글자. 가릴 선이 없는 곳에서는 mask를 false로 한다 */
function tag(text: string, center: Vec, color: string = WHITE, fontSize = 48, mask = true) {
  const words = Text(text, { fontSize, color })
  const back = Rectangle({ width: words.getWidth() + 0.16, height: (fontSize / 72) * 1.3, color: BLACK, fillOpacity: mask ? 1 : 0, strokeWidth: 0 })
  return VGroup(back, words).moveTo(center).setZIndex(10)
}
type Tag = ReturnType<typeof tag>
type Stage = Parameters<Parameters<typeof scene>[1]>[0]
const caption = (text: string, mask = true) => tag(text, [0, 0], WHITE, 50, mask).toEdge(DOWN, { buff: 0.12 })
/** 두 문장이 겹쳐 보이지 않게 앞의 것을 지운 뒤 다음 것을 보인다 */
function say(s: Stage, text: string, before?: Tag, mask = true, center?: Vec) {
  const next = caption(text, mask)
  if (center) next.moveTo(center)
  if (before) s.play(FadeOut(before), { runTime: 0.25 })
  s.play(FadeIn(next), { runTime: 0.35 })
  return next
}

/** 이름표의 내용을 바꾼다. 같은 이유로 지운 뒤에 보인다 */
function rename(s: Stage, ...pairs: readonly (readonly [Tag, Tag])[]) {
  s.play(...pairs.map(([before]) => FadeOut(before)), { runTime: 0.25 })
  s.play(...pairs.map(([, after]) => FadeIn(after)), { runTime: 0.35 })
}

/** 왼쪽 위의 행렬. 열 위에 그 열이 뜻하는 e₁, e₂를 적는다 */
function board(m: Matrix, center: Vec = [-5.1, 2.5]) {
  const body = matrix(m, [GREEN, RED], 48), cells = body.children[1]!.children
  const heads = ['e₁', 'e₂'].map((name, i) => Text(name, { fontSize: 40, color: [GREEN, RED][i]! }).moveTo(add(cells[i]!.getCenter(), [0, 0.85])))
  const back = Rectangle({ width: 3.1, height: 2.9, color: BLACK, fillOpacity: 1, strokeWidth: 0 }).moveTo([0, 0.3])
  const all = VGroup(back, body, ...heads).moveTo(center).setZIndex(10)
  return { all, back, frame: VGroup(back, body.children[0]!, body.children[2]!), columns: [0, 1].map((i) => VGroup(heads[i]!, cells[i]!, cells[i + 2]!)) }
}

export const LABasis = scene({ description: '초록 화살표 e₁ 세 개를 오른쪽으로, 빨간 화살표 e₂ 두 개를 위로 이어 붙이면 노란 벡터 (3, 2)의 끝에 닿는다', ignore: ['offscreen'] }, (s) => {
  const o: Vec = [-2.4, -1.2], v: Vec = [3, 2]
  const e1 = vector(E1, GREEN, o), e2 = vector(E2, RED, o)
  const name1 = tag('e₁', add(at(E1, o), [-0.1, -0.55]), GREEN), name2 = tag('e₂', add(at(E2, o), [0.7, -0.1]), RED)
  s.add(space(IDENTITY, 8, o))
  s.play(GrowArrow(e1), GrowArrow(e2), FadeIn(name1), FadeIn(name2))
  s.wait(0.6)
  const first = say(s, `e₁을 ${v[0]}번 이어 붙인다`)
  for (let i = 1; i < v[0]; i++) s.play(GrowArrow(vector(E1, GREEN, o, [i, 0])), { runTime: 0.6 })
  rename(s, [name1, tag(`${v[0]}e₁`, add(at([v[0] / 2, 0], o), [0, -0.55]), GREEN)])
  s.wait(0.6)
  const second = say(s, `그 끝에 e₂를 ${v[1]}번 이어 붙인다`, first)
  const by = sub(at([v[0], 0], o), at([0, 0], o))
  s.play(e2.animate.shift(by), name2.animate.shift(by))
  for (let i = 1; i < v[1]; i++) s.play(GrowArrow(vector(E2, RED, o, [v[0], i])), { runTime: 0.6 })
  rename(s, [name2, tag(`${v[1]}e₂`, add(at([v[0], v[1] / 2], o), [0.85, 0]), RED)])
  s.wait(0.6)
  s.play(GrowArrow(vector(v, YELLOW, o)), FadeIn(tag(`v = ${coord(v)}`, add(at(v, o), [-1.3, 0.6]), YELLOW)), { runTime: 1.2 })
  say(s, `v = ${v[0]}e₁ + ${v[1]}e₂`, second)
  s.wait(1)
})

export const LAVectorAdd = scene({ description: '벡터 b를 벡터 a의 끝으로 옮기면 두 화살표가 이어지고, 시작점에서 끝점까지 그은 노란 화살표가 합 (3, 3)이다', ignore: ['offscreen'] }, (s) => {
  const o: Vec = [-1.8, -1.8], a: Vec = [2, 1], b: Vec = [1, 2], sum = add(a, b)
  const va = vector(a, BLUE, o), vb = vector(b, ORANGE, o)
  const nameA = tag(`a = ${coord(a)}`, add(at(a, o), [1.75, -0.35]), BLUE), nameB = tag(`b = ${coord(b)}`, add(at(b, o), [1.75, -0.35]), ORANGE)
  s.add(space(IDENTITY, 8, o))
  s.play(GrowArrow(va), FadeIn(nameA))
  s.play(GrowArrow(vb), FadeIn(nameB))
  s.wait(0.7)
  const first = say(s, 'b를 a의 끝으로 옮긴다'), by = sub(at(a, o), at([0, 0], o))
  s.wait(0.5)
  s.play(vb.animate.shift(by), nameB.animate.shift(by), { runTime: 1.6 })
  s.wait(0.7)
  s.play(GrowArrow(vector(sum, YELLOW, o)), FadeIn(tag(`a + b = ${coord(sum)}`, add(at(sum, o), [-1.6, 0.6]), YELLOW)), { runTime: 1.2 })
  say(s, `가로 ${a[0]} + ${b[0]} = ${sum[0]}, 세로 ${a[1]} + ${b[1]} = ${sum[1]}`, first)
  s.wait(1.2)
})
export const LAMatrix = scene({ description: '행렬 [1 1; 0 1]이 격자 전체를 오른쪽으로 비스듬히 민다. e₁은 (1, 0)에 남고 e₂는 (1, 1)로 가며, 이 두 도착점이 행렬의 첫째 열과 둘째 열이다', ignore: ['offscreen'] }, (s) => {
  const m = SHEAR, v: Vec = [1, 2]
  const plane = space(IDENTITY, 10), e1 = vector(E1, GREEN), e2 = vector(E2, RED), vv = vector(v, YELLOW)
  const n1 = tag('e₁', add(at(E1), [0, -0.55]), GREEN), n2 = tag('e₂', add(at(E2), [-0.7, 0]), RED), nv = tag(`v = ${coord(v)}`, add(at(v), [1.75, 0.1]), YELLOW)
  s.add(plane, e1, e2, vv, n1, n2, nv)
  // 이 장면은 시간 막대(controls)가 아래쪽을 가리므로 문장을 위에 둔다
  const top: Vec = [1.6, 3.5], first = say(s, '행렬이 공간 전체를 옮긴다', undefined, true, top)
  s.wait(0.8)
  const t1 = apply(m, E1), t2 = apply(m, E2), tv = apply(m, v)
  s.play(
    Transform(plane, space(m, 10)), Transform(e1, vector(t1, GREEN)), Transform(e2, vector(t2, RED)), Transform(vv, vector(tv, YELLOW)),
    n2.animate.moveTo(add(at(t2), [-0.45, 0.6])), nv.animate.moveTo(add(at(tv), [1.75, 0.1])),
    { runTime: 2.5 },
  )
  rename(s, [nv, tag(`v → ${coord(tv)}`, add(at(tv), [1.75, 0.1]), YELLOW)])
  s.wait(0.7)
  const { frame, columns } = board(m), second = say(s, 'e₁이 간 곳이 첫째 열', first, true, top)
  rename(s, [n1, tag(`e₁ → ${coord(t1)}`, add(at(t1), [0.6, -0.55]), GREEN)])
  s.play(FadeIn(frame), FadeIn(columns[0]!, { shift: [-0.6, 0.6] }), { runTime: 0.8 })
  s.wait(0.7)
  say(s, 'e₂가 간 곳이 둘째 열', second, true, top)
  rename(s, [n2, tag(`e₂ → ${coord(t2)}`, add(at(t2), [-1.6, 0.6]), RED)])
  s.play(FadeIn(columns[1]!, { shift: [-0.6, 0.6] }), { runTime: 0.8 })
  s.wait(1.2)
})

export const LADeterminant = scene({ description: '넓이 1인 정사각형이 행렬 [2 1; 0 1.5]로 넓이 3인 평행사변형이 되고, 행렬 [1 2; 0.5 1]로는 선 하나로 눌려 넓이가 0이 된다', ignore: ['offscreen'] }, (s) => {
  const o: Vec = [-0.6, -1.2], wide: Matrix = [[2, 1], [0, 1.5]], flat: Matrix = [[1, 2], [0.5, 1]]
  const square = (m: Matrix) => Polygon({ vertices: ([[0, 0], [1, 0], [1, 1], [0, 1]] as Vec[]).map((p) => at(apply(m, p), o)), color: BLUE, fillOpacity: 0.55 }).setZIndex(2)
  const plane = space(IDENTITY, 8, o), area = square(IDENTITY), e1 = vector(E1, GREEN, o), e2 = vector(E2, RED, o)
  // 격자가 선으로 눌리면 이름표 뒤에 가릴 것이 없다
  const place = (m: Matrix, d1: Vec, d2: Vec) => [tag('e₁', add(at(apply(m, E1), o), d1), GREEN, 48, det(m) !== 0), tag('e₂', add(at(apply(m, E2), o), d2), RED, 48, det(m) !== 0)] as const
  const [n1, n2] = place(IDENTITY, [0, -0.55], [-0.7, 0])
  const move = (m: Matrix, d1: Vec, d2: Vec) => {
    const [a, b] = place(m, d1, d2)
    return [Transform(plane, space(m, 8, o)), Transform(area, square(m)), Transform(e1, vector(apply(m, E1), GREEN, o)), Transform(e2, vector(apply(m, E2), RED, o)), Transform(n1, a), Transform(n2, b)]
  }
  s.add(plane, area, e1, e2, n1, n2)
  const start = say(s, `정사각형의 넓이는 ${det(IDENTITY)}`)
  s.wait(0.6)
  const one = board(wide)
  s.play(FadeIn(one.all), { runTime: 0.5 })
  s.play(...move(wide, [0, -0.55], [-0.7, 0.1]), { runTime: 2 })
  s.wait(0.5)
  const grown = say(s, `넓이 ${num(det(wide))}, 행렬식도 ${num(det(wide))}`, start)
  s.wait(1.2)
  s.play(...move(IDENTITY, [0, -0.55], [-0.7, 0]), FadeOut(one.all), { runTime: 1 })
  const again = say(s, '이번에는 다른 행렬로 옮긴다', grown), two = board(flat)
  s.play(FadeIn(two.all), { runTime: 0.5 })
  s.wait(0.5)
  s.play(...move(flat, [0.25, -0.65], [-0.25, 0.65]), two.back.animate.setFill({ opacity: 0 }), again.children[0]!.animate.setFill({ opacity: 0 }), { runTime: 2 })
  s.wait(0.5)
  say(s, `선으로 눌려 넓이 ${num(det(flat))}, 행렬식 ${num(det(flat))}`, again, false)
  s.wait(1.2)
})

/** 두 행렬을 차례로 적용한다. 이름표는 화살표와 함께 돈다. */
function inOrder(steps: readonly { name: string; m: Matrix; turn?: boolean; d1: Vec; d2: Vec }[], result: (m: Matrix) => string) {
  return (s: Stage) => {
    const plane = space(IDENTITY, 10), e1 = vector(E1, GREEN), e2 = vector(E2, RED)
    const n1 = tag('e₁', add(at(E1), [0, -0.65]), GREEN), n2 = tag('e₂', add(at(E2), [-0.7, 0]), RED)
    s.add(plane, e1, e2, n1, n2)
    let total = IDENTITY, words: Tag | undefined
    for (const { name, m, turn, d1, d2 } of steps) {
      words = say(s, name, words)
      s.wait(0.5)
      total = multiply(m, total)
      const t1 = tag('e₁', add(at(apply(total, E1)), d1), GREEN), t2 = tag('e₂', add(at(apply(total, E2)), d2), RED), pathArc = turn ? 90 * DEGREES : 0
      const names = [Transform(n1, t1, { pathArc }), Transform(n2, t2, { pathArc })]
      if (turn) s.play(...[plane, e1, e2].map((x) => Rotate(x, 90 * DEGREES, { aboutPoint: [0, 0] })), ...names, { runTime: 2 })
      else s.play(Transform(plane, space(total, 10)), Transform(e1, vector(apply(total, E1), GREEN)), Transform(e2, vector(apply(total, E2), RED)), ...names, { runTime: 2 })
      s.wait(0.7)
    }
    say(s, result(total), words)
    s.play(FadeIn(board(total).all), { runTime: 0.5 })
    s.wait(1.5)
  }
}

export const LATurnThenShear = scene({ description: '공간을 90도 돌린 다음 오른쪽으로 민다. e₁은 (1, 1), e₂는 (−1, 0)에 도착한다', ignore: ['offscreen'], poster: 0 }, inOrder([
  { name: '먼저 90도 돌린다', m: TURN, turn: true, d1: [0.65, 0], d2: [0, -0.7] },
  { name: '그다음 오른쪽으로 민다', m: SHEAR, d1: [0.75, 0], d2: [0, -0.7] },
], (m) => `돌리고 밀면 e₁ → ${coord(apply(m, E1))}`))

export const LAShearThenTurn = scene({ description: '공간을 오른쪽으로 민 다음 90도 돌린다. e₁은 (0, 1), e₂는 (−1, 1)에 도착한다', ignore: ['offscreen'], poster: 0 }, inOrder([
  { name: '먼저 오른쪽으로 민다', m: SHEAR, d1: [0, -0.65], d2: [-0.5, 0.6] },
  { name: '그다음 90도 돌린다', m: TURN, turn: true, d1: [0.65, 0], d2: [-0.6, -0.5] },
], (m) => `밀고 돌리면 e₁ → ${coord(apply(m, E1))}`))

export const LAEigen = scene({ description: '행렬 [2 1; 1 2]로 옮기면 (1, 1)은 같은 방향으로 3배 길어지고 (1, −1)은 그대로이며, e₁은 (2, 1)로 방향이 바뀐다', ignore: ['offscreen'] }, (s) => {
  const o: Vec = [-1.2, -0.6], m: Matrix = [[2, 1], [1, 2]], u: Vec = [1, 1], w: Vec = [1, -1]
  const scaleOf = (v: Vec) => apply(m, v)[0] / v[0]
  const along = (d: Vec, from: number, to: number, color: string) => Line({ start: at(mul2(d, from), o), end: at(mul2(d, to), o), color, strokeWidth: 3, strokeOpacity: 0.6 }).setZIndex(1)
  const plane = space(IDENTITY, 8, o), e1 = vector(E1, GREEN, o), vu = vector(u, YELLOW, o), vw = vector(w, BLUE, o)
  const n1 = tag('e₁', add(at(E1, o), [0.7, 0]), GREEN), nu = tag(coord(u), add(at(u, o), [1.15, 0.05]), YELLOW), nw = tag(coord(w), add(at(w, o), [1.35, 0]), BLUE)
  const went = (name: string, v: Vec, d: Vec, color: string) => tag(`${name} → ${coord(apply(m, v))}`, add(at(apply(m, v), o), d), color)
  // 옅은 선은 옮기기 전의 방향
  s.add(plane, along(E1, -2, 4.5, GREEN), along(u, -1.6, 3.6, YELLOW), along(w, -1.6, 1.6, BLUE), e1, vu, vw, n1, nu, nw)
  s.play(FadeIn(board(m).all), { runTime: 0.6 })
  s.wait(1)
  s.play(
    Transform(plane, space(m, 8, o)), Transform(e1, vector(apply(m, E1), GREEN, o)), Transform(vu, vector(apply(m, u), YELLOW, o)), Transform(vw, vector(apply(m, w), BLUE, o)),
    n1.animate.moveTo(add(at(apply(m, E1), o), [0.7, -0.1])), nu.animate.moveTo(add(at(apply(m, u), o), [1.15, 0.05])),
    { runTime: 2.5 },
  )
  rename(s, [n1, went('e₁', E1, [1.7, -0.1], GREEN)], [nu, went(coord(u), u, [2.3, 0.05], YELLOW)], [nw, went(coord(w), w, [2.7, 0], BLUE)])
  s.wait(0.7)
  let words = say(s, `${coord(u)}은 같은 방향으로 ${num(scaleOf(u))}배`)
  s.wait(1.4)
  words = say(s, `${coord(w)}은 ${num(scaleOf(w))}배, 곧 그대로`, words)
  s.wait(1.4)
  say(s, 'e₁은 방향이 바뀐다', words)
  s.wait(1.4)
})

export const LAProjection = scene({ description: '벡터 v = (2, 2)의 끝에서 w = (3, 1)이 놓인 직선으로 수직인 선을 내리면 (2.4, 0.8)에 닿고, 이는 w의 0.8배다', ignore: ['offscreen'] }, (s) => {
  const o: Vec = [-2.4, -1.2], v: Vec = [2, 2], w: Vec = [3, 1]
  const k = (v[0] * w[0] + v[1] * w[1]) / (w[0] ** 2 + w[1] ** 2), p = mul2(w, k)
  const vw = vector(w, BLUE, o), vv = vector(v, YELLOW, o), shadow = vector(p, ORANGE, o).setStroke({ width: 10 })
  s.add(space(IDENTITY, 8, o))
  s.play(GrowArrow(vw), FadeIn(tag(`w = ${coord(w)}`, add(at(w, o), [1.75, 0.1]), BLUE)))
  s.play(GrowArrow(vv), FadeIn(tag(`v = ${coord(v)}`, add(at(v, o), [0, 0.6]), YELLOW)))
  s.wait(0.6)
  const first = say(s, 'v의 끝에서 w로 수직으로 내린다')
  const from = at(v, o), to = at(p, o), step = (t: number): Vec => add(from, mul2(sub(to, from), t)), n = 7
  const dashes = Array.from({ length: n }, (_, i) => Line({ start: step(i / (n - 0.4)), end: step((i + 0.6) / (n - 0.4)), strokeWidth: 5 }).setZIndex(3))
  s.play(LaggedStart(...dashes.map((d) => Create(d)), { lagRatio: 0.6, runTime: 1.6 }))
  // 직각 표시: w의 반대 방향과 v 쪽 방향으로 한 변씩
  const unit = (d: Vec): Vec => mul2(d, 0.26 / Math.hypot(d[0], d[1])), back = unit(mul2(w, -1)), up = unit(sub(v, p))
  s.play(Create(Path({ corners: [add(to, back), add(to, back, up), add(to, up)], strokeWidth: 4 }).setZIndex(3)), { runTime: 0.5 })
  s.wait(0.6)
  s.play(ReplacementTransform(vv.copy(), shadow), { runTime: 1.5 })
  s.play(FadeIn(tag(`${num(k)}w = ${coord(p)}`, add(at(mul2(p, 0.5), o), [1.1, -0.95]), ORANGE)), { runTime: 0.6 })
  say(s, `v의 그림자는 w의 ${num(k)}배`, first)
  s.wait(1.5)
})
