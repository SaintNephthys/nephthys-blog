import {
  add, alignTex, Arc, Arrow, BLUE, Cancel, Create, Dot, DOWN, FadeIn, FadeOut, GREEN, GrowArrow, Indicate, LEFT, MathTex, mul,
  ORANGE, PINK, RED, RIGHT, scene, TEAL, Text, TransformMatchingTex, UP, WHITE, YELLOW,
} from 'tokuri'

// 여러 식에서 똑같이 적어야 하는 부분
const VA = String.raw`\vec{a}`
const VB = String.raw`\vec{b}`
const AB = String.raw`\overrightarrow{AB}`
const DOT = String.raw`\vec{a} \cdot \vec{b}`
const DIFF2 = String.raw`\|\vec{b} - \vec{a}\|^2`
const NA2 = String.raw`\|\vec{a}\|^2`
const NB2 = String.raw`\|\vec{b}\|^2`
const GOAL = String.raw`\|\vec{a}\| \|\vec{b}\| \cos\theta`
const I = String.raw`\mathbf{i}`
const J = String.raw`\mathbf{j}`
const K = String.raw`\mathbf{k}`

const colors = { [VA]: YELLOW, [VB]: TEAL, [AB]: ORANGE, [DIFF2]: ORANGE, [NA2]: YELLOW, [NB2]: TEAL, [DOT]: BLUE, [GOAL]: PINK }
const math = { fontSize: 44, colors }

