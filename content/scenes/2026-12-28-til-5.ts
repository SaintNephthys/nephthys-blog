import {
  alignTex,
  BLUE,
  Cancel,
  Create,
  DOWN,
  FadeIn,
  FadeOut,
  GREEN,
  MathTex,
  mul,
  Rectangle,
  RIGHT,
  scene,
  Text,
  Transform,
  TransformMatchingTex,
  UP,
  VGroup,
  YELLOW,
} from 'tokuri'

const A = String.raw`\vec a`
const B = String.raw`\vec b`
const DOT = String.raw`\cdot`
const AA = String.raw`\vec a \cdot \vec a`
const AB = String.raw`\vec a \cdot \vec b`
const BB = String.raw`\vec b \cdot \vec b`
const A2 = String.raw`|\vec a|^2`
const B2 = String.raw`|\vec b|^2`
const SUM = String.raw`|\vec a + \vec b|`
const SUM2 = String.raw`|\vec a + \vec b|^2`
const SELF_DOT = String.raw`(\vec a + \vec b) \cdot (\vec a + \vec b)`
const ROOT = String.raw`\sqrt{11}`
const MINUS_ROOT = String.raw`-\sqrt{11}`
const BOTH_ROOTS = String.raw`\pm\sqrt{11}`

// a에서 온 항은 파랑, b에서 온 항은 초록, 두 벡터의 내적은 노랑
const colors = {
  [AA]: BLUE,
  [A2]: BLUE,
  '2^2': BLUE,
  [BB]: GREEN,
  [B2]: GREEN,
  '3^2': GREEN,
  [AB]: YELLOW,
  '(-1)': YELLOW,
}

// 내적을 벡터 하나하나로 나누어 적은 식에 쓰는 색
const splitColors = {
  [AA]: BLUE,
  [BB]: GREEN,
  [A]: YELLOW,
  [DOT]: YELLOW,
  [B]: YELLOW,
}

