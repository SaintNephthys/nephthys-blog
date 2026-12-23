import { useMemo, useRef, useState } from 'react'
import { scaleLinear } from 'd3-scale'
import {
  add,
  backToFront,
  buildBsp,
  camera,
  dot,
  lineInBox,
  norm,
  planeInBox,
  sub,
  type Box,
  type Prim,
  type Vec3,
} from '../../../lib/plot/space'
import { isShown, type SceneSection, type Tuple } from '../../../lib/scene'
import { fmt } from './fmt'
import { useMeasuredWidth } from './useMeasuredWidth'

/**
 * 공간 구역(3성분 문장) — 정투영 SVG. 세 축은 항상 같은 비율이다.
 * 끌거나 방향키로 회전하고 더블클릭으로 처음 각도에 돌아간다. 터치는 가로 끌기만
 * 회전이다(세로는 페이지 스크롤 — graph.css의 touch-action: pan-y).
 * 조각 만들기(build)는 useMemo 안, 회전은 트리 순회와 투영만 다시 한다.
 */

const DEFAULT_RANGE: [number, number] = [-5, 5]
const DEFAULT_ANGLE: [number, number] = [35, 22]
/** 축 이름·눈금 글자 자리 */
const PAD = 16
const KEY_STEP = 5

const ticks = (lo: number, hi: number, count: number) => scaleLinear().domain([lo, hi]).ticks(count)

interface Built {
  tree: ReturnType<typeof buildBsp>
  box: Box
  marks: Array<{ key: string; p: Vec3; tint: string }>
  texts: Array<{ key: string; p: Vec3; text: string; cls: string }>
  readouts: Array<{ key: string; text: string }>
}

function build(section: SceneSection, values: Record<string, number>): Built {
  const at = (t: Tuple) => t.map((f) => f(values)) as Vec3
  const finite = (...ps: Vec3[]) => ps.flat().every(Number.isFinite)
  const ranges = [section.view.x, section.view.y, section.view.z].map((r) => r ?? DEFAULT_RANGE)
  const box: Box = [ranges.map((r) => r[0]) as Vec3, ranges.map((r) => r[1]) as Vec3]
  const [lo, hi] = box
  const diag = norm(sub(hi, lo))

  const prims: Prim[] = []
  const marks: Built['marks'] = []
  const texts: Built['texts'] = []
  const readouts: Built['readouts'] = []
  const segment = (key: string, a: Vec3, b: Vec3, cls: string, arrow = false) =>
    prims.push({ key, pts: [a, b], face: false, cls, arrowFrom: arrow ? a : undefined })

  // ── 바닥 격자와 축 — 원점이 상자 밖이면 가장 가까운 모서리에 둔다 ──
  const origin = lo.map((v, k) => Math.min(hi[k], Math.max(v, 0))) as Vec3
  for (const x of ticks(lo[0], hi[0], 6))
    segment(`grid-x${x}`, [x, lo[1], origin[2]], [x, hi[1], origin[2]], 'fngraph__grid')
  for (const y of ticks(lo[1], hi[1], 6))
    segment(`grid-y${y}`, [lo[0], y, origin[2]], [hi[0], y, origin[2]], 'fngraph__grid')
  ;(['x', 'y', 'z'] as const).forEach((name, k) => {
    const on = (v: number): Vec3 => origin.map((o, i) => (i === k ? v : o)) as Vec3
    segment(`axis-${name}`, on(lo[k]), on(hi[k]), 'fngraph__axis', true)
    texts.push({ key: `axis-${name}`, p: on(hi[k] + diag * 0.03), text: name, cls: 'fngraph__label' })
    // 끝 눈금은 축 이름·화살촉과 겹치므로 생략한다
    for (const t of ticks(lo[k], hi[k], 4))
      if (t !== 0 && hi[k] - t > (hi[k] - lo[k]) * 0.08)
        texts.push({ key: `tick-${name}${t}`, p: on(t), text: String(t), cls: 'fngraph__tick' })
  })

  for (const item of section.items) {
    const tint = item.color ? ` fngraph__tint--${item.color}` : ''
    switch (item.t) {
      case 'vector3':
      case 'segment3': {
        const a = at(item.a)
        const b = at(item.b)
        const arrow = item.t === 'vector3'
        if (isShown(item, 'line') && finite(a, b))
          segment(item.id, a, b, (arrow ? 'fngraph__vector' : 'fngraph__seg') + tint, arrow)
        break
      }
      case 'line3': {
        const p = at(item.p)
        const d = at(item.d)
        const ends = finite(p, d) ? lineInBox(p, d, box) : null
        if (isShown(item, 'line') && ends) segment(item.id, ends[0], ends[1], `fngraph__aux${tint}`)
        break
      }
      case 'plane': {
        const p = at(item.p)
        const n = at(item.n)
        const pts = finite(p, n) ? planeInBox(p, n, box) : []
        if (isShown(item, 'area') && pts.length)
          prims.push({ key: item.id, pts, face: true, cls: `fngraph__poly${tint}` })
        break
      }
      case 'polygon': {
        const pts = item.pts.map(at)
        if (isShown(item, 'area') && finite(...pts))
          prims.push({ key: item.id, pts, face: true, cls: `fngraph__poly${tint}` })
        break
      }
      case 'point3': {
        const p = at(item.p)
        if (isShown(item, 'mark') && finite(p)) marks.push({ key: item.id, p, tint })
        if (isShown(item, 'value'))
          readouts.push({ key: item.id, text: `${item.id} = (${p.map(fmt).join(', ')})` })
        break
      }
      case 'label3': {
        const p = at(item.p)
        if (isShown(item, 'text') && finite(p))
          texts.push({ key: item.id, p, text: item.text, cls: `fngraph__label${tint}` })
        break
      }
      case 'value':
        if (isShown(item, 'value'))
          readouts.push({ key: item.id, text: `${item.text} = ${fmt(item.value(values))}` })
        break
      default:
        break // 평면 문장은 파서가 이 구역에 허용하지 않는다
    }
  }
  return { tree: buildBsp(prims, diag * 1e-7), box, marks, texts, readouts }
}

