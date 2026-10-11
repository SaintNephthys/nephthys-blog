import { useParams } from 'react-router-dom'
import FilterBar from '../components/post/FilterBar'
import PostList from '../components/post/PostList'
import PageHero from '../components/widgets/PageHero'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { usePostIndex } from '../lib/usePostIndex'

function CategoryPage() {
  const { category = '' } = useParams<{ category: string }>()
  const { posts, loading, error } = usePostIndex()
  useDocumentTitle(category)
  const filtered = posts.filter((p) => p.category === category)

  return (
    <>
      <PageHero title={category} kicker="카테고리" subtitle={`게시물 ${filtered.length}건`} />
      <FilterBar active={category} />
      {loading && <div className="loading">불러오는 중…</div>}
      {error && <div className="empty-note">{error}</div>}
      {!loading && !error && <PostList posts={filtered} />}
    </>
  )
}

export default CategoryPage
