import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { paths } from '../../lib/posts'
import { usePostIndex } from '../../lib/usePostIndex'
import { IconMenu, IconSearch } from './icons'

interface Crumb {
  label: string
  to?: string
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/** 현재 경로 → 브레드크럼 (마지막 항목은 현재 위치라 링크 없음) */
function useCrumbs(): Crumb[] {
  const { pathname } = useLocation()
  const { posts } = usePostIndex()
  const [section, arg] = pathname.split('/').filter(Boolean).map(safeDecode)
  const home: Crumb = { label: '홈', to: paths.home }
  switch (section) {
    case undefined:
      return [{ label: '홈' }]
    case 'posts':
      return [home, { label: '게시물' }]
    case 'post':
      return [
        home,
        { label: '게시물', to: paths.posts },
        { label: posts.find((p) => p.slug === arg)?.title ?? arg },
      ]
    case 'categories':
      return [home, { label: '카테고리' }]
    case 'category':
      return [home, { label: '카테고리', to: paths.categories }, { label: arg }]
    case 'tags':
      return [home, { label: '태그' }]
    case 'tag':
      return [home, { label: '태그', to: paths.tags }, { label: arg }]
    case 'books':
      return [home, { label: '책장' }]
    case 'search':
      return [home, { label: '검색' }]
    case 'editor':
      return [home, { label: '에디터' }]
    default:
      return [home]
  }
}

interface TopBarProps {
  onMenu: () => void
}

/**
 * 본문 컬럼 상단 바 — 좌측 햄버거(1024px 미만) + 브레드크럼, 우측 검색.
 * 768px 미만에서는 검색이 아이콘으로 접히고 누르면 바 전체를 덮는 입력창이 열린다.
 */
function TopBar({ onMenu }: TopBarProps) {
  const crumbs = useCrumbs()
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const navigate = useNavigate()

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const q = query.trim()
    if (!q) return
    setSearchOpen(false)
    navigate(paths.search(q))
  }

  return (
    <header className={`topbar${searchOpen ? ' topbar--search' : ''}`}>
      <button type="button" className="topbar__btn topbar__menu" onClick={onMenu} aria-label="메뉴 열기">
        <IconMenu />
      </button>
      <nav className="topbar__crumbs" aria-label="현재 위치">
        {crumbs.map((c, i) => (
          <span key={i} className="topbar__crumb">
            {c.to ? <Link to={c.to}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}
          </span>
        ))}
      </nav>
      <form className="topbar__search" onSubmit={submit} role="search">
        <IconSearch />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="검색…"
          aria-label="게시물 검색"
        />
        <button type="button" className="topbar__cancel" onClick={() => setSearchOpen(false)}>
          취소
        </button>
      </form>
      <button
        type="button"
        className="topbar__btn topbar__search-toggle"
        onClick={() => setSearchOpen(true)}
        aria-label="검색 열기"
      >
        <IconSearch />
      </button>
    </header>
  )
}

export default TopBar
