// "그림으로 보는 선형 결합과 생성 공간"(content/posts/linear-combination-span.html)의 장면
import { add, Arrow, BLUE, Create, DARK_GRAY, Dot, FadeIn, FadeOut, GrowArrow, LaggedStart, Line, mul, NumberPlane, ORANGE, Rectangle, RED, scene, Square, sub, TEAL, Transform, VGroup, WHITE, YELLOW, type Vec } from 'tokuri'
import { coord, dashed, num, subtitles, tag } from './lib/subtitle.ts'

/** 좌표 1의 화면 길이 */
const U = 0.9
const V: Vec = [2, 1], W: Vec = [-1, 1]
const at = ([x, y]: Vec, o: Vec): Vec => [o[0] + x * U, o[1] + y * U]
/** av + bw. 이름표에 그대로 적도록 좌표 두 개만 남긴다 */
const mix = (a: number, b: number, v: Vec = V, w: Vec = W): Vec => [v[0] * a + w[0] * b, v[1] * a + w[1] * b]
const arrow = (p: Vec, color: string, o: Vec, from: Vec = [0, 0]) => Arrow({ start: at(from, o), end: at(add(from, p), o), color, buff: 0 }).setZIndex(3)
const plane = (o: Vec) => NumberPlane({ xRange: [-12, 12], yRange: [-9, 9], unit: U, lineColor: DARK_GRAY, strokeWidth: 3 }).shift(o).ignore('offscreen')
const dot = (p: Vec, o: Vec, color: string = YELLOW, radius = 0.12) => Dot({ point: at(p, o), radius, color }).setZIndex(4)
/** 화면을 가로지르는 직선. from을 지나고 along 방향 */
const through = (from: Vec, along: Vec, o: Vec, color: string, strokeWidth = 4, strokeOpacity = 1) => Line({ start: at(add(from, mul(along, -12)), o), end: at(add(from, mul(along, 12)), o), color, strokeWidth, strokeOpacity }).ignore('offscreen')

export const LCDefinition = scene({ description: '벡터 v = (2, 1)을 2배, w = (−1, 1)을 −1배 한 뒤 이어 붙이면 선형 결합 2v − w = (5, 1)이 된다' }, (s) => {
  const say = subtitles(s), o: Vec = [-2.6, -0.7], a = 2, b = -1
  const v = arrow(V, BLUE, o), w = arrow(W, ORANGE, o), nv = tag('v', add(at(V, o), [0.35, 0.35]), BLUE), nw = tag('w', add(at(W, o), [-0.4, 0.35]), ORANGE)
  s.add(plane(o))
  s.play(GrowArrow(v), GrowArrow(w), FadeIn(nv), FadeIn(nw))
  say('재료는 두 벡터 v와 w', 0.8)
  say(`v는 ${a}배, w는 ${num(b)}배 한다`, 0.3)
  s.play(Transform(v, arrow(mul(V, a), BLUE, o)), FadeOut(nv), { runTime: 1.2 })
  const nv2 = tag('2v', add(at(mul(V, a), o), [-0.4, 0.55]), BLUE)
  s.play(FadeIn(nv2), { runTime: 0.3 })
  s.play(Transform(w, arrow(mul(W, b), ORANGE, o)), FadeOut(nw), { runTime: 1.2 })
  const nw2 = tag('−w', add(at(mul(W, b), o), [0.5, -0.35]), ORANGE)
  s.play(FadeIn(nw2), { runTime: 0.3 })
  say('두 벡터를 이어 붙인다', 0.3)
  const by = sub(at(mul(V, a), o), o)
  s.play(w.animate.shift(by), nw2.animate.moveTo(add(at(mix(a, b / 2), o), [0.6, 0.35])), { runTime: 1.4 })
  const p = mix(a, b)
  s.play(GrowArrow(arrow(p, YELLOW, o)), FadeIn(tag(`2v − w = ${coord(p)}`, add(at(p, o), [1.1, -0.75]), YELLOW)), { runTime: 1.2 })
  say('늘이고 더한 것이 선형 결합이다', 1.6)
})

