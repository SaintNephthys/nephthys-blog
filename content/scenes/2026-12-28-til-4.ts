import {
  add,
  Arc,
  Arrow,
  Axes,
  BLUE,
  Circle,
  Create,
  Dot,
  FadeIn,
  FadeOut,
  GRAY,
  GREEN,
  GrowArrow,
  GrowFromCenter,
  LIGHT_GRAY,
  Line,
  MathTex,
  Path,
  PI,
  Rectangle,
  RED,
  ReplacementTransform,
  Rotate,
  scene,
  TAU,
  Text,
  TransformMatchingTex,
  VGroup,
  WHITE,
  Write,
  YELLOW,
} from 'tokuri'

const A = String.raw`\vec a`
const B = String.raw`\vec b`
const DOT = String.raw`\vec a \cdot \vec b`
const LEN_A = String.raw`\|\vec a\|`
const LEN_B = String.raw`\|\vec b\|`
const TIMES = String.raw`\times`
const COS = String.raw`\cos\theta`
const THETA = String.raw`\theta`
const HALF = String.raw`\theta = \frac{\pi}{2}`
const THREE_HALVES = String.raw`\theta = \frac{3\pi}{2}`

const colors = {
  [A]: BLUE,
  [B]: GREEN,
  [LEN_A]: BLUE,
  [LEN_B]: GREEN,
  [COS]: YELLOW,
  [HALF]: YELLOW,
  [THREE_HALVES]: YELLOW,
}

