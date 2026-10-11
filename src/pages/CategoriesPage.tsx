import { Link } from 'react-router-dom'
import PageHero from '../components/widgets/PageHero'
import { IconFolder } from '../components/layout/icons'
import { collectCategories, formatDate, paths } from '../lib/posts'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { usePostIndex } from '../lib/usePostIndex'

/** 카테고리 색인 — 카테고리별 카드(게시물 수 + 최근 글 3건) */
function CategoriesPage() {
  const { posts, categories: allNames, loading, error } = usePostIndex()
  useDocumentTitle('카테고리')
  const categories = collectCategories(posts, allNames)

  return (
    <>
      <PageHero title="카테고리" subtitle={`${categories.size}개 카테고리`} />
      {loading && <div className="loading">불러오는 중…</div>}
      {error && <div className="empty-note">{error}</div>}
      {!loading && !error && (
        <div className="category-grid">
          {[...categories.entries()].map(([name, count]) => {
            const recent = posts.filter((p) => p.category === name).slice(0, 3)
            return (
              <section key={name} className="category-card">
                <h2 className="category-card__title">
                  <IconFolder />
                  <Link to={paths.category(name)}>{name}</Link>
                  <span className="category-card__count">{count}</span>
                </h2>
                {recent.length > 0 ? (
                  <ul className="category-card__list">
                    {recent.map((p) => (
                      <li key={p.slug}>
                        <Link to={paths.post(p.slug)}>{p.title}</Link>
                        <time dateTime={p.date}>{formatDate(p.date)}</time>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="category-card__empty">아직 게시물이 없습니다.</p>
                )}
              </section>
            )
          })}
        </div>
      )}
    </>
  )
}

export default CategoriesPage