export const LCCoefficients = scene({ description: '같은 두 벡터라도 곱하는 수 a와 b를 바꾸면 av + bw가 도착하는 점이 달라진다' }, (s) => {
  const say = subtitles(s), o: Vec = [-1, -0.7]
  const states = [[1, 1], [2, 1], [2, -1], [-1, 1], [-1, -1]] as const
  const make = (a: number, b: number) => VGroup(arrow(mul(V, a), BLUE, o), arrow(mul(W, b), ORANGE, o, mul(V, a)), arrow(mix(a, b), YELLOW, o))
  const label = (a: number, b: number) => tag(`a = ${num(a)},  b = ${num(b)}`, [4.6, 3.2])
  s.add(plane(o), tag('av', [-6.2, 3.2], BLUE), tag('bw', [-4.9, 3.2], ORANGE), tag('av + bw', [-2.9, 3.2], YELLOW))
  const shape = make(1, 1)
  let shown = label(1, 1)
  s.play(FadeIn(shape), FadeIn(shown))
  s.play(FadeIn(dot(mix(1, 1), o)), { runTime: 0.3 })
  say('노란 화살표가 av + bw다', 0.8)
  say('a와 b를 바꿔 본다', 0.2)
  for (const [a, b] of states.slice(1)) {
    s.play(Transform(shape, make(a, b)), FadeOut(shown), { runTime: 1.1 })
    shown = label(a, b)
    s.play(FadeIn(shown), FadeIn(dot(mix(a, b), o)), { runTime: 0.3 })
    s.wait(0.5)
  }
  say('계수마다 도착하는 점이 다르다', 1.6)
})

export const LCLine = scene({ description: '벡터 v 하나에 여러 수를 곱하면 도착점은 원점을 지나는 직선 위에만 놓인다' }, (s) => {
  const say = subtitles(s), o: Vec = [0, 0.2], far = 2.8
  const v = arrow(V, YELLOW, o), name = tag('v', add(at(V, o), [-0.1, 0.55]), YELLOW), track = (from: number, to: number) => Line({ start: at(mul(V, from), o), end: at(mul(V, to), o), color: BLUE, strokeWidth: 7 }).setZIndex(2)
  s.add(plane(o))
  s.play(GrowArrow(v), FadeIn(name))
  say('이번에는 v 하나만 쓴다', 0.6)
  say('v에 여러 수를 곱해 본다', 0.2)
  const up = track(1, 1.001), down = track(far, far - 0.001)
  s.add(up)
  s.play(Transform(v, arrow(mul(V, far), YELLOW, o)), Transform(up, track(1, far)), FadeOut(name), { runTime: 1.4 })
  s.add(down)
  s.play(Transform(v, arrow(mul(V, -far), YELLOW, o)), Transform(down, track(far, -far)), { runTime: 2.4 })
  say('도착점은 한 직선 위에만 있다', 0.6)
  s.play(Create(through([0, 0], V, o, BLUE, 7)), { runTime: 1 })
  say('v의 생성 공간은 직선이다', 1.6)
})

export const LCPlane = scene({ description: '방향이 다른 두 벡터 v, w의 선형 결합은 처음에는 띄엄띄엄한 점이지만, 계수를 촘촘히 바꾸면 평면 전체를 채운다' }, (s) => {
  const say = subtitles(s), o: Vec = [0, 0.2], range = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6]
  s.add(plane(o))
  s.play(GrowArrow(arrow(V, BLUE, o)), GrowArrow(arrow(W, ORANGE, o)), FadeIn(tag('v', add(at(V, o), [0.4, 0.3]), BLUE, false)), FadeIn(tag('w', add(at(W, o), [-0.4, 0.4]), ORANGE, false)))
  say('방향이 다른 두 벡터', 0.5)
  const seen = range.flatMap((a) => range.map((b) => mix(a, b))).filter((p) => { const [x, y] = at(p, o); return Math.abs(x) < 6.9 && y < 3.8 && y > -2.8 }).sort((p, q) => Math.hypot(p[0], p[1]) - Math.hypot(q[0], q[1]))
  say('계수가 정수면 띄엄띄엄한 점이다', 0.1)
  s.play(LaggedStart(...seen.map((p) => FadeIn(dot(p, o, YELLOW, 0.09), { scale: 0.3 })), { lagRatio: 0.08, runTime: 2 }))
  s.wait(0.6)
  say('a만 바꾸면 v 방향의 직선', 0.1)
  s.play(LaggedStart(...range.map((b) => Create(through(mul(W, b), V, o, BLUE, 3, 0.8))), { lagRatio: 0.06, runTime: 1.5 }))
  say('b까지 바꾸면 그 사이도 채운다', 0.1)
  s.play(LaggedStart(...range.map((a) => Create(through(mul(V, a), W, o, ORANGE, 3, 0.8))), { lagRatio: 0.06, runTime: 1.5 }))
  s.play(FadeIn(Rectangle({ width: 14.2, height: 8, color: YELLOW, fillOpacity: 0.3, strokeWidth: 0 }).setZIndex(1)), { runTime: 1.2 })
  say('v와 w의 생성 공간은 평면 전체다', 1.8)
})