interface SectionSpaceProps {
  section: SceneSection
  /** 상수 + param 현재값 병합 env */
  values: Record<string, number>
  height: number
}

function SectionSpace({ section, values, height }: SectionSpaceProps) {
  const [bodyRef, width] = useMeasuredWidth()
  const start = section.view.angle ?? DEFAULT_ANGLE
  // 에디터에서 시작 각도를 고치면 돌려 둔 각도를 버린다 (stale-key 패턴)
  const startKey = start.join()
  const [turned, setTurned] = useState<{ key: string; angle: [number, number] } | null>(null)
  const [azimuth, elevation] = turned?.key === startKey ? turned.angle : start
  const dragRef = useRef<{ x: number; y: number; azimuth: number; elevation: number } | null>(null)

  const data = useMemo(() => build(section, values), [section, values])

  const turn = (az: number, el: number) =>
    setTurned({ key: startKey, angle: [az, Math.max(-90, Math.min(90, el))] })

  const { right, up, eye } = camera(azimuth, elevation)
  const [lo, hi] = data.box
  const center = add(lo, sub(hi, lo), 0.5)
  // 상자의 외접구가 들어가는 배율 — 돌려도 크기가 변하거나 잘리지 않는다
  const scale = (Math.min(width, height) - 2 * PAD) / norm(sub(hi, lo))
  const px = (p: Vec3): [number, number] => {
    const q = sub(p, center)
    return [width / 2 + dot(q, right) * scale, height / 2 - dot(q, up) * scale]
  }

  const renderPrim = (p: Prim) => {
    const pts = p.pts.map(px)
    if (p.face) return <polygon key={p.key} className={p.cls} points={pts.join(' ')} />
    const [[x1, y1], [x2, y2]] = pts
    const line = <line key={p.key} className={p.cls} x1={x1} y1={y1} x2={x2} y2={y2} />
    if (!p.arrowFrom) return line
    // 화살촉은 화면에서의 방향을 따른다 — 보는 방향과 나란하면 함께 작아진다
    const [fx, fy] = px(p.arrowFrom)
    const len = Math.hypot(x2 - fx, y2 - fy)
    if (len < 1) return line
    const k = Math.min(8, len / 2) / len
    const ux = (x2 - fx) * k
    const uy = (y2 - fy) * k
    return (
      <g key={p.key}>
        {line}
        <polygon
          className={p.cls.replace('__vector', '__vhead').replace('__axis', '__axishead')}
          points={`${x2},${y2} ${x2 - ux - uy * 0.45},${y2 - uy + ux * 0.45} ${x2 - ux + uy * 0.45},${y2 - uy - ux * 0.45}`}
        />
      </g>
    )
  }

  return (
    <div ref={bodyRef} className="fngraph__subplot">
      {width > 2 * PAD && (
        <svg
          className="fngraph__svg fngraph__svg--space"
          width={width}
          height={height}
          tabIndex={0}
          role="img"
          aria-label="공간 그래프 — 끌거나 방향키로 회전, 더블클릭으로 처음 각도"
          onPointerDown={(e) => {
            if (e.button !== 0) return
            dragRef.current = { x: e.clientX, y: e.clientY, azimuth, elevation }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            const d = dragRef.current
            if (d) turn(d.azimuth - (e.clientX - d.x) * 0.5, d.elevation + (e.clientY - d.y) * 0.5)
          }}
          onLostPointerCapture={() => {
            dragRef.current = null
          }}
          onDoubleClick={() => setTurned(null)}
          onKeyDown={(e) => {
            const az = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0
            const el = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
            if (!az && !el) return
            e.preventDefault() // 방향키가 페이지를 스크롤하지 않게
            turn(azimuth + az * KEY_STEP, elevation + el * KEY_STEP)
          }}
        >
          {backToFront(data.tree, eye).map(renderPrim)}
          {data.marks.map((m) => {
            const [x, y] = px(m.p)
            return <circle key={m.key} className={`fngraph__point${m.tint}`} cx={x} cy={y} r={4.5} />
          })}
          {data.texts.map((t) => {
            const [x, y] = px(t.p)
            // 축 이름은 축 끝 바로 위에, 나머지는 점에서 살짝 비켜서
            const axis = t.key.startsWith('axis-')
            return (
              <text
                key={t.key}
                className={t.cls}
                x={axis ? x : x + 5}
                y={axis ? y : y - 5}
                textAnchor={axis ? 'middle' : 'start'}
                dy={axis ? '0.32em' : undefined}
              >
                {t.text}
              </text>
            )
          })}
        </svg>
      )}
      {data.readouts.length > 0 && (
        <div className="fngraph__readouts">
          {data.readouts.map((row) => (
            <div className="fngraph__readout fngraph__readout--integral" key={row.key}>
              {row.text}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default SectionSpace
