import { Axes, BLUE, Create, Dot, DOWN, FadeIn, FadeOut, GRAY, GREEN, Indicate, LEFT, LIGHT_GRAY, Line, MathTex, PI, Rectangle, RIGHT, scene, TEAL, Text, UP, VGroup, Write, YELLOW } from 'tokuri'

export const AngleFromDotProduct = scene({ description: '벡터 a = 2i - j + k와 b = i + j + 2k의 내적 3과 크기 √6, √6으로 cosθ = 1/2을 구하고, cos 그래프에서 사잇각 θ = π/3를 찾는다' }, (s) => {
  const colors = {
    [String.raw`\vec a\cdot\vec b`]: YELLOW,
    '3': YELLOW,
    [String.raw`|\vec a|`]: TEAL,
    [String.raw`|\vec b|`]: TEAL,
    [String.raw`\sqrt 6`]: TEAL,
  }
  const style = { fontSize: 52, colors }
  // 등호의 높이를 y에 맞춘다
  const setLevel = (f: ReturnType<typeof MathTex>, y: number) => f.shift([0, y - f.getPart('=').getCenter()[1]])

  // 1. 주어진 벡터
  const vecA = MathTex(String.raw`\vec a`, '=', '2i - j + k', style)
  const vecB = MathTex(String.raw`\vec b`, '=', 'i + j + 2k', style)
  VGroup(vecA, vecB).arrange(RIGHT, { buff: 1.2 })
  setLevel(vecA, 3.1)
  setLevel(vecB, 3.1)

  // 2. 내적과 크기
  const left = -4.6
  const dotRow = MathTex(String.raw`\vec a\cdot\vec b`, '=', String.raw`2\cdot 1 + (-1)\cdot 1 + 1\cdot 2`, '=', '3', style).nextTo([left, 1.8], RIGHT, { buff: 0 })
  const lengthA = MathTex(String.raw`|\vec a|`, '=', String.raw`\sqrt{2^2 + (-1)^2 + 1^2}`, '=', String.raw`\sqrt 6`, style).nextTo([left, 0.5], RIGHT, { buff: 0 })
  const lengthB = MathTex(String.raw`|\vec b|`, '=', String.raw`\sqrt{1^2 + 1^2 + 2^2}`, '=', String.raw`\sqrt 6`, style).nextTo([left, -0.7], RIGHT, { buff: 0 })

  // 3. 내적 공식에 대입
  const cosine = MathTex(String.raw`\cos\theta`, style)
  const formula = MathTex('=', String.raw`\frac{ {{\vec a\cdot\vec b}} }{ {{|\vec a|}} {{|\vec b|}} }`, style)
  const substituted = MathTex('=', String.raw`\frac{ {{3}} }{ {{\sqrt 6}} {{\sqrt 6}} }`, style)
  const reduced = MathTex('=', String.raw`\frac{ {{3}} }{6}`, style)
  const half = MathTex('=', String.raw`\frac{1}{2}`, style)
  VGroup(cosine, formula, substituted, reduced, half).arrange(RIGHT, { buff: 0.2 }).nextTo([left, -2.6], RIGHT, { buff: 0 })
  for (const f of [formula, substituted, reduced, half]) setLevel(f, -2.6)
  cosine.shift([0, -2.53 - cosine.getCenter()[1]])

  const label = (text: string, y: number) => Text(text, { fontSize: 40, color: LIGHT_GRAY }).nextTo([-6.6, y], RIGHT, { buff: 0 })
  const dotLabel = label('내적', 1.8)
  const lengthLabel = label('크기', -0.1)
  const formulaLabel = label('대입', -2.6)

  s.play(Write(vecA), Write(vecB), { runTime: 1.2 })
  s.wait(0.3)
  s.play(FadeIn(dotLabel), Write(dotRow), { runTime: 1.5 })
  s.wait(0.5)
  s.play(FadeIn(lengthLabel), Write(lengthA), Write(lengthB), { runTime: 1.5 })
  s.wait(0.5)
  s.play(FadeIn(formulaLabel), Write(cosine), Write(formula), { runTime: 1.2 })
  s.play(Indicate(dotRow.getPart('3')), Indicate(lengthA.getPart(String.raw`\sqrt 6`), { color: TEAL }), Indicate(lengthB.getPart(String.raw`\sqrt 6`), { color: TEAL }), { runTime: 0.8 })
  s.play(Write(substituted), { runTime: 0.8 })
  s.play(Write(reduced), { runTime: 0.5 })
  s.play(Write(half), { runTime: 0.5 })
  s.wait(1)

  // 4. cosθ = 1/2만 남겨 위로 옮긴다
  s.play(FadeOut(vecA, vecB, dotLabel, dotRow, lengthLabel, lengthA, lengthB, formulaLabel, formula, substituted, reduced), { runTime: 0.6 })
  s.play(
    cosine.animate.shift([0, 5.6]),
    half.animate.shift([cosine.getEdge(RIGHT)[0] + 0.2 - half.getEdge(LEFT)[0], 5.6]),
    { runTime: 0.8 },
  )

  // 5. cos 그래프
  const axes = Axes({ xRange: [0, 6.8, PI], yRange: [-1.5, 1.5, 0.5], xLength: 11, yLength: 5 }).moveTo([0, -0.7])
  const graph = axes.plot((x) => Math.cos(x), { xRange: [0, 2 * PI], color: BLUE })
  const graphLabel = MathTex(String.raw`y = \cos\theta`, { fontSize: 44, color: BLUE }).nextTo(axes.c2p(2 * PI, 1), UP, { buff: 0.15 })
  const axisLabels = VGroup(
    MathTex('1', { fontSize: 40 }).nextTo(axes.c2p(0, 1), LEFT),
    MathTex('-1', { fontSize: 40 }).nextTo(axes.c2p(0, -1), LEFT),
    MathTex(String.raw`\pi`, { fontSize: 44 }).nextTo(axes.c2p(PI, 0), DOWN, { buff: 0.2 }),
    MathTex(String.raw`2\pi`, { fontSize: 44 }).nextTo(axes.c2p(2 * PI, 0), DOWN, { buff: 0.2 }),
    MathTex(String.raw`\theta`, { fontSize: 44 }).nextTo(axes.c2p(6.8, 0), RIGHT, { buff: 0.3 }),
  )
  s.play(FadeIn(axes, axisLabels), { runTime: 0.7 })
  s.play(Create(graph), FadeIn(graphLabel), { runTime: 1.2 })

  // 6. 높이가 1/2인 두 점
  const level = Line({ start: axes.c2p(0, 0.5), end: axes.c2p(6.8, 0.5), color: YELLOW, strokeWidth: 3 })
  const levelLabel = MathTex(String.raw`\frac{1}{2}`, { fontSize: 40, color: YELLOW }).nextTo(axes.c2p(0, 0.5), LEFT)
  const first = PI / 3
  const second = (5 * PI) / 3
  const dot1 = Dot({ point: axes.c2p(first, 0.5), radius: 0.13, color: YELLOW })
  const dot2 = Dot({ point: axes.c2p(second, 0.5), radius: 0.13, color: YELLOW })
  const drop1 = Line({ start: axes.c2p(first, 0.5), end: axes.c2p(first, 0), color: YELLOW })
  const drop2 = Line({ start: axes.c2p(second, 0.5), end: axes.c2p(second, 0), color: YELLOW })
  const angle1 = MathTex(String.raw`\frac{\pi}{3}`, { fontSize: 44, color: YELLOW }).nextTo(axes.c2p(first, 0), DOWN, { buff: 0.2 })
  const angle2 = MathTex(String.raw`\frac{5\pi}{3}`, { fontSize: 44, color: YELLOW }).nextTo(axes.c2p(second, 0), DOWN, { buff: 0.2 })
  const candidates = MathTex(String.raw`\theta`, '=', String.raw`\frac{\pi}{3},\ \frac{5\pi}{3}`, { fontSize: 52 }).nextTo([0.3, 3], RIGHT, { buff: 0 })
  setLevel(candidates, 3)
  s.play(Create(level), FadeIn(levelLabel), { runTime: 0.8 })
  s.play(FadeIn(dot1, dot2), { runTime: 0.4 })
  s.play(Create(drop1), Create(drop2), FadeIn(angle1, angle2), { runTime: 0.6 })
  s.play(Write(candidates), { runTime: 0.8 })
  s.wait(0.8)

  // 7. 사잇각의 범위에 드는 값만 남긴다
  const range = Rectangle({
    width: axes.c2p(PI, 0)[0] - axes.c2p(0, 0)[0],
    height: axes.c2p(0, 1.2)[1] - axes.c2p(0, -1.2)[1],
    color: GREEN,
    strokeWidth: 0,
    fillOpacity: 0.2,
  }).moveTo(axes.c2p(PI / 2, 0)).setZIndex(-1)
  const rangeLabel = Text('두 벡터의 사잇각은 0부터 π까지', { fontSize: 40, color: GREEN }).moveTo([0, -3.55])
  const answer = MathTex(String.raw`\theta`, '=', String.raw`\frac{\pi}{3}`, '=', String.raw`60^\circ`, { fontSize: 52, color: YELLOW }).nextTo([0.3, 3], RIGHT, { buff: 0 })
  setLevel(answer, 3)
  s.play(FadeIn(range, rangeLabel), { runTime: 0.8 })
  s.wait(0.5)
  s.play(dot2.animate.setColor(GRAY), drop2.animate.setColor(GRAY), angle2.animate.setColor(GRAY), FadeOut(candidates), { runTime: 0.6 })
  s.play(Write(answer), Indicate(angle1), { runTime: 1 })
  s.wait(1.5)
})
