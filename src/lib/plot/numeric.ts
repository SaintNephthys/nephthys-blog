/** 수치 계산 — 합성 심프슨 적분(구 features/integral에서 이식) + 이분법 근 찾기 */

import { divergesBetween, peakDiverges } from './diverge'

const SIMPSON_STEPS = 1000

/**
 * 합성 심프슨 공식 — 구간 안에 비유한값이나 극점이 있으면 유한한 답을 내지 않는다(NaN·∞).
 * 극점이 표본 사이에 끼면 심프슨은 그럴듯한 유한값을 내므로 따로 검사한다.
 */
export function integrate(evalAt: (x: number) => number, lo: number, hi: number): number {
  if (lo === hi) return 0
  const a = Math.min(lo, hi)
  const b = Math.max(lo, hi)
  const h = (b - a) / SIMPSON_STEPS
  const xAt = (i: number) => (i === SIMPSON_STEPS ? b : a + h * i)
  const ys = Array.from({ length: SIMPSON_STEPS + 1 }, (_, i) => evalAt(xAt(i)))
  let sum = ys[0] + ys[SIMPSON_STEPS]
  for (let i = 1; i < SIMPSON_STEPS; i += 1) sum += ys[i] * (i % 2 === 1 ? 4 : 2)
  const value = (sum * h) / 3
  if (!Number.isFinite(value)) return value

  let min = ys[0]
  let max = ys[0]
  let peak = 0
  ys.forEach((y, i) => {
    if (y < min) min = y
    if (y > max) max = y
    if (Math.abs(y) > Math.abs(ys[peak])) peak = i
  })
  const left = xAt(Math.max(0, peak - 1))
  const right = xAt(Math.min(SIMPSON_STEPS, peak + 1))
  if (peakDiverges(evalAt, left, xAt(peak), ys[peak], right)) return NaN
  const range = max - min
  for (let i = 0; i < SIMPSON_STEPS; i += 1) {
    if (
      Math.abs(ys[i + 1] - ys[i]) > range * 0.01 &&
      divergesBetween(evalAt, xAt(i), ys[i], xAt(i + 1), ys[i + 1], range)
    )
      return NaN
  }
  return lo <= hi ? value : -value
}

const ROOT_SCAN = 240
const BISECT_ITERS = 60
/** 근에서 남은 |f|가 시작 구간 값의 이 비율보다 크면 근이 아니라 극점·점프다 */
const ROOT_RESIDUAL = 1e-3

/**
 * [lo, hi]에서 f의 근을 찾는다 — 균등 스캔으로 부호 변화 구간을 찾아 이분법.
 * 부호는 점근선·점프에서도 바뀌므로 수렴한 지점의 값이 실제로 0에 가까운지 확인한다.
 * 접점(부호 무변화)은 잡지 못한다 — 교점 마커 용도로는 충분한 한계.
 */
export function findRoots(f: (x: number) => number, lo: number, hi: number): number[] {
  const roots: number[] = []
  let prevX = lo
  let prevY = f(lo)
  for (let i = 1; i <= ROOT_SCAN; i += 1) {
    const x = lo + ((hi - lo) * i) / ROOT_SCAN
    const y = f(x)
    if (Number.isFinite(prevY) && Number.isFinite(y)) {
      if (prevY === 0) roots.push(prevX)
      else if (prevY * y < 0) {
        let a = prevX
        let b = x
        let fa = prevY
        for (let k = 0; k < BISECT_ITERS; k += 1) {
          const m = (a + b) / 2
          const fm = f(m)
          if (!Number.isFinite(fm)) break
          if (fa * fm <= 0) b = m
          else {
            a = m
            fa = fm
          }
        }
        const root = (a + b) / 2
        const residual = Math.abs(f(root))
        if (residual <= ROOT_RESIDUAL * Math.max(Math.abs(prevY), Math.abs(y))) roots.push(root)
      }
    }
    prevX = x
    prevY = y
  }
  if (Number.isFinite(prevY) && prevY === 0) roots.push(prevX)
  // 스캔 경계에서 중복 검출된 근 정리
  const eps = (hi - lo) / ROOT_SCAN / 2
  return roots.filter((r, i) => i === 0 || r - roots[i - 1] > eps)
}
