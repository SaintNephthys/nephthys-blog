/**
 * 그래프 계산 계층(src/lib/expr·scene·plot) 회귀 테스트 — `npm run test:graph`.
 * draw-cli와 같은 방식으로 TS 원본을 rolldown으로 즉석 번들하고 node:test로 검증한다.
 * 화면(SectionPlot)은 다루지 않는다 — 렌더 검증은 Playwright로 한다.
 */
import assert from 'node:assert/strict'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { rolldown } from 'rolldown'

const LIB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/lib')

async function load(entry) {
  const bundle = await rolldown({ input: path.join(LIB, entry), logLevel: 'silent' })
  const { output } = await bundle.generate({ format: 'esm' })
  await bundle.close()
  return import(`data:text/javascript;charset=utf-8,${encodeURIComponent(output[0].code)}`)
}

const { parseGraphSource, localKey } = await load('scene/index.ts')
const { findRoots, integrate } = await load('plot/numeric.ts')
const { sampleCurve } = await load('plot/sample.ts')
const { marchingSquares } = await load('plot/marching.ts')
const space = await load('plot/space.ts')

const near = (actual, expected, eps = 1e-6) =>
  assert.ok(Math.abs(actual - expected) <= eps, `${actual} ≈ ${expected}`)

/** 구역 0의 아이템들 + 상수·param 기본값 env */
function parse(src) {
  const scene = parseGraphSource(src)
  const env = { ...scene.consts }
  for (const p of scene.params) env[p.name] = p.def
  return { items: scene.sections[0].items, env }
}
const ids = (src) => parse(src).items.map((it) => it.id)

/** SectionPlot과 같은 자동 y 범위(표본 min/max + 8%)로 샘플링한다 */
function sampleAuto(f, x0 = -10, x1 = 10) {
  const ys = Array.from({ length: 801 }, (_, i) => f(x0 + ((x1 - x0) * i) / 800)).filter(Number.isFinite)
  const pad = (Math.max(...ys) - Math.min(...ys)) * 0.08
  const lo = Math.min(...ys) - pad
  const hi = Math.max(...ys) + pad
  return { points: sampleCurve(f, x0, x1, lo, hi), lo, hi }
}
const gapsOf = (points) => points.filter((p) => Number.isNaN(p[1])).map((p) => p[0])

test('교점: 점근선의 부호 변화를 교점으로 보지 않는다', () => {
  const roots = findRoots((x) => Math.tan(x) - x, -5, 5)
  assert.equal(roots.length, 3)
  near(roots[0], -4.493409, 1e-5)
  near(roots[1], 0)
  near(roots[2], 4.493409, 1e-5)
  assert.equal(findRoots((x) => 1 / (x - 0.33), -5, 5).length, 0)
  assert.equal(findRoots((x) => Math.floor(x) - 0.5, -5.01, 5).length, 0)
})

test('교점: 실제 근은 그대로 찾는다', () => {
  near(findRoots((x) => x * x - 2, 0, 5)[0], Math.SQRT2)
  near(findRoots((x) => Math.cbrt(x - 1.234), -5, 5)[0], 1.234)
  near(findRoots((x) => 1e-9 * (x - 1.234), -5, 5)[0], 1.234)
  near(findRoots((x) => Math.exp(5 * x) - 7, -5, 5)[0], Math.log(7) / 5)
})

