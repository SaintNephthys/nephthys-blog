import { Link } from 'react-router-dom'
import BookShelf from '../components/post/BookShelf'
import PostList from '../components/post/PostList'
import { BOOK_CATEGORY } from '../lib/book'
import { paths } from '../lib/posts'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { usePostIndex } from '../lib/usePostIndex'

/** 홈 — 최신 글(BOOK 제외) + 하단 미니 책장. 전체 목록은 /posts, 전체 책장은 /books */
function HomePage() {
  const { posts, loading, error } = usePostIndex()
  useDocumentTitle()
  // BOOK 게시물(독서 기록)은 최신 글 목록에서 제외 — 하단 책장에 따로 진열
  const latest = posts.filter((p) => p.category !== BOOK_CATEGORY).slice(0, 6)
  const books = posts.filter((p) => p.category === BOOK_CATEGORY).slice(0, 6)

  if (loading) return <div className="loading">불러오는 중…</div>
  if (error) return <div className="empty-note">{error}</div>

  return (
    <>
      <section className="home-section">
        <h2 className="section-title">최근 게시물</h2>
        <PostList posts={latest} />
        <div className="more-link">
          <Link to={paths.posts}>모든 게시물 보기 →</Link>
        </div>
      </section>
      {books.length > 0 && (
        <section className="home-section">
          <h2 className="section-title">책장</h2>
          <BookShelf books={books} mini />
          <div className="more-link">
            <Link to={paths.books}>모든 책 보기 →</Link>
          </div>
        </section>
      )}
    </>
  )
}

export default HomePage
