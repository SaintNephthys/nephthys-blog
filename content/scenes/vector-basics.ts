// "그림으로 보는 벡터의 기초"(content/posts/vector-basics-visual.html)의 장면
import { add, alignTex, Arc, Arrow, BLUE, Cancel, Circle, Create, DEGREES, Dot, FadeIn, FadeOut, GRAY, GREEN, GrowArrow, Line, linear, MathTex, mul, ORANGE, PINK, Polygon, RED, ReplacementTransform, scene, sub, Transform, TransformMatchingTex, VGroup, WHITE, YELLOW, type Vec } from 'tokuri'
import { at, grid, UNIT, vector } from './lib/linear.ts'
import { coord, dashed, num, rename, subtitles, tag, type Stage } from './lib/subtitle.ts'

const plane = (o: Vec) => grid(undefined, 10, o)
const size = ([x, y, z = 0]: Vec) => Math.hypot(x, y, z)
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1]
const angleOf = ([x, y]: Vec) => Math.atan2(y, x)

/** 각도를 조금씩 바꿔 가며 다시 그린다. 직선으로 옮기는 Transform도 이렇게 나누면 원을 따라 움직인다 */
function sweep(s: Stage, shape: ReturnType<typeof VGroup>, make: (degrees: number) => ReturnType<typeof VGroup>, from: number, to: number, seconds: number) {
  const steps = Math.round(Math.abs(to - from) / 10)
  for (let i = 1; i <= steps; i++) s.play(Transform(shape, make(from + ((to - from) * i) / steps)), { runTime: seconds / steps, rateFunc: linear })
}

export const VBUnitCircle = scene({ description: '반지름 1인 원 위의 점이 각도에 따라 움직인다. 점의 가로 좌표가 코사인, 세로 좌표가 사인이고, 각도가 90도를 넘으면 코사인은 음수가 된다' }, (s) => {
  const say = subtitles(s), c: Vec = [-2.6, 0.5], r = 2.5
  const make = (deg: number) => {
    const p: Vec = [Math.cos(deg * DEGREES), Math.sin(deg * DEGREES)], foot = add(c, [p[0] * r, 0]), tip = add(c, mul(p, r))
    return VGroup(Line({ start: c, end: foot, color: GREEN, strokeWidth: 9 }), Line({ start: foot, end: tip, color: RED, strokeWidth: 9 }), Line({ start: c, end: tip, color: YELLOW, strokeWidth: 6 }), Arc({ radius: 0.6, angle: deg * DEGREES }).shift(c), Dot({ point: tip, radius: 0.13, color: YELLOW }))
  }
  const values = (deg: number) => VGroup(
    tag(`θ = ${deg}°`, [4, 2.4], WHITE, false, 54), tag(`cos θ = ${num(Math.cos(deg * DEGREES))}`, [4, 1.2], GREEN, false, 54), tag(`sin θ = ${num(Math.sin(deg * DEGREES))}`, [4, 0], RED, false, 54),
  )
  s.add(Line({ start: add(c, [-3.1, 0]), end: add(c, [3.1, 0]), color: GRAY, strokeWidth: 3 }), Line({ start: add(c, [0, -3]), end: add(c, [0, 3]), color: GRAY, strokeWidth: 3 }))
  s.play(Create(Circle({ radius: r, color: WHITE }).shift(c)))
  say('반지름이 1인 원을 단위원이라 한다', 0.8)
  const shape = make(30)
  s.play(FadeIn(shape))
  let shown = values(30)
  s.play(FadeIn(shown), { runTime: 0.4 })
  say('가로 길이가 cos, 세로 길이가 sin', 1.2)
  sweep(s, shape, make, 30, 60, 1)
  shown = rename(s, shown, values(60))
  say('각이 커지면 cos은 줄고 sin은 커진다', 1)
  sweep(s, shape, make, 60, 150, 2.2)
  rename(s, shown, values(150))
  say('90도를 넘으면 cos은 음수가 된다', 1.4)
})

