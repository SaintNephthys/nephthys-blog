import { Link } from 'react-router-dom'
import { formatDate, paths, type PostMeta } from '../../lib/posts'
import { IconCalendar, IconClock, IconFolder } from '../layout/icons'

interface PostCardProps {
  post: PostMeta
}

/**
 * 게시물 카드 — 제목 → 요약(2줄 말줄임) → 메타(날짜·카테고리·읽기 시간).
 * 중첩 <a>는 HTML 명세 위반이므로 카드는 article로 두고, 제목 링크의 ::after
 * 오버레이가 카드 전체 클릭을 담당한다. 카테고리 링크는 z-index로 오버레이 위에 뜬다.
 */
function PostCard({ post }: PostCardProps) {
  return (
    <article className="post-card">
      <h2 className="post-card__title">
        <Link to={paths.post(post.slug)} className="post-card__link">
          {post.title}
        </Link>
      </h2>
      {post.summary && <p className="post-card__summary">{post.summary}</p>}
      <div className="post-card__meta">
        <span className="meta-item">
          <IconCalendar />
          <time dateTime={post.date}>{formatDate(post.date)}</time>
        </span>
        {post.category && (
          <Link to={paths.category(post.category)} className="meta-item meta-item--link">
            <IconFolder />
            {post.category}
          </Link>
        )}
        <span className="meta-item">
          <IconClock />
          {post.readMinutes}분
        </span>
      </div>
    </article>
  )
}

export default PostCard
