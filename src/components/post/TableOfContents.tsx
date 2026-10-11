import { useEffect, useState } from 'react'
import type { TocEntry } from '../../lib/posts'

interface TableOfContentsProps {
  /** 빌드가 본문에서 추출한 H1·H2 목차 (id는 rehype-slug가 붙인 헤더 id와 동일) */
  entries: TocEntry[]
}

/**
 * 게시물 목차 — 1200px 이상에서는 우측 레인 sticky, 미만에서는 우하단 FAB + 시트.
 * 클릭 시 해당 섹션으로 스크롤, 현재 보는 섹션은 강조 표시(스크롤 스파이).
 */
function TableOfContents({ entries }: TableOfContentsProps) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)

  useEffect(() => {
    const topbarH =
      parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--topbar-h')) ||
      56

    const compute = () => {
      const doc = document.documentElement
      // 문서 끝에서는 화면 상단에 닿지 못하는 마지막 섹션을 현재로 취급
      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 2) {
        setActiveId(entries.length > 0 ? entries[entries.length - 1].id : null)
        return
      }
      const threshold = topbarH + 24
      let current: string | null = null
      for (const h of entries) {
        const el = document.getElementById(h.id)
        if (!el) continue
        if (el.getBoundingClientRect().top <= threshold) current = h.id
        else break
      }
      setActiveId(current)
    }

    const raf = requestAnimationFrame(compute)
    window.addEventListener('scroll', compute, { passive: true })
    window.addEventListener('resize', compute)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', compute)
      window.removeEventListener('resize', compute)
    }
  }, [entries])

  if (entries.length === 0) return null

  const jump = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
    history.replaceState(history.state, '', `#${encodeURIComponent(id)}`)
  }

  const list = (onPick?: () => void) => (
    <ul className="toc__list">
      {entries.map((h) => (
        <li key={h.id} className={h.level === 2 ? 'toc__l2' : undefined}>
          <a
            href={`#${h.id}`}
            aria-current={activeId === h.id ? 'location' : undefined}
            onClick={(e) => {
              e.preventDefault()
              jump(h.id)
              onPick?.()
            }}
          >
            {h.text}
          </a>
        </li>
      ))}
    </ul>
  )

  return (
    <>
      <nav className="toc" aria-label="목차">
        <div className="toc__title">목차</div>
        {list()}
      </nav>
      <button
        type="button"
        className="toc-fab"
        onClick={() => setSheetOpen((open) => !open)}
        aria-label={sheetOpen ? '목차 닫기' : '목차 열기'}
        aria-expanded={sheetOpen}
      >
        ≣
      </button>
      {sheetOpen && (
        <>
          <button
            type="button"
            className="scrim scrim--clear"
            onClick={() => setSheetOpen(false)}
            aria-label="목차 닫기"
          />
          <nav className="toc-sheet" aria-label="목차">
            <div className="toc__title">목차</div>
            {list(() => setSheetOpen(false))}
          </nav>
        </>
      )}
    </>
  )
}

export default TableOfContents