test('샘플링: 자동 y 범위에서도 점근선이 끊긴다', () => {
  const cases = [
    [Math.tan, [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((k) => k * Math.PI)],
    [(x) => 1 / (x - 0.31), [0.31]],
    [(x) => 1000 + 1 / (x - 0.31), [0.31]],
  ]
  for (const [f, poles] of cases) {
    const { points, lo, hi } = sampleAuto(f)
    for (const pole of poles)
      assert.ok(gapsOf(points).some((x) => Math.abs(x - pole) < 0.01), `극점 ${pole}`)
    // 끊긴 자리의 양옆은 화면 밖이어야 한다 — 가지가 테두리에 닿기 전에 끝나 보이지 않게
    points.forEach(([, y], i) => {
      if (!Number.isNaN(y)) return
      for (const n of [points[i - 1], points[i + 1]])
        assert.ok(Number.isNaN(n[1]) || n[1] < lo || n[1] > hi)
    })
  }
})

test('샘플링: 연속 함수는 가팔라도 끊지 않는다', () => {
  const continuous = [
    (x) => x ** 3,
    (x) => Math.exp(x),
    (x) => 1 / (1 + Math.exp(-200 * x)),
    (x) => Math.max(0, x),
    (x) => Math.abs(x - 0.013),
    (x) => Math.sin(20 * x),
    (x) => Math.exp(-((x - 0.513) ** 2) * 5000),
    (x) => Math.cbrt(x - 0.01),
    (x) => Math.sin(x + 1e-7) / (x + 1e-7),
  ]
  continuous.forEach((f, i) => assert.deepEqual(gapsOf(sampleAuto(f).points), [], `함수 ${i}`))
})

test('적분: 발산하면 유한한 값을 내지 않는다', () => {
  const diverging = [
    [(x) => 1 / x, -1, 2],
    [Math.tan, 0, 3],
    [Math.tan, 0, Math.PI / 2],
    [(x) => 1 / (x - 1.0005) ** 2, 0, 2],
    [(x) => 1 / (x - 1.001) ** 2, 0, 2],
    [(x) => 1 / x, 0, 1],
  ]
  diverging.forEach(([f, a, b], i) => assert.ok(!Number.isFinite(integrate(f, a, b)), `함수 ${i}`))
})

test('적분: 수렴하는 적분은 그대로 계산한다', () => {
  near(integrate((x) => x * x, 0, 2), 8 / 3)
  near(integrate((x) => x * x, 2, 0), -8 / 3)
  near(integrate(() => 3, 0, 2), 6)
  near(integrate((x) => x ** 20, 0, 10), 1e21 / 21, 1e13)
  near(integrate(Math.floor, 0, 3), 3, 0.01)
  near(integrate(Math.abs, -1, 2), 2.5, 1e-5)
  near(integrate((x) => Math.sin(x) / x, -1, 2), 2.551496, 1e-5)
  near(integrate((x) => Math.exp(-((x - 0.5) ** 2) * 1e4), 0, 1), Math.sqrt(Math.PI) / 100, 1e-6)
})

test('스코프: 함수 인자·수열 n·매개변수 s가 호출된 함수의 param을 가리지 않는다', () => {
  const nested = parse('t = 1 : [0, 10]\ng(x) = x + t\nh(t) = g(t)\ny = h(5)')
  near(nested.items[1].evalAt({ ...nested.env, x: 0 }), 6)
  const seq = parse('n = 2 : [0, 10]\ng(x) = x^n\na_n = g(3) + n, n in [1, 5]')
  near(seq.items[1].term({ ...seq.env, [localKey('n')]: 5 }), 14)
  const curve = parse('s = 2 : [0, 10]\ng(x) = x*s\n(g(1), s), s in [0, 5]')
  const env = { ...curve.env, [localKey('s')]: 4 }
  near(curve.items[1].fx(env), 2)
  near(curve.items[1].fy(env), 4)
  assert.throws(() => parseGraphSource('h(k) = sum(k, 0, 3, k)\ny = h(1)'), /1행.*충돌/)
})

test('이름: 자동 id가 같은 구역의 라벨·함수와 겹치지 않는다', () => {
  const src = 'x^2 + y^2 = 9\nC: x^2 + y^2 = 1\nl: y = x\nintersect(C, l)'
  assert.deepEqual(ids(src), ['C2', 'C', 'l', 'intersect'])
  near(parse(src).items[3].F({ x: 1, y: 0 }), 0)
  assert.deepEqual(ids('x^2 + y^2 = 9\nx^2 + y^2 = 1'), ['C', 'C2'])
  // 다른 구역의 라벨은 영향을 주지 않는다 (기존 게시물의 hide 대상 유지)
  const scene = parseGraphSource('--- a\nC: x^2 + y^2 = 1\n--- b\nx^2 + y^2 = 4\nhide C')
  assert.equal(scene.sections[1].items[0].id, 'C')
})

test('미분: 도함수는 원함수의 정의역을 넘지 않는다', () => {
  for (const [fn, at1] of [['ln', 1], ['log10', 1 / Math.LN10], ['log2', 1 / Math.LN2]]) {
    const { items } = parse(`f(x) = ${fn}(x)\nf'\nf''`)
    near(items[1].evalAt({ x: 1 }), at1)
    assert.ok(Number.isNaN(items[1].evalAt({ x: -2 })))
    assert.ok(Number.isNaN(items[2].evalAt({ x: -2 })))
  }
})

test('미분: 지수가 0이 되는 항도 x = 0에서 정의된다', () => {
  const geometric = parse("f(x) = sum(k, 0, 5, x^k)\nf'\nf''")
  near(geometric.items[1].evalAt({ x: 0 }), 1)
  near(geometric.items[1].evalAt({ x: 1 }), 15)
  near(geometric.items[2].evalAt({ x: 0 }), 2)
  const power = parse("n = 0 : [0, 5]\nf(x) = x^n\nf'")
  near(power.items[1].evalAt({ x: 0, n: 0 }), 0)
  near(power.items[1].evalAt({ x: 2, n: 3 }), 12)
})

test('마칭 스퀘어: 안장 셀의 선분이 곡선 위에 놓인다', () => {
  for (const offset of [0.05, -0.05]) {
    const F = (x, y) => (x - 0.5) * (y - 0.5) + offset
    const { segments } = marchingSquares(F, 0, 1, 0, 1, 1, 1, false)
    assert.equal(segments.length, 2)
    // 쌍곡선의 두 가지는 서로 다른 사분면에 있다 — 각 선분의 중점이 그 사분면에 있어야 한다
    for (const [x1, y1, x2, y2] of segments)
      assert.ok(((x1 + x2) / 2 - 0.5) * ((y1 + y2) / 2 - 0.5) * offset < 0)
  }
})

test('마칭 스퀘어: 극점은 곡선으로 그리지 않고, 실제 곡선은 유지한다', () => {
  const march = (F) => marchingSquares(F, -3.03, 2.97, -3.01, 2.99, 96, 96, false).segments
  const line = march((x, y) => y / x - 1)
  assert.ok(line.length > 80)
  for (const [x1, y1, x2, y2] of line) near((x1 + x2) / 2, (y1 + y2) / 2, 0.07)
  const circle = march((x, y) => x * x + y * y - 4)
  assert.ok(circle.length > 200)
  for (const [x1, y1] of circle) near(Math.hypot(x1, y1), 2, 0.01)
  const vertical = march((x) => x - 2)
  assert.equal(vertical.length, 96)
})

test('문장: x = 식은 음함수 곡선이다', () => {
  for (const src of ['x = 2', 'x = y^2', 'C: x = 2']) assert.equal(parse(src).items[0].t, 'implicit')
  near(parse('x = y^2').items[0].F({ x: 4, y: 2 }), 0)
  assert.throws(() => parseGraphSource('x = 1 : [0, 2]\ny = 1'), /예약된 변수/)
  assert.throws(() => parseGraphSource('x(t) = 2t\ny = 1'), /예약된 변수/)
})

test('값 표시: value("이름", 식)이 param을 따라 계산된다', () => {
  const { items, env } = parse('p = 1 : [0, 5]\nvalue("a·b = (내적)", 3p + 2)\ndot: value("d", p)')
  assert.deepEqual(items.map((it) => [it.t, it.id]), [['value', 'value'], ['value', 'dot']])
  assert.equal(items[0].text, 'a·b = (내적)')
  near(items[0].value(env), 5)
  near(items[0].value({ p: 4 }), 14)
  assert.throws(() => parseGraphSource('value(3)'), /1행.*"이름", 식/)
  assert.throws(() => parseGraphSource('value(a, 3)'), /1행.*큰따옴표/)
  assert.throws(() => parseGraphSource('value("a", x)'), /1행.*알 수 없는 식별자/)
})

test('값 표시: value는 예약어가 아니다 (기존 게시물 호환)', () => {
  near(parse('value = 3 : [0, 5]\ny = value*x').items[0].evalAt({ value: 3, x: 2 }), 6)
  near(parse('value(x) = 2(x)\ny = value(x)').items[1].evalAt({ x: 2 }), 4)
  assert.equal(parse('value: y = x').items[0].id, 'value')
})

test('색: style이 대상 아이템에만 적용된다', () => {
  const src = 'a: vector((0,0),(1,2))\nb: vector((0,0),(2,1))\nf(x) = x\nsegment((0,0),(1,1))\nstyle a f: red\nstyle a: blue'
  assert.deepEqual(parse(src).items.map((it) => it.color), ['blue', undefined, 'red', undefined])
  assert.throws(() => parseGraphSource('a: vector((0,0),(1,2))\nstyle a: pink'), /2행.*알 수 없는 색/)
  assert.throws(() => parseGraphSource('y = x\nstyle a: red'), /2행.*아이템이 아닙니다/)
  assert.throws(() => parseGraphSource('R: y < x\nstyle R: red'), /2행.*색을 지정할 수 없습니다/)
  assert.throws(() => parseGraphSource('y = x\nstyle y red'), /2행.*형태입니다/)
  assert.throws(() => parseGraphSource('style y: red\n---\ny = x'), /1행.*구역/)
})

test('공간: 3성분 표기가 공간 구역이 된다', () => {
  const src = `k = 2 : [0, 5]
a: vector((0,0,0), (1,k,3))
segment((0,0,0), (1,1,1))
line((0,0,0), (1,0,0))
point(1, k, 3)
label((1,1,1), "p")
E: plane((1,1,1), (1,1,1))
polygon((0,0,0), (1,0,0), (0,1,0))
value("v", k)
style a E: red
hide E
view z[0, 4] angle[70, 15]`
  const { sections } = parseGraphSource(src)
  const [sec] = sections
  assert.equal(sec.dim, 3)
  assert.deepEqual(
    sec.items.map((it) => `${it.t}:${it.id}`),
    ['vector3:a', 'segment3:segment', 'line3:line', 'point3:P', 'label3:label', 'plane:E', 'polygon:polygon', 'value:value'],
  )
  assert.deepEqual(sec.items[0].b.map((f) => f({ k: 4 })), [1, 4, 3])
  assert.equal(sec.items[5].color, 'red')
  assert.deepEqual([sec.view.z, sec.view.angle], [[0, 4], [70, 15]])
})

test('공간: 평면 표기는 그대로이고, 섞으면 오류다', () => {
  const flat = parseGraphSource('vector((0,0),(1,2))\npoint(1, 2)\npolygon((0,0),(1,0),(0,1))\nline((0,1), 2)').sections[0]
  assert.equal(flat.dim, 2)
  assert.deepEqual(flat.items.map((it) => it.t), ['vector', 'point', 'polygon', 'line'])
  assert.throws(() => parseGraphSource('vector((0,0,0),(1,1,1))\ny = x'), /2행.*---로 구역/)
  assert.throws(() => parseGraphSource('point(1,2,3)\npolygon((0,0),(1,0),(0,1))'), /2행.*---로 구역/)
  assert.throws(() => parseGraphSource('vector((0,0,0),(1,1))'), /1행.*3성분/)
  assert.throws(() => parseGraphSource('polygon((0,0,0),(1,1,0),(1,1))'), /1행.*3성분/)
  assert.throws(() => parseGraphSource('y = x\nview angle[10, 20]'), /2행.*angle/)
  assert.throws(() => parseGraphSource('point(1,2,3)\nview angle[10, 120]'), /2행.*고도각/)
  // 공통 영역의 view z는 평면 구역을 공간으로 바꾸지 않는다
  const { sections } = parseGraphSource('view x[0, 3] z[0, 9]\n---\ny = x\n---\npoint(1,2,3)')
  assert.deepEqual(sections.map((s) => s.dim), [2, 3])
  assert.deepEqual(sections[1].view.z, [0, 9])
})

test('공간: plane·polygon은 예약어가 아니다 (기존 게시물 호환)', () => {
  near(parse('plane = 2\npolygon(x) = x + plane\ny = polygon(x)').items[1].evalAt({ plane: 2, x: 3 }), 5)
})

test('공간: 카메라는 오른손 직교 좌표계다', () => {
  for (const [az, el] of [[35, 22], [0, 0], [200, -60], [90, 90]]) {
    const { right, up, eye } = space.camera(az, el)
    for (const v of [right, up, eye]) near(space.norm(v), 1)
    space.cross(right, up).forEach((v, k) => near(v, eye[k]))
  }
  // 고도각이 양수면 위에서 내려다보고, z축은 화면 위쪽을 향한다
  const { up, eye } = space.camera(35, 22)
  assert.ok(eye[2] > 0 && up[2] > 0)
})

test('공간: 평면과 직선을 표시 상자로 자른다', () => {
  const box = [[0, 0, 0], [4, 4, 4]]
  const hexagon = space.planeInBox([2, 2, 2], [1, 1, 1], box)
  assert.equal(hexagon.length, 6)
  for (const p of hexagon) {
    near(p[0] + p[1] + p[2], 6)
    assert.ok(p.every((v) => v > -1e-6 && v < 4 + 1e-6))
  }
  assert.equal(space.planeInBox([1, 1, 1], [0, 0, -5], box).length, 4)
  assert.equal(space.planeInBox([1, 0, 0], [1e-3, 0, 0], box).length, 4)
  assert.deepEqual(space.planeInBox([9, 9, 9], [1, 1, 1], box), [])
  assert.deepEqual(space.planeInBox([1, 1, 1], [0, 0, 0], box), [])
  const [a, b] = space.lineInBox([1, 1, 0], [0, 0, 2], box)
  assert.deepEqual([a, b], [[1, 1, 0], [1, 1, 4]])
  assert.equal(space.lineInBox([9, 1, 0], [0, 0, 1], box), null)
  assert.equal(space.lineInBox([1, 1, 1], [0, 0, 0], box), null)
})

test('공간: 무작위로 관통하는 면·선도 가까운 것이 나중에 그려진다', () => {
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 8 - 4
  const point = () => [rnd(), rnd(), rnd()]
  const box = [[-4, -4, -4], [4, 4, 4]]
  let faceChecks = 0
  let lineChecks = 0
  for (let round = 0; round < 40; round += 1) {
    const prims = [
      ...[0, 1, 2, 3].map((i) => ({ key: `f${i}`, face: true, cls: '', pts: i < 2 ? space.planeInBox(point(), point(), box) : [point(), point(), point()] })),
      ...[0, 1, 2, 3].map((i) => ({ key: `s${i}`, face: false, cls: '', pts: [point(), point()] })),
    ].filter((p) => p.pts.length)
    const { right, up, eye } = space.camera(rnd() * 45, rnd() * 20)
    const order = space.backToFront(space.buildBsp(prims, 1e-6), eye)
    assert.equal(new Set(order.map((p) => p.key)).size, order.length, '조각 key는 유일해야 한다')
    const flat = order.map((p) => p.pts.map((q) => [space.dot(q, right), space.dot(q, up), space.dot(q, eye)]))
    /** 화면 위치 (x, y)에서 면의 깊이 — 면 밖이거나 테두리에 가까우면 null */
    const depthAt = (pts, x, y) => {
      const side = pts.map((p, i) => {
        const q = pts[(i + 1) % pts.length]
        return ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1)
      })
      if (!(side.every((s) => s > 0.01) || side.every((s) => s < -0.01))) return null
      const n = [0, 0, 0]
      for (let i = 1; i < pts.length - 1; i += 1) {
        const c = space.cross(space.sub(pts[i], pts[0]), space.sub(pts[i + 1], pts[0]))
        c.forEach((v, k) => (n[k] += v))
      }
      return Math.abs(n[2]) < 1e-3 ? null : pts[0][2] - (n[0] * (x - pts[0][0]) + n[1] * (y - pts[0][1])) / n[2]
    }
    for (let trial = 0; trial < 60; trial += 1) {
      const [x, y] = [rnd(), rnd()]
      const depths = flat.flatMap((pts, i) => (order[i].face ? [depthAt(pts, x, y)] : [])).filter((d) => d !== null)
      for (let i = 1; i < depths.length; i += 1) {
        assert.ok(depths[i] >= depths[i - 1] - 1e-3, `면 순서 ${depths}`)
        faceChecks += 1
      }
    }
    // 선분의 한 점을 지나는 시선에서, 그 점보다 가까운 면은 뒤에 그려져야 한다
    flat.forEach(([a, b], i) => {
      if (order[i].face) return
      const m = a.map((v, k) => v * 0.37 + b[k] * 0.63)
      flat.forEach((pts, j) => {
        const d = order[j].face ? depthAt(pts, m[0], m[1]) : null
        if (d === null || Math.abs(d - m[2]) < 1e-2) return
        assert.ok(d > m[2] === j > i, '선과 면의 순서')
        lineChecks += 1
      })
    })
  }
  assert.ok(faceChecks > 500 && lineChecks > 200, `충분히 검사했는지: ${faceChecks}, ${lineChecks}`)
})

test('작성 창 프리셋: 모두 파싱되고 슬라이더가 있다', async () => {
  const { PRESET_TOPICS } = await load('../components/editor/graphPresets.ts')
  const presets = PRESET_TOPICS.flatMap((topic) => topic.items)
  assert.ok(presets.length > 0)
  assert.equal(new Set(presets.map((p) => p.key)).size, presets.length)
  assert.equal(new Set(presets.map((p) => p.spec)).size, presets.length)
  for (const { name, spec } of presets) {
    assert.equal(spec, spec.trim(), name)
    let scene
    assert.doesNotThrow(() => (scene = parseGraphSource(spec)), name)
    assert.ok(scene.params.length > 0, `${name}: 슬라이더가 없다`)
  }
})
