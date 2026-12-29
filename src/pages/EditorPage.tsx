import { useCallback, useEffect, useRef, useState } from 'react'
import BookCover from '../components/post/BookCover'
import { ConflictDialog, RecoverDialog } from '../components/editor/BackupDialogs'
import CategoryManager from '../components/editor/CategoryManager'
import DeployDialog from '../components/editor/DeployDialog'
import DrawComposer, { type DrawingApi } from '../components/editor/DrawComposer'
import GraphGuide from '../components/editor/GraphGuide'
import ProfileManager from '../components/editor/ProfileManager'
import RichEditor, { type RichEditorHandle } from '../components/editor/rich/RichEditor'
import TagInput from '../components/editor/TagInput'
import TagManager from '../components/editor/TagManager'
import { BOOK_CATEGORY } from '../lib/book'
import {
  ApiError,
  deletePost,
  deploy,
  fetchDeployPreview,
  getPost,
  listCategories,
  listImages,
  listPosts,
  savePost,
  uploadImage,
  type CategoryInfo,
  type DeployPreview,
  type EditorPost,
  type EditorPostMeta,
  type LoadedPost,
} from '../lib/editorApi'
import {
  deleteBackup,
  getBackup,
  listBackups,
  postBackupKey,
  putBackup,
  type EditorBackup,
} from '../lib/editorBackup'
import { formatPostHtml } from '../lib/postHtml'
import { invalidatePostIndex, paths } from '../lib/posts'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import '../theme/editor.css'
import '../theme/composers.css'

// 로컬 dev 전용 페이지 — App.tsx가 DEV일 때만 라우트를 등록하므로 프로덕션에서는 로드되지 않는다

