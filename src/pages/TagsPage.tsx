import { Link } from 'react-router-dom'
import PageHero from '../components/widgets/PageHero'
import { collectTags, paths } from '../lib/posts'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { usePostIndex } from '../lib/usePostIndex'

function TagsPage() {
  const { posts, loading, error } = usePostIndex()
  useDocumentTitle('태그')
  const tags = collectTags(posts)

  return (
    <>
      <PageHero title="태그" subtitle={`${tags.size}개 태그`} />
      {loading && <div className="loading">불러오는 중…</div>}
      {error && <div className="empty-note">{error}</div>}
      {!loading && !error && (
        <div className="tag-cloud tag-cloud--large">
          {[...tags.entries()].map(([tag, count]) => (
            <Link key={tag} to={paths.tag(tag)} className="tag-pill">
              {tag}
              <span className="count">{count}</span>
            </Link>
          ))}
        </div>
      )}
    </>
  )
}

export default TagsPage
