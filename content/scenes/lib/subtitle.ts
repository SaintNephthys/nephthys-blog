import { add, BLACK, DOWN, FadeIn, FadeOut, Line, mul, Rectangle, type scene, sub, Text, VGroup, WHITE, type Vec } from 'tokuri'

export type Stage = Parameters<Parameters<typeof scene>[1]>[0]
type Group = ReturnType<typeof VGroup>

/** 유튜브 자막처럼 아래쪽 가운데에 회색 상자와 함께 놓는 문장. 새 자막은 앞의 자막을 지운 뒤 나타난다 */
export function subtitles(s: Stage) {
  let now: Group | undefined
  return (text: string, seconds = 0.6) => {
    const words = Text(text, { fontSize: 46 })
    const next = VGroup(Rectangle({ width: words.getWidth() + 0.5, height: 0.86, color: '#333333', fillOpacity: 1, strokeWidth: 0 }), words).toEdge(DOWN, { buff: 0.15 }).setZIndex(20)
    if (now) s.play(FadeOut(now), { runTime: 0.2 })
    s.play(FadeIn(next), { runTime: 0.3 })
    s.wait(seconds)
    now = next
  }
}

/** 이름표. mask를 켜면 뒤의 격자를 검은 바탕으로 가린다 */
export function tag(text: string, center: Vec, color: string = WHITE, mask = true, fontSize = 46) {
  const words = Text(text, { fontSize, color })
  if (!mask) return VGroup(words).moveTo(center).setZIndex(10)
  const back = Rectangle({ width: words.getWidth() + 0.16, height: (fontSize / 72) * 1.3, color: BLACK, fillOpacity: 1, strokeWidth: 0 })
  return VGroup(back, words).moveTo(center).setZIndex(10)
}

/** 이름표의 내용을 바꾼다. 두 글자가 겹치지 않게 지운 뒤에 보인다 */
export function rename(s: Stage, before: Group, after: Group) {
  s.play(FadeOut(before), { runTime: 0.2 })
  s.play(FadeIn(after), { runTime: 0.3 })
  return after
}

/** 점선 느낌의 짧은 선들 */
export function dashed(from: Vec, to: Vec, color: string = WHITE, n = 8) {
  const point = (t: number): Vec => add(from, mul(sub(to, from), t))
  return VGroup(...Array.from({ length: n }, (_, i) => Line({ start: point(i / (n - 0.4)), end: point((i + 0.6) / (n - 0.4)), color, strokeWidth: 4 })))
}

export const num = (n: number, digits = 2) => String(Number(n.toFixed(digits)) + 0).replace('-', '−')
export const coord = (v: Vec) => `(${v.map((n) => num(n ?? 0)).join(', ')})`