function today(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** 본문 편집 방식 — visual: 블로그 WYSIWYG, html: HTML 소스 직접 편집 */
type EditMode = 'visual' | 'html'
type EditorTab = 'posts' | 'categories' | 'profile' | 'guide'

/** 주소(slug) 규칙 — 서버(scripts/editor-plugin.mjs SLUG_RE)와 같은 패턴 */
const SLUG_RE = /^[A-Za-z0-9가-힣][A-Za-z0-9가-힣._-]*$/

interface StatusMessage {
  text: string
  error?: boolean
}

/** 임시 저장 간격 — 입력이 멈추고 1초 뒤, 계속 입력하는 동안에는 5초마다 */
const BACKUP_IDLE_MS = 1000
const BACKUP_MAX_MS = 5000

const newBackupKey = () => `new:${Date.now()}`

const isBlank = (post: EditorPost) => !post.title.trim() && !post.content.replaceAll('<p></p>', '').trim()

/** 편집할 수 있는 값이 모두 같은지 */
function samePost(a: EditorPost, b: EditorPost): boolean {
  const pick = (p: EditorPost) =>
    JSON.stringify([p.title, p.date, p.category, p.tags, p.summary, p.draft, p.book ?? null, formatPostHtml(p.content)])
  return pick(a) === pick(b)
}

/** 저장하는 동안 새로 고친 값은 지키고, 나머지는 저장된 값으로 맞춘다 */
function keepEdits(sent: EditorPost, now: EditorPost, saved: EditorPost): EditorPost {
  const edited = Object.entries(now).filter(([key, value]) => value !== sent[key as keyof EditorPost])
  return { ...saved, ...Object.fromEntries(edited) }
}

function EditorPage() {
  useDocumentTitle('에디터')
  const [tab, setTab] = useState<EditorTab>('posts')
  const [posts, setPosts] = useState<EditorPostMeta[]>([])
  const [filter, setFilter] = useState('')
  const [allCategories, setAllCategories] = useState<CategoryInfo[]>([])
  const [form, setForm] = useState<EditorPost | null>(null)
  // 서버에 저장된 주소(slug) — null이면 아직 저장 전인 새 글. 주소 입력란(form.slug)과 다르면
  // 다음 저장 때 주소 변경(파일·이미지 디렉터리 이동 + 다른 글의 내부 링크 갱신)이 함께 일어난다.
  const [savedSlug, setSavedSlug] = useState<string | null>(null)
  const isNew = savedSlug === null
  // 연 파일의 판 — 저장할 때 서버가 그사이 파일이 바뀌었는지 확인한다. 새 글은 null
  const [version, setVersion] = useState<string | null>(null)
  const [newKey, setNewKey] = useState('')
  const backupKey = savedSlug === null ? newKey : postBackupKey(savedSlug)
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<StatusMessage | null>(null)
  const [mode, setMode] = useState<EditMode>('visual')
  // 에디터에 넘기는 처음 본문 — 에디터를 새로 띄울 때만 바꾼다. 입력할 때마다 바뀌는 form.content를 넘기면
  // 개발용 React가 바뀐 prop을 성능 기록에 통째로 쌓아, 큰 글에서는 브라우저가 탭을 강제로 새로고침한다.
  const [seed, setSeed] = useState({ gen: 0, content: '' })
  const [deployInfo, setDeployInfo] = useState<{ preview: DeployPreview; message: string } | null>(null)
  // 도형 모달 — initialFile이 있으면 해당 svg를 열어 편집(본문 이미지의 '도형 편집' 진입)
  const [draw, setDraw] = useState<{ initialFile: string | null } | null>(null)
  const [backups, setBackups] = useState<EditorBackup[]>([])
  const [backupState, setBackupState] = useState<{ at: number } | 'failed' | null>(null)
  const [recovery, setRecovery] = useState<{ backup: EditorBackup; post: LoadedPost | null } | null>(null)
  const [conflict, setConflict] = useState<{
    kind: 'changed' | 'missing'
    overrides?: Partial<EditorPost>
  } | null>(null)
  // 주소 변경은 서버가 본문도 고치므로 끝날 때까지 편집을 막는다
  const [renaming, setRenaming] = useState(false)
  // 애니메이션을 생성하는 동안 에디터를 다시 띄우면 생성이 중단된다
  const [generating, setGenerating] = useState(false)
  const richRef = useRef<RichEditorHandle>(null)
  // 저장처럼 기다리는 작업이 끝났을 때 최신 값과 비교하기 위한 사본 — 바꿀 때는 applyForm·markDirty만 쓴다
  const formRef = useRef<EditorPost | null>(null)
  const dirtyRef = useRef(false)
  const savingRef = useRef(false)
  /** 글을 새로 열 때마다 증가 — 저장하는 동안 다른 글로 옮겼는지 확인한다 */
  const sessionRef = useRef(0)
  const backupDueRef = useRef(0)

  const applyForm = useCallback((next: EditorPost | null) => {
    formRef.current = next
    setForm(next)
  }, [])

  const markDirty = (next: boolean) => {
    dirtyRef.current = next
    setDirty(next)
  }

  const remountEditor = (content: string) => setSeed((prev) => ({ gen: prev.gen + 1, content }))

  const refreshList = useCallback(async () => {
    const { posts: list } = await listPosts()
    setPosts(list)
  }, [])

  const refreshCategories = useCallback(async () => {
    const { categories: list } = await listCategories()
    setAllCategories(list)
  }, [])

  const refreshBackups = useCallback(async () => {
    try {
      setBackups(await listBackups())
    } catch {
      setBackupState('failed')
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    listBackups().then(
      (list) => !cancelled && setBackups(list),
      () => !cancelled && setBackupState('failed'),
    )
    Promise.all([listPosts(), listCategories()])
      .then(([{ posts: list }, { categories: cats }]) => {
        if (cancelled) return
        setPosts(list)
        setAllCategories(cats)
      })
      .catch((err: Error) => {
        if (!cancelled) setStatus({ text: err.message, error: true })
      })
    return () => {
      cancelled = true
    }
  }, [])

  // 저장하지 않은 변경이 있으면 페이지 이탈 경고
  useEffect(() => {
    if (!dirty && !generating) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, generating])

  // 임시 저장 — 브라우저가 탭을 강제로 닫으면 위의 경고도 뜨지 않으므로 작업을 따로 남겨 둔다
  const saveBackup = async () => {
    const current = formRef.current
    backupDueRef.current = 0
    if (!current || !dirtyRef.current || (savedSlug === null && isBlank(current))) return
    try {
      const at = Date.now()
      await putBackup({ key: backupKey, savedSlug, version, form: current, savedAt: at })
      setBackupState({ at })
    } catch {
      setBackupState('failed')
    }
  }
  const saveBackupRef = useRef(saveBackup)
  useEffect(() => {
    saveBackupRef.current = saveBackup
  })
  useEffect(() => {
    if (!dirty || !form) return
    const now = Date.now()
    backupDueRef.current ||= now + BACKUP_MAX_MS
    const wait = Math.max(0, Math.min(BACKUP_IDLE_MS, backupDueRef.current - now))
    const timer = window.setTimeout(() => void saveBackupRef.current(), wait)
    return () => window.clearTimeout(timer)
  }, [dirty, form])
  useEffect(() => {
    const flush = () => {
      if (document.visibilityState === 'hidden') void saveBackupRef.current()
    }
    document.addEventListener('visibilitychange', flush)
    return () => document.removeEventListener('visibilitychange', flush)
  }, [])

  const handleCategoriesChanged = useCallback(
    async (rename?: { from: string; to: string }) => {
      await Promise.all([refreshCategories(), refreshList()])
      const current = formRef.current
      if (rename && current?.category === rename.from) applyForm({ ...current, category: rename.to })
    },
    [applyForm, refreshCategories, refreshList],
  )

  /** 서버가 파일을 고친 것과 똑같이 열려 있는 글의 태그도 고친다 */
  const handleTagRenamed = useCallback(
    async (from: string, to: string) => {
      const current = formRef.current
      if (current?.tags.includes(from))
        applyForm({ ...current, tags: [...new Set(current.tags.map((t) => (t === from ? to : t)))] })
      await refreshList()
    },
    [applyForm, refreshList],
  )

  const confirmStop = () =>
    !generating || window.confirm('애니메이션을 생성하고 있습니다. 계속하면 생성을 중단합니다.')

  const confirmDiscard = () =>
    confirmStop() &&
    (!dirty || window.confirm('저장하지 않은 변경 사항이 있습니다. 계속하면 사라집니다.'))

  const updateForm = (patch: Partial<EditorPost>) => {
    if (!formRef.current) return
    applyForm({ ...formRef.current, ...patch })
    markDirty(true)
    // '저장됨' 같은 지난 알림은 고치는 순간 틀린 말이 된다. 오류는 다음 저장까지 남긴다
    setStatus((prev) => (prev?.error ? prev : null))
  }

  const openPost = (
    post: EditorPost,
    origin: { slug: string | null; version: string | null; dirty: boolean; newKey?: string },
  ) => {
    sessionRef.current += 1
    applyForm(post)
    setSavedSlug(origin.slug)
    setVersion(origin.version)
    setNewKey(origin.newKey ?? newBackupKey())
    markDirty(origin.dirty)
    setMode('visual')
    remountEditor(post.content)
    setStatus(null)
    setBackupState(null)
  }

  /** 지금 글의 저장하지 않은 작업을 버린다 — confirmDiscard로 확인받은 뒤, 다른 글을 열기 직전에 부른다 */
  const dropWork = async () => {
    if (!dirtyRef.current) return
    markDirty(false)
    await deleteBackup(backupKey).catch(() => {})
  }

  const openSaved = ({ version: loadedVersion, ...post }: LoadedPost) =>
    openPost(post, { slug: post.slug, version: loadedVersion, dirty: false })

  const selectPost = async (slug: string) => {
    if (!confirmDiscard()) return
    try {
      const reopening = slug === savedSlug
      const post = await getPost(slug)
      const backup = reopening ? undefined : await getBackup(postBackupKey(slug)).catch(() => undefined)
      if (backup && !samePost(backup.form, post)) {
        setRecovery({ backup, post })
        return
      }
      if (backup) await deleteBackup(backup.key)
      await dropWork()
      openSaved(post)
      void refreshBackups()
    } catch (err) {
      setStatus({ text: (err as Error).message, error: true })
    }
  }

  /** 목록의 '저장하지 않은 작업' 열기 */
  const selectBackup = async (backup: EditorBackup) => {
    if (!confirmDiscard()) return
    try {
      const post =
        backup.savedSlug === null
          ? null
          : await getPost(backup.savedSlug).catch((err: unknown) => {
              if (err instanceof ApiError && err.status === 404) return null
              throw err
            })
      setRecovery({ backup, post })
    } catch (err) {
      setStatus({ text: (err as Error).message, error: true })
    }
  }

  const restoreBackup = async () => {
    if (!recovery) return
    const { backup, post } = recovery
    setBusy(true)
    try {
      await dropWork()
      const slug = post ? backup.savedSlug : null
      const nextNewKey = backup.key.startsWith('new:') ? backup.key : newBackupKey()
      const key = slug === null ? nextNewKey : postBackupKey(slug)
      if (key !== backup.key) {
        // 같은 글에 다른 작업이 남아 있으면 덮어쓰지 않고 따로 둔다
        const other = await getBackup(key)
        if (other) await putBackup({ ...other, key: `copy:${Date.now()}` })
        await putBackup({ ...backup, key, savedSlug: slug, version: post ? backup.version : null })
        await deleteBackup(backup.key)
      }
      openPost(backup.form, { slug, version: post ? backup.version : null, dirty: true, newKey: nextNewKey })
      setRecovery(null)
      setStatus({ text: '이어서 쓰는 중' })
      await refreshBackups()
    } catch (err) {
      setStatus({ text: (err as Error).message, error: true })
    } finally {
      setBusy(false)
    }
  }

  const discardBackup = async () => {
    if (!recovery) return
    const { backup, post } = recovery
    setBusy(true)
    try {
      await deleteBackup(backup.key)
      if (post) {
        await dropWork()
        openSaved(post)
      }
      setRecovery(null)
      await refreshBackups()
    } catch (err) {
      setStatus({ text: (err as Error).message, error: true })
    } finally {
      setBusy(false)
    }
  }

  const newPost = () => {
    if (!confirmDiscard()) return
    // 이미 있는 글과 겹치지 않는 주소
    const used = new Set(posts.map((p) => p.slug.toLowerCase()))
    const base = `${today()}-untitled`
    let slug = base
    for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`
    void dropWork()
    openPost(
      {
        slug,
        title: '',
        date: today(),
        category: '',
        tags: [],
        summary: '',
        draft: true,
        book: null,
        content: '',
      },
      { slug: null, version: null, dirty: true },
    )
    void refreshBackups()
  }

  /** 저장 — 성공하면 저장된 slug, 실패·취소면 null. 주소가 바뀌었으면 주소 변경을 함께 수행한다. */
  const save = async (overrides?: Partial<EditorPost>, force = false): Promise<string | null> => {
    const sent = formRef.current
    if (!sent || savingRef.current) return null
    const session = sessionRef.current
    const slug = sent.slug.trim()
    const post: EditorPost = { ...sent, ...overrides, slug, content: formatPostHtml(sent.content) }
    const renameFrom = savedSlug !== null && slug !== savedSlug ? savedSlug : null
    if (!SLUG_RE.test(slug)) {
      setStatus({ text: `주소에 쓸 수 없는 문자가 있습니다: ${slug || '(빈 값)'}`, error: true })
      return null
    }
    if (renameFrom && generating) {
      setStatus({ text: '애니메이션 생성이 끝난 뒤에 주소를 바꿔 주세요.', error: true })
      return null
    }
    if (
      renameFrom &&
      !force &&
      !sent.draft &&
      !window.confirm(
        `발행된 글의 주소를 바꿉니다.\n${renameFrom} → ${slug}\n\n` +
          '다른 게시물의 내부 링크는 자동으로 갱신되지만, 배포 후에는 기존 URL(외부 공유 링크·검색 결과)이 더 이상 열리지 않습니다.',
      )
    ) {
      return null
    }
    savingRef.current = true
    setBusy(true)
    setRenaming(renameFrom !== null)
    try {
      const result = await savePost(post, { renameFrom, baseVersion: version, force })
      // 저장하는 동안 다른 글을 열었으면 그 글을 건드리지 않는다
      if (sessionRef.current === session) {
        const now = formRef.current ?? sent
        const edited = now !== sent
        const saved = { ...post, content: result.content }
        applyForm(edited ? keepEdits(sent, now, saved) : saved)
        setSavedSlug(slug)
        setVersion(result.version)
        markDirty(edited)
        setConflict(null)
        // 저장하는 동안 고친 내용은 새 주소의 이름으로 곧 다시 임시 저장된다
        if (!edited || backupKey !== postBackupKey(slug)) await deleteBackup(backupKey).catch(() => {})
        if (!edited) setBackupState(null)
        const time = new Date().toLocaleTimeString('ko-KR', { hour12: false })
        const done = renameFrom
          ? `주소 변경됨 ${renameFrom} → ${slug}` +
            (result.renamedImages > 0 ? ` · 이미지 이름 변경 ${result.renamedImages}개` : '') +
            (result.relinked.length > 0 ? ` · 링크 갱신 ${result.relinked.length}개 글` : '')
          : `저장됨 ${time}${post.draft ? ' (초안)' : ''}`
        setStatus(result.sceneWarning ? { text: `${done} · ${result.sceneWarning}`, error: true } : { text: done })
        // 이미지 경로(assetBase)와 자기 참조 링크가 바뀌었으므로 에디터를 새 본문으로 다시 띄운다
        if (renameFrom) remountEditor(result.content)
      }
      await Promise.all([refreshList(), refreshCategories()])
      invalidatePostIndex() // 공개 인덱스 사용처(목록·패널) 즉시 갱신
      return slug
    } catch (err) {
      if (err instanceof ApiError && (err.conflict === 'changed' || err.conflict === 'missing')) {
        setConflict({ kind: err.conflict, overrides })
      } else {
        setStatus({ text: (err as Error).message, error: true })
      }
      return null
    } finally {
      savingRef.current = false
      setBusy(false)
      setRenaming(false)
    }
  }

  /** 저장 충돌에서 파일 쪽을 고름 — 쓰던 내용은 따로 남긴 뒤에 파일을 연다 */
  const loadFile = async () => {
    const current = formRef.current
    if (!current || savedSlug === null) return
    setBusy(true)
    try {
      const post = await getPost(savedSlug)
      const at = Date.now()
      await putBackup({ key: `copy:${at}`, savedSlug, version, form: current, savedAt: at })
      await dropWork()
      openSaved(post)
      setConflict(null)
      setStatus({ text: '파일 내용을 불러왔습니다' })
      await refreshBackups()
    } catch (err) {
      setStatus({ text: (err as Error).message, error: true })
      setConflict(null)
    } finally {
      setBusy(false)
    }
  }

  // Ctrl/⌘+S 저장
  const saveRef = useRef(save)
  useEffect(() => {
    saveRef.current = save
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        void saveRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  /** 이미지 업로드 → 커서 위치에 삽입. 미저장 새 글은 먼저 자동 저장한다(저장 위치가 초안/공개로 갈리므로). */
  const uploadImages = async (files: File[]) => {
    if (!form) return
    const images = files.filter((f) => f.type.startsWith('image/'))
    if (images.length === 0) return
    // 저장된 글은 저장된 주소의 디렉터리로 올린다(입력 중인 새 주소는 저장 시 디렉터리째 따라간다)
    const slug = savedSlug ?? (await save())
    if (!slug) return
    setBusy(true)
    try {
      for (const file of images) {
        setStatus({ text: `이미지 업로드 중… ${file.name}` })
        const { file: saved } = await uploadImage(slug, file)
        richRef.current?.insertImage(saved)
      }
      setStatus({ text: `이미지 ${images.length}개 업로드 완료` })
    } catch (err) {
      setStatus({ text: (err as Error).message, error: true })
    } finally {
      setBusy(false)
    }
  }

  /** 도형 모달 위임 — 저장(신규는 커서에 삽입, 덮어쓰기는 삽입 생략)·목록·불러오기 */
  const drawingApi: DrawingApi = {
    scope: savedSlug ?? '',
    save: async (svgText, baseName, overwriteRequested) => {
      if (!form) return false
      if (overwriteRequested && !confirmStop()) return false
      const slug = savedSlug ?? (await save())
      if (!slug) return false
      setBusy(true)
      try {
        // 임시 저장본이 기억하는 파일이 주소 변경으로 이름이 바뀌었으면 덮어쓸 대상이 없다 — 새 이미지로 삽입
        const overwrite = overwriteRequested && (await listImages(slug)).files.includes(`${baseName}.svg`)
        const file = new File([svgText], `${baseName}.svg`, { type: 'image/svg+xml' })
        const { file: saved } = await uploadImage(slug, file, overwrite)
        if (!overwrite) richRef.current?.insertImage(saved)
        setStatus({ text: `도형 SVG ${overwrite ? '덮어쓰기' : '저장'} 완료 — ${saved}` })
        // 덮어쓴 이미지가 에디터에 바로 반영되도록 다시 띄운다(브라우저 이미지 캐시 회피)
        if (overwrite) remountEditor(formRef.current?.content ?? '')
        return true
      } catch (err) {
        setStatus({ text: (err as Error).message, error: true })
        return false
      } finally {
        setBusy(false)
      }
    },
    list: async () => {
      if (!savedSlug) return []
      const { files } = await listImages(savedSlug)
      return files
    },
    load: async (name) => {
      if (!savedSlug || name.includes('/') || name.includes('..')) return null
      const res = await fetch(
        `${import.meta.env.BASE_URL}posts/images/${encodeURIComponent(savedSlug)}/${encodeURIComponent(name)}`,
        { cache: 'no-store' },
      )
      return res.ok ? res.text() : null
    },
  }

  const togglePublish = () => {
    if (!form) return
    const next = !form.draft
    const waiting = form.content.match(/<div\b[^>]*\bdata-scene-draft\b/g)?.length ?? 0
    const note = waiting > 0 ? `\n\n아직 생성하지 않은 애니메이션 블록 ${waiting}개는 블로그에 나오지 않습니다.` : ''
    if (!next && !window.confirm(`이 게시물을 발행합니다. 다음 배포부터 블로그에 공개됩니다.${note}`)) return
    void save({ draft: next })
  }

  const removePost = async () => {
    if (!form || !savedSlug) return
    if (!window.confirm(`"${form.title || savedSlug}" 게시물을 삭제할까요?`)) return
    setBusy(true)
    try {
      await deletePost(savedSlug)
      await deleteBackup(backupKey).catch(() => {})
      sessionRef.current += 1
      applyForm(null)
      setSavedSlug(null)
      markDirty(false)
      setStatus({ text: '삭제됨' })
      await Promise.all([refreshList(), refreshCategories()])
      invalidatePostIndex()
    } catch (err) {
      setStatus({ text: (err as Error).message, error: true })
    } finally {
      setBusy(false)
    }
  }

  const openDeploy = async () => {
    if (dirty && !window.confirm('저장하지 않은 변경 사항은 배포에 포함되지 않습니다. 계속할까요?')) return
    setBusy(true)
    try {
      const preview = await fetchDeployPreview()
      setDeployInfo({ preview, message: `게시물 업데이트 (${today()})` })
    } catch (err) {
      setStatus({ text: (err as Error).message, error: true })
    } finally {
      setBusy(false)
    }
  }

  const runDeploy = async () => {
    if (!deployInfo) return
    setBusy(true)
    try {
      const { log } = await deploy(deployInfo.message)
      setDeployInfo(null)
      setStatus({ text: `배포: ${log.join(' / ')}` })
    } catch (err) {
      setStatus({ text: (err as Error).message, error: true })
    } finally {
      setBusy(false)
    }
  }

  /**
   * 카테고리 변경 — BOOK으로 바꾸면 도서 정보 입력란(frontmatter book)과 BOOK 태그를
   * 자동으로 붙이고, BOOK에서 벗어나면 BOOK 태그와 비어 있는 도서 정보를 걷어낸다.
   * BOOK 태그는 수동 부여 대상이 아니라 이 동기화가 관리한다.
   */
  const applyCategory = (category: string) => {
    if (!form || category === form.category) return
    const toBook = category === BOOK_CATEGORY
    const fromBook = form.category === BOOK_CATEGORY
    if (!toBook && !fromBook) {
      updateForm({ category })
      return
    }
    const tags = form.tags.filter((t) => t !== BOOK_CATEGORY)
    if (toBook) tags.unshift(BOOK_CATEGORY)
    const emptyBook = !form.book || (!form.book.title && !form.book.category)
    updateForm({
      category,
      tags,
      book: toBook ? (form.book ?? { title: '', category: '' }) : emptyBook ? null : form.book,
    })
  }

  const changeCategory = (value: string) => {
    if (value === '__new__') {
      const name = window.prompt('새 카테고리 이름을 입력하세요')?.trim()
      if (name) applyCategory(name)
    } else {
      applyCategory(value)
    }
  }

  const switchMode = (next: EditMode) => {
    if (!form || next === mode || !confirmStop()) return
    if (next === 'html') {
      applyForm({ ...form, content: formatPostHtml(form.content) })
    } else {
      remountEditor(form.content) // 소스에서 고친 HTML로 에디터를 다시 띄운다
    }
    setMode(next)
  }

  const categorySet = new Set(allCategories.map((c) => c.name))
  if (form?.category) categorySet.add(form.category)
  const categories = [...categorySet].sort((a, b) => a.localeCompare(b, 'ko'))

  const q = filter.trim().toLowerCase()
  const visible = q
    ? posts.filter((p) => `${p.title} ${p.slug}`.toLowerCase().includes(q))
    : posts
  const drafts = visible.filter((p) => p.draft)
  const published = visible.filter((p) => !p.draft)
  // 본문 이미지는 저장된 주소의 디렉터리에서 읽는다(주소 입력 중에도 이미지가 깨지지 않도록)
  const assetSlug = savedSlug ?? form?.slug
  const assetBase = assetSlug ? `${import.meta.env.BASE_URL}posts/images/${encodeURIComponent(assetSlug)}/` : ''
  const otherBackups = backups.filter((b) => !form || b.key !== backupKey)
  const statusText = [status?.text, dirty && '저장되지 않은 변경'].filter(Boolean).join(' · ')
  const slugInput = form?.slug.trim() ?? ''
  const slugInvalid = form !== null && !SLUG_RE.test(slugInput)
  const slugChanged = savedSlug !== null && slugInput !== savedSlug

  return (
    <div className="editor-page">
      <div className="editor-tabs" role="tablist">
        {(
          [
            ['posts', '글쓰기'],
            ['categories', '카테고리 및 태그 관리'],
            ['profile', '프로필'],
            ['guide', '그래프 문법'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`editor-tabs__tab${tab === id ? ' active' : ''}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'categories' && (
        <div className="taxonomy">
          <CategoryManager categories={allCategories} onChanged={handleCategoriesChanged} />
          <TagManager
            onRenamed={handleTagRenamed}
            onOpenPost={(slug) => {
              setTab('posts')
              // 이미 열려 있는 글이면 쓰던 내용을 그대로 보여 준다
              if (slug !== savedSlug) void selectPost(slug)
            }}
          />
        </div>
      )}
      {tab === 'profile' && <ProfileManager />}
      {tab === 'guide' && <GraphGuide />}

      {/* 탭을 오가도 작성 중인 글이 유지되도록 언마운트 대신 숨긴다 */}
      <div className={`editor${tab === 'posts' ? '' : ' editor--hidden'}`}>
        <aside className="editor__list" aria-label="게시물 목록">
          <button type="button" className="btn btn--primary editor__new" onClick={newPost}>
            + 새 글 쓰기
          </button>
          <input
            className="editor__filter"
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="제목으로 찾기"
            aria-label="게시물 찾기"
          />
          {otherBackups.length > 0 && (
            <section className="editor__group editor__group--backup">
              <h3 className="editor__group-title">
                저장하지 않은 작업 <span>{otherBackups.length}</span>
              </h3>
              {otherBackups.map((b) => (
                <button key={b.key} type="button" className="editor__post-item" onClick={() => void selectBackup(b)}>
                  <span className="title">{b.form.title || b.form.slug}</span>
                  <span className="date">
                    {new Date(b.savedAt).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' })}
                  </span>
                </button>
              ))}
            </section>
          )}
          <PostGroup title="초안" posts={drafts} activeSlug={savedSlug ?? undefined} onSelect={selectPost} />
          <PostGroup title="발행됨" posts={published} activeSlug={savedSlug ?? undefined} onSelect={selectPost} />
        </aside>

        {form ? (
          <>
            <div className="editor__paper" inert={renaming}>
              <input
                className="editor__title"
                type="text"
                value={form.title}
                onChange={(e) => updateForm({ title: e.target.value })}
                placeholder="제목을 입력하세요"
                aria-label="제목"
              />
              <div className="editor__modebar">
                <div className="seg" role="tablist" aria-label="편집 방식">
                  <button
                    type="button"
                    className={mode === 'visual' ? 'active' : undefined}
                    onClick={() => switchMode('visual')}
                  >
                    기본 모드
                  </button>
                  <button
                    type="button"
                    className={mode === 'html' ? 'active' : undefined}
                    onClick={() => switchMode('html')}
                  >
                    HTML
                  </button>
                </div>
              </div>
              {mode === 'visual' ? (
                <RichEditor
                  key={seed.gen}
                  initialContent={seed.content}
                  onChange={(content) => updateForm({ content })}
                  assetBase={assetBase}
                  postSlug={savedSlug}
                  onUploadImages={(files) => void uploadImages(files)}
                  onOpenDrawing={(name) => setDraw({ initialFile: name })}
                  onGenerating={setGenerating}
                  handleRef={richRef}
                />
              ) : (
                <textarea
                  className="editor__source"
                  value={form.content}
                  onChange={(e) => updateForm({ content: e.target.value })}
                  spellCheck={false}
                  aria-label="HTML 소스"
                />
              )}
            </div>

            <aside className="editor__settings" aria-label="발행 설정" inert={renaming}>
              <div className="settings-card">
                <div className="settings-card__status">
                  <span className={`badge ${form.draft ? 'badge--draft' : 'badge--published'}`}>
                    {form.draft ? '초안' : '발행됨'}
                  </span>
                  <span className={`editor__status${status?.error ? ' error' : ''}`}>
                    {statusText}
                  </span>
                </div>
                <div className="settings-card__actions">
                  <button type="button" className="btn btn--primary" disabled={busy} onClick={() => void save()}>
                    저장
                  </button>
                  <button type="button" className="btn" disabled={busy} onClick={togglePublish}>
                    {form.draft ? '발행' : '발행 취소'}
                  </button>
                </div>
                <div className="settings-card__actions settings-card__actions--minor">
                  {!form.draft && savedSlug && (
                    <a className="btn" href={`${import.meta.env.BASE_URL}${paths.post(savedSlug).slice(1)}`} target="_blank" rel="noreferrer">
                      글 보기 ↗
                    </a>
                  )}
                  <button type="button" className="btn" disabled={busy} onClick={() => void openDeploy()}>
                    배포
                  </button>
                  <button type="button" className="btn btn--danger" disabled={busy || isNew} onClick={() => void removePost()}>
                    삭제
                  </button>
                </div>
                <p className="settings-card__hint">Ctrl/⌘ + S로 저장 · 초안은 저장소에 올라가지 않습니다</p>
                {backupState === 'failed' ? (
                  <p className="settings-card__hint settings-card__hint--warn">
                    이 브라우저에 임시 저장을 할 수 없습니다. 자주 저장하세요.
                  </p>
                ) : (
                  dirty &&
                  backupState && (
                    <p className="settings-card__hint">
                      임시 저장됨 {new Date(backupState.at).toLocaleTimeString('ko-KR', { hour12: false })}
                    </p>
                  )
                )}
              </div>

              <div className="settings-card">
                <label className="field">
                  <span>카테고리</span>
                  <select value={form.category} onChange={(e) => changeCategory(e.target.value)}>
                    <option value="">(없음)</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value="__new__">+ 새 카테고리…</option>
                  </select>
                </label>
                <div className="field">
                  <span>태그</span>
                  <TagInput
                    tags={form.tags}
                    onChange={(tags) => updateForm({ tags })}
                    locked={form.category === BOOK_CATEGORY ? [BOOK_CATEGORY] : []}
                  />
                </div>
                <label className="field">
                  <span>요약</span>
                  <textarea
                    rows={3}
                    value={form.summary}
                    onChange={(e) => updateForm({ summary: e.target.value })}
                    placeholder="목록 카드와 검색 결과, 링크 미리보기에 표시됩니다"
                  />
                </label>
                <div className="field-row">
                  <label className="field">
                    <span>날짜</span>
                    <input type="date" value={form.date} onChange={(e) => updateForm({ date: e.target.value })} />
                  </label>
                </div>
                <label className="field">
                  <span>주소(slug)</span>
                  <input
                    type="text"
                    value={form.slug}
                    onChange={(e) => updateForm({ slug: e.target.value })}
                    aria-invalid={slugInvalid}
                  />
                  {slugInvalid ? (
                    <small className="field__hint field__hint--error">
                      한글·영문·숫자로 시작하고 한글·영문·숫자·.·_·-만 쓸 수 있습니다
                    </small>
                  ) : slugChanged ? (
                    <small className="field__hint field__hint--warn">
                      저장하면 {savedSlug} → {slugInput}로 바뀌고, 이미지 파일명과 다른 글의 내부 링크도 함께 바뀝니다
                      {!form.draft && ' · 배포 후 기존 URL은 열리지 않습니다'}
                    </small>
                  ) : null}
                </label>
              </div>

              {form.category === BOOK_CATEGORY && (
                <div className="settings-card">
                  <h3 className="settings-card__title">도서 정보</h3>
                  <div className="book-fields">
                    <BookCover
                      title={form.book?.title || form.title}
                      category={form.book?.category ?? ''}
                    />
                    <div className="book-fields__inputs">
                      <label className="field">
                        <span>도서 제목</span>
                        <input
                          type="text"
                          value={form.book?.title ?? ''}
                          onChange={(e) =>
                            updateForm({ book: { title: e.target.value, category: form.book?.category ?? '' } })
                          }
                          placeholder="비우면 게시물 제목"
                        />
                      </label>
                      <label className="field">
                        <span>도서 분류</span>
                        <input
                          type="text"
                          value={form.book?.category ?? ''}
                          onChange={(e) =>
                            updateForm({ book: { title: form.book?.title ?? '', category: e.target.value } })
                          }
                          placeholder="예: 기술교양 (표지 색이 정해집니다)"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </aside>
          </>
        ) : (
          <div className="editor__empty">
            <p className="editor__empty-title">
              {otherBackups.length > 0 ? '저장하지 않은 작업이 있습니다.' : '게시물을 선택하거나 새 글을 써 보세요.'}
            </p>
            {otherBackups.length > 0 && (
              <p className="editor__empty-actions">
                {otherBackups.slice(0, 3).map((b) => (
                  <button key={b.key} type="button" className="btn btn--primary" onClick={() => void selectBackup(b)}>
                    {b.form.title || b.form.slug} 이어서 쓰기
                  </button>
                ))}
              </p>
            )}
            <p>
              새 글은 <strong>초안</strong>으로 만들어집니다. <strong>발행</strong>한 뒤 <strong>배포</strong>하면 블로그에 공개됩니다.
            </p>
            {status && <p className={`editor__status${status.error ? ' error' : ''}`}>{status.text}</p>}
          </div>
        )}
      </div>

      {draw && form && (
        <DrawComposer api={drawingApi} initialFile={draw.initialFile} onClose={() => setDraw(null)} />
      )}

      {recovery && (
        <RecoverDialog
          backup={recovery.backup}
          hasFile={recovery.post !== null}
          fileChanged={recovery.post !== null && recovery.post.version !== recovery.backup.version}
          busy={busy}
          onRestore={() => void restoreBackup()}
          onDiscard={() => void discardBackup()}
          onCancel={() => setRecovery(null)}
        />
      )}

      {conflict && (
        <ConflictDialog
          kind={conflict.kind}
          busy={busy}
          onOverwrite={() => void save(conflict.overrides, true)}
          onLoadFile={() => void loadFile()}
          onCancel={() => setConflict(null)}
        />
      )}

      {deployInfo && (
        <DeployDialog
          info={deployInfo}
          busy={busy}
          onMessageChange={(message) => setDeployInfo({ ...deployInfo, message })}
          onConfirm={() => void runDeploy()}
          onCancel={() => setDeployInfo(null)}
        />
      )}
    </div>
  )
}

function PostGroup({
  title,
  posts,
  activeSlug,
  onSelect,
}: {
  title: string
  posts: EditorPostMeta[]
  activeSlug?: string
  onSelect: (slug: string) => void
}) {
  return (
    <section className="editor__group">
      <h3 className="editor__group-title">
        {title} <span>{posts.length}</span>
      </h3>
      {posts.length === 0 && <p className="editor__group-empty">없음</p>}
      {posts.map((p) => (
        <button
          key={p.slug}
          type="button"
          className={`editor__post-item${activeSlug === p.slug ? ' active' : ''}`}
          onClick={() => void onSelect(p.slug)}
        >
          <span className="title">{p.title || p.slug}</span>
          <span className="date">{p.date}</span>
        </button>
      ))}
    </section>
  )
}

export default EditorPage
