import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  ApiError,
  askSceneAgent,
  buildScenes,
  getSceneFile,
  listScenes,
  previewScene,
  rebuildPosts,
  type SceneFile,
  type ScenePreview,
  type SceneProblem,
  type SceneTag,
} from '../../lib/editorApi'
import { flagsOf, SCENE_FLAGS } from '../../lib/sceneFlags'
import { scenesIn } from '../../lib/sceneScript'
import AgentChat, { type AgentChatLabels } from './AgentChat'
import { paintCode } from './rich/codeBlock'
import { backspaceEdit, enterEdit, shiftLines, tabEdit, typeEdit, type CodeEdit } from './rich/codeIndent'
import { sceneElement, type PlacedScene, type SceneUse } from './rich/tokuriNode'
import { useBackdropClose } from './useBackdropClose'

/**
 * 애니메이션(Tokuri 장면) 작성 창 — |스크립트와 장면 목록|스크립트 편집|미리보기와 검사 결과|(AI 채팅)|.
 *
 * 목록에는 지금 글이 쓰는 스크립트만 보인다. 이전에 쓴 것은 '이전 스크립트 찾기'를 눌러 '글 제목/스크립트' 목록에서 연다.
 * 고친 스크립트는 저장하지 않은 채 서버(scripts/scene-editor.mjs)의 임시 폴더에서 실행해 미리 보여 준다.
 * '빌드하고 적용'을 누르면 검사를 통과했을 때만 content/scenes에 저장하고, 만든 그림과 재생 데이터를 글의 장면에 넣는다.
 * 한 스크립트를 여러 글이 쓸 수 있으므로, 적용한 뒤 그림이 옛것이 된 다른 글을 찾아 다시 만들지 묻는다.
 *
 * 스크립트와 재생 데이터는 자식 컴포넌트의 prop으로 넘기지 않는다(AgentChat의 getSource 주석 참조).
 */

/** 재생기(public/tokuri/player.js)가 등록하는 요소 */
interface ScenePlayer extends HTMLElement {
  currentTime?: number
  readonly playing?: boolean
  play?: () => void
}

interface OpenFile {
  file: string
  /** 파일의 판 — 새 스크립트는 null */
  version: string | null
  saved: string
}

const NEW_USE: SceneUse = { name: '', background: null, ...flagsOf() }
const FILE_RE = /^(?:[\w-]+\/)*[\w-]+$/
const PREVIEW_DELAY = 600
const CHAT_OPEN_KEY = 'nephthys-scene-chat-open'

const CHAT_LABELS: AgentChatLabels = {
  sourceObject: '스크립트를',
  error: '오류',
  detail: '바뀐 줄 보기',
  intro:
    '바꾸고 싶은 점을 말로 설명하면 스크립트를 고쳐 미리보기에 적용합니다. 실행 오류는 스스로 고치지만 그림을 볼 수는 없으므로, 겹치거나 어색한 곳은 알려 주세요.',
  placeholder: '예: 화살표가 나타나는 속도를 절반으로 늦춰줘',
  examples: [
    '지금 장면을 조금 더 천천히 재생되게 해줘',
    '마지막 화면을 2초 더 보여주고, 결과에 테두리를 그려줘',
    '검사 결과에 나온 경고를 고쳐줘',
  ],
}

const template = (name: string) => `import { BLUE, Circle, Create, FadeIn, scene, Text, UP } from 'tokuri'

export const ${name} = scene({ description: '제목과 파란 원이 나타난다' }, (s) => {
  const title = Text('제목', { fontSize: 56 }).toEdge(UP)
  const circle = Circle({ radius: 1.5, color: BLUE, fillOpacity: 0.5 })
  s.play(FadeIn(title), Create(circle))
  s.wait(1)
})
`

