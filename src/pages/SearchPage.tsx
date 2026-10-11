import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import PostList from '../components/post/PostList'
import PageHero from '../components/widgets/PageHero'
import { fetchSearchIndex, paths, type PostMeta } from '../lib/posts'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useHydrated } from '../lib/useHydrated'

/**
 * 검색 — /search/?q=질의. 검색 범위: 제목·태그·모든 헤더·목록 항목(searchText).
 * 질의는 URL 쿼리라 정적 프리렌더 시점에는 알 수 없으므로 hydration 이후에만 읽는다.
 */
function SearchPage() {
  const [params] = useSearchParams()
  const hydrated = useHydrated()
  const query = hydrated ? (params.get('q') ?? '').trim() : ''
  const [index, setIndex] = useState<PostMeta[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState<{ for: string; value: string } | null>(null)
  const navigate = useNavigate()
  useDocumentTitle(query ? `"${query}" 검색` : '검색')

  useEffect(() => {
    let cancelled = false
    fetchSearchIndex()
      .then((posts) => {
        if (!cancelled) setIndex(posts)
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // 입력창은 URL 질의를 기본값으로 따르고, 사용자가 고치면 그 질의에 한해 초안을 유지한다
  const inputValue = draft && draft.for === query ? draft.value : query
  const q = query.toLowerCase()
  const results =
    index && q
      ? index.filter((p) => [p.title, ...p.tags, p.searchText].join('\n').toLowerCase().includes(q))
      : []

  return (
    <>
      <PageHero
        title="검색"
        subtitle={query ? `"${query}" 검색 결과 ${index ? results.length : '…'}건` : '제목·태그·소제목·목록 항목에서 찾습니다'}
      />
      <form
        className="search-form"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          const next = inputValue.trim()
          if (next) navigate(paths.search(next))
        }}
      >
        <input
          type="search"
          value={inputValue}
          onChange={(e) => setDraft({ for: query, value: e.target.value })}
          placeholder="검색어를 입력하세요"
          aria-label="게시물 검색"
        />
        <button type="submit" className="btn btn--primary">
          검색
        </button>
      </form>
      {error && <div className="empty-note">{error}</div>}
      {query && index && <PostList posts={results} />}
    </>
  )
}

export default SearchPage
