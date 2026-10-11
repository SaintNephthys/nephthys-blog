import { Link } from 'react-router-dom'
import { paths } from '../../lib/posts'

interface TagListProps {
  tags: string[]
}

function TagList({ tags }: TagListProps) {
  if (tags.length === 0) return null
  return (
    <div className="tag-cloud">
      {tags.map((tag) => (
        <Link key={tag} to={paths.tag(tag)} className="tag-pill">
          {tag}
        </Link>
      ))}
    </div>
  )
}

export default TagList
