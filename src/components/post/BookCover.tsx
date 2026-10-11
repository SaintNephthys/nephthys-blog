import { bookVariant } from '../../lib/book'

interface BookCoverProps {
  title: string
  category: string
}

/**
 * 고정 도서 썸네일 템플릿 — 양장본 표지. 도서 분류(book.category)의 문자열 해시가
 * 표지 색 변형(--book-v0~v4)을 결정적으로 배정한다(bookVariant).
 * 구조: 표지 + 등쪽 그림자(spine) + 상단 띠(band) + 제목판(plate).
 */
function BookCover({ title, category }: BookCoverProps) {
  return (
    <span className={`book-cover book-cover--v${bookVariant(category)}`}>
      <span className="book-cover__spine" aria-hidden="true" />
      <span className="book-cover__band" aria-hidden="true" />
      <span className="book-cover__plate">
        <span className="book-cover__title">{title || '(제목 없음)'}</span>
        {category && <span className="book-cover__cat">{category}</span>}
      </span>
    </span>
  )
}

export default BookCover