export const LCFixed = scene({ description: '계수를 2와 −1로 고정한다. 재료가 e₁, e₂일 때의 네모난 격자가 v, w의 기울어진 격자로 바뀌어도, 식의 도착점은 늘 첫째 벡터로 2칸, 둘째 벡터로 −1칸 간 자리에 있다' }, (s) => {
  const say = subtitles(s), o: Vec = [-1.6, -0.5], a = 2, b = -1, e1: Vec = [1, 0], e2: Vec = [0, 1]
  const m = [[V[0], W[0]], [V[1], W[1]]] as const
  // 어두운 격자는 그대로 두고, 재료가 만드는 격자만 움직인다
  const web = NumberPlane({ xRange: [-12, 12], yRange: [-9, 9], unit: U, lineColor: TEAL, color: TEAL, strokeWidth: 2 }).shift(o).ignore('offscreen')
  web.setStroke({ opacity: 0.75 })
  const first = arrow(e1, BLUE, o), second = arrow(e2, ORANGE, o)
  // v로 2칸, 이어서 w로 −1칸
  const steps = [arrow(e1, BLUE, o, e1), arrow(mul(e2, b), ORANGE, o, mul(e1, a))]
  const start: Vec = [a, b], goal = mix(a, b), end = dot(start, o, YELLOW, 0.17)
  const n1 = tag('e₁', add(at(e1, o), [-0.35, -0.5]), BLUE), n2 = tag('e₂', add(at(e2, o), [-0.65, 0]), ORANGE), rule = (text: string) => tag(text, [4.9, 3.2], YELLOW, false, 64)
  s.add(plane(o))
  s.play(FadeIn(web), GrowArrow(first), GrowArrow(second), FadeIn(n1), FadeIn(n2))
  const before = rule('2e₁ − e₂')
  s.play(FadeIn(before), { runTime: 0.4 })
  say('계수 2와 −1은 고정한다', 0.5)
  for (const step of steps) s.play(GrowArrow(step), { runTime: 0.7 })
  s.play(FadeIn(end), { runTime: 0.3 })
  s.wait(0.6)
  say('재료를 v와 w로 바꾼다', 0.3)
  s.play(FadeOut(n1), FadeOut(n2), FadeOut(before), { runTime: 0.3 })
  s.play(web.animate.applyMatrix(m), ...[first, second, ...steps].map((x) => x.animate.applyMatrix(m, { aboutPoint: o })), end.animate.moveTo(at(goal, o)), { runTime: 2.4 })
  s.play(FadeIn(tag('v', add(at(V, o), [-0.3, 0.5]), BLUE, false)), FadeIn(tag('w', add(at(W, o), [-0.45, 0.3]), ORANGE, false)), FadeIn(rule('2v − w')), { runTime: 0.4 })
  say('새 격자에서도 2칸, −1칸 자리다', 1.2)
  s.play(FadeIn(Rectangle({ width: 14.2, height: 8, color: YELLOW, fillOpacity: 0.25, strokeWidth: 0 }).setZIndex(1)), { runTime: 1 })
  say('이 격자가 v와 w가 만드는 평면이다', 1.8)
})

export const LCReach = scene({ description: '점 p = (4, −1)에서 w와 나란한 선을 그으면 v의 직선과 만난다. 거기까지 v를 1번, 이어서 w를 −2번 가면 p에 닿으므로 p = v − 2w다' }, (s) => {
  const say = subtitles(s), o: Vec = [-1.8, 0.2], a = 1, b = -2, p = mix(a, b), corner = mul(V, a)
  s.add(plane(o))
  s.play(GrowArrow(arrow(V, BLUE, o)), GrowArrow(arrow(W, ORANGE, o)), FadeIn(tag('v', add(at(V, o), [-0.3, 0.5]), BLUE)), FadeIn(tag('w', add(at(W, o), [-0.4, 0.35]), ORANGE)))
  s.play(FadeIn(dot(p, o, YELLOW, 0.16)), FadeIn(tag(`p = ${coord(p)}`, add(at(p, o), [1.85, -0.35]), YELLOW)))
  say('점 p에 닿는 a, b를 찾아보자', 0.8)
  s.play(Create(through([0, 0], V, o, BLUE, 3, 0.7)), { runTime: 0.9 })
  say('p에서 w와 나란한 선을 긋는다', 0.2)
  s.play(Create(dashed(at(p, o), at(corner, o), ORANGE, 10)), { runTime: 1.2 })
  s.play(FadeIn(dot(corner, o, WHITE)), { runTime: 0.3 })
  say(`v를 ${a}번, w를 ${num(b)}번 가면 된다`, 0.2)
  const step = arrow(V, BLUE, o)
  s.play(GrowArrow(step))
  s.play(GrowArrow(arrow(mul(W, b), ORANGE, o, corner)), FadeIn(tag('−2w', add(at(mix(a, b / 2), o), [0.75, 0.3]), ORANGE)), { runTime: 1.2 })
  s.play(FadeIn(tag('p = v − 2w', [4.7, 3.1], YELLOW)))
  say('어느 점이든 답은 하나뿐이다', 1.6)
})

