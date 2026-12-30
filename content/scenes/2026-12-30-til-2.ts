import { add, alwaysRedraw, DEGREES, Dot3D, DOWN, FadeIn, LEFT, Line3D, linear, mul, ORANGE, Rectangle, scene, Surface, Text, UL, ValueTracker, VGroup, YELLOW } from 'tokuri'
import type { Vec } from 'tokuri'

const STEPS = 40
// 학습률 η는 단계마다 ETA_DECAY배로 줄어든다
const ETA_START = 1.2
const ETA_DECAY = 0.96
const GOAL_X = 0.5
const GOAL_Y = -0.4

// 굴곡은 있지만 기울기가 0인 곳은 (GOAL_X, GOAL_Y) 하나뿐인 함수
const ripple = (t: number) => 0.1 * t ** 2 + 0.2 * Math.sin(1.2 * t) ** 2
const height = (x: number, y: number) => {
  const dx = x - GOAL_X
  const dy = y - GOAL_Y
  return ripple(dx + 0.7 * Math.sin(dy)) + ripple(dy - 0.6 * Math.sin(dx))
}

// 곡면이 화면 가운데에 오도록 아래로 내린다
const at = (x: number, y: number, lift = 0): Vec => [x, y, height(x, y) - 1.85 + lift]

const descend = () => {
  const h = 0.0001
  const visited: { point: Vec; height: number; eta: number }[] = []
  let x = -2.6
  let y = 2.4
  for (let i = 0; i <= STEPS; i++) {
    const eta = ETA_START * ETA_DECAY ** i
    visited.push({ point: at(x, y, 0.06), height: height(x, y), eta })
    const slopeX = (height(x + h, y) - height(x - h, y)) / (2 * h)
    const slopeY = (height(x, y + h) - height(x, y - h)) / (2 * h)
    x -= eta * slopeX
    y -= eta * slopeY
  }
  return visited
}

export const GradientDescentSurface = scene({ description: '울퉁불퉁한 3차원 곡면 위의 점이 학습률 η를 점점 줄이며 기울기의 반대쪽으로 한 단계씩 내려가 빨간 점으로 표시한 최솟값에 닿는다. 슬라이더로 단계를 바꿀 수 있다' }, (s) => {
  const visited = descend()
  const step = ValueTracker(0)
  const currentStep = () => Math.max(0, Math.min(STEPS, Math.floor(step.getValue() + 0.000001)))

  const surface = Surface({ f: (u, v) => at(u, v), uRange: [-3, 3], vRange: [-3, 3], resolution: 24 })
  // 최솟값. 노란 점이 도착해도 둘레가 보이도록 더 크게 그린다
  const goal = Dot3D({ point: at(GOAL_X, GOAL_Y, 0.04), radius: 0.24, color: '#FF2D2D' }).setZIndex(1)

  // 지나온 길과 지금의 점
  const trail = alwaysRedraw(() => {
    const i = currentStep()
    const part = Math.max(0, step.getValue() - i)
    const from = visited[i]!.point
    const to = visited[Math.min(i + 1, STEPS)]!.point
    const moving = i < STEPS && part > 0.001
    const head = moving ? add(mul(from, 1 - part), mul(to, part)) : from
    const passed = visited.slice(0, i + 1).map((v) => v.point)
    const lines = passed.slice(1).map((point, k) => Line3D({ start: passed[k]!, end: point, color: ORANGE, strokeWidth: 6 }))
    if (moving) lines.push(Line3D({ start: from, end: head, color: ORANGE, strokeWidth: 6 }))
    const dots = passed.map((point) => Dot3D({ point, radius: 0.07, color: ORANGE }))
    return VGroup(...lines, ...dots, Dot3D({ point: head, radius: 0.16, color: YELLOW })).setZIndex(2)
  })

  const readout = alwaysRedraw(() => {
    const i = currentStep()
    const { height: z, eta } = visited[i]!
    const text = Text(`${i}단계\n높이 ${z.toFixed(2)}\nη ${eta.toFixed(2)}`, { fontSize: 48 }).toCorner(UL)
    // η에 비례해 짧아지는 막대
    const bar = Rectangle({ width: (2.6 * eta) / ETA_START, height: 0.2, color: YELLOW, strokeWidth: 0, fillOpacity: 1 })
      .nextTo(text, DOWN, { buff: 0.2, align: LEFT })
    return VGroup(text, bar).fixInFrame()
  }).fixInFrame()

  s.slider(step, { label: '단계', min: 0, max: STEPS, step: 1 })

  s.camera.orient({ phi: 50 * DEGREES, theta: -75 * DEGREES })
  s.play(FadeIn(surface))
  s.play(s.camera.animate.orient({ theta: -55 * DEGREES }), { runTime: 2 })
  s.play(FadeIn(goal), FadeIn(trail), FadeIn(readout))
  s.play(step.animate.setValue(STEPS), { runTime: 10, rateFunc: linear })
  s.wait(0.5)
})
