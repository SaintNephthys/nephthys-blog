import { add, alwaysRedraw, Axes, BLACK, DEGREES, Dot, Dot3D, Ellipse, FadeIn, Indicate, Line, Line3D, MathTex, mul, ORANGE, RED, RIGHT, scene, sub, Surface, TAU, TEAL, Text, ThreeDAxes, UL, UP, UR, ValueTracker, VGroup, WHITE, Write } from 'tokuri'

// 예시 데이터. y = 0.5 * x1 - 0.5 * x2이므로 손실은 w1 = 0.5, w2 = -0.5에서 가장 작다.
const samples = [
  { x1: 0.7, x2: 1, y: -0.15 },
  { x1: 0.7, x2: -1, y: 0.85 },
  { x1: -0.7, x2: 1, y: -0.85 },
  { x1: -0.7, x2: -1, y: 0.15 },
]
const n = samples.length
const LEARNING_RATE = 0.5
const STEPS = 14

// 등고선 사이의 손실 간격과, 안쪽의 어두운 보라색에서 바깥쪽의 밝은 노란색으로 이어지는 색.
// line은 같은 자리의 fill을 밝게 한 등고선의 색이다.
const CONTOUR_GAP = 0.9
const BANDS = [
  { fill: '#440154', line: '#8F6798' },
  { fill: '#46327E', line: '#9084B2' },
  { fill: '#365C8D', line: '#869DBB' },
  { fill: '#277F8E', line: '#7DB2BB' },
  { fill: '#1FA187', line: '#79C7B7' },
  { fill: '#4AC16D', line: '#92DAA7' },
  { fill: '#A0DA39', line: '#C6E988' },
  { fill: '#FDE725', line: '#FEF17C' },
]

const loss = (w1: number, w2: number) =>
  samples.reduce((sum, { x1, x2, y }) => sum + (y - (w1 * x1 + w2 * x2)) ** 2 / (2 * n), 0)

const descend = (w1: number, w2: number) => {
  let g1 = 0
  let g2 = 0
  for (const { x1, x2, y } of samples) {
    const error = w1 * x1 + w2 * x2 - y
    g1 += (error * x1) / n
    g2 += (error * x2) / n
  }
  return { w1: w1 - LEARNING_RATE * g1, w2: w2 - LEARNING_RATE * g2 }
}