export const LCParallel = scene({ description: 'w가 v와 나란하면 어떤 수를 곱해 더해도 같은 직선을 벗어나지 못하고, 직선 밖의 점 q에는 닿을 수 없다' }, (s) => {
  const say = subtitles(s), o: Vec = [0, 0.2], w: Vec = mul(V, -0.5), side = mul([-1, 2], 0.09)
  // 겹쳐 보이지 않도록 이어 붙인 w를 조금 옆에 그린다
  const make = (a: number, b: number) => VGroup(arrow(mul(V, a), BLUE, o), arrow(mul(w, b), ORANGE, o, add(mul(V, a), side)))
  s.add(plane(o))
  const nv = tag('v', add(at(V, o), [-0.1, 0.6]), BLUE), nw = tag('w = −0.5v', add(at(w, o), [-0.9, -0.55]), ORANGE), first = arrow(V, BLUE, o), second = arrow(w, ORANGE, o)
  s.play(GrowArrow(first), GrowArrow(second), FadeIn(nv), FadeIn(nw))
  say('w가 v와 나란하면 어떨까', 0.6)
  const shape = make(1, 1)
  s.play(FadeOut(first), FadeOut(second), FadeOut(nv), FadeOut(nw), FadeIn(shape), { runTime: 0.6 })
  s.play(FadeIn(dot(mix(1, 1, V, w), o)), { runTime: 0.3 })
  for (const [a, b] of [[2, -1], [1, 4], [-1.5, 1]] as const) {
    s.play(Transform(shape, make(a, b)), { runTime: 1 })
    s.play(FadeIn(dot(mix(a, b, V, w), o)), { runTime: 0.3 })
  }
  s.play(Create(through([0, 0], V, o, YELLOW, 5)), { runTime: 1 })
  say('더해도 같은 직선 위에 머문다', 0.8)
  const q: Vec = [-1, 2.5]
  s.play(FadeIn(dot(q, o, RED, 0.16)), FadeIn(tag('q', add(at(q, o), [0.5, 0]), RED, false)))
  say('직선 밖의 점 q에는 갈 수 없다', 1.6)
})

export const LCCases = scene({ description: '두 벡터의 생성 공간은 세 가지다. 둘 다 영벡터면 점, 한 직선 위에 있으면 직선, 방향이 다르면 평면 전체다' }, (s) => {
  const say = subtitles(s), size = 3.7, centers = [-4.6, 0, 4.6].map((x): Vec => [x, 0]), h = size / 2
  const go = (c: Vec, by: Vec, color: string) => Arrow({ start: c, end: add(c, by), color, buff: 0 }).setZIndex(3)
  const [one, two, three] = centers as [Vec, Vec, Vec]
  s.add(...centers.map((c) => Square({ sideLength: size, color: DARK_GRAY, strokeWidth: 3 }).moveTo(c)))
  const title = (text: string, c: Vec) => FadeIn(tag(text, add(c, [0, h + 0.65]), WHITE, false, 56))
  s.play(FadeIn(Dot({ point: one, radius: 0.16, color: YELLOW })), title('점', one))
  say('둘 다 영벡터면 원점뿐이다', 1)
  const slope: Vec = [1, 0.5]
  s.play(Create(Line({ start: add(two, mul(slope, -h)), end: add(two, mul(slope, h)), color: YELLOW, strokeWidth: 6 })), title('직선', two))
  s.play(GrowArrow(go(two, mul(slope, 1.2), BLUE)), GrowArrow(go(two, mul(slope, -0.8), ORANGE)))
  say('한 직선 위에 있으면 직선이다', 1)
  s.play(FadeIn(Square({ sideLength: size, color: YELLOW, fillOpacity: 0.35, strokeWidth: 0 }).moveTo(three)), title('평면', three))
  s.play(GrowArrow(go(three, [1.2, 0.6], BLUE)), GrowArrow(go(three, [-0.8, 0.8], ORANGE)))
  say('방향이 다르면 평면 전체다', 1.8)
})
