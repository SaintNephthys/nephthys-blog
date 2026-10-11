import BookShelf from '../components/post/BookShelf'
import PageHero from '../components/widgets/PageHero'
import { BOOK_CATEGORY } from '../lib/book'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { usePostIndex } from '../lib/usePostIndex'

/**
 * 책장 — 카테고리가 BOOK인 게시물을 도서 표지 썸네일로 진열한다.
 * 도서 메타는 빌드 시 index.json의 book 필드로 실려 본문 fetch가 필요 없다.
 */
function BooksPage() {
  const { posts, loading, error } = usePostIndex()
  useDocumentTitle('책장')
  const books = posts.filter((p) => p.category === BOOK_CATEGORY)

  return (
    <>
      <PageHero title="책장" subtitle={`읽은 책 ${books.length}권`} />
      {loading && <div className="loading">불러오는 중…</div>}
      {error && <div className="empty-note">{error}</div>}
      {!loading && !error && books.length === 0 && (
        <div className="empty-note">아직 진열된 책이 없습니다.</div>
      )}
      {!loading && !error && books.length > 0 && <BookShelf books={books} />}
    </>
  )
}

export default BooksPage