export const VBGeneralCircle = scene({ description: '반지름이 2인 원 위의 점 (1.2, 1.6)을 반지름으로 나누면 단위원 위의 점 (0.6, 0.8)이 된다. 두 삼각형은 닮음이므로 각도가 같고, x ÷ r이 코사인, y ÷ r이 사인이다' }, (s) => {
  const say = subtitles(s), c: Vec = [-3.2, 0.5], k = 1.25, r = 2, [x, y]: Vec = [1.2, 1.6]
  const on = (scale: number): Vec => add(c, mul([x, y], k * scale))
  const triangle = (scale: number) => Polygon({ vertices: [c, [on(scale)[0], c[1]], on(scale)], color: BLUE, fillOpacity: 0.45, strokeWidth: 0 })
  s.add(Line({ start: add(c, [-3.1, 0]), end: add(c, [3.1, 0]), color: GRAY, strokeWidth: 3 }), Line({ start: add(c, [0, -3]), end: add(c, [0, 3]), color: GRAY, strokeWidth: 3 }))
  s.play(Create(Circle({ radius: r * k, color: WHITE }).shift(c)))
  const foot: Vec = [on(1)[0], c[1]], big = triangle(1)
  s.play(FadeIn(big, VGroup(Line({ start: c, end: foot, color: GREEN, strokeWidth: 9 }), Line({ start: foot, end: on(1), color: RED, strokeWidth: 9 }), Line({ start: c, end: on(1), color: YELLOW, strokeWidth: 6 }), Arc({ radius: 0.45, angle: Math.atan2(y, x) }).shift(c), Dot({ point: on(1), radius: 0.13, color: YELLOW }))))
  s.play(FadeIn(tag('x', add(foot, [-0.55, -0.45]), GREEN, false), tag('y', add(foot, [0.35, 1]), RED, false), tag('r', add(on(0.65), [-0.35, 0.3]), YELLOW, false)), { runTime: 0.5 })
  s.play(FadeIn(tag(`r = ${num(r)},  (x, y) = ${coord([x, y])}`, [3.5, 2.6], WHITE, false, 44)), { runTime: 0.5 })
  say('반지름이 r인 원 위의 점 (x, y)', 1.2)
  const small = triangle(1)
  s.play(Create(Circle({ radius: k, color: WHITE, strokeWidth: 3 }).shift(c)))
  s.play(ReplacementTransform(small, triangle(1 / r).setFill({ color: YELLOW, opacity: 0.6 })), { runTime: 1.6 })
  say('r로 나누면 단위원으로 줄어든다', 1)
  s.play(FadeIn(tag(`cos θ = x ÷ r = ${num(x / r)}`, [3.5, 1.2], GREEN, false, 50)))
  s.play(FadeIn(tag(`sin θ = y ÷ r = ${num(y / r)}`, [3.5, 0], RED, false, 50)))
  say('각이 같으면 비율도 항상 같다', 1.6)
})

export const VBMagnitude = scene({ description: '벡터 (4, 3)을 빗변으로 하는 직각삼각형에서 크기는 5이고, 가로축과 이루는 각이 방향이다', ignore: ['offscreen'] }, (s) => {
  const say = subtitles(s), o: Vec = [-3.6, -1.9], v: Vec = [4, 3]
  s.add(plane(o))
  s.play(GrowArrow(vector(v, YELLOW, o)), FadeIn(tag(`v = ${coord(v)}`, add(at(v, o), [0, 0.55]), YELLOW)))
  say('화살표의 길이가 벡터의 크기다', 0.8)
  s.play(GrowArrow(vector([v[0], 0], GREEN, o)), FadeIn(tag(num(v[0]), add(at([v[0] / 2, 0], o), [0, -0.5]), GREEN)))
  s.play(GrowArrow(vector([0, v[1]], RED, o, [v[0], 0])), FadeIn(tag(num(v[1]), add(at([v[0], v[1] / 2], o), [0.5, 0]), RED, false)))
  say('피타고라스 정리로 크기를 구한다')
  s.play(FadeIn(tag(`√(4² + 3²) = ${num(size(v))}`, [4.7, 2.4], YELLOW)))
  s.wait(1)
  const turn = angleOf(v)
  s.play(Create(Arc({ radius: 1.1, angle: turn, strokeWidth: 6 }).shift(o)), FadeIn(tag(`θ ≈ ${num(turn / DEGREES, 1)}°`, add(o, [2.35, 0.5]))))
  say('가로축과 이루는 각이 방향이다', 1.4)
})

