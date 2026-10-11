import { useParams } from 'react-router-dom'
import PostList from '../components/post/PostList'
import PageHero from '../components/widgets/PageHero'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { usePostIndex } from '../lib/usePostIndex'

function TagPage() {
  const { tag = '' } = useParams<{ tag: string }>()
  const { posts, loading, error } = usePostIndex()
  useDocumentTitle(`#${tag}`)
  const filtered = posts.filter((p) => p.tags.includes(tag))

  return (
    <>
      <PageHero title={tag} kicker="태그" subtitle={`게시물 ${filtered.length}건`} />
      {loading && <div className="loading">불러오는 중…</div>}
      {error && <div className="empty-note">{error}</div>}
      {!loading && !error && <PostList posts={filtered} />}
    </>
  )
}

export default TagPage
