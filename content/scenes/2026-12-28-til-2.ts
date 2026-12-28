import {
  Arc,
  Arrow,
  BLACK,
  BLUE,
  Circle,
  Create,
  DARK_BLUE,
  FadeIn,
  FadeOut,
  GRAY,
  GREEN,
  GrowArrow,
  Indicate,
  Line,
  MathTex,
  NumberPlane,
  ReplacementTransform,
  RIGHT,
  Rotate,
  scene,
  TAU,
  Text,
  Transform,
  TransformMatchingTex,
  UL,
  UP,
  Write,
  YELLOW,
} from 'tokuri'

const COLORS = { [String.raw`\vec{u}`]: YELLOW, [String.raw`\vec{a}`]: BLUE, [String.raw`\vec{v}`]: BLUE }

export const UnitVectorDirection = scene(
  {
    description:
      '크기가 1인 단위벡터의 뜻을 단위원으로 보이고, 2i-2j+k를 크기 3으로 나누어 단위벡터를 구한 뒤, 벡터가 끝없이 커져도 방향은 그대로여서 크기로 나누면 방향만 남는다는 것을 보여 준다',
  },
  (s) => {
    // 화면 아래의 설명. 새 설명이 앞의 설명을 대신한다.
    const caption = (text: string) => Text(text, { fontSize: 42, background: BLACK }).moveTo([0, -3.3]).setZIndex(2)
    let current = caption('원점에서 거리가 1인 점을 가리킨다')
    const say = (text: string) => {
      const next = caption(text)
      s.play(FadeOut(current), { runTime: 0.3 })
      s.play(FadeIn(next), { runTime: 0.4 })
      current = next
    }

    // 1. 단위벡터란 무엇인가
    const plane = NumberPlane({ xRange: [-4, 4], yRange: [-2, 2], unit: 2, lineColor: DARK_BLUE }).ignore('offscreen')
    const origin = plane.c2p(0, 0)
    const title = Text('단위벡터: 크기가 1인 벡터', { fontSize: 48, background: BLACK }).toEdge(UP)
    const u = Arrow({ start: origin, end: plane.c2p(0.8, 0.6), color: YELLOW, buff: 0 })
    const uSize = MathTex(String.raw`|\vec{u}|`, '=', '1', { fontSize: 56, color: YELLOW, background: BLACK }).moveTo([4, 1.2])
    const circle = Circle({ radius: 2, color: GREEN })
    const one = MathTex('1', { fontSize: 40, background: BLACK }).moveTo([2.3, -0.4])

    s.add(plane, title)
    s.play(GrowArrow(u), FadeIn(uSize))
    s.play(Create(circle), FadeIn(one), FadeIn(current), { runTime: 1.2 })
    s.wait(0.6)
    say('방향은 달라도 크기는 언제나 1이다')
    s.play(Rotate(u, TAU, { aboutPoint: origin }), { runTime: 3 })
    s.wait(0.5)
    s.play(FadeOut(plane, title, u, uSize, circle, one), { runTime: 0.6 })

    // 2. 단위벡터 구하기
    const given = MathTex(String.raw`\vec{a}`, '=', String.raw`2\mathbf{i}-2\mathbf{j}+\mathbf{k}`, {
      fontSize: 60,
      colors: COLORS,
    }).moveTo([0, 3])
    const magnitude = MathTex(
      String.raw`|\vec{a}|`,
      String.raw`=\sqrt{2^2+(-2)^2+1^2}`,
      String.raw`=\sqrt{9}`,
      '=3',
      { fontSize: 52 },
    ).moveTo([0, 1.65])
    const divided = MathTex(
      String.raw`\vec{u}`,
      String.raw`=\frac{\vec{a}}{|\vec{a}|}`,
      String.raw`=\frac{1}{3}(2\mathbf{i}-2\mathbf{j}+\mathbf{k})`,
      { fontSize: 52, colors: COLORS },
    ).moveTo([0, 0.1])
    const result = MathTex(
      String.raw`\vec{u}`,
      '=',
      String.raw`\frac{2}{3}\mathbf{i}-\frac{2}{3}\mathbf{j}+\frac{1}{3}\mathbf{k}`,
      { fontSize: 52, color: YELLOW },
    ).moveTo([0, -1.5])
    const check = MathTex(
      String.raw`|\vec{u}|`,
      String.raw`=\sqrt{\left(\frac{2}{3}\right)^2+\left(-\frac{2}{3}\right)^2+\left(\frac{1}{3}\right)^2}`,
      '=1',
      { fontSize: 52 },
    ).moveTo([0, -0.7])

    say('이 벡터의 단위벡터를 구해 보자')
    s.play(Write(given), { runTime: 1 })
    s.wait(0.4)

    say('1단계: 벡터의 크기를 구한다')
    s.play(FadeIn(magnitude.children[0]!), FadeIn(magnitude.children[1]!), { runTime: 0.8 })
    s.wait(0.5)
    s.play(FadeIn(magnitude.children[2]!), { runTime: 0.5 })
    s.play(FadeIn(magnitude.children[3]!), { runTime: 0.5 })
    s.wait(0.5)

    say('2단계: 벡터를 크기로 나눈다')
    s.play(FadeIn(divided.children[0]!), FadeIn(divided.children[1]!), { runTime: 0.8 })
    s.wait(0.4)
    s.play(FadeIn(divided.children[2]!), { runTime: 0.6 })
    s.wait(0.5)
    s.play(FadeIn(result), { runTime: 0.8 })
    s.wait(0.8)

    say('3단계: 크기가 1인지 확인한다')
    s.play(FadeOut(given, ...magnitude.children, ...divided.children), result.animate.moveTo([0, 1.6]), { runTime: 0.8 })
    s.play(FadeIn(check.children[0]!), FadeIn(check.children[1]!), { runTime: 0.8 })
    s.wait(0.5)
    s.play(FadeIn(check.children[2]!), { runTime: 0.5 })
    s.play(Indicate(check.children[2]!), { runTime: 0.8 })
    s.wait(0.6)
    s.play(FadeOut(result, ...check.children), { runTime: 0.6 })

    // 3. 단위벡터를 구하는 이유
    const wide = NumberPlane({ xRange: [-5, 5], yRange: [-3, 3], unit: 1.5, lineColor: DARK_BLUE }).ignore('offscreen')
    const vectorOf = (length: number, color: string) =>
      Arrow({ start: wide.c2p(0, 0), end: wide.c2p(0.8 * length, 0.6 * length), color, buff: 0 }).ignore('offscreen')
    const sizeOf = (relation: string, value: string) =>
      MathTex(String.raw`|\vec{v}|`, relation, value, { fontSize: 60, background: BLACK }).nextTo([-5.6, 1.3], RIGHT)

    const why = Text('왜 단위벡터를 구할까?', { fontSize: 48, background: BLACK }).toCorner(UL)
    const ray = Line({ start: wide.c2p(0, 0), end: wide.c2p(4.8, 3.6), color: GRAY, strokeWidth: 3 }).ignore('offscreen')
    const v = vectorOf(2, BLUE)
    const vLabel = MathTex(String.raw`\vec{v}`, { fontSize: 48, color: BLUE, background: BLACK }).moveTo([1.7, 1.95])
    const arc = Arc({ radius: 0.9, angle: Math.atan2(0.6, 0.8), color: GREEN })
    const theta = MathTex(String.raw`\theta`, { fontSize: 40, color: GREEN }).moveTo([1.3, 0.4])
    const size2 = sizeOf('=', '2')
    const size3 = sizeOf('=', '3')
    const sizeInfinite = sizeOf(String.raw`\to`, String.raw`\infty`)
    const unit = vectorOf(1, YELLOW)
    const unitLabel = MathTex(String.raw`\vec{u}`, { fontSize: 48, color: YELLOW, background: BLACK }).moveTo([0.62, 1.2])
    const quotient = MathTex(String.raw`\frac{\vec{v}}{|\vec{v}|}`, '=', String.raw`\vec{u}`, {
      fontSize: 60,
      colors: COLORS,
      background: BLACK,
    }).moveTo([-3.7, 1.3])
    const product = MathTex(String.raw`\vec{v}`, '=', String.raw`|\vec{v}|`, String.raw`\vec{u}`, {
      fontSize: 60,
      colors: COLORS,
      background: BLACK,
    }).moveTo([-3.7, -1.2])

    s.play(FadeIn(wide, why), { runTime: 0.8 })
    s.play(Create(ray), GrowArrow(v), FadeIn(vLabel, arc, theta, size2))
    say('크기를 키워도 방향은 그대로다')
    s.play(Transform(v, vectorOf(3, BLUE)), TransformMatchingTex(size2, size3), { runTime: 1.2 })
    s.wait(0.3)
    s.play(Transform(v, vectorOf(12, BLUE)), TransformMatchingTex(size3, sizeInfinite), { runTime: 2 })
    say('끝없이 커져도 방향은 변하지 않는다')
    s.play(Indicate(theta), { runTime: 0.8 })
    s.wait(0.6)

    say('그래서 크기로 나누면 방향만 남는다')
    s.play(FadeOut(vLabel, sizeInfinite), { runTime: 0.3 })
    s.play(ReplacementTransform(v, unit), FadeIn(quotient, unitLabel), { runTime: 1.5 })
    s.wait(0.8)

    say('0이 아닌 벡터는 모두 크기 × 방향이다')
    s.play(Write(product), { runTime: 1 })
    s.play(Indicate(unit), { runTime: 0.8 })
    s.wait(1.5)
  },
)
