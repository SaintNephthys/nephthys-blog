import FilterBar from '../components/post/FilterBar'
import PostList from '../components/post/PostList'
import PageHero from '../components/widgets/PageHero'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { usePostIndex } from '../lib/usePostIndex'

/** 전체 게시물 목록 */
function PostsPage() {
  const { posts, loading, error } = usePostIndex()
  useDocumentTitle('게시물')

  return (
    <>
      <PageHero title="게시물" subtitle={`전체 ${posts.length}건`} />
      <FilterBar active="ALL" />
      {loading && <div className="loading">불러오는 중…</div>}
      {error && <div className="empty-note">{error}</div>}
      {!loading && !error && <PostList posts={posts} />}
    </>
  )
}

export default PostsPage