export const VBUnitVector = scene({ description: '벡터 (4, 3)을 크기 5로 나누면 방향은 같고 크기가 1인 단위벡터 (0.8, 0.6)이 된다', ignore: ['offscreen'] }, (s) => {
  const say = subtitles(s), o: Vec = [-2.4, -1.4], v: Vec = [4, 3], unit = mul(v, 1 / size(v))
  s.add(plane(o))
  const long = vector(v, BLUE, o), short = vector(unit, YELLOW, o).setZIndex(3)
  s.play(GrowArrow(long), FadeIn(tag(`v = ${coord(v)}`, add(at(v, o), [1.6, 0]), BLUE)))
  say(`v의 크기는 ${num(size(v))}다`, 0.8)
  s.play(Create(Circle({ radius: UNIT, color: WHITE, strokeWidth: 3 }).shift(o)))
  say('원은 크기가 1인 곳이다', 0.8)
  s.play(ReplacementTransform(long.copy(), short), { runTime: 1.6 })
  say('크기로 나누면 길이만 1로 줄어든다', 0.8)
  s.play(FadeIn(tag(`v ÷ ${num(size(v))} = ${coord([unit[0], unit[1]])}`, add(o, [3.4, 0.45]), YELLOW)))
  say('방향은 그대로인 단위벡터다', 1.4)
})

export const VBEquality = scene({ description: '서로 다른 곳에서 시작하지만 크기와 방향이 같은 두 벡터를 평행하게 옮기면 완전히 겹친다', ignore: ['offscreen'] }, (s) => {
  const say = subtitles(s), v: Vec = [3, 1], from: Vec = [-4, 0], to: Vec = [1, -1]
  const a = vector(v, BLUE, [0, 0], from), b = vector(v, ORANGE, [0, 0], to), by = sub(at(from), at(to))
  s.add(plane([0, 0]))
  s.play(GrowArrow(a), FadeIn(tag('a', add(at(add(from, mul(v, 0.5))), [-0.2, 0.6]), BLUE)))
  const name = tag('b', add(at(add(to, mul(v, 0.5))), [0.2, -0.6]), ORANGE)
  s.play(GrowArrow(b), FadeIn(name))
  say('시작점이 서로 다른 두 벡터', 0.8)
  s.play(b.animate.shift(by), name.animate.shift(by), { runTime: 2 })
  say('평행하게 옮기면 꼭 겹친다', 0.8)
  s.play(FadeIn(tag('a = b', [3, 2.4], YELLOW, true, 60)))
  say('크기와 방향이 같으면 같은 벡터다', 1.4)
})

export const VBScalar = scene({ description: '벡터 (2, 1)에 2, 0.5, −1을 곱하면 같은 직선 위에서 길어지고, 짧아지고, 반대로 뒤집힌다', ignore: ['offscreen'] }, (s) => {
  const say = subtitles(s), o: Vec = [-0.6, 0], v: Vec = [2, 1]
  const arrow = vector(v, YELLOW, o), label = (k: number) => tag(`${k === 1 ? '' : k === -1 ? '−' : num(k)}v = ${coord([v[0] * k, v[1] * k])}`, add(at(mul(v, k), o), [0, k > 0 ? 0.6 : -0.6]), YELLOW)
  s.add(plane(o), Line({ start: at(mul(v, -2.2), o), end: at(mul(v, 2.7), o), color: BLUE, strokeWidth: 3, strokeOpacity: 0.7 }))
  s.play(GrowArrow(arrow))
  let name = label(1)
  s.play(FadeIn(name), { runTime: 0.4 })
  for (const [k, text] of [[2, '2를 곱하면 2배로 길어진다'], [0.5, '0.5를 곱하면 절반이 된다'], [-1, '음수를 곱하면 방향이 뒤집힌다']] as const) {
    say(text)
    s.play(FadeOut(name), Transform(arrow, vector(mul(v, k), YELLOW, o)), { runTime: 1.2 })
    name = label(k)
    s.play(FadeIn(name), { runTime: 0.3 })
    s.wait(0.8)
  }
  say('어느 경우든 같은 직선 위에 있다', 1.2)
})

