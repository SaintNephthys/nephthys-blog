import { alignTex, BLUE, FadeIn, FadeOut, GREEN, Indicate, MathTex, ORANGE, RIGHT, scene, Text, TransformMatchingTex, VGroup, Write, YELLOW } from 'tokuri'

const AB = String.raw`\vec{AB}`
const SIZE = String.raw`|\vec{AB}|`

// x, y, z 성분은 언제나 같은 색으로 칠한다
const componentColors = (x: string, y: string, z: string) => ({ [x]: BLUE, [y]: GREEN, [z]: ORANGE })

const point = (name: string, x: string, y: string, z: string) =>
  MathTex(name, '(', x, ',', y, ',', z, ')', { colors: componentColors(x, y, z) })

const vector = (x: string, y: string, z: string) =>
  MathTex(AB, '=', '(', x, ',', y, ',', z, ')', { colors: componentColors(x, y, z) })

const magnitude = (x: string, y: string, z: string) =>
  MathTex(SIZE, '=', String.raw`\sqrt{ {{${x}}} + {{${y}}} + {{${z}}} }`, { colors: componentColors(x, y, z) })

export const VectorABAndMagnitude = scene(
  { description: '두 점 A(1, -2, 3)과 B(4, 2, 3)의 좌표를 빼서 벡터 AB = (3, 4, 0)을 구한 뒤, 성분의 제곱을 더하고 제곱근을 구해 크기 5를 얻는 과정' },
  (s) => {
    // 1. 벡터 AB 구하기
    const title1 = Text('벡터 AB = 끝점 B − 시작점 A', { fontSize: 44 }).moveTo([0, 3.3])
    const points = VGroup(point('A', '1', '-2', '3'), point('B', '4', '2', '3')).arrange(RIGHT, { buff: 1.5 }).moveTo([0, 2.2])

    const v1 = vector('x_B - x_A', 'y_B - y_A', 'z_B - z_A')
    const v2 = vector('4 - 1', '2 - (-2)', '3 - 3')
    const v3 = vector('3', '4', '0')
    alignTex([v1, v2, v3], '=', { buff: 0.7 }).moveTo([0, -1])

    s.play(FadeIn(title1), Write(points), { runTime: 1.2 })
    s.play(Write(v1), { runTime: 1.5 })
    s.wait(0.5)
    s.play(Indicate(points, { scaleFactor: 1.1 }), { runTime: 0.8 })
    s.play(
      TransformMatchingTex(v1.copy(), v2, {
        match: { 'x_B - x_A': '4 - 1', 'y_B - y_A': '2 - (-2)', 'z_B - z_A': '3 - 3' },
      }),
      { runTime: 2 },
    )
    s.wait(0.5)
    s.play(TransformMatchingTex(v2.copy(), v3, { match: { '4 - 1': '3', '2 - (-2)': '4', '3 - 3': '0' } }), { runTime: 2 })
    s.wait(0.8)

    // 2. 벡터의 크기 구하기
    const title2 = Text('벡터의 크기 = 성분 제곱의 합의 제곱근', { fontSize: 44 }).moveTo([0, 3.3])
    const m1 = magnitude('x^2', 'y^2', 'z^2')
    const m2 = magnitude('3^2', '4^2', '0^2')
    const m3 = magnitude('9', '16', '0')
    const m4 = MathTex(SIZE, '=', String.raw`\sqrt{25}`)
    const m5 = MathTex(SIZE, '=', '5', { colors: { '5': YELLOW } })
    alignTex([m1, m2, m3, m4, m5], '=', { buff: 0.3 }).moveTo([0, -1.1])

    s.play(FadeOut(title1, points, v1, v2), { runTime: 0.6 })
    s.play(v3.animate.moveTo([0, 2.3]), FadeIn(title2), { runTime: 0.8 })
    s.play(Write(m1), { runTime: 1.2 })
    s.wait(0.5)
    s.play(TransformMatchingTex(m1.copy(), m2, { match: { 'x^2': '3^2', 'y^2': '4^2', 'z^2': '0^2' } }), { runTime: 2 })
    s.wait(0.3)
    s.play(TransformMatchingTex(m2.copy(), m3, { match: { '3^2': '9', '4^2': '16', '0^2': '0' } }), { runTime: 2 })
    s.wait(0.3)
    s.play(TransformMatchingTex(m3.copy(), m4), { runTime: 1.6 })
    s.play(TransformMatchingTex(m4.copy(), m5), { runTime: 1.6 })
    s.play(Indicate(m5.getPart('5'), { scaleFactor: 1.3 }), { runTime: 0.8 })
    s.wait(0.5)
  },
)
