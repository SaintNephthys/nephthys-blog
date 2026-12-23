/**
 * 공간 기하 커널 — 정투영 카메라, 상자 자르기, 앞뒤 순서(BSP). 순수 함수만.
 *
 * 그리는 것이 다각형·선뿐이라 WebGL 없이 SVG로 충분하다. 앞뒤는 깊이 정렬이 아니라
 * BSP 트리로 정한다 — 각 면으로 나머지를 잘라 앞·뒤로 나누므로, 서로 관통하는 평면도
 * 정확히 가려진다. 트리는 시점과 무관해 회전할 때는 순회만 다시 한다.
 */

export type Vec3 = [number, number, number]
export type Box = [Vec3, Vec3]

/** a + k·b */
export const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const sub = (a: Vec3, b: Vec3): Vec3 => add(a, b, -1)
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const norm = (a: Vec3): number => Math.hypot(a[0], a[1], a[2])
const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, sub(b, a), t)

/** 화면의 오른쪽·위쪽과 보는 사람 쪽 단위 벡터 (z가 위인 오른손 좌표계, 각도는 도) */
export function camera(azimuth: number, elevation: number): { right: Vec3; up: Vec3; eye: Vec3 } {
  const a = (azimuth * Math.PI) / 180
  const e = (elevation * Math.PI) / 180
  return {
    right: [-Math.sin(a), Math.cos(a), 0],
    up: [-Math.cos(a) * Math.sin(e), -Math.sin(a) * Math.sin(e), Math.cos(e)],
    eye: [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)],
  }
}

/** 볼록 다각형에서 n·x >= c 인 쪽만 남긴다 */
function clipPolygon(pts: Vec3[], n: Vec3, c: number, eps: number): Vec3[] {
  const out: Vec3[] = []
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length]
    const dp = dot(n, p) - c
    const dq = dot(n, q) - c
    if (dp >= -eps) out.push(p)
    if ((dp > eps && dq < -eps) || (dp < -eps && dq > eps)) out.push(lerp(p, q, dp / (dp - dq)))
  })
  return out
}

/** 직선 p + t·d 에서 상자 안에 있는 구간의 양끝 — 지나지 않으면 null */
export function lineInBox(p: Vec3, d: Vec3, [lo, hi]: Box): [Vec3, Vec3] | null {
  let t0 = -Infinity
  let t1 = Infinity
  for (let k = 0; k < 3; k += 1) {
    if (d[k] === 0) {
      if (p[k] < lo[k] || p[k] > hi[k]) return null
      continue
    }
    const a = (lo[k] - p[k]) / d[k]
    const b = (hi[k] - p[k]) / d[k]
    t0 = Math.max(t0, Math.min(a, b))
    t1 = Math.min(t1, Math.max(a, b))
  }
  return t0 < t1 && Number.isFinite(t0) && Number.isFinite(t1) ? [add(p, d, t0), add(p, d, t1)] : null
}

/** 점 p를 지나고 법선이 n인 평면을 상자로 자른 다각형 — 지나지 않으면 빈 배열 */
export function planeInBox(p: Vec3, n: Vec3, box: Box): Vec3[] {
  const len = norm(n)
  if (!(len > 0) || !Number.isFinite(len)) return []
  const unit: Vec3 = [n[0] / len, n[1] / len, n[2] / len]
  const [lo, hi] = box
  const center = lerp(lo, hi, 0.5)
  const diag = norm(sub(hi, lo))
  // 상자 중심의 수선의 발에서 상자를 덮는 사각형을 만들어 여섯 면으로 자른다
  const foot = add(center, unit, dot(unit, sub(p, center)))
  const u = cross(unit, Math.abs(unit[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])
  const v = cross(unit, u)
  const size = (2 * diag) / norm(u)
  const eps = diag * 1e-9
  let poly = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ].map(([a, b]) => add(add(foot, u, a * size), v, b * size))
  for (let k = 0; k < 3; k += 1) {
    const axis: Vec3 = [0, 0, 0]
    axis[k] = 1
    poly = clipPolygon(poly, axis, lo[k], eps)
    axis[k] = -1
    poly = clipPolygon(poly, axis, -hi[k], eps)
  }
  return poly.length >= 3 ? poly : []
}

/** 그릴 조각 — face면 볼록 다각형, 아니면 선분(점 2개) */
export interface Prim {
  key: string
  pts: Vec3[]
  face: boolean
  cls: string
  /** 화살표의 시점 — 있으면 pts[1]에 화살촉을 그린다 */
  arrowFrom?: Vec3
}

interface BspNode {
  n: Vec3
  on: Prim[]
  front: Bsp
  back: Bsp
}
/** 면이 남지 않은 잎은 선분 목록 */
export type Bsp = BspNode | Prim[]

/** 다각형의 법선(Newell) — 처음 세 점이 한 직선 위여도 안전하다 */
function faceNormal(pts: Vec3[]): Vec3 {
  let n: Vec3 = [0, 0, 0]
  for (let i = 1; i < pts.length - 1; i += 1)
    n = add(n, cross(sub(pts[i], pts[0]), sub(pts[i + 1], pts[0])))
  return n
}

/** eps — 면 위에 있다고 볼 거리 (좌표 크기에 비례해 준다) */
export function buildBsp(prims: Prim[], eps: number): Bsp {
  const at = prims.findIndex((p) => p.face)
  if (at < 0) return prims
  const face = prims[at]
  const rest = prims.filter((_, i) => i !== at)
  const raw = faceNormal(face.pts)
  const len = norm(raw)
  if (!(len > eps * eps)) return buildBsp(rest, eps) // 넓이 0 — 그릴 것이 없다
  const n: Vec3 = [raw[0] / len, raw[1] / len, raw[2] / len]
  const c = dot(n, face.pts[0])

  const on = [face]
  const front: Prim[] = []
  const back: Prim[] = []
  for (const p of rest) {
    const ds = p.pts.map((q) => dot(n, q) - c)
    const above = ds.some((d) => d > eps)
    const below = ds.some((d) => d < -eps)
    if (!above && !below) on.push(p)
    else if (!below) front.push(p)
    else if (!above) back.push(p)
    else if (p.face) {
      front.push({ ...p, key: `${p.key}+`, pts: clipPolygon(p.pts, n, c, eps) })
      back.push({ ...p, key: `${p.key}-`, pts: clipPolygon(p.pts, [-n[0], -n[1], -n[2]], -c, eps) })
    } else {
      const m = lerp(p.pts[0], p.pts[1], ds[0] / (ds[0] - ds[1]))
      const [startSide, endSide] = ds[0] > 0 ? [front, back] : [back, front]
      startSide.push({ ...p, key: `${p.key}<`, pts: [p.pts[0], m], arrowFrom: undefined })
      endSide.push({ ...p, key: `${p.key}>`, pts: [m, p.pts[1]] })
    }
  }
  return { n, on, front: buildBsp(front, eps), back: buildBsp(back, eps) }
}

/** 뒤에서 앞으로 — eye는 보는 사람 쪽 방향 */
export function backToFront(tree: Bsp, eye: Vec3, out: Prim[] = []): Prim[] {
  if (Array.isArray(tree)) {
    const depth = (p: Prim) => dot(add(p.pts[0], p.pts[1]), eye)
    out.push(...[...tree].sort((a, b) => depth(a) - depth(b)))
    return out
  }
  const facing = dot(tree.n, eye) >= 0
  backToFront(facing ? tree.back : tree.front, eye, out)
  out.push(...tree.on)
  return backToFront(facing ? tree.front : tree.back, eye, out)
}
