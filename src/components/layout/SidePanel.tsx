import { Link } from 'react-router-dom'
import { collectTags, paths } from '../../lib/posts'
import { usePostIndex } from '../../lib/usePostIndex'

/** 목록 페이지 우측 패널(1200px 이상) — 최근 게시물 + 인기 태그 */
function SidePanel() {
  const { posts } = usePostIndex()
  if (posts.length === 0) return null
  const recent = posts.slice(0, 5)
  const tags = [...collectTags(posts).entries()].slice(0, 12)

  return (
    <aside className="side-panel" aria-label="보조 정보">
      <section className="side-panel__section">
        <h2 className="side-panel__title">최근 게시물</h2>
        <ul className="side-panel__list">
          {recent.map((p) => (
            <li key={p.slug}>
              <Link to={paths.post(p.slug)}>{p.title}</Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="side-panel__section">
        <h2 className="side-panel__title">인기 태그</h2>
        <div className="tag-cloud">
          {tags.map(([tag]) => (
            <Link key={tag} to={paths.tag(tag)} className="tag-pill">
              {tag}
            </Link>
          ))}
        </div>
      </section>
    </aside>
  )
}

export default SidePanel