export const GradientDescentPath3D = scene(
  { description: '두 파라미터 w1, w2에 대한 손실을 나타내는, 등고선이 그려진 아래로 볼록한 곡면 위에서 점이 경사하강법으로 한 걸음씩 내려가 최솟값에 이르는 3D 그래프. 곡면은 안쪽의 어두운 보라색에서 바깥쪽의 밝은 노란색으로 바뀌고, 점이 움직일 때마다 w1, w2, L의 값과 L이 줄어드는 꺾은선 그래프가 함께 바뀐다. 오른쪽 아래에는 곡면을 위에서 내려다본 등고선과 그 위를 지나는 점의 이동 경로가 보인다. 슬라이더로 이동 횟수를 바꿔 점을 움직일 수 있다' },
  (s) => {
    // 점이 이동한 횟수. 재생이 끝난 뒤에는 독자가 슬라이더로 바꾼다.
    const step = ValueTracker(0)
    s.camera.orient({ phi: 40 * DEGREES, theta: -115 * DEGREES })

    // w1과 w2의 한 칸은 0.55로 같다. w2축은 양수 쪽 끝이 곡면 뒤에 가려지지 않게 길게 그린다.
    const axes = ThreeDAxes({
      xRange: [-5, 6, 1],
      yRange: [-5, 8, 1],
      zRange: [0, 10, 2],
      xLength: 6.05,
      yLength: 7.15,
      zLength: 3,
      tips: false,
    })
    axes.shift(sub([0, 0, -1.9], axes.c2p(0, 0, 0)))

    const w1Label = MathTex('w_1', { fontSize: 44, color: TEAL }).moveTo(axes.c2p(6.6, 0, 0))
    const w2Label = MathTex('w_2', { fontSize: 44, color: ORANGE }).moveTo(axes.c2p(0, 8.8, 0))
    const lossLabel = MathTex('L', { fontSize: 44 }).moveTo(axes.c2p(0, 0, 11))

    const formula = MathTex(String.raw`L = \frac{1}{2n}\sum^{n}_{i=1} (y-z)^2`, { fontSize: 40 }).toCorner(UL).fixInFrame()
    const model = MathTex('z', '=', 'w_1', 'x_1', '+', 'w_2', 'x_2', { fontSize: 40, colors: { w_1: TEAL, w_2: ORANGE } })
      .toCorner(UR)
      .fixInFrame()

    // 이동 횟수에 따른 L의 그래프. 바로 위에 적는 L의 값이 세로축의 이름을 겸한다.
    const chart = Axes({ xRange: [0, STEPS], yRange: [0, 7], xLength: 2.2, yLength: 2.3, ticks: false, tips: false })
    chart.shift(sub([-6.3, -1.9], chart.c2p(0, 0))).fixInFrame()
    const chartLabel = Text('이동 횟수', { fontSize: 40 }).moveTo([-5.2, -2.3]).fixInFrame()

    // 곡면을 위에서 내려다본 등고선. 색과 간격은 곡면과 같고, 큰 타원부터 그려 작은 타원이 위에 온다.
    const MAP_UNIT = 0.24
    const mapAxes = Axes({ xRange: [-5, 6], yRange: [-5, 4], unit: MAP_UNIT, ticks: false, tips: false })
    mapAxes.shift(sub([4.95, -1.8], mapAxes.c2p(0.5, -0.5)))
    const mapContours = VGroup(
      ...BANDS.map(({ fill, line }, i) => {
        const rho = Math.sqrt(2 * CONTOUR_GAP * (i + 1))
        return Ellipse({
          width: (2 * rho * MAP_UNIT) / 0.7,
          height: 2 * rho * MAP_UNIT,
          fillColor: fill,
          fillOpacity: 1,
          strokeColor: line,
          strokeWidth: 2,
        }).moveTo(mapAxes.c2p(0.5, -0.5))
      }).reverse(),
    )
    const map = VGroup(
      mapContours,
      mapAxes,
      MathTex('w_1', { fontSize: 40, color: TEAL }).nextTo(mapAxes.c2p(6, 0), RIGHT, { buff: 0.1 }),
      MathTex('w_2', { fontSize: 40, color: ORANGE }).nextTo(mapAxes.c2p(0, 4), UP, { buff: 0.1 }),
      Text('위에서 본 모습', { fontSize: 40 }).moveTo([5.3, 0.2]),
    ).fixInFrame()

    // 점의 현재 위치와 손실. 왼쪽 끝을 맞춰 값이 바뀌어도 이름이 움직이지 않는다.
    const makeReadout = (w1: number, w2: number) =>
      VGroup(
        MathTex('w_1', '=', w1.toFixed(2), { fontSize: 40, colors: { w_1: TEAL } }).nextTo([3.5, 2.2], RIGHT, { buff: 0 }),
        MathTex('w_2', '=', w2.toFixed(2), { fontSize: 40, colors: { w_2: ORANGE } }).nextTo([3.5, 1.4], RIGHT, { buff: 0 }),
        MathTex('L', '=', loss(w1, w2).toFixed(2), { fontSize: 44 }).nextTo([-6.5, 1.05], RIGHT, { buff: 0 }),
      ).fixInFrame()

    // 최솟값을 둘러싼 타원을 따라 곡면을 만든다. 손실은 rho ** 2 / 2이므로 rho가 같으면 높이도 같다.
    const bowlPoint = (rho: number, angle: number) => {
      const w1 = 0.5 + (rho * Math.cos(angle)) / 0.7
      const w2 = -0.5 + rho * Math.sin(angle)
      return axes.c2p(w1, w2, loss(w1, w2))
    }
    const ring = (inner: number, outer: number, rows: number, color: string) =>
      Surface({
        f: bowlPoint,
        uRange: [inner, outer],
        vRange: [0, TAU],
        resolution: [rows, 36],
        color,
        fillOpacity: 1,
        strokeWidth: 1,
      })
    // 색 띠마다 바깥쪽 끝에 얇은 밝은 띠를 둘러 등고선으로 쓴다.
    const contourWidth = 0.06
    const surface = VGroup(
      ...BANDS.flatMap(({ fill, line }, i) => {
        const inner = Math.sqrt(2 * CONTOUR_GAP * i)
        const outer = Math.sqrt(2 * CONTOUR_GAP * (i + 1))
        return [ring(inner, outer - contourWidth, i === 0 ? 3 : 1, fill), ring(outer - contourWidth, outer, 1, line)]
      }),
    )

    // 곡면에 묻히지 않게 조금 띄운다.
    const onSurface = (w1: number, w2: number) => add(axes.c2p(w1, w2, loss(w1, w2)), [0, 0, 0.08])

    // 이동 횟수마다의 파라미터와, 곡면과 그래프에서의 자리
    const path = [{ w1: -2.6, w2: 2.4 }]
    for (let i = 0; i < STEPS; i++) {
      const last = path[i]!
      path.push(descend(last.w1, last.w2))
    }
    const points = path.map(({ w1, w2 }) => onSurface(w1, w2))
    const chartPoints = path.map(({ w1, w2 }, i) => chart.c2p(i, loss(w1, w2)))
    const mapPoints = path.map(({ w1, w2 }) => mapAxes.c2p(w1, w2))
    type Points = typeof points

    // 지금 이동 횟수에 해당하는 자리. 두 걸음 사이에서는 직선으로 잇는다.
    const current = (list: Points) => {
      const t = step.getValue()
      const k = Math.min(Math.floor(t), STEPS - 1)
      const a = list[k]!
      return add(a, mul(sub(list[k + 1]!, a), t - k))
    }
    // 지금까지 지나온 선분들. 마지막 선분은 점이 있는 곳까지만 잇는다.
    const passed = (list: Points) => {
      const t = step.getValue()
      return list
        .slice(0, Math.max(0, Math.ceil(t - 1e-6)))
        .map((start, k) => ({ start, end: k + 1 < t ? list[k + 1]! : current(list) }))
    }

    const ball = Dot3D({ point: points[0]!, radius: 0.13, color: RED }).setZIndex(2)
    ball.addUpdater((m) => m.moveTo(current(points)))
    const chartDot = Dot({ point: chartPoints[0]!, radius: 0.1, color: RED }).setZIndex(2).fixInFrame()
    chartDot.addUpdater((m) => m.moveTo(current(chartPoints)))
    const mapDot = Dot({ point: mapPoints[0]!, radius: 0.1, color: RED }).setZIndex(2).fixInFrame()
    mapDot.addUpdater((m) => m.moveTo(current(mapPoints)))
    const trail = alwaysRedraw(() =>
      VGroup(
        ...passed(points).flatMap(({ start, end }) => [
          Dot3D({ point: start, radius: 0.06, color: WHITE }).setZIndex(1),
          Line3D({ start, end, color: RED, strokeWidth: 6 }).setZIndex(1),
        ]),
      ),
    )
    const chartTrail = alwaysRedraw(() =>
      VGroup(
        ...passed(chartPoints).map(({ start, end }) =>
          Line({ start, end, color: RED, strokeWidth: 5 }).setZIndex(1).fixInFrame(),
        ),
      ),
    ).fixInFrame()
    const mapTrail = alwaysRedraw(() =>
      VGroup(
        ...passed(mapPoints).map(({ start, end }) =>
          Line({ start, end, color: RED, strokeWidth: 5 }).setZIndex(1).fixInFrame(),
        ),
      ),
    ).fixInFrame()
    // 값은 점이 다음 자리에 닿았을 때 바뀐다.
    const readout = alwaysRedraw(() => {
      const { w1, w2 } = path[Math.floor(step.getValue() + 1e-6)]!
      return makeReadout(w1, w2)
    }).fixInFrame()
    const startLabel = Text('시작', { fontSize: 40, background: BLACK }).moveTo(add(points[0]!, [0, 0, 0.9])).setZIndex(2)

    s.play(FadeIn(axes, w1Label, w2Label, lossLabel, chart, chartLabel), Write(formula), Write(model), { runTime: 1.5 })
    s.play(FadeIn(surface), s.camera.animate.orient({ theta: -65 * DEGREES }), { runTime: 2 })
    s.add(trail, chartTrail)
    s.play(FadeIn(map, ball, startLabel, readout, chartDot, mapDot), { runTime: 0.7 })
    s.add(mapTrail)
    s.wait(0.3)

    for (let i = 0; i < STEPS; i++) {
      s.play(step.animate.setValue(i + 1), { runTime: i < 3 ? 0.8 : 0.35 })
    }

    const endLabel = Text('최솟값', { fontSize: 40, background: BLACK }).moveTo(add(points[STEPS]!, [1.15, 0.4, 0.4])).setZIndex(2)
    s.play(FadeIn(endLabel), Indicate(ball, { scaleFactor: 1.5, color: WHITE }))
    s.wait(0.5)

    s.slider(step, { label: '이동 횟수', min: 0, max: STEPS, step: 1 })
  },
)
