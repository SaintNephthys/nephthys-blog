import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { DRAW_FONT_MONO, ROLES, roleDef, type RoleKey } from '../../lib/draw/palette'
import { findBindTarget, reflowBindings } from '../../lib/draw/bind'
import {
  addShape,
  alignShapes,
  bringToFront,
  distributeShapes,
  duplicateShapes,
  labelLayout,
  newShapeId,
  normalizeBox,
  removeShape,
  sendToBack,
  shapeBBox,
  textBaselineY,
  translateShape,
  updateShape,
  TEXT_LINE_HEIGHT,
  type AlignMode,
} from '../../lib/draw/ops'
import { docToSvg, svgToDoc } from '../../lib/draw/svg'
import { useBackdropClose } from './useBackdropClose'
import {
  emptyDoc,
  type DrawDoc,
  type LineShape,
  type Shape,
  type TextAlign,
  type TextStyle,
  type TextVAlign,
} from '../../lib/draw/types'

/**
 * '도형' 버튼으로 열리는 SVG 이미지 작성 모달 — excalidraw식 클릭-드래그 캔버스.
 * NieR 테마 다이어그램 팔레트(lib/draw/palette) 기반 도형을 그려 SVG로 저장하고
 * 게시물 커서 위치에 ![](파일.svg)로 삽입한다.
 *
 * 구조 원칙: 이 컴포넌트는 표면(UI)일 뿐, 문서 모델·직렬화·기하 연산은 전부
 * lib/draw의 순수 계층에 있다 — 차후 MCP/Agent가 같은 DrawDoc JSON을 생성·수정해
 * 동일한 docToSvg 경로로 저장하는 것을 전제한 분리다.
 *
 * 편의 기능: 격자 스냅(Alt 해제)·스마트 가이드(이동 중 주변 도형 가장자리·중앙에
 * 근접 시 격자보다 우선해 붙이고 안내선 표시)·Shift 제약(정사각/정원·45° 선)·다중 선택
 * (Shift+클릭, 러버밴드)·정렬/분배·z순서·복제(Ctrl+D, Alt+드래그)·방향키 이동·
 * 다중 줄 라벨·기존 SVG 불러오기(메타데이터 왕복)·화살표-도형 바인딩.
 */

type Tool = 'select' | 'rect' | 'ellipse' | 'line' | 'arrow' | 'text'

/** 새 도형의 임시본 — 한 자리만 쓴다 */
const DRAFT_KEY = 'nephthys-draw-doc'
/** 기존 파일 편집의 임시본 — 새 도형 임시본을 덮지 않도록 게시물·파일별로 나눈다 */
const fileDraftKey = (scope: string, file: string) => `${DRAFT_KEY}:${scope}/${file}`
const MIN_DRAW = 6 // 이보다 작은 드래그는 실수로 보고 버린다 (논리 px)
const HANDLE = 7
const GRID = 24 // 격자 주선 간격(표시)
const SNAP = 6 // 스냅 간격 — 주선의 1/4, 보조선으로 표시 (도형 중심 정렬 등 세밀 배치용)
const GUIDE_THRESH = 5 // 이 거리(논리 px) 안이면 다른 도형의 가장자리·중앙에 정확히 붙인다

/** 저장·불러오기 위임 — EditorPage가 slug 맥락을 알고 구현한다 */
export interface DrawingApi {
  /** 게시물 식별자(slug) — 파일별 임시본 구분용 (다른 글의 같은 파일명과 섞이지 않게) */
  scope: string
  /** SVG 업로드(+신규면 본문 삽입). 성공 시 true. overwrite면 같은 이름을 덮어쓴다 */
  save(svgText: string, baseName: string, overwrite: boolean): Promise<boolean>
  /** 게시물의 svg 이미지 파일명 목록 */
  list(): Promise<string[]>
  /** svg 원문 로드 — 없으면 null */
  load(name: string): Promise<string | null>
}

interface DraftPayload {
  doc: DrawDoc
  savedAt: string
  fileName?: string
  loadedFrom?: string | null
  /** 파일 편집의 원본 SVG — 다시 열 때 파일이 그사이 바뀌었으면 임시본을 버린다 */
  source?: string
}

function loadDraft(key: string): DraftPayload | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<DraftPayload>
    // 임베드 검증 로직 재사용을 위해 SVG 왕복으로 문서를 검증한다
    if (typeof parsed.savedAt !== 'string' || typeof parsed.doc !== 'object' || !parsed.doc)
      return null
    const doc = svgToDoc(docToSvg(parsed.doc, { fit: false }))
    return doc
      ? {
          doc,
          savedAt: parsed.savedAt,
          fileName: typeof parsed.fileName === 'string' ? parsed.fileName : undefined,
          loadedFrom: typeof parsed.loadedFrom === 'string' ? parsed.loadedFrom : null,
          source: typeof parsed.source === 'string' ? parsed.source : undefined,
        }
      : null
  } catch {
    return null
  }
}

const snapTo = (v: number, enabled: boolean) => (enabled ? Math.round(v / SNAP) * SNAP : v)

/** 격자 보조선(스냅 간격) 경로 — 24px 타일 안의 6·12·18 지점 */
const GRID_MINOR_PATH = Array.from({ length: GRID / SNAP - 1 }, (_, i) => (i + 1) * SNAP)
  .map((v) => `M ${v} 0 V ${GRID} M 0 ${v} H ${GRID}`)
  .join(' ')

type BBox = { x: number; y: number; w: number; h: number }

/** 스마트 가이드 안내선 — v(세로선)는 pos=x·start/end=y 구간, h(가로선)는 반대 */
interface GuideLine {
  axis: 'v' | 'h'
  pos: number
  start: number
  end: number
}

function unionBBox(boxes: BBox[]): BBox {
  const x = Math.min(...boxes.map((b) => b.x))
  const y = Math.min(...boxes.map((b) => b.y))
  const r = Math.max(...boxes.map((b) => b.x + b.w))
  const btm = Math.max(...boxes.map((b) => b.y + b.h))
  return { x, y, w: r - x, h: btm - y }
}

/** bbox의 스냅 후보 지점 — 시작·중앙·끝 */
const bboxStops = (b: BBox, axis: 'x' | 'y') =>
  axis === 'x' ? [b.x, b.x + b.w / 2, b.x + b.w] : [b.y, b.y + b.h / 2, b.y + b.h]

/**
 * 이동 중 bbox를 주변 도형의 가장자리·중앙에 붙이는 보정 계산.
 * 축별로 가장 가까운 일치(<= GUIDE_THRESH)를 찾아 보정량(delta)과 안내선을 돌려준다.
 */
function findGuideSnap(
  moving: BBox,
  statics: BBox[],
): { dx: number | null; dy: number | null; guides: GuideLine[] } {
  let bestX: { d: number; pos: number; other: BBox } | null = null
  let bestY: { d: number; pos: number; other: BBox } | null = null
  for (const other of statics) {
    for (const mv of bboxStops(moving, 'x'))
      for (const sv of bboxStops(other, 'x')) {
        const d = sv - mv
        if (Math.abs(d) <= GUIDE_THRESH && (!bestX || Math.abs(d) < Math.abs(bestX.d)))
          bestX = { d, pos: sv, other }
      }
    for (const mv of bboxStops(moving, 'y'))
      for (const sv of bboxStops(other, 'y')) {
        const d = sv - mv
        if (Math.abs(d) <= GUIDE_THRESH && (!bestY || Math.abs(d) < Math.abs(bestY.d)))
          bestY = { d, pos: sv, other }
      }
  }
  const guides: GuideLine[] = []
  const snapped: BBox = {
    ...moving,
    x: moving.x + (bestX?.d ?? 0),
    y: moving.y + (bestY?.d ?? 0),
  }
  if (bestX)
    guides.push({
      axis: 'v',
      pos: bestX.pos,
      start: Math.min(snapped.y, bestX.other.y) - 8,
      end: Math.max(snapped.y + snapped.h, bestX.other.y + bestX.other.h) + 8,
    })
  if (bestY)
    guides.push({
      axis: 'h',
      pos: bestY.pos,
      start: Math.min(snapped.x, bestY.other.x) - 8,
      end: Math.max(snapped.x + snapped.w, bestY.other.x + bestY.other.w) + 8,
    })
  return { dx: bestX ? bestX.d : null, dy: bestY ? bestY.d : null, guides }
}

