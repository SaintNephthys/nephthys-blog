// 261224_TIL(벡터)의 장면. 자막 없이 움직임만으로 보여 주고, 글자는 화살표 이름과 값, 식만 쓴다
import { add, alignTex, Arc, Arrow, BLUE, Cancel, Create, DARK_GRAY, DEGREES, Dot, FadeIn, FadeOut, GRAY, GREEN, GrowArrow, Indicate, LaggedStart, Line, linear, MathTex, mul, ORANGE, Path, PI, PINK, Polygon, Rectangle, RED, ReplacementTransform, Rotate, scene, sub, Text, Transform, TransformMatchingTex, VGroup, WHITE, YELLOW, type Vec } from 'tokuri'
import { at, grid, vector } from './lib/linear.ts'
import { dashed, tag, type Stage } from './lib/subtitle.ts'

type Shape = Parameters<typeof Transform>[0]
type P3 = readonly [number, number, number]

const smooth = (t: number) => t * t * (3 - 2 * t)
/** t를 0에서 1까지 조금씩 바꿔 가며 여러 도형을 함께 다시 그린다 */
function tween(s: Stage, pairs: readonly (readonly [Shape, (t: number) => Shape])[], seconds: number, steps = 20, ease = smooth) {
  for (let i = 1; i <= steps; i++) s.play(...pairs.map(([shape, make]) => Transform(shape, make(ease(i / steps)))), { runTime: seconds / steps, rateFunc: linear })
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const name = (text: string, p: Vec, color: string = WHITE) => tag(text, p, color, true, 50)
const free = (text: string, p: Vec, color: string = WHITE, size = 50) => tag(text, p, color, false, size)
const area = (vertices: readonly Vec[], color: string, fill = 0.5, stroke = 4) => Polygon({ vertices, color, fillOpacity: fill, strokeWidth: stroke })
/** 두 단위 방향이 이루는 직각 표시 */
const corner = (p: Vec, u: Vec, v: Vec, r = 0.38) => Path({ corners: [add(p, mul(u, r)), add(p, mul(u, r), mul(v, r)), add(p, mul(v, r))], color: YELLOW, strokeWidth: 7 })

export const TVDifference = scene({ description: 'b를 뒤집은 −b를 a의 끝에 이어 붙이면 a − b가 된다. 이 화살표를 옮기면 b의 끝에서 a의 끝을 잇는다', ignore: ['offscreen'] }, (s) => {
  const o: Vec = [-1.2, 0.3], a: Vec = [3, 1], b: Vec = [1, 2], d = sub(a, b)
  s.add(grid(undefined, 10, o))
  s.play(GrowArrow(vector(a, BLUE, o)), FadeIn(name('a', add(at(a, o), [0.4, 0.2]), BLUE)))
  const vb = vector(b, ORANGE, o)
  s.play(GrowArrow(vb), FadeIn(name('b', add(at(b, o), [0, 0.5]), ORANGE)))
  s.wait(0.4)
  const back = vb.copy().setZIndex(2), minus = name('−b', add(at(mul(b, -1), o), [-0.6, 0]), ORANGE)
  s.play(Rotate(back, PI, { aboutPoint: o }), { runTime: 1.3 })
  s.play(FadeIn(minus), { runTime: 0.3 })
  s.wait(0.3)
  const by = sub(at(a, o), o)
  s.play(back.animate.shift(by), minus.animate.moveTo(add(at([2.5, 0], o), [0.8, -0.1])), { runTime: 1.4 })
  const diff = vector(d, YELLOW, o).setZIndex(3)
  s.play(GrowArrow(diff), { runTime: 1 })
  const label = name('a − b', add(at(mul(d, 0.5), o), [-0.6, -0.6]), YELLOW)
  s.play(FadeIn(label), { runTime: 0.3 })
  s.wait(0.6)
  s.play(FadeOut(back, minus), { runTime: 0.4 })
  s.play(diff.animate.shift(sub(at(b, o), o)), label.animate.moveTo(add(at(add(b, mul(d, 0.5)), o), [0.85, 0.5])), { runTime: 1.6 })
  s.wait(1.6)
})

export const TVLaws = scene({ description: '세 가지 연산 법칙. a 다음 b로 가도, b 다음 a로 가도 같은 곳에 닿는다. a, b, c는 어느 둘을 먼저 묶어도 끝이 같다. a와 b로 만든 삼각형을 이어 붙이면 a, b, a + b가 모두 두 배가 된다', ignore: ['offscreen'] }, (s) => {
  const go = (v: Vec, color: string, o: Vec, from: Vec = [0, 0]) => vector(v, color, o, from), end = (p: Vec, o: Vec, color: string = WHITE) => Dot({ point: at(p, o), radius: 0.15, color }).setZIndex(5)
  const paper = grid(undefined, 10, [0, 0])
  for (const l of paper.children.slice(20, 22)) l.setStroke({ color: DARK_GRAY, width: 2 })
  s.add(paper)
  const clear = (...shapes: Shape[]) => s.play(FadeOut(...shapes), { runTime: 0.4 })
  {
    // a + b = b + a
    const o: Vec = [-2.4, -1.2], a: Vec = [3, 0.5], b: Vec = [1, 2], c = add(a, b)
    const a1 = go(a, BLUE, o), b1 = go(b, ORANGE, o, a), b2 = go(b, ORANGE, o), a2 = go(a, BLUE, o, b), goal = end(c, o), sum = go(c, YELLOW, o)
    const names = [name('a', add(at(mul(a, 0.5), o), [0.1, -0.5]), BLUE), name('b', add(at(add(a, mul(b, 0.5)), o), [0.5, 0]), ORANGE), name('b', add(at(mul(b, 0.5), o), [-0.5, 0]), ORANGE), name('a', add(at(add(b, mul(a, 0.5)), o), [-0.1, 0.5]), BLUE)]
    s.play(GrowArrow(a1), FadeIn(names[0]!), { runTime: 0.7 })
    s.play(GrowArrow(b1), FadeIn(names[1]!), { runTime: 0.7 })
    s.play(FadeIn(goal, { scale: 0.2 }), { runTime: 0.3 })
    s.play(GrowArrow(b2), FadeIn(names[2]!), { runTime: 0.7 })
    s.play(GrowArrow(a2), FadeIn(names[3]!), { runTime: 0.7 })
    s.play(Indicate(goal, { scaleFactor: 1.8 }), GrowArrow(sum), { runTime: 0.8 })
    s.wait(0.6)
    clear(a1, b1, b2, a2, goal, sum, ...names)
  }
  {
    // (a + b) + c = a + (b + c)
    const o: Vec = [-3.6, -1.2], a: Vec = [1.2, 2], b: Vec = [2.6, 0.5], c: Vec = [1.7, -2.2], ab = add(a, b), all = add(ab, c)
    const chain = [go(a, BLUE, o), go(b, ORANGE, o, a), go(c, PINK, o, ab)], names = [name('a', add(at(mul(a, 0.5), o), [-0.45, 0.1]), BLUE), name('b', add(at(add(a, mul(b, 0.5)), o), [-0.1, 0.5]), ORANGE), name('c', add(at(add(ab, mul(c, 0.5)), o), [0.5, 0.1]), PINK)]
    s.play(LaggedStart(...chain.map((v) => GrowArrow(v)), { lagRatio: 0.7, runTime: 1.5 }), ...names.map((n) => FadeIn(n)))
    const first = [go(ab, YELLOW, o), area([o, at(a, o), at(ab, o)], YELLOW, 0.3, 0)], second = [go(add(b, c), YELLOW, o, a), area([at(a, o), at(ab, o), at(all, o)], YELLOW, 0.3, 0)], total = go(all, WHITE, o).setZIndex(3)
    s.play(FadeIn(first[1]!), GrowArrow(first[0] as Arrow), { runTime: 0.7 })
    s.play(GrowArrow(total), { runTime: 0.7 })
    s.wait(0.3)
    s.play(FadeOut(...first), { runTime: 0.3 })
    s.play(FadeIn(second[1]!), GrowArrow(second[0] as Arrow), { runTime: 0.7 })
    s.play(Indicate(total, { scaleFactor: 1.05 }), { runTime: 0.7 })
    s.wait(0.4)
    clear(...chain, ...names, ...second, total)
  }
  {
    // 2(a + b) = 2a + 2b
    const o: Vec = [-2.4, -2.4], a: Vec = [2, 0.5], b: Vec = [0.5, 1.5], c = add(a, b), make = () => VGroup(go(a, BLUE, o), go(b, ORANGE, o, a), go(c, YELLOW, o)), one = make(), names = [name('a', add(at(mul(a, 0.5), o), [0.1, -0.5]), BLUE), name('b', add(at(add(a, mul(b, 0.5)), o), [0.45, 0]), ORANGE)]
    s.play(...one.children.map((v) => GrowArrow(v as Arrow)), ...names.map((n) => FadeIn(n)), { runTime: 0.8 })
    s.play(FadeOut(names[1]!), { runTime: 0.2 })
    const two = make(), three = make()
    s.play(two.animate.shift(sub(at(a, o), o)), { runTime: 0.9 })
    s.play(three.animate.shift(sub(at(c, o), o)), two.children[2]!.animate.setOpacity(0.25), { runTime: 0.9 })
    s.play(GrowArrow(go(mul(c, 2), WHITE, o).setZIndex(4)), { runTime: 0.9 })
    s.wait(1.5)
  }
})

// ── 공간: 보는 방향(az, el)을 바꿔 가며 평면에 비춘다 ─────────────
interface Camera { az: number; el: number; o: Vec; u: number }
const TOP: Camera = { az: -90, el: 90, o: [-2.6, -3], u: 1.3 }, SIDE: Camera = { az: -70, el: 22, o: [-4.6, -1.7], u: 1.6 }, TURNED: Camera = { az: -112, el: 26, o: [-1.6, -2.4], u: 1.5 }
const between = (a: Camera, b: Camera, t: number): Camera => ({ az: mix(a.az, b.az, t), el: mix(a.el, b.el, t), o: [mix(a.o[0], b.o[0], t), mix(a.o[1], b.o[1], t)], u: mix(a.u, b.u, t) })
const see = ({ az, el, o, u }: Camera, [x, y, z]: P3): Vec => {
  const a = az * DEGREES, e = el * DEGREES
  return [o[0] + u * (Math.cos(a) * y - Math.sin(a) * x), o[1] + u * (Math.cos(e) * z - Math.sin(e) * (Math.cos(a) * x + Math.sin(a) * y))]
}
const line3 = (c: Camera, p: P3, q: P3, color: string, strokeWidth = 4, strokeOpacity = 1) => Line({ start: see(c, p), end: see(c, q), color, strokeWidth, strokeOpacity })
const arrow3 = (c: Camera, p: P3, q: P3, color: string) => Arrow({ start: see(c, p), end: see(c, q), color, buff: 0 })
const O: P3 = [0, 0, 0], REACH = 4
const floor = (c: Camera) => VGroup(
  ...Array.from({ length: REACH + 1 }, (_, i) => [line3(c, [i, 0, 0], [i, REACH, 0], DARK_GRAY, 3), line3(c, [0, i, 0], [REACH, i, 0], DARK_GRAY, 3)]).flat(),
  arrow3(c, O, [REACH + 0.5, 0, 0], GRAY), arrow3(c, O, [0, REACH + 0.5, 0], GRAY),
  free('x', see(c, [REACH + 0.8, 0, 0]), GRAY, 44), free('y', see(c, [0, REACH + 0.8, 0]), GRAY, 44),
)
const upright = (c: Camera) => VGroup(arrow3(c, O, [0, 0, 3], GRAY), free('z', see(c, [0, 0, 3.3]), GRAY, 44))
/** 원점과 p를 마주 보는 꼭짓점으로 하는 상자 */
const box = (c: Camera, [x, y, z]: P3, color: string = GRAY) => VGroup(...([[[x, 0, 0], [x, y, 0]], [[0, y, 0], [x, y, 0]], [[0, 0, z], [x, 0, z]], [[0, 0, z], [0, y, z]], [[x, 0, z], [x, y, z]], [[0, y, z], [x, y, z]], [[x, 0, 0], [x, 0, z]], [[0, y, 0], [0, y, z]], [[x, y, 0], [x, y, z]]] as [P3, P3][]).map(([p, q]) => line3(c, p, q, color, 3, 0.9)))

export const TVSpace = scene({ description: '평면 위의 벡터 (3, 2)를 위에서 보다가 옆으로 기울이면 z축이 나타나고, 끝점이 2만큼 올라가 공간벡터 (3, 2, 2)가 된다. 방향을 돌려 보면 상자의 대각선이다' }, (s) => {
  const [x, y, h]: P3 = [3, 2, 2], path = (c: Camera) => VGroup(line3(c, O, [x, 0, 0], GREEN, 9), line3(c, [x, 0, 0], [x, y, 0], RED, 9)), tip = (c: Camera, z: number) => arrow3(c, O, [x, y, z], YELLOW).setZIndex(4)
  const ground = floor(TOP), run = path(TOP), v = tip(TOP, 0)
  const digits = (parts: readonly (readonly [string, string])[]) => VGroup(...parts.map(([t, color]) => Text(t, { fontSize: 60, color }))).arrange([1, 0], { buff: 0.12 }).moveTo([4.9, 3.1])
  s.play(FadeIn(ground), { runTime: 0.6 })
  for (const part of run.children) s.play(Create(part), { runTime: 0.5 })
  s.add(run)
  const flat = digits([['(', WHITE], ['3', GREEN], [',', WHITE], ['2', RED], [')', WHITE]])
  s.play(GrowArrow(v), FadeIn(flat), { runTime: 0.8 })
  s.wait(0.4)
  const tilt = (t: number) => between(TOP, SIDE, t)
  tween(s, [[ground, (t) => floor(tilt(t))], [run, (t) => path(tilt(t))], [v, (t) => tip(tilt(t), 0)]], 2.2, 22)
  const tall = upright(SIDE), rise = (c: Camera, z: number) => line3(c, [x, y, 0], [x, y, z], BLUE, 9), lift = rise(SIDE, 0.02)
  s.play(GrowArrow(tall.children[0] as Arrow), FadeIn(tall.children[1]!), { runTime: 0.8 })
  s.add(tall, lift)
  s.play(FadeOut(flat), { runTime: 0.2 })
  s.play(Transform(v, tip(SIDE, h)), Transform(lift, rise(SIDE, h)), { runTime: 1.3 })
  s.play(FadeIn(digits([['(', WHITE], ['3', GREEN], [',', WHITE], ['2', RED], [',', WHITE], ['2', BLUE], [')', WHITE]])), { runTime: 0.3 })
  const cage = box(SIDE, [x, y, h])
  s.play(LaggedStart(...cage.children.map((e) => Create(e)), { lagRatio: 0.15, runTime: 1.2 }))
  s.add(cage)
  const turn = (t: number) => between(SIDE, TURNED, t)
  tween(s, [[ground, (t) => floor(turn(t))], [tall, (t) => upright(turn(t))], [cage, (t) => box(turn(t), [x, y, h])], [run, (t) => path(turn(t))], [lift, (t) => rise(turn(t), h)], [v, (t) => tip(turn(t), h)]], 2.6, 22)
  s.wait(1.5)
})

export const TVPosition = scene({ description: '여러 곳에 흩어진 같은 벡터가 시작점을 원점 O로 옮기면 하나로 겹치고, 그 끝이 점 P가 된다. 점 P가 움직이면 O에서 P로 가는 위치벡터도 따라간다', ignore: ['offscreen'] }, (s) => {
  const o: Vec = [-0.6, -0.3], v: Vec = [2, 1.2], rx = 3.4, start = Math.acos(v[0] / rx), ry = v[1] / Math.sin(start)
  s.add(grid(undefined, 10, o))
  const same = ([[-4.6, 1.5], [-3.9, -2.4], [-1.6, 1.9], [1.6, -2.6], [3, 1.4]] as Vec[]).map((from) => vector(v, BLUE, o, from))
  s.play(LaggedStart(...same.map((a) => GrowArrow(a)), { lagRatio: 0.25, runTime: 1.6 }))
  s.play(FadeIn(Dot({ point: o, radius: 0.15 }).setZIndex(5), { scale: 0.2 }), FadeIn(free('O', add(o, [-0.45, -0.45]))), { runTime: 0.4 })
  s.wait(0.3)
  s.play(...same.map((a) => a.animate.moveTo(at(mul(v, 0.5), o))), { runTime: 1.8 })
  const spot = (t: number): Vec => [rx * Math.cos(start + 2 * PI * t), ry * Math.sin(start + 2 * PI * t)]
  const arrow = vector(v, YELLOW, o).setZIndex(3), dot = (t: number) => Dot({ point: at(spot(t), o), radius: 0.16, color: YELLOW }).setZIndex(5), mark = (t: number) => { const p = spot(t); return free('P', add(at(p, o), mul(p, 0.5 / Math.hypot(p[0], p[1]))), YELLOW) }
  const point = dot(0), label = mark(0)
  s.play(FadeIn(arrow), { runTime: 0.4 })
  s.remove(...same)
  s.play(FadeIn(point, { scale: 0.2 }), FadeIn(label), { runTime: 0.5 })
  s.wait(0.5)
  tween(s, [[arrow, (t) => vector(spot(t), YELLOW, o)], [point, dot], [label, mark]], 5.5, 40)
  s.wait(1)
})

export const TVSpaceLength = scene({ ignore: ['weak-match'], description: '공간벡터 a의 크기를 구하는 과정. 바닥의 직각삼각형에서 d² = a₁² + a₂²이고, 세워진 직각삼각형에서 |a|² = d² + a₃²이므로 |a|는 세 성분의 제곱을 더한 값의 제곱근이다. a = (1, 2, 2)이면 3이다' }, (s) => {
  const c: Camera = { az: -55, el: 25, o: [-6.2, -1.7], u: 1.8 }, [x, y, z]: P3 = [1, 2, 2], A: P3 = [x, 0, 0], B: P3 = [x, y, 0], T: P3 = [x, y, z], d = Math.hypot(x, y)
  const colors = { a: YELLOW, 'a_1': GREEN, 'a_2': RED, 'a_3': BLUE, d: ORANGE, 'a_1^2': GREEN, 'a_2^2': RED, 'a_3^2': BLUE, 'd^2': ORANGE, '|a|': YELLOW, '|a|^2': YELLOW }
  const tex = (parts: string[], at: Vec, fontSize = 50) => MathTex(...parts, { fontSize, colors }).moveTo(at)
  s.add(...[0, 1, 2].map((i) => line3(c, [i, 0, 0], [i, 3, 0], DARK_GRAY, 3)), ...[0, 1, 2, 3].map((i) => line3(c, [0, i, 0], [2, i, 0], DARK_GRAY, 3)), arrow3(c, O, [2.5, 0, 0], GRAY), arrow3(c, O, [0, 3.5, 0], GRAY), arrow3(c, O, [0, 0, 2.6], GRAY))
  const a = arrow3(c, O, T, YELLOW).setZIndex(4)
  const head = tex(['a', '=', '(', 'a_1', ',', 'a_2', ',', 'a_3', ')'], [-4.2, 3.4])
  s.play(GrowArrow(a), FadeIn(head), { runTime: 0.9 })
  const legs = [line3(c, O, A, GREEN, 9), line3(c, A, B, RED, 9), line3(c, B, T, BLUE, 9)], marks = [tex(['a_1'], add(see(c, [x / 2, 0, 0]), [-0.1, -0.45]), 44), tex(['a_2'], add(see(c, [x, y / 2, 0]), [0.35, -0.35]), 44), tex(['a_3'], add(see(c, [x, y, z / 2]), [0.5, 0]), 44)]
  for (const [i, leg] of legs.entries()) s.play(Create(leg), FadeIn(marks[i]!), { runTime: 0.6 })
  s.wait(0.3)

  // 공간에 누운 삼각형을 떼어 내 실제 모양으로 보여 준다
  const k = 0.85
  const lift = (inSpace: readonly P3[], flat: readonly Vec[], color: string) => {
    const from = area(inSpace.map((p) => see(c, p)), color, 0.45, 0)
    s.play(FadeIn(from), { runTime: 0.5 })
    s.play(Transform(from.copy(), area(flat, color, 0.45, 0)), { runTime: 1.2 })
  }
  const right = ([x0, y0]: Vec, w: number, h: number): Vec[] => [[x0, y0], [x0 + w * k, y0], [x0 + w * k, y0 + h * k]]
  const outline = ([p, q, r]: Vec[], colors3: readonly string[]) => [Line({ start: p!, end: q!, color: colors3[0]!, strokeWidth: 8 }), Line({ start: q!, end: r!, color: colors3[1]!, strokeWidth: 8 }), Line({ start: p!, end: r!, color: colors3[2]!, strokeWidth: 8 }), corner(q!, [-1, 0], [0, 1], 0.24)]
  s.play(Create(line3(c, O, B, ORANGE, 8)), FadeIn(tex(['d'], add(see(c, [x / 2, y / 2, 0]), [-0.15, 0.4]), 44)), { runTime: 0.6 })
  const one = right([0.75, 1.45], x, y), two = right([0.25, -1.25], d, z)
  lift([O, A, B], one, ORANGE)
  s.play(...outline(one, [GREEN, RED, ORANGE]).map((l) => FadeIn(l)), FadeIn(tex(['a_1'], [1.15, 1.1], 40)), FadeIn(tex(['a_2'], [2, 2.3], 40)), FadeIn(tex(['d'], [0.8, 2.45], 40)), { runTime: 0.5 })
  const floorEq = tex(['d^2', '=', 'a_1^2', '+', 'a_2^2'], [4.95, 2.35], 45)
  s.play(FadeIn(floorEq, { shift: [0.3, 0] }), { runTime: 0.7 })
  s.wait(0.8)
  lift([O, B, T], two, YELLOW)
  s.play(...outline(two, [ORANGE, BLUE, YELLOW]).map((l) => FadeIn(l)), FadeIn(tex(['d'], [1.2, -1.6], 40)), FadeIn(tex(['a_3'], [2.5, -0.4], 40)), FadeIn(tex(['|a|'], [0.75, -0.05], 40)), { runTime: 0.5 })
  const wallEq = tex(['|a|^2', '=', 'd^2', '+', 'a_3^2'], [4.95, -0.4], 45)
  s.play(FadeIn(wallEq, { shift: [0.3, 0] }), { runTime: 0.7 })
  s.wait(0.8)
  const all = tex(['|a|^2', '=', 'a_1^2', '+', 'a_2^2', '+', 'a_3^2'], [3.9, -2.3], 47), root = tex(['|a|', '=', String.raw`\sqrt{ {{a_1^2}} + {{a_2^2}} + {{a_3^2}} }`], [3.9, -3.35], 47)
  s.play(Indicate(wallEq.getPart('d^2')), Indicate(floorEq, { scaleFactor: 1.08, color: ORANGE }), { runTime: 0.9 })
  s.play(TransformMatchingTex(wallEq.copy(), all), { runTime: 2 })
  s.wait(0.6)
  s.play(TransformMatchingTex(all.copy(), root), { runTime: 1.6 })
  s.wait(0.6)
  const sample = tex(['a', '=', '(', '1', ',', '2', ',', '2', ')'], [-4.2, 3.4])
  for (const [i, color] of [[3, GREEN], [5, RED], [7, BLUE]] as const) sample.children[i]!.setColor(color)
  s.play(FadeOut(head), { runTime: 0.3 })
  s.play(FadeIn(sample), FadeIn(tex(['|a|', '=', String.raw`\sqrt{1^2 + 2^2 + 2^2}`, '=', '3'], [-3.65, -3.35], 42)), { runTime: 0.6 })
  s.wait(2)
})

// ── 내적: 같은 축의 성분끼리 만든 직사각형을 넓이 1인 칸으로 센다 ──────
const quadrant = (o: Vec, [left, right]: Vec, [low, high]: Vec) => VGroup(
  ...Array.from({ length: right - left + 1 }, (_, i) => Line({ start: add(o, [left + i, low]), end: add(o, [left + i, high]), color: left + i ? DARK_GRAY : WHITE, strokeWidth: 3 })),
  ...Array.from({ length: high - low + 1 }, (_, i) => Line({ start: add(o, [left, low + i]), end: add(o, [right, low + i]), color: low + i ? DARK_GRAY : WHITE, strokeWidth: 3 })),
)
const pointer = (o: Vec, v: Vec, color: string) => Arrow({ start: o, end: add(o, v), color, buff: 0 }).setZIndex(3)
const tiles = (corner: Vec, w: number, h: number, color: string) => VGroup(...Array.from({ length: w * h }, (_, i) => Rectangle({ width: 0.92, height: 0.92, color, fillOpacity: 0.65, strokeWidth: 0 }).moveTo(add(corner, [(i % w) + 0.5, Math.floor(i / w) + 0.5]))))
/** 축에 비친 두 성분을 떼어 내 직사각형의 두 변으로 놓고 칸을 채운다 */
function multiply(s: Stage, o: Vec, axis: 0 | 1, a: number, b: number, at: Vec, quick = 1) {
  const w = Math.abs(a), h = Math.abs(b), on = (k: number, side: number): Vec => (axis === 0 ? add(o, [k, side]) : add(o, [side, k]))
  const bars = [Line({ start: on(0, -0.12), end: on(a, -0.12), color: BLUE, strokeWidth: 12 }), Line({ start: on(0, 0.12), end: on(b, 0.12), color: ORANGE, strokeWidth: 12 })].map((l) => l.setZIndex(4))
  const sides = [Line({ start: add(at, [0, -0.12]), end: add(at, [w, -0.12]), color: BLUE, strokeWidth: 12 }), Line({ start: add(at, [-0.12, 0]), end: add(at, [-0.12, h]), color: ORANGE, strokeWidth: 12 })]
  s.play(...bars.map((b) => Create(b)), { runTime: 0.6 * quick })
  s.play(...bars.map((b, i) => ReplacementTransform(b, sides[i]!)), { runTime: 0.9 * quick })
  const area = tiles(at, w, h, a * b < 0 ? RED : GREEN)
  s.play(LaggedStart(...area.children.map((t) => FadeIn(t, { scale: 0.3 })), { lagRatio: 0.3, runTime: 0.8 * quick }))
  // 하나씩 넣은 칸을 묶음으로 바꿔 넣는다. 그래야 묶음째 지워진다
  s.remove(...area.children)
  s.add(area)
  return { area, sides }
}

export const TVDot = scene({ description: 'a = (3, 1)과 b = (2, 3)의 가로 성분 3과 2로 6칸, 세로 성분 1과 3으로 3칸짜리 직사각형을 만들어 합치면 9칸이다. 그래서 a · b = 9다' }, (s) => {
  const o: Vec = [-6.2, -1.9], a: Vec = [3, 1], b: Vec = [2, 3]
  s.add(quadrant(o, [0, 4], [0, 4]))
  s.play(GrowArrow(pointer(o, a, BLUE)), FadeIn(free('a', add(o, a, [0.35, 0.2]), BLUE)), GrowArrow(pointer(o, b, ORANGE)), FadeIn(free('b', add(o, b, [0.35, 0.25]), ORANGE)))
  s.play(...([[a, [a[0], 0], BLUE], [b, [b[0], 0], ORANGE], [a, [0, a[1]], BLUE], [b, [0, b[1]], ORANGE]] as [Vec, Vec, string][]).map(([p, q, color]) => Create(dashed(add(o, p), add(o, q), color, 5))), { runTime: 0.7 })
  const wide = multiply(s, o, 0, a[0], b[0], [0, -1.2]), tall = multiply(s, o, 1, a[1], b[1], [5, -1.2])
  s.wait(0.4)
  s.play(FadeOut(...wide.sides, ...tall.sides), { runTime: 0.3 })
  // 세운 3칸을 눕혀 6칸 위에 얹는다
  s.play(Rotate(tall.area, PI / 2), { runTime: 0.8 })
  s.play(tall.area.animate.moveTo([2.7, 1.3]), wide.area.animate.shift([1.2, 0]), { runTime: 1 })
  s.play(...[wide, tall].map((r) => r.area.animate.setFill({ color: YELLOW, opacity: 0.75 })), FadeIn(free('a · b = 9', [2.7, -2.3], YELLOW, 68)), { runTime: 0.6 })
  s.wait(1.8)
})

export const TVDotSwap = scene({ description: 'a₁b₁은 가로 a₁, 세로 b₁인 직사각형의 넓이다. 직사각형을 90도 돌리면 가로와 세로가 바뀌어 b₁a₁이 되지만 칸의 수는 그대로다. 그래서 a · b = b · a다' }, (s) => {
  const o: Vec = [-6.2, -1.7], a: Vec = [3, 1], b: Vec = [2, 3], colors = { a: BLUE, b: ORANGE, 'a_1': BLUE, 'a_2': BLUE, 'b_1': ORANGE, 'b_2': ORANGE }
  const tex = (parts: string[], at: Vec, fontSize = 52) => MathTex(...parts, { fontSize, colors }).moveTo(at)
  s.add(quadrant(o, [0, 4], [0, 4]))
  s.play(GrowArrow(pointer(o, a, BLUE)), FadeIn(tex(['a'], add(o, a, [0.35, 0.2]))), GrowArrow(pointer(o, b, ORANGE)), FadeIn(tex(['b'], add(o, b, [0.35, 0.25]))), { runTime: 0.8 })
  const first = tex(['a', String.raw`\cdot`, 'b', '=', 'a_1', 'b_1', '+', 'a_2', 'b_2'], [2.7, 3.1])
  s.play(FadeIn(first), { runTime: 0.6 })
  const boxes = ([[0, a[0], b[0], [-0.6, -0.6]], [1, a[1], b[1], [3.95, -1.1]]] as [0 | 1, number, number, Vec][]).map(([axis, w, h, at]) => {
    const { area, sides } = multiply(s, o, axis, w, h, at, 0.8), n = axis + 1
    const names = [tex([`a_${n}`], add(at, [w / 2, -0.55]), 44), tex([`b_${n}`], add(at, [-0.55, h / 2]), 44)]
    s.play(...names.map((l) => FadeIn(l)), Indicate(first.getPart(`a_${n}`), { color: WHITE }), Indicate(first.getPart(`b_${n}`), { color: WHITE }), { runTime: 0.6 })
    return { area, sides, names, w, h, middle: add(at, [w / 2, h / 2]) }
  })
  s.wait(0.6)
  // 직사각형을 돌리는 동안 식의 두 수도 자리를 바꾼다
  const second = tex(['a', String.raw`\cdot`, 'b', '=', 'b_1', 'a_1', '+', 'b_2', 'a_2'], [2.7, 3.1])
  s.play(TransformMatchingTex(first, second), ...boxes.flatMap(({ area, sides, names, w, h, middle }) => [area, ...sides].map((x) => Rotate(x, PI / 2, { aboutPoint: middle })).concat([names[0]!.animate.moveTo(add(middle, [h / 2 + 0.5, 0])), names[1]!.animate.moveTo(add(middle, [0, -w / 2 - 0.45]))] as never[])), { runTime: 2 })
  s.wait(0.8)
  const third = tex(['b', String.raw`\cdot`, 'a', '=', 'b_1', 'a_1', '+', 'b_2', 'a_2'], [2.7, -2.35])
  s.play(FadeIn(third), { runTime: 0.6 })
  s.play(...[second, third].map((f) => Indicate(VGroup(...f.children.slice(4)), { scaleFactor: 1.03 })), { runTime: 1 })
  s.play(FadeIn(MathTex('a', String.raw`\cdot`, 'b', '=', 'b', String.raw`\cdot`, 'a', { fontSize: 66, color: YELLOW }).moveTo([2.7, -3.4])), { runTime: 0.7 })
  s.wait(2)
})

export const TVDotSelf = scene({ description: 'a = (4, 3)을 자기 자신과 내적하면 a₁ × a₁인 정사각형 16칸과 a₂ × a₂인 정사각형 9칸이 된다. 이 25칸은 a를 한 변으로 하는 5 × 5 정사각형을 꼭 채우므로 a · a = |a|²이고, 제곱근을 구하면 a의 크기가 된다' }, (s) => {
  const q = 0.55, o: Vec = [-4.5, -0.95], a: Vec = [4, 3], at = (x: number, y: number): Vec => [o[0] + x * q, o[1] + y * q]
  const colors = { a: YELLOW, 'a_1': GREEN, 'a_2': RED, 'a_1^2': GREEN, 'a_2^2': RED, '|a|^2': YELLOW, '|a|': YELLOW }
  const tex = (parts: string[], p: Vec, fontSize = 50) => MathTex(...parts, { fontSize, colors }).moveTo(p)
  const side = (p: Vec, r: Vec, color: string) => Line({ start: p, end: r, color, strokeWidth: 9 }).setZIndex(3)
  /** 한 칸. u는 칸의 가로 방향 */
  const cell = (p: Vec, u: Vec, color: string) => { const v: Vec = [-u[1], u[0]], g = 0.05, spot = (i: number, j: number) => at(p[0] + u[0] * i + v[0] * j, p[1] + u[1] * i + v[1] * j); return area([spot(g, g), spot(1 - g, g), spot(1 - g, 1 - g), spot(g, 1 - g)], color, 0.7, 0) }
  s.play(GrowArrow(Arrow({ start: o, end: at(4, 3), color: YELLOW, buff: 0 }).setZIndex(4)), FadeIn(tex(['a'], at(2.75, 1.1), 48)), { runTime: 0.8 })
  const rows = [tex(['a', String.raw`\cdot`, 'a', '=', 'a_1', 'a_1', '+', 'a_2', 'a_2'], [0, 0]), tex(['a', String.raw`\cdot`, 'a', '=', 'a_1^2', '+', 'a_2^2'], [0, 0]), tex(['a', String.raw`\cdot`, 'a', '=', '|a|^2'], [0, 0])]
  alignTex(rows, '=', { buff: 0.62 }).moveTo([3.7, 2])
  s.play(FadeIn(rows[0]!), { runTime: 0.6 })
  // 같은 성분을 한 번은 가로로, 한 번은 세로로 쓴다
  const make = (n: 1 | 2, p: Vec, r: Vec, tiles: Vec[], names: Vec[], color: string) => {
    const base = side(p, r, color), copy = base.copy(), part = `a_${n}`
    const label = tex([part], names[2]!, 42)
    s.play(Create(base), FadeIn(label), Indicate(rows[0]!.getPart(part), { color: WHITE }), { runTime: 0.7 })
    s.play(Rotate(copy, -PI / 2, { aboutPoint: p }), { runTime: 0.8 })
    s.play(FadeIn(tex([part], names[1]!, 42)), Indicate(rows[0]!.getPart(part, 1), { color: WHITE }), { runTime: 0.5 })
    const group = tiles.map((t) => cell(t, [1, 0], color))
    s.play(label.animate({ runTime: 0.6 }).moveTo(names[0]!), LaggedStart(...group.map((t) => FadeIn(t, { scale: 0.3 })), { lagRatio: 0.15, runTime: 1 }))
    return group
  }
  const block = (n: number, x0: number, y0: number): Vec[] => Array.from({ length: n * n }, (_, i) => [x0 + (i % n), y0 + Math.floor(i / n)])
  const green = make(1, o, at(4, 0), block(4, 0, -4), [at(2, -4.75), at(-0.8, -2), at(2, -0.8)], GREEN), red = make(2, at(4, 0), at(4, 3), block(3, 4, 0), [at(7.75, 1.5), at(5.5, 3.75), at(4.8, 1.5)], RED)
  s.play(TransformMatchingTex(rows[0]!.copy(), rows[1]!, { match: { 'a_1': 'a_1^2', 'a_2': 'a_2^2' } }), { runTime: 2 })
  s.play(FadeIn(tex(['16', '+', '9', '=', '25'], [3.7, -0.75], 46)), { runTime: 0.5 })
  s.wait(0.5)
  // 16칸과 9칸이 a를 한 변으로 하는 5 × 5 정사각형을 채운다
  const u: Vec = [a[0] / 5, a[1] / 5], v: Vec = [-u[1], u[0]], goal = Array.from({ length: 25 }, (_, i) => cell([u[0] * (i % 5) + v[0] * Math.floor(i / 5), u[1] * (i % 5) + v[1] * Math.floor(i / 5)], u, YELLOW))
  s.play(LaggedStart(...[...green, ...red].map((t, i) => ReplacementTransform(t.copy(), goal[i]!)), { lagRatio: 0.12, runTime: 2.6 }))
  const size = tex(['|a|'], at(-2.1, 1.4), 42)
  s.play(Create(area([o, at(4, 3), at(1, 7), at(-3, 4)], YELLOW, 0, 7)), FadeIn(size), { runTime: 0.8 })
  s.play(TransformMatchingTex(rows[1]!.copy(), rows[2]!), { runTime: 1.8 })
  s.wait(0.6)
  s.play(FadeIn(tex([String.raw`\sqrt{ {{a}} \cdot {{a}} }`, '=', '|a|'], [3.7, -2], 68)), { runTime: 0.8 })
  s.play(FadeIn(tex([String.raw`\sqrt{25}`, '=', '5'], [3.7, -3.25], 46)), { runTime: 0.5 })
  s.wait(2)
})

// ── 내적과 각도 ──────────────────────────────────────────────
const COS = String.raw`\cos\theta`, BCOS = String.raw`|b|\cos\theta`, BSIN = String.raw`|b|\sin\theta`, AB = String.raw`a \cdot b`, ABCOS = String.raw`|a||b|\cos\theta`

export const TVDotCosine = scene({ ignore: ['weak-match'], description: 'a, b, a − b로 된 삼각형에 수선을 그어 피타고라스 정리로 |a − b|²을 구하고, 같은 값을 내적으로도 전개한다. 두 식에서 같은 항을 지우면 a · b = |a||b| cos θ가 남는다' }, (s) => {
  const o: Vec = [-6.6, -2.45], la = 4.2, lb = 2.7, turn = 52 * DEGREES, foot = lb * Math.cos(turn), high = lb * Math.sin(turn), A = add(o, [la, 0]), B = add(o, [foot, high]), F = add(o, [foot, 0])
  const D2 = '|a-b|^2', colors = { a: BLUE, b: ORANGE, '|a|': BLUE, '|a|^2': BLUE, '|b|^2': ORANGE, [BCOS]: GREEN, [BSIN]: RED, [D2]: YELLOW, 'a-b': YELLOW, [ABCOS]: GREEN, [AB]: PINK, [String.raw`b \cdot a`]: PINK, [String.raw`a \cdot a`]: BLUE, [String.raw`b \cdot b`]: ORANGE }
  const tex = (parts: string[], fontSize = 42) => MathTex(...parts, { fontSize, colors })
  const go = (p: Vec, r: Vec, color: string) => Arrow({ start: p, end: r, color, buff: 0 }).setZIndex(3)
  s.play(GrowArrow(go(o, A, BLUE)), FadeIn(tex(['a'], 48).moveTo(add(A, [0.35, 0.1]))), GrowArrow(go(o, B, ORANGE)), FadeIn(tex(['b'], 48).moveTo(add(o, [0.5, 1.3]))), { runTime: 0.9 })
  s.play(GrowArrow(go(B, A, YELLOW)), FadeIn(tex(['a-b'], 48).moveTo(add(o, [foot + 2.05, 1.4]))), Create(Arc({ radius: 0.6, angle: turn, strokeWidth: 6 }).shift(o)), FadeIn(MathTex(String.raw`\theta`, { fontSize: 42 }).moveTo(add(o, [0.92, 0.42]))), { runTime: 0.9 })
  s.wait(0.3)
  // b의 끝에서 a로 수선을 긋는다
  s.play(Create(dashed(B, F, RED, 9)), FadeIn(corner(F, [1, 0], [0, 1], 0.28)), { runTime: 0.7 })
  const near = VGroup(Line({ start: add(o, [0, -0.2]), end: add(F, [0, -0.2]), color: GREEN, strokeWidth: 9 })), far = VGroup(Line({ start: add(F, [0, -0.2]), end: add(A, [0, -0.2]), color: WHITE, strokeWidth: 9 }))
  const n1 = tex([BCOS], 36).moveTo(add(o, [foot / 2, -0.6])), n2 = tex([BSIN], 32).moveTo(add(F, [0.78, 0.55])), n3 = tex(['|a|', '-', BCOS], 36).moveTo(add(o, [foot + 1.6, -0.6]))
  s.play(FadeIn(near), FadeIn(n1), { runTime: 0.6 })
  s.play(FadeIn(n2), { runTime: 0.4 })
  s.play(FadeIn(far), FadeIn(n3), { runTime: 0.6 })
  s.wait(0.4)

  const law = tex([D2, '=', '(', '|a|', '-', BCOS, ')^2', '+', '(', BSIN, ')^2']), open = tex([D2, '=', '|a|^2', '-2', ABCOS, '+', '|b|^2', String.raw`(\cos^2\theta + \sin^2\theta)`])
  const dots = tex([D2, '=', String.raw`(a-b) \cdot (a-b)`, '=', String.raw`a \cdot a`, '-', AB, '-', String.raw`b \cdot a`, '+', String.raw`b \cdot b`]), inner = tex([D2, '=', '|a|^2', '-2', AB, '+', '|b|^2']), short = tex([D2, '=', '|a|^2', '-2', ABCOS, '+', '|b|^2'])
  // 첫 항이 모두 같으므로 왼쪽 끝을 맞추면 등호도 맞는다
  const rows = [law, open, dots, inner], left = -6.6
  rows.forEach((f, i) => f.shift([left - f.getEdge([-1, 0])[0], 3.4 - i * 0.98 - f.getPart('=').getCenter()[1]]))
  short.shift(sub(open.getPart('=').getCenter(), short.getPart('=').getCenter()))
  // 오른쪽 직각삼각형: 빗변² = 밑변² + 높이²
  const triangle = area([F, A, B], YELLOW, 0.3, 0)
  s.play(FadeIn(triangle), { runTime: 0.5 })
  s.play(TransformMatchingTex(VGroup(n3.copy(), n2.copy()), law), { runTime: 1.6 })
  s.wait(0.9)
  s.play(TransformMatchingTex(law.copy(), open), { runTime: 2 })
  s.wait(0.4)
  s.play(Indicate(open.children.at(-1)!, { scaleFactor: 1.1 }), { runTime: 0.8 })
  s.play(TransformMatchingTex(open, short), { runTime: 1 })
  s.wait(0.8)
  // 같은 길이를 내적으로 전개한다
  s.play(FadeOut(triangle), FadeIn(dots), { runTime: 0.8 })
  s.wait(0.9)
  s.play(TransformMatchingTex(dots.copy(), inner, { match: { [String.raw`a \cdot a`]: '|a|^2', [String.raw`b \cdot b`]: '|b|^2' } }), { runTime: 2 })
  s.wait(0.6)
  s.play(...[D2, '|a|^2', '|b|^2'].flatMap((part) => [short, inner].map((f) => Cancel(f.getPart(part)))), { runTime: 1 })
  s.play(...[short, inner].flatMap((f) => [Cancel(f.getPart('-2'))]), { runTime: 0.7 })
  s.wait(0.4)
  const end = MathTex(AB, '=', ABCOS, { fontSize: 66, colors }).moveTo([2.95, -2.3])
  s.play(TransformMatchingTex(VGroup(short.getPart(ABCOS).copy(), inner.getPart(AB).copy()), end), { runTime: 1.8 })
  s.play(FadeIn(Rectangle({ width: end.getWidth() + 0.7, height: 1.25, color: YELLOW, strokeWidth: 5 }).moveTo(end)), { runTime: 0.5 })
  s.wait(2.2)
})

export const TVRightAngle = scene({ description: 'a · b = |a||b| cos θ에서 θ가 π/2이면 a 위에 비친 b의 길이가 0이 되어 내적이 0이다. 거꾸로 내적이 0이면 |a|와 |b|는 0이 아니므로 cos θ = 0이고, 0에서 π까지의 각 가운데 cos θ가 0인 것은 π/2뿐이다' }, (s) => {
  const o: Vec = [-4.1, 0.55], r = 2.3, HALF = String.raw`\frac{\pi}{2}`, colors = { a: BLUE, b: ORANGE, '|a|': BLUE, '|b|': ORANGE, [COS]: GREEN, [String.raw`\cos\frac{\pi}{2}`]: GREEN, '0': GREEN, [HALF]: YELLOW }
  const tex = (parts: string[], at: Vec, fontSize = 50) => MathTex(...parts, { fontSize, colors }).moveTo(at)
  // 아래: cos 그래프. b가 도는 각과 점의 자리가 함께 움직인다
  const g: Vec = [-6.3, -2.35], gw = 4.5, gh = 0.95, on = (deg: number): Vec => [g[0] + (gw * deg) / 180, g[1] + gh * Math.cos(deg * DEGREES)]
  const curve = VGroup(...Array.from({ length: 36 }, (_, i) => Line({ start: on(i * 5), end: on(i * 5 + 5), color: i < 18 ? GREEN : RED, strokeWidth: 6 })))
  s.add(Arrow({ start: g, end: add(g, [gw + 0.6, 0]), color: GRAY, buff: 0, strokeWidth: 4 }), Line({ start: add(g, [0, -1.15]), end: add(g, [0, 1.15]), color: GRAY }), curve, tex([COS], add(g, [0.95, 1.2]), 38), MathTex(String.raw`\theta`, { fontSize: 40 }).moveTo(add(g, [gw + 0.9, 0])), MathTex('\\pi', { fontSize: 36 }).moveTo(add(g, [gw, 0.35])), Line({ start: add(o, [-r - 0.2, 0]), end: add(o, [r + 0.4, 0]), color: DARK_GRAY }))
  s.play(GrowArrow(Arrow({ start: o, end: add(o, [r + 0.2, 0]), color: BLUE, buff: 0 })), FadeIn(tex(['a'], add(o, [r + 0.55, 0]), 48)), { runTime: 0.6 })
  const make = (deg: number) => {
    const t = deg * DEGREES, x = Math.cos(t) * r, tip = add(o, [x, Math.sin(t) * r]), color = x < -0.005 ? RED : GREEN, spot = on(deg), flat = Math.abs(x) < 0.01 ? 0.01 : x, up = Math.abs(spot[1] - g[1]) < 0.01 ? 0.01 : spot[1] - g[1]
    return VGroup(Line({ start: tip, end: add(o, [flat, 0]), strokeWidth: 3 }), Line({ start: o, end: add(o, [flat, 0]), color, strokeWidth: 15 }), Arrow({ start: o, end: tip, color: ORANGE, buff: 0 }), Arc({ radius: 0.55, angle: t, strokeWidth: 5 }).shift(o), Line({ start: [spot[0], g[1]], end: [spot[0], g[1] + up], color, strokeWidth: 8 }), Dot({ point: spot, radius: 0.13 }))
  }
  const name = (deg: number) => tex(['b'], add(o, [Math.cos(deg * DEGREES) * (r + 0.35), Math.sin(deg * DEGREES) * (r + 0.35)]), 48), shape = make(35), b = name(35)
  const turnTo = (from: number, to: number, seconds: number) => tween(s, [[shape, (t) => make(mix(from, to, t))], [b, (t) => name(mix(from, to, t))]], seconds, Math.max(8, Math.round(Math.abs(to - from) / 6)))
  s.play(FadeIn(shape), FadeIn(b), { runTime: 0.6 })
  const rows = [tex(['a', String.raw`\cdot`, 'b', '=', '|a|', '|b|', COS], [0, 0]), tex(['a', String.raw`\cdot`, 'b', '=', '|a|', '|b|', String.raw`\cos\frac{\pi}{2}`], [0, 0]), tex(['a', String.raw`\cdot`, 'b', '=', '|a|', '|b|', String.raw`\times`, '0', '=', '0'], [0, 0])]
  alignTex(rows, '=', { buff: 0.4 }).moveTo([3.4, 2.15])
  s.play(FadeIn(rows[0]!), { runTime: 0.6 })
  s.wait(0.4)
  // θ = π/2 → a · b = 0
  turnTo(35, 90, 1.8)
  const square = corner(o, [1, 0], [0, 1], 0.4), half = MathTex(HALF, { fontSize: 38, color: YELLOW }).moveTo(add(g, [gw / 2 + 0.35, 0.62]))
  s.play(FadeIn(square), FadeIn(half), { runTime: 0.4 })
  s.play(TransformMatchingTex(rows[0]!.copy(), rows[1]!, { match: { [COS]: String.raw`\cos\frac{\pi}{2}` } }), { runTime: 1.8 })
  s.wait(0.3)
  s.play(TransformMatchingTex(rows[1]!.copy(), rows[2]!, { match: { [String.raw`\cos\frac{\pi}{2}`]: '0' } }), { runTime: 1.8 })
  s.play(Indicate(rows[2]!.children.at(-1)!, { scaleFactor: 1.6 }), { runTime: 0.8 })
  s.wait(0.5)
  // a · b = 0 → θ = π/2
  const zero = tex(['|a|', '|b|', COS, '=', '0'], [1.8, -0.45]), nonzero = tex(['|a|', ',', String.raw`\,`, '|b|', String.raw`\neq 0`], [5.6, -0.45], 38), only = tex([COS, '=', '0'], [2, -1.6]), angle = tex([String.raw`\Rightarrow`, String.raw`\;\theta`, '=', HALF], [5.15, -1.6])
  s.play(FadeOut(square), Create(Line({ start: [0.4, 0.3], end: [6.6, 0.3], color: DARK_GRAY })), FadeIn(zero), { runTime: 0.6 })
  turnTo(90, 150, 1)
  turnTo(150, 40, 1.6)
  s.play(FadeIn(nonzero), { runTime: 0.4 })
  s.play(Cancel(zero.getPart('|a|')), Cancel(zero.getPart('|b|')), { runTime: 0.7 })
  s.play(TransformMatchingTex(VGroup(...zero.children.slice(2).map((p) => p.copy())), only), { runTime: 1.4 })
  turnTo(40, 90, 1.3)
  s.play(FadeIn(square), Indicate(half, { scaleFactor: 1.5 }), FadeIn(angle), { runTime: 0.8 })
  s.wait(0.4)
  s.play(FadeIn(MathTex('a', String.raw`\perp`, 'b', String.raw`\iff`, 'a', String.raw`\cdot`, 'b', '=', '0', { fontSize: 54, color: YELLOW }).moveTo([3.35, -3.1])), { runTime: 0.7 })
  s.wait(2.2)
})