export const DotProductToCosine = scene({ description: '두 벡터의 내적을 성분으로 구해 -3을 얻은 뒤, 코사인 법칙으로 내적이 두 벡터의 크기와 끼인각의 코사인을 곱한 값과 같음을 유도한다' }, (s) => {
  let title = Text('두 벡터의 내적 구하기', { fontSize: 44 }).toEdge(UP)
  const retitle = (text: string) => {
    const next = Text(text, { fontSize: 44 }).toEdge(UP)
    s.play(FadeOut(title), { runTime: 0.3 })
    s.play(FadeIn(next), { runTime: 0.4 })
    title = next
  }

  // 1. 성분으로 내적 구하기
  const units = { [I]: RED, [J]: GREEN, [K]: BLUE }
  const a1 = MathTex(VA, '=', '3', I, '-', J, '+', '2', K, { colors: { ...units, '3': RED, '2': BLUE } })
  const b1 = MathTex(VB, '=', I, '+', '4', J, '-', K, { colors: { ...units, '4': GREEN } })
  alignTex([a1, b1], '=', { buff: 0.35 }).moveTo([0, 1.6])
  const a2 = MathTex(VA, '=', '3', I, '+', '(-1)', J, '+', '2', K, { colors: { ...units, '3': RED, '(-1)': GREEN, '2': BLUE } })
  const b2 = MathTex(VB, '=', '1', I, '+', '4', J, '+', '(-1)', K, { colors: { ...units, '1': RED, '4': GREEN, '(-1)': BLUE } })
  alignTex([a2, b2], '=', { buff: 0.35 }).moveTo([0, 1.6])

  const termI = String.raw`3 \cdot 1`
  const termJ = String.raw`(-1) \cdot 4`
  const termK = String.raw`2 \cdot (-1)`
  const dot = MathTex(DOT, '=', termI, '+', termJ, '+', termK, { colors: { [termI]: RED, [termJ]: GREEN, [termK]: BLUE } })
  const sum = MathTex('=', '3', '+', '(-4)', '+', '(-2)', { colors: { '3': RED, '(-4)': GREEN, '(-2)': BLUE } })
  const result = MathTex('=', '-3', { colors: { '-3': YELLOW } })
  alignTex([dot, sum, result], '=').moveTo([0, -1.2])

  s.play(FadeIn(title), FadeIn(a1), FadeIn(b1))
  s.wait(1)
  retitle('각 성분의 계수를 드러낸다')
  s.play(TransformMatchingTex(a1, a2), TransformMatchingTex(b1, b2), { runTime: 1.5 })
  s.wait(1)
  retitle('같은 성분끼리 곱해서 더한다')
  s.play(FadeIn(dot.children[0]!, dot.children[1]!), { runTime: 0.5 })
  s.play(Indicate(a2.getPart('3')), Indicate(b2.getPart('1')), { runTime: 0.8 })
  s.play(FadeIn(dot.children[2]!), { runTime: 0.5 })
  s.play(Indicate(a2.getPart('(-1)')), Indicate(b2.getPart('4')), { runTime: 0.8 })
  s.play(FadeIn(dot.children[3]!, dot.children[4]!), { runTime: 0.5 })
  s.play(Indicate(a2.getPart('2')), Indicate(b2.getPart('(-1)')), { runTime: 0.8 })
  s.play(FadeIn(dot.children[5]!, dot.children[6]!), { runTime: 0.5 })
  s.wait(0.5)
  s.play(TransformMatchingTex(dot.copy(), sum, { match: { [termI]: '3', [termJ]: '(-4)', [termK]: '(-2)' } }), { runTime: 2 })
  s.wait(0.5)
  s.play(FadeIn(result, { shift: mul(DOWN, 0.3) }), { runTime: 0.8 })
  s.wait(1.5)
  s.play(FadeOut(a2, b2, ...dot.children, sum, result), { runTime: 0.5 })

  // 2. 임의의 두 벡터와 끼인각
  const pO = [-3, -1.2] as const
  const pA = [2.8, -0.8] as const
  const pB = [-0.6, 1.9] as const
  const angleA = Math.atan2(pA[1] - pO[1], pA[0] - pO[0])
  const angleB = Math.atan2(pB[1] - pO[1], pB[0] - pO[0])
  const middle = (angleA + angleB) / 2
  const arrowA = Arrow({ start: pO, end: pA, color: YELLOW, buff: 0 })
  const arrowB = Arrow({ start: pO, end: pB, color: TEAL, buff: 0 })
  const arrowAB = Arrow({ start: pA, end: pB, color: ORANGE, buff: 0.1 })
  const labelO = MathTex('O', { fontSize: 44 }).nextTo(pO, LEFT, { buff: 0.2 })
  const labelA = MathTex('A', { fontSize: 44 }).nextTo(pA, RIGHT, { buff: 0.2 })
  const labelB = MathTex('B', { fontSize: 44 }).nextTo(pB, UP, { buff: 0.15 })
  const nameA = MathTex(VA, math).moveTo([-0.1, -1.5])
  const nameB = MathTex(VB, math).moveTo([-2.3, 0.7])
  const nameAB = MathTex(AB, math).nextTo([1.2, 0.95], RIGHT, { buff: 0.2 })
  const nameDiff = MathTex(VB, '-', VA, math).nextTo([1.2, 0.95], RIGHT, { buff: 0.2 })
  const arc = Arc({ radius: 0.9, startAngle: angleA, angle: angleB - angleA, color: PINK }).shift(pO)
  const theta = MathTex(String.raw`\theta`, { fontSize: 44, color: PINK }).moveTo(add(pO, [1.35 * Math.cos(middle), 1.35 * Math.sin(middle)]))
  const corner = [arrowA, arrowB, labelO, labelA, labelB, nameA, nameB, arc, theta]

  retitle('두 벡터와 끼인각 θ')
  s.play(FadeIn(labelO), GrowArrow(arrowA), FadeIn(nameA), FadeIn(labelA))
  s.play(GrowArrow(arrowB), FadeIn(nameB), FadeIn(labelB))
  s.play(Create(arc), FadeIn(theta), { runTime: 0.8 })
  s.wait(1)

  // 3. A에서 B로 가는 벡터는 b - a
  const path1 = MathTex(VA, '+', AB, '=', VB, math).moveTo([0, -2.8])
  const path2 = MathTex(AB, '=', VB, '-', VA, math).moveTo([0, -2.8])
  const traveler = Dot({ point: pO, radius: 0.13, color: WHITE })
  retitle('A에서 B로 가는 벡터')
  s.play(GrowArrow(arrowAB), FadeIn(nameAB))
  s.wait(0.5)
  s.play(FadeIn(path1), FadeIn(traveler), { runTime: 0.7 })
  s.play(traveler.animate.moveTo(pA))
  s.play(traveler.animate.moveTo(pB))
  s.play(FadeOut(traveler), { runTime: 0.3 })
  s.wait(0.5)
  s.play(TransformMatchingTex(path1, path2), { runTime: 1.5 })
  s.play(FadeOut(nameAB), { runTime: 0.4 })
  s.play(FadeIn(nameDiff), { runTime: 0.4 })
  s.wait(1)

  // 4. 코사인 법칙
  const law = MathTex(DIFF2, '=', NA2, '+', NB2, '-', '2', GOAL, math).moveTo([0, -2.8])
  s.play(FadeOut(path2), { runTime: 0.4 })
  retitle('삼각형 OAB에 코사인 법칙을 쓴다')
  s.play(FadeIn(law))
  s.wait(0.5)
  s.play(Indicate(arrowAB, { scaleFactor: 1.05, color: WHITE }), Indicate(law.getPart(DIFF2), { color: WHITE }))
  s.play(
    Indicate(arrowA, { scaleFactor: 1.05, color: WHITE }),
    Indicate(arrowB, { scaleFactor: 1.05, color: WHITE }),
    Indicate(law.getPart(NA2), { color: WHITE }),
    Indicate(law.getPart(NB2), { color: WHITE }),
  )
  s.play(Indicate(arc, { color: WHITE }), Indicate(theta, { color: WHITE }), Indicate(law.getPart(GOAL), { scaleFactor: 1.1, color: WHITE }))
  s.wait(1)

  // 5. 왼쪽을 내적으로 전개한다
  const factor = String.raw`(\vec{b} - \vec{a})`
  const bb = String.raw`\vec{b} \cdot \vec{b}`
  const ba = String.raw`\vec{b} \cdot \vec{a}`
  const aa = String.raw`\vec{a} \cdot \vec{a}`
  const x1 = MathTex(DIFF2, '=', factor, String.raw`\cdot`, factor, math)
  const x2 = MathTex('=', bb, '-', ba, '-', DOT, '+', aa, { fontSize: 44, colors: { ...colors, [bb]: TEAL, [ba]: BLUE, [aa]: YELLOW } })
  const x3 = MathTex('=', NA2, '+', NB2, '-', '2', DOT, math)
  alignTex([x1, x2, x3], '=', { buff: 0.45 }).moveTo([0, -0.9])
  s.play(FadeOut(...corner, arrowAB, nameDiff), { runTime: 0.5 })
  s.play(law.animate.moveTo([0, 1.9]))
  retitle('왼쪽을 내적으로 전개한다')
  s.play(FadeIn(x1), { runTime: 0.8 })
  s.wait(1)
  s.play(FadeIn(x2, { shift: mul(DOWN, 0.3) }), { runTime: 0.8 })
  s.wait(1.2)
  s.play(TransformMatchingTex(x2.copy(), x3, { match: { [bb]: NB2, [aa]: NA2 } }), { runTime: 2 })
  s.wait(1.2)

  // 6. 두 식을 비교해 정리한다
  const lawPlace = law.copy()
  const expanded = MathTex(DIFF2, '=', NA2, '+', NB2, '-', '2', DOT, math)
  alignTex([lawPlace, expanded], '=', { buff: 0.4 }).moveTo([0, 1.3])
  s.play(FadeOut(x1, x2), { runTime: 0.4 })
  s.play(law.animate.moveTo(lawPlace), TransformMatchingTex(x3, expanded), { runTime: 1.5 })
  retitle('왼쪽이 같으니 오른쪽도 같다')
  s.play(Indicate(law.getPart(DIFF2), { color: WHITE }), Indicate(expanded.getPart(DIFF2), { color: WHITE }))
  s.wait(0.5)
  retitle('양쪽에 똑같이 있는 항을 지운다')
  s.play(Cancel(law.getPart(NA2)), Cancel(expanded.getPart(NA2)), { runTime: 0.8 })
  s.play(Cancel(law.getPart(NB2)), Cancel(expanded.getPart(NB2)), { runTime: 0.8 })

  const rest = MathTex('-2', DOT, '=', '-2', GOAL, math)
  const final = MathTex(DOT, '=', GOAL, math)
  alignTex([rest, final], '=', { buff: 0.4 }).moveTo([0, -1.2])
  s.play(FadeIn(rest, { shift: mul(DOWN, 0.3) }), { runTime: 0.8 })
  s.wait(0.8)
  retitle('양쪽을 -2로 나눈다')
  s.play(Cancel(rest.getPart('-2', 0)), Cancel(rest.getPart('-2', 1)), { runTime: 0.7 })
  s.play(TransformMatchingTex(rest.copy(), final), { runTime: 2 })
  s.wait(1)

  // 7. 그림과 함께 결론
  s.play(FadeOut(law, expanded, rest), final.animate.moveTo([0, -2.8]).scale(1.2), { runTime: 0.8 })
  retitle('내적은 두 크기와 cos θ의 곱이다')
  s.play(FadeIn(...corner))
  s.wait(1)
})