export const VectorSumLength = scene(
  {
    description:
      '|a|=2, |b|=3, a·b=-1일 때 |a+b|의 제곱을 전개하고 내적의 교환법칙으로 정리해 11을 얻은 뒤, 길이는 음수일 수 없으므로 √11만 답으로 고르는 과정',
  },
  (s) => {
    const say = (text: string) => Text(text, { fontSize: 40 }).moveTo([0, -3.2])

    const given = VGroup(
      MathTex(String.raw`|\vec a| = 2`, { color: BLUE }),
      MathTex(String.raw`|\vec b| = 3`, { color: GREEN }),
      MathTex(String.raw`\vec a \cdot \vec b = -1`, { color: YELLOW }),
    )
      .arrange(RIGHT, { buff: 1 })
      .toEdge(UP, { buff: 0.45 })

    // 1. 구할 것
    const question = MathTex(SUM, '=', '?', { fontSize: 60 })
    const caption = say('두 벡터의 합의 길이를 구해 보자')
    s.play(FadeIn(given))
    s.play(FadeIn(question), FadeIn(caption))
    s.wait(1)

    // 2. 제곱해서 전개한다
    const style = { fontSize: 44, colors }
    const splitStyle = { fontSize: 44, colors: splitColors }
    const eq1 = MathTex(SUM2, '=', SELF_DOT, { fontSize: 44 })
    const eq2 = MathTex('=', AA, '+', A, DOT, B, '+', B, DOT, A, '+', BB, splitStyle)
    const eq3 = MathTex('=', A2, '+', '2', AB, '+', B2, style)
    const eq4 = MathTex('=', '2^2', '+', '2', '(-1)', '+', '3^2', style)
    const eq5 = MathTex('=', '11', style)
    alignTex([eq1, eq2, eq3, eq4, eq5], '=', { buff: 0.28 }).moveTo([0, 0.15])

    s.play(
      TransformMatchingTex(question, eq1, { match: { [SUM]: SUM2 } }),
      Transform(caption, say('길이의 제곱은 자기 자신과의 내적이다')),
      { runTime: 1.5 },
    )
    s.wait(1)
    s.play(FadeIn(eq2, { shift: mul(DOWN, 0.3) }), Transform(caption, say('괄호를 풀어 전개한다')))
    s.wait(1)

    // 3. 교환법칙으로 b·a를 a·b로 바꾼다
    const rule = MathTex(AB, '=', String.raw`\vec b \cdot \vec a`, { fontSize: 56 }).moveTo([0, -1.1])
    const ruleBox = Rectangle({
      width: rule.getWidth() + 0.8,
      height: rule.getHeight() + 0.5,
      color: YELLOW,
    }).moveTo(rule)
    s.play(FadeIn(rule), Create(ruleBox), Transform(caption, say('내적은 순서를 바꿔도 값이 같다')))
    s.wait(1)

    const swapped = MathTex('=', AA, '+', A, DOT, B, '+', A, DOT, B, '+', BB, splitStyle).moveTo(eq2)
    s.play(TransformMatchingTex(eq2, swapped), { runTime: 1.5 })
    s.wait(0.7)
    s.play(FadeOut(rule, ruleBox), { runTime: 0.5 })

    // 4. 같은 항을 묶는다. swapped와 모양은 같고 항 단위로 나눈 식을 옮긴다
    const terms = MathTex('=', AA, '+', AB, '+', AB, '+', BB, style).moveTo(swapped)
    s.play(
      TransformMatchingTex(terms, eq3, { match: { [AA]: A2, [BB]: B2 } }),
      Transform(caption, say('그래서 같은 항 두 개를 하나로 묶을 수 있다')),
      { runTime: 2 },
    )
    s.wait(0.8)

    // 5. 값을 대입한다
    s.play(
      TransformMatchingTex(eq3.copy(), eq4, { match: { [A2]: '2^2', [AB]: '(-1)', [B2]: '3^2' } }),
      Transform(caption, say('주어진 값을 대입한다')),
      { runTime: 2 },
    )
    s.wait(0.8)
    s.play(FadeIn(eq5, { shift: mul(DOWN, 0.3) }), Transform(caption, say('4 - 2 + 9를 계산하면 11이다')))
    s.wait(0.8)

    // 6. 제곱을 푼다
    const squared = MathTex(SUM2, '=', '11', { fontSize: 52 }).moveTo([0, 1.7])
    const roots = MathTex(SUM, '=', BOTH_ROOTS, { fontSize: 52 }).moveTo([0, 0.35])
    s.play(
      FadeOut(swapped, eq3, eq4, eq5),
      TransformMatchingTex(eq1, squared, { match: { [SELF_DOT]: '11' } }),
      { runTime: 1.5 },
    )
    s.wait(0.5)
    s.play(
      TransformMatchingTex(squared.copy(), roots, { match: { [SUM2]: SUM, '11': BOTH_ROOTS } }),
      Transform(caption, say('제곱해서 11이 되는 수는 두 개다')),
      { runTime: 2 },
    )
    s.wait(0.8)

    // 7. 길이는 음수일 수 없으므로 양수만 남긴다
    const positive = MathTex(SUM, '=', ROOT, { fontSize: 52 }).moveTo([-3.2, -1.3])
    const negative = MathTex(SUM, '=', MINUS_ROOT, { fontSize: 52 }).moveTo([3.2, -1.3])
    s.play(FadeIn(positive, negative, { shift: mul(DOWN, 0.3) }))
    s.wait(0.8)
    s.play(Cancel(negative), Transform(caption, say('길이는 음수가 될 수 없다')), { runTime: 1.5 })
    s.wait(0.8)

    const answerBox = Rectangle({
      width: positive.getWidth() + 0.7,
      height: positive.getHeight() + 0.5,
      color: YELLOW,
    }).moveTo(positive)
    s.play(Create(answerBox), Transform(caption, say('길이는 양수이므로 √11이 정답이다')))
    s.wait(1.5)
  },
)