export const VBSum = scene({ description: '벡터 a = (3, 1)과 b = (1, 2)로 평행사변형을 만들면 대각선이 합 (4, 3)이다', ignore: ['offscreen'] }, (s) => {
  const say = subtitles(s), o: Vec = [-2.4, -1.9], a: Vec = [3, 1], b: Vec = [1, 2], c = add(a, b)
  const va = vector(a, BLUE, o), vb = vector(b, ORANGE, o), a2 = va.copy(), b2 = vb.copy()
  s.add(plane(o))
  s.play(GrowArrow(va), FadeIn(tag(`a = ${coord(a)}`, add(at(a, o), [1.6, -0.2]), BLUE)))
  s.play(GrowArrow(vb), FadeIn(tag(`b = ${coord(b)}`, add(at(b, o), [-1.6, 0.2]), ORANGE)))
  say('두 벡터를 한 점에서 시작한다', 0.8)
  s.add(a2, b2)
  s.play(b2.animate.shift(sub(at(a, o), o)), a2.animate.shift(sub(at(b, o), o)), { runTime: 1.8 })
  say('나란히 옮기면 평행사변형이 된다', 0.8)
  s.play(GrowArrow(vector(c, YELLOW, o)), FadeIn(tag(`a + b = ${coord([c[0], c[1]])}`, add(at(c, o), [0, 0.6]), YELLOW)), { runTime: 1.4 })
  say('대각선이 두 벡터의 합이다', 1.4)
})

export const VBDifference = scene({ description: 'b의 끝에서 a의 끝으로 그은 화살표가 a − b = (2, −1)이고, 시작점을 원점으로 옮겨도 같은 벡터다', ignore: ['offscreen'] }, (s) => {
  const say = subtitles(s), o: Vec = [-2.4, -0.8], a: Vec = [3, 1], b: Vec = [1, 2], d = sub(a, b)
  s.add(plane(o))
  s.play(GrowArrow(vector(a, BLUE, o)), FadeIn(tag(`a = ${coord(a)}`, add(at(a, o), [1.6, 0]), BLUE)))
  s.play(GrowArrow(vector(b, ORANGE, o)), FadeIn(tag(`b = ${coord(b)}`, add(at(b, o), [-0.2, 0.6]), ORANGE)))
  say('a − b는 b에서 a로 가는 벡터다', 0.8)
  const diff = vector(d, YELLOW, o, b)
  s.play(GrowArrow(diff), FadeIn(tag(`a − b = ${coord([d[0], d[1]])}`, add(at(add(b, mul(d, 0.5)), o), [2.1, 0.55]), YELLOW)), { runTime: 1.4 })
  say('b에 a − b를 더하면 a가 된다', 1)
  s.play(diff.copy().animate.shift(sub(o, at(b, o))), { runTime: 1.6 })
  say('원점으로 옮기면 좌표가 보인다', 1.4)
})

