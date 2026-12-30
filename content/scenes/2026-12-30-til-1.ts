import { add, alwaysRedraw, Axes, BLUE, Create, Dot, FadeIn, GRAY, GREEN, Line, mul, RED, scene, sub, Text, ValueTracker, VGroup, WHITE, YELLOW } from 'tokuri'

export const ParabolaSlope = scene(
  { description: '슬라이더로 x를 바꾸면 포물선 y = x² 위의 점과 접선이 움직이고, x와 y와 기울기 f′(x) = 2x의 값이 함께 바뀌는 그림' },
  (s) => {
    const x = ValueTracker(-2)
    // 화면에 적는 값은 소수 첫째 자리로 맞춘 x에서 구해 서로 어긋나지 않게 한다
    const shownX = () => Math.round(x.getValue() * 10) / 10
    const slopeColor = () => (shownX() < 0 ? RED : shownX() > 0 ? GREEN : YELLOW)

    const axes = Axes({ xRange: [-4, 4, 1], yRange: [-2, 10, 2], xLength: 8, yLength: 6.6, numbers: true, fontSize: 32 }).shift([-2.6, -0.3])
    const graph = axes.plot((v) => v ** 2, { xRange: [-3.1, 3.1], color: BLUE })

    // 점, 접선, 두 축으로 내린 안내선
    const marker = alwaysRedraw(() => {
      const v = x.getValue()
      const point = axes.c2p(v, v * v)
      const direction = sub(axes.c2p(v + 1, v * v + 2 * v), point)
      const half = mul(direction, 1.3 / Math.hypot(direction[0], direction[1]))
      return VGroup(
        Line({ start: point, end: axes.c2p(v, -0.1), color: GRAY, strokeWidth: 3 }),
        Line({ start: point, end: axes.c2p(v < 0 ? 0.1 : -0.1, v * v), color: GRAY, strokeWidth: 3 }),
        Line({ start: sub(point, half), end: add(point, half), color: slopeColor(), strokeWidth: 7 }),
        Dot({ point, radius: 0.13, color: WHITE }),
      )
    })

    const names = VGroup(
      Text('x', { fontSize: 46 }).moveTo([3.6, 2.2]),
      Text('y = x²', { fontSize: 46, color: BLUE }).moveTo([3.6, 1]),
      Text('f′(x) = 2x', { fontSize: 46 }).moveTo([3.6, -0.2]),
    )
    const values = alwaysRedraw(() => {
      const v = shownX()
      return VGroup(
        Text(v.toFixed(1), { fontSize: 46 }).moveTo([6, 2.2]),
        Text((v * v).toFixed(2), { fontSize: 46, color: BLUE }).moveTo([6, 1]),
        Text((2 * v).toFixed(1), { fontSize: 46, color: slopeColor() }).moveTo([6, -0.2]),
        Text(v < 0 ? '내려가는 구간' : v > 0 ? '올라가는 구간' : '평평한 지점', { fontSize: 46, color: slopeColor() }).moveTo([4.5, -1.8]),
      )
    })

    s.play(FadeIn(axes))
    s.play(Create(graph))
    s.play(FadeIn(marker), FadeIn(names), FadeIn(values))
    s.play(x.animate.setValue(0), { runTime: 2 })
    s.wait(0.5)
    s.play(x.animate.setValue(2), { runTime: 2 })
    s.slider(x, { label: 'x', min: -3, max: 3, step: 0.1 })
  },
)
