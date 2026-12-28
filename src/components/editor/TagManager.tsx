import { useEffect, useState } from 'react'
import Panel from '../widgets/Panel'
import { BOOK_CATEGORY } from '../../lib/book'
import { ApiError, listTags, renameTag, type TagInfo } from '../../lib/editorApi'
import { invalidatePostIndex } from '../../lib/posts'

interface TagManagerProps {
  /** 이름을 바꾼 뒤 — 열려 있는 글의 태그와 목록을 갱신할 수 있게 한다 */
  onRenamed: (from: string, to: string) => Promise<void>
  onOpenPost: (slug: string) => void
}

/**
 * '카테고리 및 태그 관리' 탭의 태그 관리 — 태그마다 쓰인 게시글을 보여 주고 이름을 바꾼다.
 * 이름을 바꾸면 서버가 그 태그를 쓰는 모든 글(초안 포함)을 고친다. 이미 있는 태그의 이름으로 바꾸면
 * 확인을 받은 뒤 하나로 합친다. BOOK 태그는 카테고리를 따라 자동으로 붙으므로 바꿀 수 없다.
 */
function TagManager({ onRenamed, onOpenPost }: TagManagerProps) {
  const [tags, setTags] = useState<TagInfo[] | null>(null)
  const [query, setQuery] = useState('')
  const [opened, setOpened] = useState<string | null>(null)
  const [editing, setEditing] = useState<{ from: string; to: string } | null>(null)
  const [merging, setMerging] = useState<{ from: TagInfo; to: TagInfo } | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)

  useEffect(() => {
    let alive = true
    listTags().then(
      (res) => alive && setTags(res.tags),
      (err: Error) => alive && setMessage({ text: err.message, error: true }),
    )
    return () => {
      alive = false
    }
  }, [])

  /** 합칠 두 태그가 모두 있으면 확인 창을 띄운다 */
  const askMerge = (list: TagInfo[], from: string, to: string) => {
    const source = list.find((t) => t.name === from)
    const target = list.find((t) => t.name === to)
    if (source && target) setMerging({ from: source, to: target })
    return Boolean(source && target)
  }

  const rename = async (from: string, to: string, merge: boolean) => {
    setBusy(true)
    setMessage(null)
    try {
      const result = await renameTag(from, to, merge)
      setTags(result.tags)
      setEditing(null)
      setMerging(null)
      setOpened((prev) => (prev === from ? to : prev))
      setMessage({
        text: merge
          ? `"${from}"을(를) "${to}"에 합쳤습니다. 게시글 ${result.updated}개를 고쳤습니다.`
          : `"${from}"을(를) "${to}"(으)로 바꿨습니다. 게시글 ${result.updated}개를 고쳤습니다.`,
      })
      await onRenamed(from, to)
      invalidatePostIndex()
    } catch (err) {
      // 목록을 받은 뒤에 생긴 태그와 겹치면 새 목록으로 다시 묻는다
      if (err instanceof ApiError && err.conflict === 'exists') {
        const latest = await listTags().catch(() => null)
        if (latest) {
          setTags(latest.tags)
          if (askMerge(latest.tags, from, to)) return
        }
      }
      setMerging(null)
      setMessage({ text: (err as Error).message, error: true })
    } finally {
      setBusy(false)
    }
  }

  const submit = () => {
    if (!editing || !tags) return
    const to = editing.to.trim()
    if (!to || to === editing.from) {
      setEditing(null)
      return
    }
    // 합칠지 묻기 전에 알린다. 나머지 이름 규칙은 서버가 확인한다
    if (to === BOOK_CATEGORY) {
      setMessage({ text: `${BOOK_CATEGORY} 태그는 도서 글에 자동으로 붙으므로 다른 태그를 합칠 수 없습니다.`, error: true })
      return
    }
    if (!askMerge(tags, editing.from, to)) void rename(editing.from, to, false)
  }

  const q = query.trim().toLowerCase()
  const visible = (tags ?? []).filter((t) => t.name.toLowerCase().includes(q))

  return (
    <div className="category-manager">
      <Panel title={`태그 (${tags?.length ?? 0})`}>
        <div className="category-manager__add">
          <input
            type="text"
            value={query}
            placeholder="태그 찾기"
            aria-label="태그 찾기"
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {message && (
          <p role="status" className={message.error ? 'category-manager__error' : 'category-manager__notice'}>
            {message.text}
          </p>
        )}

        {tags && visible.length === 0 && (
          <p className="category-manager__empty">{q ? '찾는 태그가 없습니다.' : '태그가 없습니다. 글의 발행 설정에서 추가하세요.'}</p>
        )}
        <ul className="category-manager__list tag-manager__list">
          {visible.map((tag) => {
            const locked = tag.name === BOOK_CATEGORY
            const open = opened === tag.name
            return (
              <li key={tag.name} className="tag-manager__item">
                {editing?.from === tag.name ? (
                  <form
                    className="category-manager__row"
                    onSubmit={(e) => {
                      e.preventDefault()
                      submit()
                    }}
                  >
                    <input
                      type="text"
                      className="tag-manager__input"
                      value={editing.to}
                      autoFocus
                      aria-label={`${tag.name} 태그의 새 이름`}
                      onChange={(e) => setEditing({ from: tag.name, to: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape' && !e.nativeEvent.isComposing) setEditing(null)
                      }}
                    />
                    <button type="submit" className="btn btn--primary" disabled={busy || !editing.to.trim()}>
                      저장
                    </button>
                    <button type="button" className="btn" disabled={busy} onClick={() => setEditing(null)}>
                      취소
                    </button>
                  </form>
                ) : (
                  <div className="category-manager__row">
                    <span className="category-manager__name">{tag.name}</span>
                    <button
                      type="button"
                      className="tag-manager__count"
                      aria-expanded={open}
                      onClick={() => setOpened(open ? null : tag.name)}
                    >
                      게시글 {tag.posts.length}개 {open ? '▴' : '▾'}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={busy || locked}
                      title={locked ? '도서 글에 자동으로 붙는 태그라 바꿀 수 없습니다' : undefined}
                      onClick={() => {
                        setMessage(null)
                        setEditing({ from: tag.name, to: tag.name })
                      }}
                    >
                      이름 변경
                    </button>
                  </div>
                )}
                {open && (
                  <ul className="tag-manager__posts">
                    {tag.posts.map((p) => (
                      <li key={p.slug}>
                        <button type="button" onClick={() => onOpenPost(p.slug)}>
                          {p.title}
                        </button>
                        {p.draft && <span className="badge badge--draft">초안</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      </Panel>

      {merging && (
        <MergeDialog
          {...merging}
          busy={busy}
          onConfirm={() => void rename(merging.from.name, merging.to.name, true)}
          onCancel={() => setMerging(null)}
        />
      )}
    </div>
  )
}

interface MergeDialogProps {
  from: TagInfo
  to: TagInfo
  busy: boolean
  onConfirm: () => void
  onCancel: () => void
}

function MergeDialog({ from, to, busy, onConfirm, onCancel }: MergeDialogProps) {
  const slugs = new Set(to.posts.map((p) => p.slug))
  const shared = from.posts.filter((p) => slugs.has(p.slug)).length
  return (
    <div className="dialog-overlay" role="alertdialog" aria-modal="true" aria-label="태그 합병">
      <div className="dialog">
        <h3 className="dialog__title">이미 있는 태그입니다</h3>
        <div className="dialog__body">
          <div className="dialog__section">
            <p>
              <strong>{from.name}</strong>을(를) <strong>{to.name}</strong>(으)로 바꾸면 이미 있는 태그와 하나로 합쳐집니다.
            </p>
          </div>
          <div className="dialog__section">
            <ul>
              <li>
                {from.name}: 게시글 {from.posts.length}개
              </li>
              <li>
                {to.name}: 게시글 {to.posts.length}개
              </li>
              <li>
                합친 뒤 {to.name}: 게시글 {from.posts.length + to.posts.length - shared}개
                {shared > 0 && ` (두 태그를 모두 쓰는 글 ${shared}개)`}
              </li>
            </ul>
          </div>
          <div className="dialog__section">
            <p>합친 뒤에는 어느 글이 {from.name}이었는지 구분할 수 없습니다.</p>
          </div>
        </div>
        <div className="dialog__actions">
          {/* 되돌릴 수 없으므로, 이름을 저장한 Enter가 이어져 합쳐지지 않게 취소에 초점을 둔다 */}
          <button type="button" className="btn" disabled={busy} autoFocus onClick={onCancel}>
            취소
          </button>
          <button type="button" className="btn btn--primary" disabled={busy} onClick={onConfirm}>
            {busy ? '합치는 중…' : '합치기'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default TagManager