// 3차원: 좌표를 정해진 방향으로 눌러 평면에 그린다. x는 왼쪽 아래, y는 오른쪽, z는 위
type Vec3D = readonly [number, number, number]
const O3: Vec = [-2, -0.8]
const flat = ([x, y, z]: Vec3D): Vec => [O3[0] - 0.7 * x + 1.3 * y, O3[1] - 0.55 * x + 1.3 * z]
const arrow3 = (from: Vec3D, to: Vec3D, color: string) => Arrow({ start: flat(from), end: flat(to), color, buff: 0 })
const axes = () => VGroup(
  ...([[2.9, 0, 0], [0, 4.2, 0], [0, 0, 2.9]] as Vec3D[]).map((end) => Arrow({ start: O3, end: flat(end), color: GRAY, strokeWidth: 4, buff: 0 })),
  tag('x', add(flat([2.9, 0, 0]), [-0.4, 0]), GRAY, false), tag('y', add(flat([0, 4.2, 0]), [0.4, 0]), GRAY, false), tag('z', add(flat([0, 0, 2.9]), [0.4, 0]), GRAY, false),
)

export const VBSpace = scene({ description: '공간에서 x축으로 2, y축으로 3, z축으로 2만큼 차례로 가면 벡터 (2, 3, 2)의 끝에 닿는다' }, (s) => {
  const say = subtitles(s), v: Vec3D = [2, 3, 2], [x, y, z] = v
  s.add(axes())
  say('축이 하나 늘어 숫자가 3개가 된다', 0.8)
  s.play(GrowArrow(arrow3([0, 0, 0], [x, 0, 0], GREEN)))
  say(`x축 방향으로 ${x}만큼 간다`, 0.3)
  s.play(GrowArrow(arrow3([x, 0, 0], [x, y, 0], RED)))
  say(`y축 방향으로 ${y}만큼 간다`, 0.3)
  s.play(GrowArrow(arrow3([x, y, 0], v, BLUE)))
  say(`z축 방향으로 ${z}만큼 올라간다`, 0.3)
  s.play(GrowArrow(arrow3([0, 0, 0], v, YELLOW)), FadeIn(tag(`v = ${coord(v)}`, add(flat(v), [1.7, 0.4]), YELLOW, false)), { runTime: 1.4 })
  say('시작점에서 끝까지가 공간벡터다', 1.4)
})

export const VBAxes = scene({ description: 'x, y, z축 위의 점은 나머지 두 좌표가 0이고, 각 축에서 길이가 1인 벡터가 i, j, k다' }, (s) => {
  const say = subtitles(s)
  const spots = [[[2, 0, 0], GREEN, [-1.5, 0]], [[0, 3, 0], RED, [0, -0.6]], [[0, 0, 2], BLUE, [-1.5, 0]]] as const
  s.add(axes())
  say('축 위의 점은 좌표 두 개가 0이다', 0.6)
  const marks = spots.map(([p, color, by]) => VGroup(Dot({ point: flat(p), radius: 0.14, color }), tag(coord(p), add(flat(p), by), color, false)))
  for (const mark of marks) s.play(FadeIn(mark), { runTime: 0.7 })
  s.wait(1)
  s.play(...marks.map((mark) => FadeOut(mark)), { runTime: 0.5 })
  say('각 축에서 길이가 1인 벡터', 0.4)
  const units = [['i = (1, 0, 0)', [1, 0, 0], GREEN, [-1.7, 0.15]], ['j = (0, 1, 0)', [0, 1, 0], RED, [1.1, -0.6]], ['k = (0, 0, 1)', [0, 0, 1], BLUE, [1.75, 0]]] as const
  for (const [name, end, color, by] of units) s.play(GrowArrow(arrow3([0, 0, 0], end, color)), FadeIn(tag(name, add(flat(end), by), color, false)), { runTime: 0.9 })
  say('모든 공간벡터는 i, j, k로 만든다', 1.4)
})