/** 45° 배수로 각도 고정한 끝점 */
function constrainAngle(x1: number, y1: number, x2: number, y2: number) {
  const angle = Math.atan2(y2 - y1, x2 - x1)
  const snapped = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4)
  const len = Math.hypot(x2 - x1, y2 - y1)
  return { x: x1 + Math.cos(snapped) * len, y: y1 + Math.sin(snapped) * len }
}

type Gesture =
  | { type: 'draw'; id: string; startX: number; startY: number; before: DrawDoc }
  | {
      type: 'move'
      ids: string[]
      primary: Shape
      startX: number
      startY: number
      origins: Map<string, Shape>
      moved: boolean
      before: DrawDoc
    }
  | {
      type: 'handle'
      id: string
      handle: string
      origin: Shape
      before: DrawDoc
    }
  | { type: 'marquee'; startX: number; startY: number; base: Set<string> }

interface DrawComposerProps {
  api: DrawingApi
  /** 지정 시 이 svg를 열어 편집 (본문 '도형 편집' 진입 — 이 파일의 임시본이 있으면 이어서 연다) */
  initialFile?: string | null
  onClose: () => void
}

function DrawComposer({ api, initialFile, onClose }: DrawComposerProps) {
  const draft = useMemo(() => (initialFile ? null : loadDraft(DRAFT_KEY)), [initialFile])
  const [doc, setDoc] = useState<DrawDoc>(() => draft?.doc ?? emptyDoc())
  const [tool, setTool] = useState<Tool>('rect')
  const [role, setRole] = useState<RoleKey>('alert')
  const [strokeWidth, setStrokeWidth] = useState(2)
  const [dashed, setDashed] = useState(false)
  // 텍스트 스타일 기본값 — 선택이 있으면 해당 도형에 적용, 없으면 새 도형에 적용
  const [textBold, setTextBold] = useState(false)
  const [textItalic, setTextItalic] = useState(false)
  const [textMono, setTextMono] = useState(false)
  const [textSize, setTextSize] = useState(16)
  // 새 텍스트 기본 중앙/중앙 정렬 — 편집 오버레이(중앙 배치 박스)와 커밋 결과가 일치(WYSIWYG)
  const [textAlign, setTextAlign] = useState<TextAlign>('center')
  const [textValign, setTextValign] = useState<TextVAlign>('middle')
  const [guides, setGuides] = useState<GuideLine[]>([])
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null)
  const [fileName, setFileName] = useState(draft?.fileName ?? 'drawing')
  const [loadedFrom, setLoadedFrom] = useState<string | null>(draft?.loadedFrom ?? null)
  const [fileList, setFileList] = useState<string[]>([])
  const [savedAt, setSavedAt] = useState<string | null>(draft?.savedAt ?? null)
  /** 파일 편집을 임시본에서 이어서 열었는지 — 되돌리기로 원본에 갈 수 있음을 안내한다 */
  const [resumed, setResumed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const [bindHint, setBindHint] = useState<string | null>(null)

  const svgRef = useRef<SVGSVGElement>(null)
  const docRef = useRef(doc)
  const gestureRef = useRef<Gesture | null>(null)
  const histRef = useRef<{ past: DrawDoc[]; future: DrawDoc[] }>({ past: [], future: [] })
  // pointer capture가 이후 mouse 이벤트(dblclick)를 svg 루트로 재타게팅하므로
  // 캡처 전인 pointerdown 시점의 히트 도형을 기억해 둔다
  const lastHitRef = useRef<string | null>(null)
  // 텍스트 도구로 만든 도형 — 편집 시작은 pointerup으로 미룬다. pointerdown에서
  // 바로 열면 오버레이가 포인터 아래에 마운트된 뒤 이어지는 mousedown(svg 대상)이
  // 포커스를 빼앗아 blur → 빈 텍스트 커밋 → 도형 제거로 이어진다
  const pendingEditRef = useRef<Shape | null>(null)
  const apiRef = useRef(api)
  const metaRef = useRef({ fileName, loadedFrom })
  /** 마지막으로 저장된(또는 막 열린) 상태 — 이와 다를 때만 임시 저장한다 */
  const savedRef = useRef({ doc, fileName, loadedFrom })
  /** 파일에서 연 문서의 원본 SVG */
  const sourceRef = useRef<string | undefined>(undefined)
  useEffect(() => {
    apiRef.current = api
    metaRef.current = { fileName, loadedFrom }
  })

  /** 모든 문서 갱신의 단일 통로 — 바인딩 재계산 불변식을 여기서 유지한다 */
  const applyDoc = (next: DrawDoc) => {
    const flowed = reflowBindings(next)
    docRef.current = flowed
    setDoc(flowed)
  }

  /** 되돌리기 지점과 함께 문서를 갱신 */
  const commit = (next: DrawDoc) => {
    histRef.current.past.push(docRef.current)
    histRef.current.future = []
    applyDoc(next)
  }

  const pushHistory = (before: DrawDoc) => {
    histRef.current.past.push(before)
    histRef.current.future = []
  }

  const undo = () => {
    const h = histRef.current
    const prev = h.past.pop()
    if (!prev) return
    h.future.push(docRef.current)
    docRef.current = prev
    setDoc(prev)
    setSelectedIds(new Set())
  }

  const redo = () => {
    const h = histRef.current
    const next = h.future.pop()
    if (!next) return
    h.past.push(docRef.current)
    docRef.current = next
    setDoc(next)
    setSelectedIds(new Set())
  }

  // 게시물의 기존 svg 목록 (불러오기 드롭다운)
  useEffect(() => {
    let cancelled = false
    apiRef.current
      .list()
      .then((files) => {
        if (!cancelled) setFileList(files.filter((f) => f.toLowerCase().endsWith('.svg')))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  /** 현재 편집의 임시본 자리 — 파일 편집으로 열었으면 그 파일(불러오기로 바꿨으면 바꾼 파일) */
  const draftKey = () =>
    initialFile
      ? fileDraftKey(apiRef.current.scope, metaRef.current.loadedFrom ?? initialFile)
      : DRAFT_KEY

  const saveDraftNow = () => {
    const state = { doc: docRef.current, ...metaRef.current }
    const savedAtNow = new Date().toISOString()
    const payload: DraftPayload = { ...state, savedAt: savedAtNow }
    if (initialFile) payload.source = sourceRef.current
    try {
      localStorage.setItem(draftKey(), JSON.stringify(payload))
    } catch {
      return // 저장 공간 부족 등 — 편집은 계속할 수 있어야 한다
    }
    savedRef.current = state
    setSavedAt(savedAtNow)
    setResumed(false)
  }

  /** 저장되지 않은 변경이 있을 때만 임시 저장 — 열기만 한 문서는 저장하지 않는다 */
  const saveDraftIfChanged = () => {
    const saved = savedRef.current
    const { fileName: name, loadedFrom: from } = metaRef.current
    if (docRef.current === saved.doc && name === saved.fileName && from === saved.loadedFrom) return
    if (docRef.current.shapes.length === 0 && histRef.current.past.length === 0) return
    saveDraftNow()
  }
  const flushRef = useRef(saveDraftIfChanged)
  useEffect(() => {
    flushRef.current = saveDraftIfChanged
  })

  // 임시 저장: 변경 500ms 후 자동 (명시적 버튼과 같은 저장소)
  useEffect(() => {
    const timer = window.setTimeout(() => flushRef.current(), 500)
    return () => window.clearTimeout(timer)
  }, [doc, fileName, loadedFrom])

  // 닫힐 때 — 대기 중이던 임시 저장이 취소되므로 마지막 변경을 바로 저장한다
  useEffect(() => () => flushRef.current(), [])

  const backdrop = useBackdropClose(onClose)

  const selection = doc.shapes.filter((s) => selectedIds.has(s.id))
  const single = selection.length === 1 ? selection[0] : undefined

  /** 클라이언트 좌표 → 캔버스 논리 좌표 */
  const toCanvas = (e: { clientX: number; clientY: number }) => {
    const svg = svgRef.current
    if (!svg) return { x: 0, y: 0 }
    const r = svg.getBoundingClientRect()
    return {
      x: ((e.clientX - r.left) / r.width) * doc.width,
      y: ((e.clientY - r.top) / r.height) * doc.height,
    }
  }

  const findShapeId = (target: EventTarget | null): string | null =>
    target instanceof Element ? (target.closest('[data-id]')?.getAttribute('data-id') ?? null) : null

  const startEditing = (shape: Shape) => {
    if (shape.kind === 'line') return
    setSelectedIds(new Set([shape.id]))
    setEditing({ id: shape.id, value: shape.text ?? '' })
  }

  const commitEditing = () => {
    if (!editing) return
    const shape = docRef.current.shapes.find((s) => s.id === editing.id)
    setEditing(null)
    if (!shape) return
    const text = editing.value.replace(/\s+$/, '')
    if (shape.kind === 'text') {
      // 빈 텍스트는 도형 제거 (생성 직후 취소 포함)
      commit(
        text
          ? updateShape(docRef.current, shape.id, { text })
          : removeShape(docRef.current, shape.id),
      )
      if (!text) setSelectedIds(new Set())
    } else if (shape.kind !== 'line' && (shape.text ?? '') !== text) {
      commit(updateShape(docRef.current, shape.id, { text: text || undefined }))
    }
  }

  /** 이동 시작 스냅샷 — 함께 이동하지 않는 대상에 붙은 바인딩은 떼어낸다 */
  const beginMove = (ids: string[], primaryId: string, pt: { x: number; y: number }) => {
    const before = docRef.current
    const moving = new Set(ids)
    let next = before
    for (const s of before.shapes) {
      if (s.kind !== 'line' || !moving.has(s.id)) continue
      const patch: Partial<LineShape> = {}
      if (s.boundStart && !moving.has(s.boundStart)) patch.boundStart = undefined
      if (s.boundEnd && !moving.has(s.boundEnd)) patch.boundEnd = undefined
      if (Object.keys(patch).length > 0) next = updateShape(next, s.id, patch)
    }
    if (next !== before) applyDoc(next)
    const current = docRef.current
    const origins = new Map(current.shapes.filter((s) => moving.has(s.id)).map((s) => [s.id, s]))
    const primary = origins.get(primaryId)
    if (!primary) return
    gestureRef.current = {
      type: 'move',
      ids,
      primary,
      startX: pt.x,
      startY: pt.y,
      origins,
      moved: false,
      before,
    }
  }

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 || editing) return
    const raw = toCanvas(e)
    const before = docRef.current
    lastHitRef.current = findShapeId(e.target)
    const capture = () => e.currentTarget.setPointerCapture(e.pointerId)

    // 선택 도형의 리사이즈/끝점 핸들
    const handleName = e.target instanceof Element ? e.target.getAttribute('data-handle') : null
    if (handleName && single) {
      let origin = single
      // 끝점 핸들 드래그 중에는 해당 끝점 바인딩을 풀어 포인터를 따르게 한다
      if (single.kind === 'line') {
        const patch: Partial<LineShape> =
          handleName === 'p1' ? { boundStart: undefined } : { boundEnd: undefined }
        applyDoc(updateShape(before, single.id, patch))
        origin = docRef.current.shapes.find((s) => s.id === single.id) ?? single
      }
      gestureRef.current = { type: 'handle', id: single.id, handle: handleName, origin, before }
      capture()
      return
    }

    if (tool === 'select') {
      const id = lastHitRef.current
      if (!id) {
        // 빈 곳 — 러버밴드 선택 시작 (Shift는 기존 선택에 추가)
        const base = e.shiftKey ? new Set(selectedIds) : new Set<string>()
        if (!e.shiftKey) setSelectedIds(new Set())
        gestureRef.current = { type: 'marquee', startX: raw.x, startY: raw.y, base }
        capture()
        return
      }
      if (e.shiftKey) {
        const next = new Set(selectedIds)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        setSelectedIds(next)
        return
      }
      if (e.altKey) {
        // Alt+드래그 복제 — 히트 도형이 선택에 없으면 그 도형만 복제
        const targets = selectedIds.has(id) ? [...selectedIds] : [id]
        const { doc: cloned, newIds } = duplicateShapes(before, new Set(targets), 0, 0)
        applyDoc(cloned)
        setSelectedIds(new Set(newIds))
        beginMove(newIds, newIds[targets.indexOf(id)] ?? newIds[0], raw)
        if (gestureRef.current?.type === 'move') gestureRef.current.before = before
        capture()
        return
      }
      const ids = selectedIds.has(id) ? [...selectedIds] : [id]
      if (!selectedIds.has(id)) setSelectedIds(new Set([id]))
      beginMove(ids, id, raw)
      capture()
      return
    }

    const pt = { x: snapTo(raw.x, !e.altKey), y: snapTo(raw.y, !e.altKey) }

    // 현재 텍스트 스타일 기본값 — true인 것만 저장(JSON 간결성)
    const styleFields = {
      ...(textBold ? { bold: true } : {}),
      ...(textItalic ? { italic: true } : {}),
      ...(textMono ? { mono: true } : {}),
    }

    if (tool === 'text') {
      const id = newShapeId(before)
      const shape: Shape = {
        kind: 'text',
        id,
        role,
        strokeWidth,
        dashed: false,
        x: pt.x,
        y: pt.y,
        text: '',
        size: textSize,
        ...styleFields,
        ...(textAlign !== 'left' ? { align: textAlign } : {}),
        // valign은 생략 = 구식 베이스라인 앵커이므로 새 텍스트는 항상 명시 저장
        valign: textValign,
      }
      commit(addShape(before, shape))
      setTool('select')
      pendingEditRef.current = shape
      return
    }

    // rect · ellipse · line · arrow — 드래그로 크기를 결정
    const id = newShapeId(before)
    const base = { id, role, strokeWidth, dashed }
    const shape: Shape =
      tool === 'rect' || tool === 'ellipse'
        ? {
            ...base,
            kind: tool,
            x: pt.x,
            y: pt.y,
            w: 0,
            h: 0,
            ...styleFields,
            ...(textSize !== 16 ? { textSize } : {}),
          }
        : { ...base, kind: 'line', x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y, arrow: tool === 'arrow' }
    gestureRef.current = { type: 'draw', id, startX: pt.x, startY: pt.y, before }
    applyDoc(addShape(before, shape))
    setSelectedIds(new Set())
    capture()
  }

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const g = gestureRef.current
    if (!g) return
    const raw = toCanvas(e)
    const current = docRef.current
    const snapOn = !e.altKey

    if (g.type === 'draw') {
      const shape = current.shapes.find((s) => s.id === g.id)
      if (!shape) return
      let pt = { x: snapTo(raw.x, snapOn), y: snapTo(raw.y, snapOn) }
      if (shape.kind === 'line') {
        if (e.shiftKey) pt = constrainAngle(g.startX, g.startY, pt.x, pt.y)
        applyDoc(updateShape(current, g.id, { x2: pt.x, y2: pt.y }))
        setBindHint(findBindTarget(current, pt.x, pt.y, g.id))
      } else if (shape.kind === 'rect' || shape.kind === 'ellipse') {
        let dx = pt.x - g.startX
        let dy = pt.y - g.startY
        if (e.shiftKey) {
          const m = Math.max(Math.abs(dx), Math.abs(dy))
          dx = (Math.sign(dx) || 1) * m
          dy = (Math.sign(dy) || 1) * m
        }
        applyDoc(updateShape(current, g.id, normalizeBox(g.startX, g.startY, dx, dy)))
      }
      return
    }

    if (g.type === 'move') {
      const pb = shapeBBox(g.primary)
      const rdx = raw.x - g.startX
      const rdy = raw.y - g.startY
      // 스마트 가이드 — 이동 묶음 bbox가 주변 도형의 가장자리·중앙에 가까우면
      // 격자보다 우선해 정확히 붙이고 안내선을 띄운다 (Alt = 격자와 함께 해제)
      let dx = snapTo(pb.x + rdx, snapOn) - pb.x
      let dy = snapTo(pb.y + rdy, snapOn) - pb.y
      let nextGuides: GuideLine[] = []
      if (snapOn) {
        const ub = unionBBox([...g.origins.values()].map(shapeBBox))
        const statics = current.shapes.filter((s) => !g.origins.has(s.id)).map(shapeBBox)
        if (statics.length > 0) {
          const snap = findGuideSnap({ ...ub, x: ub.x + rdx, y: ub.y + rdy }, statics)
          if (snap.dx !== null) dx = rdx + snap.dx
          if (snap.dy !== null) dy = rdy + snap.dy
          nextGuides = snap.guides
        }
      }
      setGuides(nextGuides)
      if (!g.moved && dx === 0 && dy === 0) return
      g.moved = true
      applyDoc({
        ...current,
        shapes: current.shapes.map((s) => {
          const origin = g.origins.get(s.id)
          return origin ? translateShape(origin, dx, dy) : s
        }),
      })
      return
    }

    if (g.type === 'marquee') {
      const box = normalizeBox(g.startX, g.startY, raw.x - g.startX, raw.y - g.startY)
      setMarquee(box)
      const picked = new Set(g.base)
      for (const s of current.shapes) {
        const b = shapeBBox(s)
        if (b.x < box.x + box.w && b.x + b.w > box.x && b.y < box.y + box.h && b.y + b.h > box.y)
          picked.add(s.id)
      }
      setSelectedIds(picked)
      return
    }

    // handle — 시작 시점 도형 기준으로 재계산 (누적 오차 없음)
    const { origin, handle } = g
    const pt = { x: snapTo(raw.x, snapOn), y: snapTo(raw.y, snapOn) }
    if (origin.kind === 'line') {
      let p = pt
      if (e.shiftKey) {
        const ox = handle === 'p1' ? origin.x2 : origin.x1
        const oy = handle === 'p1' ? origin.y2 : origin.y1
        p = constrainAngle(ox, oy, pt.x, pt.y)
      }
      applyDoc(
        updateShape(current, g.id, handle === 'p1' ? { x1: p.x, y1: p.y } : { x2: p.x, y2: p.y }),
      )
      setBindHint(findBindTarget(current, p.x, p.y, g.id))
      return
    }
    if (origin.kind === 'rect' || origin.kind === 'ellipse') {
      const anchorX = handle.includes('w') ? origin.x + origin.w : origin.x
      const anchorY = handle.includes('n') ? origin.y + origin.h : origin.y
      let dx = pt.x - anchorX
      let dy = pt.y - anchorY
      if (e.shiftKey) {
        const m = Math.max(Math.abs(dx), Math.abs(dy))
        dx = (Math.sign(dx) || 1) * m
        dy = (Math.sign(dy) || 1) * m
      }
      const box = normalizeBox(anchorX, anchorY, dx, dy)
      applyDoc(
        updateShape(current, g.id, {
          x: box.x,
          y: box.y,
          w: Math.max(box.w, MIN_DRAW),
          h: Math.max(box.h, MIN_DRAW),
        }),
      )
    }
  }

  const onPointerUp = () => {
    // 텍스트 도구 생성 도형 — mousedown이 지나간 뒤에 편집을 열어야 포커스가 유지된다
    if (pendingEditRef.current) {
      const shape = pendingEditRef.current
      pendingEditRef.current = null
      startEditing(shape)
      return
    }
    const g = gestureRef.current
    gestureRef.current = null
    setBindHint(null)
    setGuides([])
    if (!g) return
    const current = docRef.current

    if (g.type === 'draw') {
      const shape = current.shapes.find((s) => s.id === g.id)
      if (!shape) return
      const b = shapeBBox(shape)
      if (Math.max(b.w, b.h) < MIN_DRAW) {
        docRef.current = g.before // 실수 클릭 — 생성 취소
        setDoc(g.before)
        return
      }
      // 선/화살표 끝점이 도형 위에서 끝나면 바인딩
      if (shape.kind === 'line') {
        applyDoc(
          updateShape(current, g.id, {
            boundStart: findBindTarget(current, shape.x1, shape.y1, g.id) ?? undefined,
            boundEnd: findBindTarget(current, shape.x2, shape.y2, g.id) ?? undefined,
          }),
        )
      }
      pushHistory(g.before)
      setSelectedIds(new Set([g.id]))
      setTool('select')
      return
    }

    if (g.type === 'marquee') {
      setMarquee(null)
      return
    }

    if (g.type === 'move') {
      if (g.moved) pushHistory(g.before)
      return
    }

    // handle 종료 — 선 끝점이면 드롭 지점 기준으로 재바인딩
    const shape = current.shapes.find((s) => s.id === g.id)
    if (shape && shape.kind === 'line') {
      const isStart = g.handle === 'p1'
      const px = isStart ? shape.x1 : shape.x2
      const py = isStart ? shape.y1 : shape.y2
      const target = findBindTarget(current, px, py, g.id) ?? undefined
      applyDoc(updateShape(current, g.id, isStart ? { boundStart: target } : { boundEnd: target }))
    }
    pushHistory(g.before)
  }

  const onDoubleClick = (e: ReactMouseEvent<SVGSVGElement>) => {
    const id = findShapeId(e.target) ?? lastHitRef.current
    const shape = id ? doc.shapes.find((s) => s.id === id) : undefined
    if (shape) startEditing(shape)
  }

  const removeSelected = () => {
    if (selectedIds.size === 0) return
    let next = docRef.current
    for (const id of selectedIds) next = removeShape(next, id)
    commit(next)
    setSelectedIds(new Set())
  }

  const duplicateSelected = () => {
    if (selectedIds.size === 0) return
    const { doc: next, newIds } = duplicateShapes(docRef.current, selectedIds, 12, 12)
    commit(next)
    setSelectedIds(new Set(newIds))
  }

  const nudgeSelected = (dx: number, dy: number) => {
    if (selectedIds.size === 0) return
    const current = docRef.current
    commit({
      ...current,
      shapes: current.shapes.map((s) => (selectedIds.has(s.id) ? translateShape(s, dx, dy) : s)),
    })
  }

  /** 팔레트·굵기·점선 — 선택 중이면 해당 도형들에 즉시 적용, 아니면 다음 도형 기본값 */
  const patchSelection = (patch: Partial<Shape>) => {
    let next = docRef.current
    for (const id of selectedIds) next = updateShape(next, id, patch)
    commit(next)
  }
  const changeRole = (key: RoleKey) => {
    setRole(key)
    if (selectedIds.size > 0) patchSelection({ role: key })
  }
  const changeWidth = (w: number) => {
    setStrokeWidth(w)
    if (selectedIds.size > 0) patchSelection({ strokeWidth: w })
  }
  const toggleDashed = () => {
    const next = single ? !single.dashed : !dashed
    setDashed(next)
    if (selectedIds.size > 0) patchSelection({ dashed: next })
  }

  /** 텍스트 스타일 토글·크기 — 선택된 텍스트 보유 도형(선 제외)에 적용, 없으면 기본값만 변경 */
  const applyTextStyle = (patch: {
    bold?: boolean
    italic?: boolean
    mono?: boolean
    size?: number
  }) => {
    const textTargets = selection.filter((s) => s.kind !== 'line')
    if (textTargets.length === 0) return
    let next = docRef.current
    for (const s of textTargets) {
      const p: Partial<TextStyle> & { size?: number; textSize?: number } = {}
      if (patch.bold !== undefined) p.bold = patch.bold || undefined
      if (patch.italic !== undefined) p.italic = patch.italic || undefined
      if (patch.mono !== undefined) p.mono = patch.mono || undefined
      if (patch.size !== undefined) {
        if (s.kind === 'text') p.size = patch.size
        else p.textSize = patch.size
      }
      next = updateShape(next, s.id, p as Partial<Shape>)
    }
    commit(next)
  }

  const textTarget = single && single.kind !== 'line' ? single : undefined
  const activeBold = textTarget ? !!textTarget.bold : textBold
  const activeItalic = textTarget ? !!textTarget.italic : textItalic
  const activeMono = textTarget ? !!textTarget.mono : textMono
  const activeTextSize = textTarget
    ? textTarget.kind === 'text'
      ? textTarget.size
      : (textTarget.textSize ?? 16)
    : textSize

  const toggleBold = () => {
    setTextBold(!activeBold)
    applyTextStyle({ bold: !activeBold })
  }
  const toggleItalic = () => {
    setTextItalic(!activeItalic)
    applyTextStyle({ italic: !activeItalic })
  }
  const toggleMono = () => {
    setTextMono(!activeMono)
    applyTextStyle({ mono: !activeMono })
  }
  const changeTextSize = (size: number) => {
    setTextSize(size)
    applyTextStyle({ size })
  }

  /**
   * 텍스트 가로 정렬 — 텍스트 도형은 앵커 x를 함께 옮겨 화면 위치를 유지한 채 기준만
   * 바꾸고, 사각형·타원은 라벨의 상자 내 배치(textAlign)를 바꾼다.
   */
  const changeTextAlign = (align: TextAlign) => {
    setTextAlign(align)
    let next = docRef.current
    let changed = false
    for (const s of selection) {
      if (s.kind === 'text') {
        const b = shapeBBox(s)
        const nx = align === 'center' ? b.x + b.w / 2 : align === 'right' ? b.x + b.w : b.x
        next = updateShape(next, s.id, {
          x: nx,
          align: align === 'left' ? undefined : align,
        } as Partial<Shape>)
        changed = true
      } else if (s.kind === 'rect' || s.kind === 'ellipse') {
        next = updateShape(next, s.id, {
          textAlign: align === 'center' ? undefined : align,
        } as Partial<Shape>)
        changed = true
      }
    }
    if (changed) commit(next)
  }

  /** 텍스트 세로 정렬 — 텍스트 도형은 앵커 y를 함께 옮겨 화면 위치 유지, 도형은 textValign */
  const changeTextValign = (valign: TextVAlign) => {
    setTextValign(valign)
    let next = docRef.current
    let changed = false
    for (const s of selection) {
      if (s.kind === 'text') {
        const b = shapeBBox(s)
        const ny = valign === 'top' ? b.y : valign === 'bottom' ? b.y + b.h : b.y + b.h / 2
        next = updateShape(next, s.id, { y: ny, valign } as Partial<Shape>)
        changed = true
      } else if (s.kind === 'rect' || s.kind === 'ellipse') {
        next = updateShape(next, s.id, {
          textValign: valign === 'middle' ? undefined : valign,
        } as Partial<Shape>)
        changed = true
      }
    }
    if (changed) commit(next)
  }

  const alignTextTarget = single && single.kind === 'text' ? single : undefined
  const alignBoxTarget =
    single && (single.kind === 'rect' || single.kind === 'ellipse') ? single : undefined
  const activeTextAlign: TextAlign = alignTextTarget
    ? (alignTextTarget.align ?? 'left')
    : alignBoxTarget
      ? (alignBoxTarget.textAlign ?? 'center')
      : textAlign
  // 구 문서의 텍스트(valign 생략 = 베이스라인 앵커)는 어느 버튼도 켜지 않는다
  const activeTextValign: TextVAlign | null = alignTextTarget
    ? (alignTextTarget.valign ?? null)
    : alignBoxTarget
      ? (alignBoxTarget.textValign ?? 'middle')
      : textValign

  const align = (mode: AlignMode) => commit(alignShapes(docRef.current, selectedIds, mode))
  const distribute = (axis: 'x' | 'y') => commit(distributeShapes(docRef.current, selectedIds, axis))

  const clearAll = () => {
    if (doc.shapes.length === 0) return
    if (!window.confirm('캔버스의 모든 도형을 지울까요? (되돌리기 가능)')) return
    commit(emptyDoc(doc.width, doc.height))
    setSelectedIds(new Set())
    setLoadedFrom(null)
  }

  /** svg 파일을 문서로 읽는다 — 실패하면 안내하고 null */
  const readFile = async (name: string): Promise<{ doc: DrawDoc; text: string } | null> => {
    const text = await apiRef.current.load(name)
    const loaded = text ? svgToDoc(text) : null
    if (!text || !loaded) {
      window.alert(
        text
          ? '도형 문서 메타데이터가 없는 SVG라 편집할 수 없습니다.'
          : 'SVG를 불러오지 못했습니다.',
      )
      return null
    }
    return { doc: loaded, text }
  }

  // 본문 '도형 편집' 진입 — 지정 파일을 열어 시작 (되돌리기 지점 없이 초기 상태로).
  // 닫기 전 편집하던 임시본이 있으면 원본 위에 얹어 연다(되돌리기 = 원본)
  useEffect(() => {
    if (!initialFile) return
    let cancelled = false
    void readFile(initialFile).then((loaded) => {
      if (cancelled || !loaded) return
      applyDoc(loaded.doc)
      sourceRef.current = loaded.text
      let name = initialFile.replace(/\.svg$/i, '')
      let from: string | null = initialFile
      const key = fileDraftKey(apiRef.current.scope, initialFile)
      const kept = loadDraft(key)
      if (kept && kept.source === loaded.text) {
        histRef.current.past.push(docRef.current)
        applyDoc(kept.doc)
        name = kept.fileName ?? name
        from = kept.loadedFrom ?? null
        setSavedAt(kept.savedAt)
        setResumed(true)
      } else if (kept) localStorage.removeItem(key) // 파일이 그사이 바뀌었다 — 낡은 임시본
      savedRef.current = { doc: docRef.current, fileName: name, loadedFrom: from }
      setSelectedIds(new Set())
      setFileName(name)
      setLoadedFrom(from)
    })
    return () => {
      cancelled = true
    }
  }, [initialFile])

  const loadFile = async (name: string) => {
    if (
      doc.shapes.length > 0 &&
      !window.confirm('현재 캔버스를 불러온 문서로 교체할까요? (되돌리기 가능)')
    )
      return
    const loaded = await readFile(name)
    if (!loaded) return
    commit(loaded.doc)
    sourceRef.current = loaded.text
    setSelectedIds(new Set())
    setFileName(name.replace(/\.svg$/i, ''))
    setLoadedFrom(name)
  }

  const apply = async () => {
    if (doc.shapes.length === 0) {
      window.alert('도형을 먼저 그려 주세요.')
      return
    }
    const base = fileName.trim() || 'drawing'
    const overwrite = loadedFrom !== null && `${base}.svg` === loadedFrom
    setBusy(true)
    try {
      const ok = await apiRef.current.save(docToSvg(doc), base, overwrite)
      if (ok) {
        localStorage.removeItem(draftKey())
        if (initialFile) localStorage.removeItem(fileDraftKey(apiRef.current.scope, initialFile))
        savedRef.current = { doc: docRef.current, ...metaRef.current } // 닫힐 때 다시 저장하지 않게
        onClose()
      }
    } finally {
      setBusy(false)
    }
  }

  // 키보드: 도구(V/R/O/L/A/T) · Delete · Ctrl+Z/Y · Ctrl+D · Ctrl+[/] · 방향키 · Esc
  useEffect(() => {
    const TOOL_KEYS: Record<string, Tool> = {
      KeyV: 'select',
      KeyR: 'rect',
      KeyO: 'ellipse',
      KeyL: 'line',
      KeyA: 'arrow',
      KeyT: 'text',
    }
    const onKey = (e: KeyboardEvent) => {
      const inField =
        e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
      if (e.key === 'Escape') {
        if (editing) setEditing(null)
        else if (selectedIds.size > 0) setSelectedIds(new Set())
        else onClose()
        return
      }
      if (inField) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
        return
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        redo()
        return
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault()
        duplicateSelected()
        return
      }
      if ((e.metaKey || e.ctrlKey) && e.key === ']') {
        e.preventDefault()
        commit(bringToFront(docRef.current, selectedIds))
        return
      }
      if ((e.metaKey || e.ctrlKey) && e.key === '[') {
        e.preventDefault()
        commit(sendToBack(docRef.current, selectedIds))
        return
      }
      if (e.key.startsWith('Arrow') && selectedIds.size > 0) {
        e.preventDefault()
        const step = e.shiftKey ? 10 : 1
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
        nudgeSelected(dx, dy)
        return
      }
      if (!e.metaKey && !e.ctrlKey && !e.altKey && TOOL_KEYS[e.code]) {
        setTool(TOOL_KEYS[e.code])
        return
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.size > 0) {
        e.preventDefault()
        removeSelected()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // 라벨 편집 입력의 오버레이 위치 (% — 캔버스 크기 변화에 무관).
  // 텍스트 도형은 정렬 앵커에 맞춰 박스 기준점·글자 정렬을 일치시킨다(WYSIWYG)
  const editingShape = editing ? doc.shapes.find((s) => s.id === editing.id) : undefined
  const editingPos = editingShape
    ? (() => {
        const b = shapeBBox(editingShape)
        const isText = editingShape.kind === 'text'
        const align: TextAlign = isText ? (editingShape.align ?? 'left') : 'center'
        const cx = isText ? editingShape.x : b.x + b.w / 2
        const cy = b.y + b.h / 2
        return {
          left: `${(cx / doc.width) * 100}%`,
          top: `${(cy / doc.height) * 100}%`,
          transform:
            align === 'left'
              ? 'translate(0, -50%)'
              : align === 'right'
                ? 'translate(-100%, -50%)'
                : undefined,
          textAlign: align,
        } as const
      })()
    : null

  const activeDashed = single ? single.dashed : dashed
  const activeRole = single ? single.role : role
  const activeWidth = single ? single.strokeWidth : strokeWidth
  const canAlign = selection.length >= 2
  const canDistribute = selection.length >= 3
  const hasSelection = selectedIds.size > 0

  const tools: { key: Tool; label: string; title: string }[] = [
    { key: 'select', label: '선택', title: '선택·이동 (V) — Shift 다중, Alt+드래그 복제, 더블클릭 라벨' },
    { key: 'rect', label: '사각형', title: '드래그로 사각형 (R) — Shift 정사각, Alt 스냅 해제' },
    { key: 'ellipse', label: '타원', title: '드래그로 타원 (O) — Shift 정원' },
    { key: 'line', label: '선', title: '드래그로 선 (L) — Shift 45°, 도형 위에서 끝나면 바인딩' },
    { key: 'arrow', label: '화살표', title: '드래그로 화살표 (A) — Shift 45°, 도형 위에서 끝나면 바인딩' },
    { key: 'text', label: '텍스트', title: '클릭한 위치에 텍스트 (T)' },
  ]

  const aligns: { mode: AlignMode; label: string; title: string }[] = [
    { mode: 'left', label: '⇤', title: '왼쪽 맞춤' },
    { mode: 'hcenter', label: '⇹', title: '가로 중앙 맞춤' },
    { mode: 'right', label: '⇥', title: '오른쪽 맞춤' },
    { mode: 'top', label: '⤒', title: '위쪽 맞춤' },
    { mode: 'vcenter', label: '⇳', title: '세로 중앙 맞춤' },
    { mode: 'bottom', label: '⤓', title: '아래쪽 맞춤' },
  ]

  return createPortal(
    <div className="drawdlg-backdrop" {...backdrop}>
      <div
        className="drawdlg"
        role="dialog"
        aria-label="도형 이미지 작성"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawdlg__title">
          도형 이미지 작성 — SVG
          <button type="button" className="drawdlg__close" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>

        <div className="drawdlg__tools" role="toolbar" aria-label="그리기 도구">
          {/* 1행: 무엇을 어떻게 그릴지 — 도구·색·선·텍스트 스타일 */}
          <div className="drawdlg__toolrow">
            <span className="drawdlg__group" aria-label="도구">
              <span className="drawdlg__grouplabel">도구</span>
              {tools.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  title={t.title}
                  className={tool === t.key ? 'active' : ''}
                  onClick={() => setTool(t.key)}
                >
                  {t.label}
                </button>
              ))}
            </span>
            <span className="drawdlg__group" aria-label="팔레트">
              <span className="drawdlg__grouplabel">색</span>
              {ROLES.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  title={r.name}
                  aria-label={`팔레트 ${r.name}`}
                  className={`drawdlg__chip${activeRole === r.key ? ' active' : ''}`}
                  onClick={() => changeRole(r.key)}
                >
                  <span
                    style={{
                      background: r.fill === 'none' ? 'transparent' : r.fill,
                      borderColor: r.stroke,
                    }}
                  />
                </button>
              ))}
            </span>
            <span className="drawdlg__group" aria-label="선 굵기·점선">
              <span className="drawdlg__grouplabel">선</span>
              {[1, 2, 3].map((w) => (
                <button
                  key={w}
                  type="button"
                  title={`선 굵기 ${w}`}
                  className={activeWidth === w ? 'active' : ''}
                  onClick={() => changeWidth(w)}
                >
                  {w}px
                </button>
              ))}
              <button type="button" title="점선" className={activeDashed ? 'active' : ''} onClick={toggleDashed}>
                ┄
              </button>
            </span>
            <span className="drawdlg__group" aria-label="텍스트 스타일">
              <span className="drawdlg__grouplabel">텍스트</span>
              <button type="button" title="라벨 굵게" className={activeBold ? 'active' : ''} onClick={toggleBold}>
                B
              </button>
              <button type="button" title="라벨 기울임" className={activeItalic ? 'active' : ''} onClick={toggleItalic}>
                <em>I</em>
              </button>
              <button type="button" title="라벨 코드체" className={activeMono ? 'active' : ''} onClick={toggleMono}>
                {'<>'}
              </button>
              <span className="drawdlg__sep" />
              {[
                { size: 13, label: 'S' },
                { size: 16, label: 'M' },
                { size: 20, label: 'L' },
              ].map((s) => (
                <button
                  key={s.size}
                  type="button"
                  title={`라벨 크기 ${s.size}px`}
                  className={activeTextSize === s.size ? 'active' : ''}
                  onClick={() => changeTextSize(s.size)}
                >
                  {s.label}
                </button>
              ))}
              <span className="drawdlg__sep" />
              {(
                [
                  { key: 'left', label: '좌', title: '텍스트 좌정렬 (도형은 라벨 배치)' },
                  { key: 'center', label: '중', title: '텍스트 가로 중앙 정렬 (도형은 라벨 배치)' },
                  { key: 'right', label: '우', title: '텍스트 우정렬 (도형은 라벨 배치)' },
                ] as const
              ).map((a) => (
                <button
                  key={a.key}
                  type="button"
                  title={a.title}
                  className={activeTextAlign === a.key ? 'active' : ''}
                  onClick={() => changeTextAlign(a.key)}
                >
                  {a.label}
                </button>
              ))}
              <span className="drawdlg__sep" />
              {(
                [
                  { key: 'top', label: '상', title: '텍스트 상단 정렬 (도형은 라벨 배치)' },
                  { key: 'middle', label: '중', title: '텍스트 세로 중앙 정렬 (도형은 라벨 배치)' },
                  { key: 'bottom', label: '하', title: '텍스트 하단 정렬 (도형은 라벨 배치)' },
                ] as const
              ).map((a) => (
                <button
                  key={a.key}
                  type="button"
                  title={a.title}
                  className={activeTextValign === a.key ? 'active' : ''}
                  onClick={() => changeTextValign(a.key)}
                >
                  {a.label}
                </button>
              ))}
            </span>
          </div>

          {/* 2행: 선택 도형에 하는 일 — 정렬·순서·편집 + 문서 전체(우측 끝) */}
          <div className="drawdlg__toolrow">
            <span className="drawdlg__group" aria-label="맞춤·분배">
              <span className="drawdlg__grouplabel">정렬</span>
              {aligns.map((a) => (
                <button
                  key={a.mode}
                  type="button"
                  title={`${a.title} (2개 이상 선택)`}
                  disabled={!canAlign}
                  onClick={() => align(a.mode)}
                >
                  {a.label}
                </button>
              ))}
              <span className="drawdlg__sep" />
              <button
                type="button"
                title="가로 등간격 분배 (3개 이상 선택)"
                disabled={!canDistribute}
                onClick={() => distribute('x')}
              >
                ↔
              </button>
              <button
                type="button"
                title="세로 등간격 분배 (3개 이상 선택)"
                disabled={!canDistribute}
                onClick={() => distribute('y')}
              >
                ↕
              </button>
            </span>
            <span className="drawdlg__group" aria-label="쌓임 순서">
              <span className="drawdlg__grouplabel">순서</span>
              <button
                type="button"
                title="맨 앞으로 (Ctrl+])"
                disabled={!hasSelection}
                onClick={() => commit(bringToFront(docRef.current, selectedIds))}
              >
                앞
              </button>
              <button
                type="button"
                title="맨 뒤로 (Ctrl+[)"
                disabled={!hasSelection}
                onClick={() => commit(sendToBack(docRef.current, selectedIds))}
              >
                뒤
              </button>
            </span>
            <span className="drawdlg__group" aria-label="선택 편집">
              <span className="drawdlg__grouplabel">선택</span>
              <button type="button" title="복제 (Ctrl+D, Alt+드래그)" disabled={!hasSelection} onClick={duplicateSelected}>
                복제
              </button>
              <button type="button" title="선택 도형 삭제 (Delete)" disabled={!hasSelection} onClick={removeSelected}>
                삭제
              </button>
            </span>
            <span className="drawdlg__group drawdlg__group--end" aria-label="문서">
              <span className="drawdlg__grouplabel">문서</span>
              <button type="button" title="실행 취소 (Ctrl+Z)" onClick={undo}>
                ↶
              </button>
              <button type="button" title="다시 실행 (Ctrl+Shift+Z)" onClick={redo}>
                ↷
              </button>
              <button type="button" title="전체 비우기" onClick={clearAll}>
                비우기
              </button>
            </span>
          </div>
        </div>

        <div className="drawdlg__canvas">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${doc.width} ${doc.height}`}
            data-tool={tool}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onDoubleClick={onDoubleClick}
          >
            <defs>
              <pattern id="drawgrid" width={GRID} height={GRID} patternUnits="userSpaceOnUse">
                {/* 스냅 간격 보조선 — 주선보다 옅게 */}
                <path
                  d={GRID_MINOR_PATH}
                  fill="none"
                  stroke="var(--border)"
                  strokeWidth="0.5"
                  strokeOpacity="0.45"
                />
                <path
                  d={`M ${GRID} 0 L 0 0 0 ${GRID}`}
                  fill="none"
                  stroke="var(--border)"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width={doc.width} height={doc.height} fill="url(#drawgrid)" pointerEvents="none" />
            {doc.shapes.map((s) => (
              <ShapeView key={s.id} shape={s} />
            ))}
            {bindHint &&
              (() => {
                const target = doc.shapes.find((s) => s.id === bindHint)
                if (!target) return null
                const b = shapeBBox(target)
                return (
                  <rect
                    x={b.x - 4}
                    y={b.y - 4}
                    width={b.w + 8}
                    height={b.h + 8}
                    fill="none"
                    stroke="#d2603a"
                    strokeWidth={1.5}
                    strokeDasharray="5,3"
                    pointerEvents="none"
                  />
                )
              })()}
            {/* 스마트 가이드 안내선 — 이동 중 가장자리·중앙 일치 표시 */}
            {guides.map((gl, i) =>
              gl.axis === 'v' ? (
                <line
                  key={i}
                  x1={gl.pos}
                  y1={gl.start}
                  x2={gl.pos}
                  y2={gl.end}
                  stroke="#d2603a"
                  strokeWidth={1}
                  strokeDasharray="4,3"
                  pointerEvents="none"
                />
              ) : (
                <line
                  key={i}
                  x1={gl.start}
                  y1={gl.pos}
                  x2={gl.end}
                  y2={gl.pos}
                  stroke="#d2603a"
                  strokeWidth={1}
                  strokeDasharray="4,3"
                  pointerEvents="none"
                />
              ),
            )}
            {!editing &&
              selection.map((s) => (
                <SelectionOverlay key={s.id} shape={s} withHandles={selection.length === 1} />
              ))}
            {marquee && (
              <rect
                x={marquee.x}
                y={marquee.y}
                width={marquee.w}
                height={marquee.h}
                fill="rgba(76, 74, 67, 0.08)"
                stroke="#0969da"
                strokeWidth={1}
                strokeDasharray="3,3"
                pointerEvents="none"
              />
            )}
          </svg>
          {editing && editingPos && (
            <textarea
              className="drawdlg__edit"
              style={editingPos}
              value={editing.value}
              placeholder="텍스트"
              rows={Math.max(1, editing.value.split('\n').length)}
              autoFocus
              onChange={(e) => setEditing({ ...editing, value: e.target.value })}
              onBlur={commitEditing}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return
                // Enter 확정 · Shift+Enter 줄바꿈 · Esc 확정
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  commitEditing()
                }
                if (e.key === 'Escape') {
                  e.stopPropagation()
                  commitEditing()
                }
              }}
            />
          )}
        </div>

        <div className="drawdlg__footer">
          <span className="drawdlg__saved">
            {resumed && '임시 저장본에서 이어서 편집 중 — 되돌리면 원본 · '}
            {savedAt
              ? `임시 저장됨 ${new Date(savedAt).toLocaleTimeString('ko-KR', { hour12: false })}`
              : ''}
          </span>
          {fileList.length > 0 && (
            <select
              className="drawdlg__load"
              value=""
              title="게시물의 기존 도형 SVG 불러오기"
              onChange={(e) => {
                const name = e.target.value
                if (name) void loadFile(name)
              }}
            >
              <option value="">불러오기…</option>
              {fileList.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          )}
          <label className="drawdlg__name">
            파일명
            <input
              type="text"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              spellCheck={false}
            />
            .svg
          </label>
          <button type="button" className="btn" onClick={saveDraftNow}>
            임시 저장
          </button>
          <button type="button" className="btn" onClick={onClose}>
            취소
          </button>
          <button type="button" className="btn btn--primary" disabled={busy} onClick={() => void apply()}>
            {busy
              ? '저장 중…'
              : loadedFrom && `${fileName.trim() || 'drawing'}.svg` === loadedFrom
                ? '덮어쓰기'
                : '적용'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** 도형 렌더 — lib/draw/svg.ts의 내보내기와 시각적으로 동일해야 한다 */
function ShapeView({ shape }: { shape: Shape }) {
  const role = roleDef(shape.role)
  const dash = shape.dashed ? `${shape.strokeWidth * 3},${shape.strokeWidth * 2}` : undefined
  const common = {
    'data-id': shape.id,
    stroke: role.stroke,
    strokeWidth: shape.strokeWidth,
    strokeDasharray: dash,
  }
  switch (shape.kind) {
    case 'rect':
      return (
        <g>
          <rect {...common} x={shape.x} y={shape.y} width={shape.w} height={shape.h} rx={6} fill={role.fill} />
          {shape.text && <CenterLabel shape={shape} color={role.label} />}
        </g>
      )
    case 'ellipse':
      return (
        <g>
          <ellipse
            {...common}
            cx={shape.x + shape.w / 2}
            cy={shape.y + shape.h / 2}
            rx={shape.w / 2}
            ry={shape.h / 2}
            fill={role.fill}
          />
          {shape.text && <CenterLabel shape={shape} color={role.label} />}
        </g>
      )
    case 'line': {
      // 화살촉은 export와 동일한 비율로 선 끝에 직접 그린다 (marker 재정의 회피)
      const angle = Math.atan2(shape.y2 - shape.y1, shape.x2 - shape.x1)
      const size = shape.strokeWidth * 8
      const wing = Math.PI / 7
      return (
        <g>
          <line {...common} x1={shape.x1} y1={shape.y1} x2={shape.x2} y2={shape.y2} fill="none" />
          {shape.arrow && (
            <polygon
              data-id={shape.id}
              fill={role.stroke}
              points={[
                `${shape.x2},${shape.y2}`,
                `${shape.x2 - size * Math.cos(angle - wing)},${shape.y2 - size * Math.sin(angle - wing)}`,
                `${shape.x2 - size * Math.cos(angle + wing)},${shape.y2 - size * Math.sin(angle + wing)}`,
              ].join(' ')}
            />
          )}
          {/* 가는 선도 집기 쉽도록 투명 히트 영역 */}
          <line
            data-id={shape.id}
            x1={shape.x1}
            y1={shape.y1}
            x2={shape.x2}
            y2={shape.y2}
            stroke="transparent"
            strokeWidth={12}
            fill="none"
          />
        </g>
      )
    }
    case 'text': {
      // 글리프 사이·줄 사이 빈틈을 클릭해도 잡히도록 bbox 근사 투명 히트 영역
      const b = shapeBBox(shape)
      const baseline = textBaselineY(shape)
      return (
        <g>
          <text
            data-id={shape.id}
            x={shape.x}
            y={baseline}
            fontSize={shape.size}
            fill={role.stroke}
            textAnchor={
              shape.align === 'center' ? 'middle' : shape.align === 'right' ? 'end' : undefined
            }
            {...styleAttrs(shape)}
          >
            {shape.text.split('\n').map((line, i) => (
              <tspan key={i} x={shape.x} y={baseline + i * shape.size * TEXT_LINE_HEIGHT}>
                {line}
              </tspan>
            ))}
          </text>
          <rect data-id={shape.id} x={b.x} y={b.y} width={b.w} height={b.h} fill="transparent" />
        </g>
      )
    }
  }
}

/** 텍스트 스타일 → React SVG props (내보내기 svg.ts의 textAttrs와 시각 동일) */
function styleAttrs(shape: { bold?: boolean; italic?: boolean; mono?: boolean }) {
  return {
    fontWeight: shape.bold ? 700 : undefined,
    fontStyle: shape.italic ? ('italic' as const) : undefined,
    fontFamily: shape.mono ? DRAW_FONT_MONO : undefined,
  }
}

/** 도형 라벨 — 배치는 labelLayout(내보내기 svg.ts와 공유)이 단일 원천 */
function CenterLabel({ shape, color }: { shape: Shape & { kind: 'rect' | 'ellipse' }; color: string }) {
  const lines = (shape.text ?? '').split('\n')
  const { anchor, x, lineYs } = labelLayout(shape, lines)
  return (
    <text
      data-id={shape.id}
      fontSize={shape.textSize ?? 16}
      fill={color}
      textAnchor={anchor}
      dominantBaseline="middle"
      {...styleAttrs(shape)}
    >
      {lines.map((line, i) => (
        <tspan key={i} x={x} y={lineYs[i]}>
          {line}
        </tspan>
      ))}
    </text>
  )
}

/** 선택 표시 — bbox 점선 + (단일 선택 시) 리사이즈/끝점 핸들 */
function SelectionOverlay({ shape, withHandles }: { shape: Shape; withHandles: boolean }) {
  const b = shapeBBox(shape)
  const handles: { key: string; x: number; y: number }[] = !withHandles
    ? []
    : shape.kind === 'line'
      ? [
          { key: 'p1', x: shape.x1, y: shape.y1 },
          { key: 'p2', x: shape.x2, y: shape.y2 },
        ]
      : shape.kind === 'text'
        ? []
        : [
            { key: 'nw', x: b.x, y: b.y },
            { key: 'ne', x: b.x + b.w, y: b.y },
            { key: 'sw', x: b.x, y: b.y + b.h },
            { key: 'se', x: b.x + b.w, y: b.y + b.h },
          ]
  return (
    <g className="drawdlg__selection">
      <rect
        x={b.x - 3}
        y={b.y - 3}
        width={b.w + 6}
        height={b.h + 6}
        fill="none"
        stroke="#0969da"
        strokeWidth={1}
        strokeDasharray="4,3"
      />
      {handles.map((h) => (
        <rect
          key={h.key}
          data-handle={h.key}
          x={h.x - HANDLE / 2}
          y={h.y - HANDLE / 2}
          width={HANDLE}
          height={HANDLE}
          fill="#ffffff"
          stroke="#0969da"
          strokeWidth={1.5}
        />
      ))}
    </g>
  )
}

export default DrawComposer
