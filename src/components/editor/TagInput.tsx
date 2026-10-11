import { useState } from 'react'

interface TagInputProps {
  tags: string[]
  onChange: (tags: string[]) => void
  /** 자동 관리되는 태그(예: BOOK) — 칩에 표시만 하고 지울 수 없다 */
  locked?: string[]
}

/** 태그 칩 입력 — Enter·쉼표로 추가, 빈 입력에서 Backspace로 마지막 태그 삭제 */
function TagInput({ tags, onChange, locked = [] }: TagInputProps) {
  const [draft, setDraft] = useState('')

  const commit = () => {
    const added = draft
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t && !tags.includes(t))
    if (added.length > 0) onChange([...tags, ...added])
    setDraft('')
  }

  return (
    <div className="tag-input" onClick={(e) => (e.currentTarget.querySelector('input') as HTMLInputElement)?.focus()}>
      {tags.map((tag) => (
        <span key={tag} className="tag-input__chip">
          {tag}
          {!locked.includes(tag) && (
            <button
              type="button"
              aria-label={`${tag} 태그 삭제`}
              onClick={() => onChange(tags.filter((t) => t !== tag))}
            >
              ×
            </button>
          )}
        </span>
      ))}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault()
            commit()
          } else if (e.key === 'Backspace' && !draft && tags.length > 0) {
            const last = tags[tags.length - 1]
            if (!locked.includes(last)) onChange(tags.slice(0, -1))
          }
        }}
        onBlur={commit}
        placeholder={tags.length === 0 ? '태그 입력 후 Enter' : ''}
        aria-label="태그 추가"
      />
    </div>
  )
}

export default TagInput