export const VBSpaceMagnitude = scene({ description: '벡터 (1, 2, 2)의 크기는 바닥의 대각선과 높이로 피타고라스 정리를 두 번 써서 3이 된다' }, (s) => {
  const say = subtitles(s), v: Vec3D = [1, 2, 2], [x, y, z] = v, floor = x * x + y * y, all = floor + z * z
  s.add(axes())
  s.play(GrowArrow(arrow3([0, 0, 0], v, YELLOW)), FadeIn(tag(`v = ${coord(v)}`, add(flat(v), [1.2, 0.6]), YELLOW, false)))
  say('먼저 바닥에 비친 길이를 구한다', 0.4)
  s.play(Create(Line({ start: O3, end: flat([x, 0, 0]), color: GREEN, strokeWidth: 7 })), Create(Line({ start: flat([x, 0, 0]), end: flat([x, y, 0]), color: RED, strokeWidth: 7 })))
  s.play(Create(dashed(O3, flat([x, y, 0]))), FadeIn(tag(`${x}² + ${y}² = ${floor}`, [4.8, 1.5], WHITE, false)))
  s.wait(1)
  say('그 길이와 높이로 한 번 더 쓴다', 0.4)
  s.play(Create(Line({ start: flat([x, y, 0]), end: flat(v), color: BLUE, strokeWidth: 7 })), FadeIn(tag(`${floor} + ${z}² = ${all}`, [4.8, 0.6], BLUE, false)))
  s.wait(1)
  s.play(FadeIn(tag(`√${all} = ${num(Math.sqrt(all))}`, [4.8, -0.4], YELLOW, false, 54)))
  say(`v의 크기는 ${num(size(v))}이다`, 1.4)
})

export const VBDot = scene({ description: 'a = (3, 1)과 b = (1, 2)의 내적은 가로끼리 곱한 3과 세로끼리 곱한 2를 더한 5다', ignore: ['offscreen'] }, (s) => {
  const say = subtitles(s), o: Vec = [-5.6, -1.4], a: Vec = [3, 1], b: Vec = [1, 2]
  s.add(plane(o))
  s.play(GrowArrow(vector(a, BLUE, o)), GrowArrow(vector(b, ORANGE, o)), FadeIn(tag(`a = ${coord(a)}`, add(at(a, o), [0, 0.6]), BLUE)), FadeIn(tag(`b = ${coord(b)}`, add(at(b, o), [0.4, 0.6]), ORANGE)))
  say('같은 자리의 숫자끼리 곱한다', 0.4)
  s.play(FadeIn(tag(`가로  ${a[0]} × ${b[0]} = ${a[0] * b[0]}`, [3.4, 2.2], GREEN, true, 54)))
  s.wait(0.6)
  s.play(FadeIn(tag(`세로  ${a[1]} × ${b[1]} = ${a[1] * b[1]}`, [3.4, 1], RED, true, 54)))
  s.wait(0.6)
  say('곱한 값을 모두 더한다', 0.4)
  s.play(FadeIn(tag(`a · b = ${a[0] * b[0]} + ${a[1] * b[1]} = ${dot(a, b)}`, [3.4, -0.4], YELLOW, true, 54)))
  say('내적은 벡터가 아니라 숫자다', 1.4)
})

export const VBDotMeaning = scene({ description: '내적은 b가 a 위에 드리운 그림자의 길이와 a의 길이를 곱한 값이다. 두 벡터가 수직이면 0이고, 각이 90도보다 크면 음수다', ignore: ['offscreen'] }, (s) => {
  const say = subtitles(s), o: Vec = [-1.2, -1.4], a: Vec = [4, 0], length = Math.sqrt(8)
  const b = (deg: number): Vec => [length * Math.cos(deg * DEGREES), length * Math.sin(deg * DEGREES)]
  const make = (deg: number) => {
    const v = b(deg)
    return VGroup(vector(v, ORANGE, o), Line({ start: at(v, o), end: at([v[0], 0], o), strokeWidth: 3 }), Line({ start: o, end: at([v[0], 0], o), color: YELLOW, strokeWidth: 12 })).setZIndex(3)
  }
  const value = (deg: number) => tag(`a · b = ${a[0]} × ${b(deg)[0] < -0.001 ? `(${num(b(deg)[0])})` : num(b(deg)[0])} = ${num(dot(a, b(deg)))}`, [3.6, 2.7], YELLOW, true, 50)
  s.add(plane(o))
  s.play(GrowArrow(vector(a, BLUE, o)), FadeIn(tag('a', add(at(a, o), [0, -0.55]), BLUE)))
  const shape = make(45)
  s.play(FadeIn(shape))
  say('노란 선은 b가 a에 드리운 그림자', 0.8)
  let shown = value(45)
  s.play(FadeIn(shown), { runTime: 0.4 })
  say('a의 길이 × 그림자의 길이가 내적', 1.2)
  sweep(s, shape, make, 45, 90, 1.5)
  shown = rename(s, shown, value(90))
  say('수직이면 그림자가 없어 0이다', 1)
  sweep(s, shape, make, 90, 135, 1.5)
  rename(s, shown, value(135))
  say('반대쪽을 향하면 음수가 된다', 1.4)
})

