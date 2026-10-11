import { Link } from 'react-router-dom'
import { formatDate, paths, type PostMeta } from '../../lib/posts'
import { IconCalendar, IconClock, IconFolder } from '../layout/icons'
import PostContent from './PostContent'
import TagList from './TagList'

interface PostViewerProps {
  meta: PostMeta
  html: string
}

function PostViewer({ meta, html }: PostViewerProps) {
  return (
    <article className="post-view">
      <header className="post-view__header">
        <h1 className="post-view__title">{meta.title}</h1>
        {meta.summary && <p className="post-view__summary">{meta.summary}</p>}
        <div className="post-view__meta">
          <span className="meta-item">
            <IconCalendar />
            <time dateTime={meta.date}>{formatDate(meta.date)}</time>
          </span>
          {meta.category && (
            <Link to={paths.category(meta.category)} className="meta-item meta-item--link">
              <IconFolder />
              {meta.category}
            </Link>
          )}
          <span className="meta-item">
            <IconClock />
            {meta.readMinutes}분 분량
          </span>
        </div>
      </header>
      <PostContent html={html} />
      {meta.tags.length > 0 && (
        <footer className="post-view__tags">
          <TagList tags={meta.tags} />
        </footer>
      )}
    </article>
  )
}

export default PostViewer
