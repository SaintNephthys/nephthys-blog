/**
 * BOOK(독서 기록) 게시물 공용 규칙.
 *
 * 카테고리가 BOOK인 게시물은 frontmatter `book: { title, category }`에 도서 메타를
 * 담는다(도서 제목·도서 분류). 에디터가 카테고리를 BOOK으로 바꾸면 도서 정보 입력란과
 * BOOK 태그를 자동으로 붙이고, 진열장(/books, 홈 미니 진열장)은 빌드가 index.json에
 * 싣는 book 필드로 표지를 그린다.
 */

/** 도서 게시물을 판별하는 게시물 카테고리 이름 (BOOK 태그도 이 이름으로 자동 동기화) */
export const BOOK_CATEGORY = 'BOOK'

/**
 * 도서 분류 → 표지 색 변형(0~4) 결정적 배정.
 * 같은 분류는 항상 같은 변형을 받는다 (문자열 해시 — 순서·개수 무관).
 */
export const BOOK_VARIANTS = 5

export function bookVariant(bookcategory: string): number {
  const s = bookcategory.trim()
  if (!s) return 0
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h % BOOK_VARIANTS
}
