import { NavLink } from 'react-router-dom'
import FontSizeControl from '../widgets/FontSizeControl'
import { avatarUrl, paths } from '../../lib/posts'
import { usePostIndex } from '../../lib/usePostIndex'
import {
  IconBook,
  IconEdit,
  IconFolder,
  IconGithub,
  IconHome,
  IconPosts,
  IconRss,
  IconTag,
} from './icons'

// 새 내비 항목은 이 배열에 추가한다 — EDITOR(dev)는 아래에서 항상 마지막에 붙는다
const SITE_NAV_ITEMS = [
  { label: 'HOME', to: paths.home, icon: <IconHome /> },
  { label: 'POSTS', to: paths.posts, icon: <IconPosts /> },
  { label: 'CATEGORIES', to: paths.categories, icon: <IconFolder /> },
  { label: 'TAGS', to: paths.tags, icon: <IconTag /> },
  { label: 'BOOKS', to: paths.books, icon: <IconBook /> },
]

const NAV_ITEMS = [
  ...SITE_NAV_ITEMS,
  // 에디터는 로컬 dev 전용 페이지 — 배포된 사이트의 메뉴에는 노출되지 않는다
  ...(import.meta.env.DEV ? [{ label: 'EDITOR', to: '/editor', icon: <IconEdit /> }] : []),
]

export const GITHUB_URL = 'https://github.com/SaintNephthys/nephthys-blog'

interface SidebarProps {
  /** 1024px 미만에서 오버레이로 열린 상태 */
  open: boolean
  onNavigate: () => void
}

/**
 * 좌측 사이드바 — 프로필(아바타·사이트명·소개) + 주 메뉴 + 하단 링크·글씨 크기.
 * 1024px 이상에서는 고정 컬럼, 미만에서는 상단바 햄버거로 여닫는 오버레이 패널.
 */
function Sidebar({ open, onNavigate }: SidebarProps) {
  // 프로필 이미지는 인덱스의 site 설정에서 — 로딩 전(dev 첫 렌더)에는 빈 원으로 둬 기본 이미지가 깜빡이지 않게 한다
  const { site } = usePostIndex()
  return (
    <aside className={`sidebar${open ? ' sidebar--open' : ''}`} aria-label="사이트 메뉴">
      <div className="sidebar__profile">
        <NavLink to={paths.home} className="sidebar__avatar" onClick={onNavigate} aria-label="홈">
          {site && <img src={avatarUrl(site)} alt="" width="96" height="96" />}
        </NavLink>
        <NavLink to={paths.home} className="sidebar__title" onClick={onNavigate}>
          Nephthys Blog
        </NavLink>
        <p className="sidebar__subtitle">수학, 과학, 코드에 관한 기록</p>
      </div>

      <nav className="sidebar__nav" aria-label="주 메뉴">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === paths.home}
            className={({ isActive }) => `sidebar__link${isActive ? ' active' : ''}`}
            onClick={onNavigate}
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar__bottom">
        <div className="sidebar__links">
          <a href={GITHUB_URL} target="_blank" rel="noreferrer" aria-label="GitHub" title="GitHub">
            <IconGithub />
          </a>
          <a href={`${import.meta.env.BASE_URL}feed.xml`} aria-label="RSS 피드" title="RSS 피드">
            <IconRss />
          </a>
        </div>
        <FontSizeControl />
      </div>
    </aside>
  )
}

export default Sidebar