export const DotZeroPerpendicular = scene(
  {
    description:
      '영벡터가 아닌 두 벡터의 내적이 0이면 cos θ가 0이어야 하고, 그런 각 π/2와 3π/2에서 두 벡터가 직교함을 그래프와 단위원으로 보여 준다',
  },
  (s) => {
    const caption = (text: string) => Text(text, { fontSize: 48 }).moveTo([0, 3.3])

    // 내적 공식
    const title = caption('내적이 0이면 왜 직교할까?')
    const eq1 = MathTex(DOT, '=', LEN_A, TIMES, LEN_B, TIMES, COS, { fontSize: 64, colors }).moveTo([0, 1.7])
    s.play(Write(title), Write(eq1), { runTime: 1.5 })
    s.wait(0.5)

    // 1. 영벡터가 아니라는 조건
    const title1 = caption('1. 두 벡터는 영벡터가 아니다')
    const o = [-4.5, -2.4] as const
    const angle = Math.atan2(2.3, 1.6)
    const vecA = Arrow({ start: o, end: add(o, [3.3, 0]), color: BLUE, buff: 0 })
    const vecB = Arrow({ start: o, end: add(o, [1.6, 2.3]), color: GREEN, buff: 0 })
    const nameA = MathTex(A, { color: BLUE }).moveTo(add(o, [1.65, -0.45]))
    const nameB = MathTex(B, { color: GREEN }).moveTo(add(o, [0.35, 1.4]))
    const arc = Arc({ radius: 0.7, startAngle: 0, angle, color: YELLOW }).shift(o)
    const theta = MathTex(THETA, { color: YELLOW }).moveTo(add(o, [0.98, 0.51]))
    const condA = MathTex(A, String.raw`\neq \vec 0`, { fontSize: 52, colors }).moveTo([1.5, -0.7])
    const condB = MathTex(B, String.raw`\neq \vec 0`, { fontSize: 52, colors }).moveTo([1.5, -2.1])
    const lenA = MathTex(String.raw`\Rightarrow`, LEN_A, String.raw`\neq 0`, { fontSize: 52, colors }).nextTo(condA)
    const lenB = MathTex(String.raw`\Rightarrow`, LEN_B, String.raw`\neq 0`, { fontSize: 52, colors }).nextTo(condB)
    s.play(ReplacementTransform(title, title1), GrowArrow(vecA), GrowArrow(vecB))
    s.play(FadeIn(nameA, nameB, theta), Create(arc), { runTime: 0.7 })
    s.play(FadeIn(condA, condB))
    s.wait(0.7)
    s.play(FadeIn(lenA, lenB))
    s.wait(1.2)

    // 2. cos θ만 0이 될 수 있다
    const title2 = caption('2. 길이는 0이 아니므로 cos θ = 0이다')
    const eq2 = MathTex('0', '=', LEN_A, TIMES, LEN_B, TIMES, COS, { fontSize: 64, colors }).moveTo([0, 1])
    s.play(
      FadeOut(vecA, vecB, nameA, nameB, arc, theta, condA, condB, lenA, lenB),
      ReplacementTransform(title1, title2),
      TransformMatchingTex(eq1, eq2, { match: { [DOT]: '0' } }),
      { runTime: 1.5 },
    )
    const partCos = eq2.getPart(COS)
    const markA = MathTex(String.raw`\neq 0`, { fontSize: 52, color: BLUE }).moveTo([eq2.getPart(LEN_A).getCenter()[0], -0.1])
    const markB = MathTex(String.raw`\neq 0`, { fontSize: 52, color: GREEN }).moveTo([eq2.getPart(LEN_B).getCenter()[0], -0.1])
    const markCos = MathTex('= 0', { fontSize: 52, color: YELLOW }).moveTo([partCos.getCenter()[0], -0.1])
    const box = Rectangle({
      width: partCos.getWidth() + 0.3,
      height: partCos.getHeight() + 0.35,
      color: YELLOW,
    }).moveTo(partCos)
    const note = Text('0이 아닌 수끼리 곱하면 0이 될 수 없다', { fontSize: 40 }).moveTo([0, -1.6])
    s.play(FadeIn(markA, markB, note), { runTime: 0.8 })
    s.wait(1.5)
    s.play(Create(box), FadeIn(markCos), { runTime: 0.8 })
    s.wait(1)
    const eq3 = MathTex(COS, '=', '0', { fontSize: 64, colors }).moveTo([0, 1])
    s.play(FadeOut(markA, markB, markCos, box, note), TransformMatchingTex(eq2, eq3), { runTime: 1.5 })
    s.wait(0.5)

    // 3. cos 그래프에서 0이 되는 각
    const title3 = caption('3. cos θ = 0인 각은 두 개뿐이다')
    const range = MathTex(String.raw`0 \le \theta \le 2\pi`).moveTo([2.2, 2.2])
    const axes = Axes({ xRange: [0, 6.9], yRange: [-1.4, 1.4], xLength: 10.5, yLength: 4.4, ticks: false }).shift([0, -0.8])
    const ticks = VGroup(
      ...[1, 2, 3, 4].map((k) => {
        const p = axes.c2p((k * PI) / 2, 0)
        return Line({ start: add(p, [0, -0.1]), end: add(p, [0, 0.1]), strokeWidth: 2 })
      }),
      ...[-1, 1].map((y) => {
        const p = axes.c2p(0, y)
        return Line({ start: add(p, [-0.1, 0]), end: add(p, [0.1, 0]), strokeWidth: 2 })
      }),
    )
    const axisLabels = VGroup(
      MathTex('1', { fontSize: 40 }).moveTo(add(axes.c2p(0, 1), [-0.45, 0])),
      MathTex('0', { fontSize: 40 }).moveTo(add(axes.c2p(0, 0), [-0.45, 0])),
      MathTex('-1', { fontSize: 40 }).moveTo(add(axes.c2p(0, -1), [-0.55, 0])),
      MathTex(String.raw`\pi`, { fontSize: 40 }).moveTo(add(axes.c2p(PI, 0), [0, 0.45])),
      MathTex(String.raw`2\pi`, { fontSize: 40 }).moveTo(add(axes.c2p(TAU, 0), [0, -0.5])),
      MathTex(THETA, { fontSize: 40 }).moveTo(add(axes.c2p(6.9, 0), [0.4, 0])),
    )
    const curve = axes.plot((x) => Math.cos(x), { xRange: [0, TAU], color: YELLOW })
    const zero1 = Dot({ point: axes.c2p(PI / 2, 0), radius: 0.15, color: RED })
    const zero2 = Dot({ point: axes.c2p((3 * PI) / 2, 0), radius: 0.15, color: RED })
    const zeroLabel1 = MathTex(String.raw`\frac{\pi}{2}`, { fontSize: 44, color: RED }).moveTo(
      add(axes.c2p(PI / 2, 0), [-0.45, -0.8]),
    )
    const zeroLabel2 = MathTex(String.raw`\frac{3\pi}{2}`, { fontSize: 44, color: RED }).moveTo(
      add(axes.c2p((3 * PI) / 2, 0), [0.55, -0.8]),
    )
    s.play(
      ReplacementTransform(title2, title3),
      eq3.animate.moveTo([-1.8, 2.2]),
      FadeIn(range, axes, ticks, axisLabels),
    )
    s.play(Create(curve), { runTime: 2 })
    s.play(GrowFromCenter(zero1), GrowFromCenter(zero2), FadeIn(zeroLabel1, zeroLabel2))
    s.wait(1.8)

    // 4. 단위원에서 두 각을 확인한다
    const title4 = caption('4. 두 각 모두 a와 b가 직각이다')
    s.play(
      ReplacementTransform(title3, title4),
      FadeOut(eq3, range, axes, ticks, axisLabels, curve, zero1, zero2, zeroLabel1, zeroLabel2),
    )
    const plane = Axes({ xRange: [-1.5, 1.5], yRange: [-1.5, 1.5], unit: 1.9, ticks: false, color: GRAY }).shift([-3.2, -0.75])
    const c = plane.c2p(0, 0)
    const circle = Circle({ radius: 1.9, color: LIGHT_GRAY }).moveTo(c)
    const pointTop = MathTex('(0, 1)', { fontSize: 40 }).moveTo(add(plane.c2p(0, 1), [0.9, 0.45]))
    const pointBottom = MathTex('(0, -1)', { fontSize: 40 }).moveTo(add(plane.c2p(0, -1), [1.05, -0.45]))
    const meaning = Text('cos θ는 b 끝의 x좌표', { fontSize: 40, color: YELLOW }).moveTo([3.6, 2])
    s.play(FadeIn(plane), Create(circle), FadeIn(meaning))

    // a를 앞에 두어, 겹쳐 있던 b가 a에서 떨어져 나오게 한다
    const unitA = Arrow({ start: c, end: plane.c2p(1, 0), color: BLUE, buff: 0 }).setZIndex(1)
    const unitB = Arrow({ start: c, end: plane.c2p(1, 0), color: GREEN, buff: 0 })
    const labelA = MathTex(A, { color: BLUE }).moveTo(add(c, [1.1, -0.45]))
    s.play(GrowArrow(unitA), FadeIn(labelA), { runTime: 0.7 })
    s.add(unitB)

    const arc1 = Arc({ radius: 0.7, startAngle: 0, angle: PI / 2, color: YELLOW }).shift(c)
    s.play(Rotate(unitB, PI / 2, { aboutPoint: c }), Create(arc1), { runTime: 1.5 })
    const theta1 = MathTex(THETA, { color: YELLOW }).moveTo(add(c, [0.78, 0.74]))
    const labelB1 = MathTex(B, { color: GREEN }).moveTo(add(c, [0.4, 1.35]))
    const right1 = Path({ corners: [add(c, [0.35, 0]), add(c, [0.35, 0.35]), add(c, [0, 0.35])], color: WHITE })
    const row1 = MathTex(HALF, String.raw`\;\Rightarrow\;`, A, String.raw`\perp`, B, { fontSize: 52, colors }).moveTo([3.6, 0.6])
    s.play(FadeIn(theta1, labelB1, pointTop, row1), Create(right1), { runTime: 0.7 })
    s.wait(1)

    const unitB2 = unitB.copy()
    s.add(unitB2)
    const arc2 = Arc({ radius: 0.7, startAngle: PI / 2, angle: PI, color: YELLOW }).shift(c)
    s.play(FadeOut(theta1), Rotate(unitB2, PI, { aboutPoint: c }), Create(arc2), { runTime: 2 })
    const theta2 = MathTex(THETA, { color: YELLOW }).moveTo(add(c, [-1, 0.4]))
    const labelB2 = MathTex(B, { color: GREEN }).moveTo(add(c, [0.4, -1.25]))
    const right2 = Path({ corners: [add(c, [0.35, 0]), add(c, [0.35, -0.35]), add(c, [0, -0.35])], color: WHITE })
    const row2 = MathTex(THREE_HALVES, String.raw`\;\Rightarrow\;`, A, String.raw`\perp`, B, { fontSize: 52, colors }).moveTo([3.6, -1.1])
    s.play(FadeIn(theta2, labelB2, pointBottom, row2), Create(right2), { runTime: 0.7 })
    s.wait(1.2)

    // 결론
    const title5 = caption('내적이 0이면 두 벡터는 직교한다')
    const result = MathTex(DOT, '= 0', String.raw`\;\Rightarrow\;`, A, String.raw`\perp`, B, { colors }).moveTo([3.6, -2.9])
    const resultBox = Rectangle({
      width: result.getWidth() + 0.5,
      height: result.getHeight() + 0.45,
      color: YELLOW,
    }).moveTo(result)
    s.play(ReplacementTransform(title4, title5), FadeIn(result), Create(resultBox))
    s.wait(1.5)
  },
)
