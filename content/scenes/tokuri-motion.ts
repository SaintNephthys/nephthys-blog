import { BLUE, Circle, Create, DEGREES, FadeIn, FadeOut, GREEN, LaggedStart, LEFT, mul, ReplacementTransform, RIGHT, Rotate, scene, Square, Text, UP, VGroup, Write, YELLOW } from 'tokuri'

export const MotionBasic = scene({ description: '사각형이 움직이고 돌아간 뒤 원으로 바뀐다' }, (s) => {
  const title = Text('사각형에서 원으로', { fontSize: 52 }).toEdge(UP), square = Square({ color: BLUE, fillOpacity: 0.5 }), circle = Circle({ radius: 1.5, fillOpacity: 0.5 }).shift(mul(RIGHT, 3))
  s.play(Write(title), Create(square))
  s.play(square.animate.shift(mul(LEFT, 3)).scale(1.4))
  s.play(Rotate(square, 90 * DEGREES))
  s.play(ReplacementTransform(square, circle), { runTime: 1.5 })
  s.wait(0.5)
})

export const MotionSort = scene({ description: '숫자 네 개를 버블 정렬로 작은 것부터 늘어놓는다' }, (s) => {
  const values = [4, 2, 3, 1], cells = values.map((n) => VGroup(Square({ sideLength: 1.6, color: BLUE, fillOpacity: 0.4 }), Text(String(n), { fontSize: 60 })))
  VGroup(...cells).arrange(RIGHT, { buff: 0.4 })
  const xs = cells.map((c) => c.getCenter()[0])
  s.play(LaggedStart(...cells.map((c) => FadeIn(c, { shift: UP })), { lagRatio: 0.2 }))
  for (let end = values.length - 1; end > 0; end--) {
    for (let i = 0; i < end; i++) {
      const a = cells[i]!, b = cells[i + 1]!
      s.play(a.children[0]!.animate.setColor(YELLOW), b.children[0]!.animate.setColor(YELLOW), { runTime: 0.25 })
      if (values[i]! > values[i + 1]!) {
        s.play(a.animate.moveTo([xs[i + 1]!, 0]), b.animate.moveTo([xs[i]!, 0]), { runTime: 0.5 })
        ;[cells[i], cells[i + 1], values[i], values[i + 1]] = [b, a, values[i + 1]!, values[i]!]
      }
      s.play(a.children[0]!.animate.setColor(BLUE), b.children[0]!.animate.setColor(BLUE), { runTime: 0.2 })
    }
  }
  s.play(...cells.map((c) => c.children[0]!.animate.setColor(GREEN)))
})

export const MotionStill = scene({ description: '움직이지 않는 그림' }, (s) => s.add(Text('정지 그림', { fontSize: 60 })))

export const MotionVanish = scene({ description: '글자가 나타났다가 사라진다', poster: 1 }, (s) => {
  const text = Text('나타났다 사라짐', { fontSize: 60 })
  s.play(FadeIn(text))
  s.play(FadeOut(text))
})
