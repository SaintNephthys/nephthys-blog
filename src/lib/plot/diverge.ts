/**
 * 발산 판정 — 두 표본 사이에 극점(값이 ±∞로 가는 점)이 있는지 이분법으로 확인한다.
 *
 * 값의 차가 큰 쪽 절반을 계속 좁힐 때, 연속 함수는 차가 줄어들고 극점은 끝없이 커진다.
 * 계단(floor 등)은 차가 그대로라 발산으로 보지 않는다. 표본 간 차이만으로는 가파른
 * 연속 구간과 극점을 구분할 수 없어 샘플링·적분이 이 판정을 공유한다.
 */

const MAX_LEVELS = 24

/** limit — 유한한 함수가 이 구간에서 보일 수 있는 변화량(표시 범위·표본 범위) */
export function divergesBetween(
  f: (x: number) => number,
  xa: number,
  ya: number,
  xb: number,
  yb: number,
  limit: number,
): boolean {
  const start = Math.abs(yb - ya)
  let firstMove = -1
  let lastMove = 0
  for (let k = 0; k < MAX_LEVELS; k += 1) {
    const xm = (xa + xb) / 2
    const ym = f(xm)
    if (Number.isNaN(ym)) return false // 제거 가능한 구멍(sin(x)/x) — 발산이 아니다
    if (!Number.isFinite(ym)) return true
    const toA = Math.abs(ym - ya)
    const toB = Math.abs(yb - ym)
    const gap = Math.max(toA, toB)
    if (gap > 4 * limit) return true
    if (gap < 0.6 * start) return false
    lastMove = Math.min(toA, toB)
    if (firstMove < 0) firstMove = lastMove
    if (toA >= toB) {
      xb = xm
      yb = ym
    } else {
      xa = xm
      ya = ym
    }
  }
  // 극점이 표본 바로 옆이라 한쪽 값이 이미 거대한 경우 — 반대쪽 값이 점점 빨리 커지면 발산
  return lastMove > 2 * firstMove + 1e-9 * start
}

const PEAK_LEVELS = 40

/**
 * 표본의 최댓점 (xc, yc) 주변(xl~xr)에서 |f|를 따라 올라가며 끝없이 커지는지 확인한다.
 * 짝수 차수 극점(1/(x-a)²)은 양쪽 표본이 비슷해 변화량 기반 이분법이 반대쪽으로 갈 수 있다.
 */
export function peakDiverges(
  f: (x: number) => number,
  xl: number,
  xc: number,
  yc: number,
  xr: number,
): boolean {
  let best = Math.abs(yc)
  const cap = best * 100
  for (let k = 0; k < PEAK_LEVELS; k += 1) {
    const ml = (xl + xc) / 2
    const mr = (xc + xr) / 2
    const a = Math.abs(f(ml))
    const b = Math.abs(f(mr))
    if (a > best) {
      xr = xc
      xc = ml
      best = a
    } else if (b > best) {
      xl = xc
      xc = mr
      best = b
    } else {
      xl = ml
      xr = mr
    }
    if (best > cap) return true
  }
  return false
}