/** 파일 이름 → 장면 이름. 숫자로 시작할 수 없고, 이미 있는 이름과 겹치지 않게 한다 */
function sceneNameFor(file: string, used: Set<string>): string {
  const base = file
    .split('/')
    .at(-1)!
    .split(/[-_]+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('')
    .replace(/^(?=\d|$)/, 'Scene')
  let name = base
  for (let n = 2; used.has(name); n += 1) name = `${base}${n}`
  return name
}

function storedChatOpen(): boolean {
  try {
    return localStorage.getItem(CHAT_OPEN_KEY) === '1'
  } catch {
    return false
  }
}

/** 문제가 난 자리 — 공용 함수에서 났으면 장면에서 부른 줄을 먼저 가리킨다 */
function placeOf(problem: SceneProblem, file: string): { line: number | null; text: string } {
  const full = `content/scenes/${file}`
  const at = problem.caller?.file === full ? problem.caller : problem
  if (!at.file) return { line: null, text: '' }
  const text = `${at.file.replace('content/scenes/', '')}${at.line ? `:${at.line}` : ''}`
  return { line: at.file === full ? (at.line ?? null) : null, text }
}

const SEVERITY = { error: '오류', warning: '경고', info: '안내' } as const

/** 실행 결과 문제를 AI에게 함께 보낼 글로 */
const problemText = (problems: SceneProblem[], file: string) =>
  problems
    .filter((p) => p.severity !== 'info')
    .slice(0, 20)
    .map((p) => `${SEVERITY[p.severity]} ${placeOf(p, file).text} ${p.message}${p.hint ? ` (${p.hint})` : ''}`)
    .join('\n')

interface SceneComposerProps {
  /** 고칠 장면과 그 자리 — null이면 새로 넣는다 */
  initial: PlacedScene | null
  /** 열려 있는 글의 주소. 저장하지 않은 새 글은 null */
  postSlug: string | null
  /** 지금 글에 있는 장면들 — 목록에 보여 주고, 같은 스크립트가 바뀌면 함께 다시 만든다 */
  postScenes: () => PlacedScene[]
  /** 만든 장면을 pos의 장면과 바꾼다(null이면 커서 자리에 넣는다). built의 첫 항목이 use의 그림이다 */
  onApply: (pos: number | null, use: SceneUse, built: { tag: SceneTag; html: string }[]) => void
  onClose: () => void
}

function SceneComposer({ initial, postSlug, postScenes, onApply, onClose }: SceneComposerProps) {
  const [files, setFiles] = useState<SceneFile[] | null>(null)
  const [open, setOpen] = useState<OpenFile | null>(null)
  const [code, setCode] = useState('')
  const [use, setUse] = useState<SceneUse>(initial?.use ?? NEW_USE)
  // 창이 열려 있는 동안 글은 바뀌지 않는다
  const [placed] = useState(postScenes)
  /** 바꿀 장면의 자리 */
  const [pos, setPos] = useState<number | null>(initial?.pos ?? null)
  /** 왼쪽 목록 — 지금 글의 스크립트, 또는 이전에 쓴 스크립트 찾기 */
  const [finding, setFinding] = useState(false)
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)
  /** 마지막 실행 — 무엇을 실행한 결과인지 함께 둔다 */
  const [ran, setRan] = useState<{ key: string; code: string; result: ScenePreview } | null>(null)
  /** 마지막으로 성공한 그림 — 오류가 난 동안에도 남겨 둔다 */
  const [shown, setShown] = useState<{ name: string; html: string; duration: number | null } | null>(null)
  const [building, setBuilding] = useState(false)
  /** 적용을 마친 뒤 — 그림이 옛것이 된 다른 글 */
  const [after, setAfter] = useState<{ posts: { slug: string; title: string }[]; error?: string; busy?: boolean } | null>(null)
  const [chatOpen, setChatOpen] = useState(storedChatOpen)
  // 처음 펼칠 때 마운트(그때 연결 확인)하고, 접어도 대화와 진행 중인 요청은 유지한다
  const [chatMounted, setChatMounted] = useState(chatOpen)

  const codeRef = useRef<HTMLTextAreaElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const paintRef = useRef<HTMLPreElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  /** 연 뒤에 옮겨 갈 줄 */
  const pendingLine = useRef<number | null>(null)

  const file = open?.file ?? null
  const dirty = open !== null && code !== open.saved
  const live = useMemo(() => scenesIn(code), [code])
  const lineCount = useMemo(() => code.split('\n').length, [code])
  const gutter = useMemo(() => Array.from({ length: lineCount }, (_, i) => i + 1).join('\n'), [lineCount])
  const getSource = useCallback(() => code, [code])

  const runKey = `${file}|${use.name}|${use.background ?? ''}`
  const fresh = ran !== null && ran.key === runKey && ran.code === code
  const problems = ran !== null && ran.key === runKey ? ran.result.diagnostics : []
  const failed = fresh && !ran.result.ok

  const refreshFiles = async () => {
    const { files: list } = await listScenes()
    setFiles(list)
    return list
  }

  /**
   * 장면을 고른다. 고치는 중에 글의 다른 장면을 고르면 그 장면을 고치는 것으로 바꾸고,
   * 글에 없는 장면을 고르면 처음에 연 장면을 그것으로 바꾼다.
   */
  const chooseScene = (name: string) => {
    const other = initial && name !== initial.use.name ? placed.find((p) => p.use.name === name) : null
    if (other) setUse(other.use)
    else if (initial && name === initial.use.name) setUse(initial.use)
    else setUse((prev) => ({ ...prev, name }))
    setPos((other ?? initial)?.pos ?? null)
  }

  const load = async (target: string, scene?: string) => {
    try {
      const { code: text, version } = await getSceneFile(target)
      pendingLine.current = scenesIn(text).find((s) => s.name === scene)?.line ?? 1
      setOpen({ file: target, version, saved: text })
      setCode(text)
      setMessage(null)
      setFinding(false)
      if (scene) chooseScene(scene)
    } catch (err) {
      setMessage({ text: (err as Error).message, error: true })
    }
  }

  // 처음 한 번 — 고칠 장면이 있으면 그 스크립트를 연다
  const startRef = useRef(async () => {
    try {
      const list = await refreshFiles()
      if (!initial) return
      const owner = list.find((f) => f.scenes.some((s) => s.name === initial.use.name))
      if (owner) await load(owner.file, initial.use.name)
      else setMessage({ text: `"${initial.use.name}" 장면의 스크립트를 찾을 수 없습니다.`, error: true })
    } catch (err) {
      setMessage({ text: (err as Error).message, error: true })
    }
  })
  useEffect(() => {
    void startRef.current()
  }, [])

  // 입력이 멈추면 저장하지 않은 스크립트를 실행해 본다. 그사이 또 고치면 앞의 실행은 중단한다
  useEffect(() => {
    if (!file || !code.trim()) return
    const abort = new AbortController()
    const timer = window.setTimeout(() => {
      const tag = use.name ? { name: use.name, background: use.background } : null
      previewScene({ file, code, tag }, abort.signal)
        .catch((err: Error): ScenePreview => ({
          ok: false,
          html: null,
          duration: null,
          diagnostics: [{ code: 'request', severity: 'error', message: err.message }],
        }))
        .then((result) => {
          if (abort.signal.aborted) return
          setRan({ key: runKey, code, result })
          if (result.ok && result.html) setShown({ name: use.name, html: result.html, duration: result.duration })
        })
    }, PREVIEW_DELAY)
    return () => {
      window.clearTimeout(timer)
      abort.abort()
    }
  }, [file, code, use.name, use.background, runKey])

  // 구문 색 — 편집 칸의 글자는 투명하고, 같은 자리에 겹친 이 글자가 보인다. 입력과 어긋나 보이지 않게 그리기 전에 바꾼다
  useLayoutEffect(() => {
    if (paintRef.current) paintCode(paintRef.current, code, 'typescript')
  }, [code, file])

  // 미리보기 — 같은 장면을 고친 것이면 보던 시각부터 이어서 보여 준다
  useEffect(() => {
    const stage = stageRef.current
    if (!stage || !shown) return
    const old = stage.firstElementChild as ScenePlayer | null
    const next: ScenePlayer = sceneElement({ ...NEW_USE, name: shown.name, controls: true, loop: use.loop }, shown.html)
    const at = old?.getAttribute('name') === shown.name ? (old.currentTime ?? 0) : 0
    const playing = old?.playing
    stage.replaceChildren(next)
    if (at > 0) {
      next.currentTime = at
      if (playing) next.play?.()
    }
  }, [shown, use.loop])

  const goToLine = (line: number) => {
    const el = codeRef.current
    const box = scrollRef.current
    if (!el || !box) return
    const lines = el.value.split('\n')
    const start = lines.slice(0, line - 1).reduce((sum, l) => sum + l.length + 1, 0)
    el.focus({ preventScroll: true })
    el.setSelectionRange(start, start + (lines[line - 1]?.length ?? 0))
    box.scrollTop = Math.max(0, line - 4) * parseFloat(getComputedStyle(el).lineHeight)
    box.scrollLeft = 0
  }
  const goToLineRef = useRef(goToLine)
  useEffect(() => {
    if (pendingLine.current === null || !open) return
    goToLineRef.current(pendingLine.current)
    pendingLine.current = null
  }, [open])

  // 저장하지 않은 스크립트가 있으면 페이지 이탈 경고
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const confirmDiscard = () => !dirty || window.confirm('빌드하지 않은 스크립트 변경이 있습니다. 계속하면 사라집니다.')
  const close = () => {
    if (!building && confirmDiscard()) onClose()
  }
  const backdrop = useBackdropClose(close)

  const pickScene = (target: string, scene?: string) => {
    if (target !== file) {
      if (confirmDiscard()) void load(target, scene)
      return
    }
    setFinding(false)
    if (!scene) return
    chooseScene(scene)
    const line = live.find((s) => s.name === scene)?.line
    if (line) goToLine(line)
  }

  const createFile = () => {
    if (!files || !confirmDiscard()) return
    const answer = window.prompt('새 스크립트 파일 이름 (영문, 숫자, -, _)')?.trim().replace(/\.ts$/, '')
    if (!answer) return
    const target = `${answer}.ts`
    if (!FILE_RE.test(answer)) setMessage({ text: '파일 이름에는 영문, 숫자, -, _만 쓸 수 있습니다.', error: true })
    else if (files.some((f) => f.file.toLowerCase() === target.toLowerCase()))
      setMessage({ text: `같은 이름의 스크립트가 이미 있습니다: ${target}`, error: true })
    else {
      const name = sceneNameFor(answer, new Set(files.flatMap((f) => f.scenes.map((s) => s.name))))
      setOpen({ file: target, version: null, saved: '' })
      setCode(template(name))
      setFinding(false)
      chooseScene(name)
      setMessage(null)
    }
  }

  /** 채팅이 스크립트를 바꾼다. 고른 장면이 없어졌으면 첫 장면을 고른다 */
  const replaceCode = (next: string) => {
    const names = scenesIn(next).map((s) => s.name)
    const lost = live.some((s) => s.name === use.name) || !use.name
    setCode(next)
    if (lost && names.length > 0 && !names.includes(use.name)) chooseScene(names[0])
  }

  const build = async (force = false): Promise<void> => {
    if (!open || !use.name || building) return
    const target: SceneTag = { name: use.name, background: use.background }
    // 같은 그림은 한 번만 만든다
    const keyOf = (t: SceneTag) => `${t.name}|${t.background}`
    const others = new Map(placed.map((p) => [keyOf(p.use), { name: p.use.name, background: p.use.background }]))
    others.delete(keyOf(target))
    const tags: SceneTag[] = [target, ...others.values()]
    setBuilding(true)
    setMessage({ text: '빌드하는 중…' })
    try {
      const result = await buildScenes({ file: open.file, code, baseVersion: open.version, force, tags })
      if (!result.ok) {
        setRan({ key: runKey, code, result: { ok: false, html: null, duration: null, diagnostics: result.diagnostics } })
        setMessage({ text: '오류가 있어 빌드하지 않았습니다. 아무것도 저장하지 않았습니다.', error: true })
        return
      }
      onApply(pos, use, tags.flatMap((tag, i) => (result.built[i] ? [{ tag, html: result.built[i] }] : [])))
      const changed = code !== open.saved
      setOpen({ ...open, version: result.version, saved: code })
      if (!changed) return onClose()
      setMessage({ text: '글에 적용했습니다. 이 스크립트를 쓰는 다른 글을 확인하는 중…' })
      const stale = await rebuildPosts({ exclude: postSlug, write: false }).catch((err: Error) => err)
      const error =
        stale instanceof Error ? stale.message : stale.ok ? undefined : stale.diagnostics.find((d) => d.severity === 'error')?.message
      const posts = stale instanceof Error ? [] : stale.posts
      if (posts.length === 0 && !error) onClose()
      else setAfter({ posts, error })
    } catch (err) {
      const conflict = err instanceof ApiError ? err.conflict : undefined
      if (conflict && window.confirm(`${(err as Error).message}\n\n지금 편집한 내용으로 덮어쓸까요?`)) {
        return await build(true)
      }
      setMessage({ text: conflict ? '빌드를 취소했습니다. 파일은 그대로입니다.' : (err as Error).message, error: !conflict })
    } finally {
      setBuilding(false)
    }
  }

  const rebuildOthers = async () => {
    if (!after) return
    setAfter({ ...after, busy: true })
    try {
      const result = await rebuildPosts({ exclude: postSlug, write: true })
      if (result.ok) onClose()
      else setAfter({ posts: after.posts, error: result.diagnostics.find((d) => d.severity === 'error')?.message })
    } catch (err) {
      setAfter({ posts: after.posts, error: (err as Error).message })
    }
  }

  const toggleChat = () => {
    const next = !chatOpen
    setChatOpen(next)
    if (next) setChatMounted(true)
    try {
      localStorage.setItem(CHAT_OPEN_KEY, next ? '1' : '0')
    } catch {
      /* 저장소를 쓸 수 없으면 이번 창에서만 기억한다 */
    }
  }

  // 들여쓰기는 코드 블록과 같은 규칙을 쓴다. execCommand로 넣어야 브라우저의 실행 취소가 유지된다
  const onCodeKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229 || e.metaKey || e.ctrlKey || e.altKey) return
    const el = e.currentTarget
    const { value, selectionStart: from, selectionEnd: to } = el
    const replace = (edit: CodeEdit) => {
      e.preventDefault()
      el.setSelectionRange(edit.from, edit.to)
      document.execCommand(edit.insert ? 'insertText' : 'delete', false, edit.insert)
      el.setSelectionRange(edit.caret, edit.caret)
    }
    if (e.key === 'Tab') {
      if (from === to && !e.shiftKey) return replace(tabEdit(value, from, 'typescript'))
      e.preventDefault()
      const edits = shiftLines(value, from, to, 'typescript', e.shiftKey ? 'out' : 'in')
      if (edits.length === 0) return
      const start = value.lastIndexOf('\n', from - 1) + 1
      const end = Math.max(to, edits[edits.length - 1].to)
      let text = value.slice(start, end)
      for (const edit of [...edits].reverse())
        text = text.slice(0, edit.from - start) + edit.insert + text.slice(edit.to - start)
      el.setSelectionRange(start, end)
      document.execCommand(text ? 'insertText' : 'delete', false, text)
      if (from === to) el.setSelectionRange(start + text.length, start + text.length)
      else el.setSelectionRange(start, start + text.length)
    } else if (e.key === 'Enter' && !e.shiftKey) replace(enterEdit(value, from, to, 'typescript'))
    else {
      const edit =
        e.key === 'Backspace' && from === to
          ? backspaceEdit(value, from, 'typescript')
          : e.key.length === 1
            ? typeEdit(value, from, to, e.key, 'typescript')
            : null
      if (edit) replace(edit)
    }
  }

  const inPost = new Set(placed.map((p) => p.use.name))
  // 저장하지 않은 새 스크립트도 보이고, 열린 스크립트의 장면은 편집 중인 내용을 따른다
  const all: SceneFile[] = (files ?? []).map((f) => (f.file === file ? { ...f, scenes: live.map((s) => ({ ...s, description: '' })) } : f))
  if (file && files && !files.some((f) => f.file === file)) {
    all.unshift({ file, scenes: live.map((s) => ({ ...s, description: '' })), posts: [] })
  }
  const current = all.filter((f) => f.file === file || f.scenes.some((s) => inPost.has(s.name)))
  const exists = all.some((f) => f.scenes.some((s) => s.name === use.name))

  // 이전에 쓴 스크립트 — 여러 글이 쓰면 글마다 한 줄. 최근 글, 글 없음, 공용 코드 순서
  const q = query.trim().toLowerCase()
  const order = new Map((files ?? []).flatMap((f) => f.posts).map((p, i) => [p.slug, i]))
  const earlier = (finding ? (files ?? []) : [])
    .flatMap((f) => {
      const shared = f.scenes.length === 0
      const posts = f.posts.filter((p) => p.slug !== postSlug)
      const rows = posts.map((p) => ({ f, group: p.title, rank: order.get(p.slug) ?? 0 }))
      if (shared) rows.push({ f, group: '공용 코드', rank: Infinity })
      else if (f.posts.length === 0) rows.push({ f, group: '글 없음', rank: order.size })
      return rows
    })
    .map((row) => {
      const label = `${row.group}/${row.f.file.replace(/^lib\//, '')}`
      const scenes = q ? row.f.scenes.filter((s) => `${s.name} ${s.description}`.toLowerCase().includes(q)) : []
      return { ...row, label, scenes, hit: label.toLowerCase().includes(q) || scenes.length > 0 }
    })
    .filter((row) => row.hit)
    .sort((a, b) => a.rank - b.rank)
  const sceneButtons = (target: string, scenes: SceneFile['scenes']) =>
    scenes.length > 0 && (
      <ul className="scenedlg__scenes">
        {scenes.map((s) => (
          <li key={s.name}>
            <button
              type="button"
              title={s.description || undefined}
              aria-pressed={target === file && s.name === use.name}
              onClick={() => pickScene(target, s.name)}
            >
              {s.name}
            </button>
          </li>
        ))}
      </ul>
    )
  const state = !file
    ? ''
    : !fresh
      ? '실행하는 중…'
      : failed
        ? shown
          ? '오류가 있어 이전 그림을 보여 줍니다'
          : '오류가 있어 그리지 못했습니다'
        : ran.result.duration !== null
          ? `${ran.result.duration}초`
          : use.name
            ? '정지 그림'
            : '검사 통과'

  return createPortal(
    <div className="graphdlg-backdrop" {...backdrop}>
      <div
        className={chatOpen ? 'graphdlg scenedlg scenedlg--chat' : 'graphdlg scenedlg'}
        role="dialog"
        aria-label={initial ? '애니메이션 편집' : '애니메이션 삽입'}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          // 창 뒤의 글이 저장되지 않게 한다
          if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 's') return
          e.preventDefault()
          e.stopPropagation()
          setMessage({ text: "스크립트는 '빌드하고 적용'을 누르면 저장됩니다." })
        }}
      >
        <div className="graphdlg__title">
          {initial ? '애니메이션 편집' : '애니메이션 삽입'}
          <div className="graphdlg__title-actions">
            <button
              type="button"
              className={chatOpen ? 'btn graphdlg__toggle graphdlg__toggle--on' : 'btn graphdlg__toggle'}
              aria-expanded={chatOpen}
              onClick={toggleChat}
            >
              AI 채팅
            </button>
            <button type="button" className="graphdlg__close" onClick={close} aria-label="닫기">
              ✕
            </button>
          </div>
        </div>

        <div className="graphdlg__cols">
          <section className="graphdlg__col scenedlg__list" inert={building}>
            <h4>{finding ? '이전 스크립트' : '이 글의 스크립트'}</h4>
            {finding ? (
              <>
                <button type="button" className="btn scenedlg__new" onClick={() => setFinding(false)}>
                  ← 이 글의 스크립트
                </button>
                <input
                  className="scenedlg__search"
                  type="search"
                  value={query}
                  placeholder="글 제목, 장면으로 찾기"
                  aria-label="이전 스크립트 찾기"
                  onChange={(e) => setQuery(e.target.value)}
                />
                {earlier.map(({ f, group, label, scenes }) => (
                  <div key={`${group}|${f.file}`}>
                    <button
                      type="button"
                      className="graphdlg__item scenedlg__path"
                      title={label}
                      onClick={() => pickScene(f.file, f.file === file ? undefined : (scenes[0] ?? f.scenes[0])?.name)}
                    >
                      <span>{group}/</span>
                      <strong>{f.file.replace(/^lib\//, '')}</strong>
                    </button>
                    {sceneButtons(f.file, scenes)}
                  </div>
                ))}
                {files && earlier.length === 0 && (
                  <p className="scenedlg__none">{q ? '찾는 스크립트가 없습니다.' : '이전에 쓴 스크립트가 없습니다.'}</p>
                )}
              </>
            ) : (
              <>
                <button type="button" className="btn scenedlg__new" disabled={!files} onClick={createFile}>
                  + 새 스크립트
                </button>
                <button type="button" className="btn scenedlg__new" disabled={!files} onClick={() => setFinding(true)}>
                  이전 스크립트 찾기
                </button>
                {current.map((f) => (
                  <div key={f.file}>
                    <button
                      type="button"
                      className={f.file === file ? 'graphdlg__item graphdlg__item--on' : 'graphdlg__item'}
                      onClick={() =>
                        pickScene(f.file, f.file === file ? undefined : f.scenes.find((s) => inPost.has(s.name))?.name)
                      }
                    >
                      <strong>
                        {f.file}
                        {f.file === file && dirty && ' *'}
                      </strong>
                      <span>{f.scenes.length > 0 ? `장면 ${f.scenes.length}개` : '공용 코드'}</span>
                    </button>
                    {f.file === file && sceneButtons(f.file, f.scenes)}
                  </div>
                ))}
                {files && current.length === 0 && (
                  <p className="scenedlg__none">이 글에는 애니메이션이 없습니다. 새로 만들거나 이전 스크립트를 찾아보세요.</p>
                )}
              </>
            )}
          </section>

          <section className="graphdlg__col graphdlg__col--dsl scenedlg__code">
            <h4>{file ? `content/scenes/${file}` : '스크립트 편집'}</h4>
            {file ? (
              <div className="scenedlg__editor" ref={scrollRef}>
                <pre className="scenedlg__lines" aria-hidden="true">
                  {gutter}
                </pre>
                <div className="scenedlg__text">
                  <pre ref={paintRef} aria-hidden="true" />
                  <textarea
                    ref={codeRef}
                    value={code}
                    wrap="off"
                    spellCheck={false}
                    readOnly={building}
                    aria-label="장면 스크립트"
                    onChange={(e) => {
                      setCode(e.target.value)
                      if (!building) setMessage(null)
                    }}
                    onKeyDown={onCodeKey}
                  />
                </div>
              </div>
            ) : (
              <p className="graphdlg__live-empty">
                {initial && !message ? '스크립트를 여는 중…' : '왼쪽에서 장면을 고르거나 새 스크립트를 만드세요.'}
              </p>
            )}
          </section>

          <section className="graphdlg__col graphdlg__col--dsl scenedlg__side">
            <h4>
              미리보기{use.name && ` · ${use.name}`} <span role="status">{state}</span>
            </h4>
            {shown ? (
              <div className={fresh && !failed ? 'scenedlg__stage' : 'scenedlg__stage scenedlg__stage--old'} ref={stageRef} />
            ) : (
              <p className="graphdlg__live-empty">스크립트를 실행하면 여기에 그림이 나옵니다.</p>
            )}
            <div className="scenedlg__flags" role="group" aria-label="글에서 재생하는 방법">
              {SCENE_FLAGS.map(({ key, label, on, off }) => (
                <fieldset key={key}>
                  <legend>{label}</legend>
                  {[true, false].map((value) => (
                    <label key={String(value)}>
                      <input
                        type="radio"
                        name={`scene-${key}`}
                        checked={use[key] === value}
                        onChange={() => setUse({ ...use, [key]: value })}
                      />
                      {value ? on : off}
                    </label>
                  ))}
                </fieldset>
              ))}
            </div>
            {problems.length > 0 && file && (
              <ul className="scenedlg__problems">
                {problems.map((p, i) => {
                  const { line, text } = placeOf(p, file)
                  return (
                    <li key={i} className={`scenedlg__problem scenedlg__problem--${p.severity}`}>
                      <b>{SEVERITY[p.severity]}</b>{' '}
                      {line ? (
                        <button type="button" onClick={() => goToLine(line)}>
                          {text}
                        </button>
                      ) : (
                        text
                      )}
                      <p>{p.message}</p>
                      {p.hint && <p className="scenedlg__hint">{p.hint}</p>}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {chatMounted &&
            (file ? (
              <AgentChat
                key={file}
                hidden={!chatOpen}
                labels={CHAT_LABELS}
                getSource={getSource}
                onSource={replaceCode}
                ask={(request, onPhase, signal) =>
                  askSceneAgent(
                    { ...request, file, name: use.name, problems: fresh ? problemText(problems, file) : '' },
                    onPhase,
                    signal,
                  )
                }
              />
            ) : (
              <section className="graphdlg__chat" hidden={!chatOpen} aria-label="AI 채팅">
                <p className="scenedlg__none">스크립트를 열면 채팅으로 고칠 수 있습니다.</p>
              </section>
            ))}
        </div>

        <div className="graphdlg__footer scenedlg__footer">
          <span role="status" className={message?.error ? 'scenedlg__message scenedlg__message--bad' : 'scenedlg__message'}>
            {message?.text ??
              (file && use.name && !exists
                ? `"${use.name}" 장면이 스크립트에 없습니다. 왼쪽에서 장면을 고르세요.`
                : initial && pos === initial.pos && use.name !== initial.use.name
                  ? `글의 "${initial.use.name}" 자리를 "${use.name}"(으)로 바꿉니다.`
                  : '')}
          </span>
          <button type="button" className="btn" disabled={building} onClick={close}>
            닫기
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={!file || !exists || building || failed}
            onClick={() => void build()}
          >
            {initial ? '빌드하고 적용' : '빌드하고 삽입'}
          </button>
        </div>

        {after && (
          <div className="graphdlg__alert-backdrop">
            <div className="graphdlg__alert scenedlg__after" role="alertdialog" aria-label="다른 글 확인">
              <p>글에 적용했습니다. 글을 저장해야 파일에 남습니다.</p>
              {after.posts.length > 0 && (
                <>
                  <p>아래 글의 그림은 이전 스크립트로 만든 것입니다.</p>
                  <ul>
                    {after.posts.map((p) => (
                      <li key={p.slug}>{p.title}</li>
                    ))}
                  </ul>
                </>
              )}
              {after.error && <p className="scenedlg__message--bad">다른 글을 확인하지 못했습니다: {after.error}</p>}
              <div className="scenedlg__after-actions">
                <button type="button" className="btn" disabled={after.busy} onClick={onClose}>
                  {after.posts.length > 0 ? '그대로 두기' : '닫기'}
                </button>
                {after.posts.length > 0 && (
                  <button type="button" className="btn btn--primary" disabled={after.busy} onClick={() => void rebuildOthers()}>
                    {after.busy ? '다시 만드는 중…' : '모두 다시 만들기'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

export default SceneComposer
