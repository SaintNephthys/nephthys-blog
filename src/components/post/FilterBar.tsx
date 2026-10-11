import { Link } from 'react-router-dom'
import { collectCategories, paths } from '../../lib/posts'
import { usePostIndex } from '../../lib/usePostIndex'

interface FilterBarProps {
  /** 활성 알약 — 'ALL'(전체 목록) 또는 카테고리 이름. 생략 시 활성 없음 */
  active?: string
}

/** 목록 상단 카테고리 필터 — 알약(게시물 수, 0건 포함). 알약은 라우트 이동이라 URL 공유 가능 */
function FilterBar({ active }: FilterBarProps) {
  const { posts, categories: allNames } = usePostIndex()
  const categories = collectCategories(posts, allNames)

  return (
    <nav className="filter-bar" aria-label="카테고리 필터">
      <Link className={`filter-pill${active === 'ALL' ? ' active' : ''}`} to={paths.posts}>
        전체 <span className="count">{posts.length}</span>
      </Link>
      {[...categories.entries()].map(([name, count]) => (
        <Link
          key={name}
          className={`filter-pill${active === name ? ' active' : ''}${count === 0 ? ' filter-pill--empty' : ''}`}
          to={paths.category(name)}
        >
          {name} <span className="count">{count}</span>
        </Link>
      ))}
    </nav>
  )
}

export default FilterBar