export const VBCosineLaw = scene({ description: 'a, b, a − b가 이루는 삼각형에 코사인 법칙을 쓰고, 같은 길이를 내적으로 펼친 식과 견주어 같은 항을 지우면 a · b = |a||b| cos θ가 남는다' }, (s) => {
  const say = subtitles(s), o: Vec = [-6.5, -1.4], A = add(o, [3.6, 0]), B = add(o, [1.5, 2.8])
  const go = (start: Vec, end: Vec, color: string) => Arrow({ start, end, color, buff: 0 })
  s.play(GrowArrow(go(o, A, BLUE)), GrowArrow(go(o, B, ORANGE)), FadeIn(tag('a', add(o, [1.8, -0.45]), BLUE, false)), FadeIn(tag('b', add(o, [0.3, 1.6]), ORANGE, false)))
  s.play(GrowArrow(go(B, A, YELLOW)), FadeIn(tag('a − b', add(o, [3.4, 1.8]), YELLOW, false)))
  const inside = Polygon({ vertices: [o, A, B], color: WHITE, fillOpacity: 0.25, strokeWidth: 0 })
  s.play(FadeIn(inside), Create(Arc({ radius: 0.7, angle: Math.atan2(2.8, 1.5) }).shift(o)), FadeIn(tag('θ', add(o, [1.05, 0.55]), WHITE, false)))
  say('두 벡터와 그 차가 삼각형을 이룬다', 0.8)

  // 변의 색을 식에서도 그대로 쓴다
  const side = '|a-b|^2', aa = '|a|^2', bb = '|b|^2', cos = String.raw`|a||b|\cos\theta`, inner = String.raw`a \cdot b`
  const colors = { [side]: YELLOW, [aa]: BLUE, [bb]: ORANGE, [cos]: GREEN, [inner]: PINK }, eq = (...parts: string[]) => MathTex(...parts, { fontSize: 42, colors })
  const law = eq(side, '=', aa, '+', bb, '-', '2', cos), open = eq(side, '=', aa, '+', bb, '-', '2', inner), left = eq('-', '2', cos, '=', '-', '2', inner), end = eq(inner, '=', cos)
  alignTex([law, open], '=', { buff: 0.45 }).moveTo([2.35, 2.6])
  left.moveTo([2.35, 0.5])
  end.moveTo([2.35, -1])
  s.play(FadeIn(law))
  say('코사인 법칙으로 쓴 식', 1)
  s.play(TransformMatchingTex(law.copy(), open, { match: { [cos]: inner } }), { runTime: 2 })
  say('같은 길이를 내적으로 펼친 식', 1)
  say('두 식에서 같은 부분을 지운다', 0.3)
  s.play(...[side, aa, bb].flatMap((part) => [law, open].map((f) => Cancel(f.getPart(part)))), { runTime: 1.2 })
  s.wait(0.4)
  say('남은 부분도 서로 같다', 0.2)
  s.play(TransformMatchingTex(VGroup(law.copy(), open.copy()), left), { runTime: 2 })
  s.wait(0.6)
  say('−2로 나누면 내적 공식이 남는다', 0.2)
  s.play(TransformMatchingTex(left.copy(), end), { runTime: 2 })
  s.play(end.animate.scale(1.4), { runTime: 0.6 })
  s.wait(1.6)
})
