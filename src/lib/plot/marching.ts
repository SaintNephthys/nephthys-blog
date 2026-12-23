/**
 * 마칭 스퀘어 — 음함수 곡선 F(x,y)=0의 등고선과 부등식 영역 F>0의 채움 다각형.
 * 자체 구현(외부 의존성 없음): 격자 셀마다 모서리 부호로 교차점을 선형 보간한다.
 *
 * - 등고선: 셀 변의 부호 변화 지점을 이어 선분 목록으로 (렌더는 M/L path — 인접
 *   셀이 끝점을 공유하므로 stroke는 연속으로 보인다)
 * - 채움: 셀 경계를 시계 방향으로 걸으며 F>0 꼭짓점과 교차점만 남기는 다각형
 *   클리핑 — 16케이스 테이블 없이 전 케이스를 일관 처리한다
 */

export interface MarchResult {
  /** 등고선 선분 [x1, y1, x2, y2] 목록 (데이터 좌표) */
  segments: Array<[number, number, number, number]>
  /** F>0 영역의 셀 다각형 목록 (데이터 좌표 꼭짓점) */
  polygons: Array<Array<[number, number]>>
}

const POLE_ITERS = 10

/**
 * 격자 변의 부호 변화가 F = 0이 아니라 극점(±∞로 부호가 바뀜)인지 — 근으로 좁히면
 * 양끝 값이 0으로, 극점으로 좁히면 커진다. (cx, cy)는 선형 보간한 교차점.
 */
function isPoleCrossing(
  F: (x: number, y: number) => number,
  [ax, ay, av]: [number, number, number],
  [bx, by, bv]: [number, number, number],
  cx: number,
  cy: number,
): boolean {
  const min0 = Math.min(Math.abs(av), Math.abs(bv))
  const max0 = Math.max(Math.abs(av), Math.abs(bv))
  // 매끄러운 근은 보간점의 값이 이미 0에 가깝다 — 대부분 여기서 끝난다
  if (Math.abs(F(cx, cy)) <= 0.5 * min0) return false
  let lo = 0
  let hi = 1
  let fLo = av
  let fHi = bv
  for (let k = 0; k < POLE_ITERS; k += 1) {
    const t = (lo + hi) / 2
    const v = F(ax + t * (bx - ax), ay + t * (by - ay))
    if (Number.isNaN(v)) return false
    if (!Number.isFinite(v)) return true
    if (v > 0 === av > 0) {
      lo = t
      fLo = v
    } else {
      hi = t
      fHi = v
    }
  }
  const min1 = Math.min(Math.abs(fLo), Math.abs(fHi))
  const max1 = Math.max(Math.abs(fLo), Math.abs(fHi))
  return min1 > 2 * min0 && max1 > 0.5 * max0
}

export function marchingSquares(
  F: (x: number, y: number) => number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  nx: number,
  ny: number,
  wantFill: boolean,
): MarchResult {
  const vals = new Float64Array((nx + 1) * (ny + 1))
  for (let j = 0; j <= ny; j += 1) {
    const y = y0 + ((y1 - y0) * j) / ny
    for (let i = 0; i <= nx; i += 1) {
      const x = x0 + ((x1 - x0) * i) / nx
      const v = F(x, y)
      vals[j * (nx + 1) + i] = Number.isFinite(v) ? v : NaN
    }
  }

  const segments: MarchResult['segments'] = []
  const polygons: MarchResult['polygons'] = []
  const gx = (i: number) => x0 + ((x1 - x0) * i) / nx
  const gy = (j: number) => y0 + ((y1 - y0) * j) / ny

  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      // 셀 모서리 시계 방향: (i,j) → (i+1,j) → (i+1,j+1) → (i,j+1)
      const corners: Array<[number, number, number]> = [
        [gx(i), gy(j), vals[j * (nx + 1) + i]],
        [gx(i + 1), gy(j), vals[j * (nx + 1) + i + 1]],
        [gx(i + 1), gy(j + 1), vals[(j + 1) * (nx + 1) + i + 1]],
        [gx(i), gy(j + 1), vals[(j + 1) * (nx + 1) + i]],
      ]
      if (corners.some((c) => Number.isNaN(c[2]))) continue

      const crossings: Array<[number, number, boolean]> = []
      const poly: Array<[number, number]> = []
      for (let k = 0; k < 4; k += 1) {
        const [ax, ay, av] = corners[k]
        const [bx, by, bv] = corners[(k + 1) % 4]
        if (av > 0) poly.push([ax, ay])
        if ((av > 0) !== (bv > 0)) {
          const t = av / (av - bv) // av + t(bv-av) = 0 지점 선형 보간
          const cx = ax + t * (bx - ax)
          const cy = ay + t * (by - ay)
          crossings.push([cx, cy, isPoleCrossing(F, corners[k], corners[(k + 1) % 4], cx, cy)])
          poly.push([cx, cy])
        }
      }
      // 극점을 지나는 변은 곡선이 아니다(y/x = 1의 x = 0) — 채움 경계(poly)로만 쓴다
      const connect = (p: number, q: number) => {
        const [px, py, pPole] = crossings[p]
        const [qx, qy, qPole] = crossings[q]
        if (!pPole && !qPole) segments.push([px, py, qx, qy])
      }
      if (crossings.length === 2) {
        connect(0, 1)
      } else if (crossings.length === 4) {
        // 안장(saddle) — 중앙값이 첫 꼭짓점과 같은 부호면 그 대각선 영역이 중앙으로
        // 이어지므로 나머지 두 꼭짓점을 각각 잘라 낸다. 다르면 첫 대각선 쪽을 잘라 낸다
        const cx = (gx(i) + gx(i + 1)) / 2
        const cy = (gy(j) + gy(j + 1)) / 2
        const center = F(cx, cy)
        const firstPositive = corners[0][2] > 0
        const firstJoined = (center > 0) === firstPositive
        if (firstJoined) {
          connect(0, 1)
          connect(2, 3)
        } else {
          connect(0, 3)
          connect(1, 2)
        }
      }
      if (wantFill && poly.length >= 3) polygons.push(poly)
    }
  }
  return { segments, polygons }
}
