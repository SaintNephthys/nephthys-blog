import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import SidePanel from './SidePanel'
import TopBar from './TopBar'
import { usePostIndex } from '../../lib/usePostIndex'

/**
 * 전체 레이아웃 골격 — 좌측 사이드바 + (상단바 / 본문 / 푸터) 컬럼.
 * 라우트를 보고 본문 캔버스를 스위칭한다:
 *   목록 라우트 = 본문 + 우측 패널(최근 글·인기 태그), 게시물 = 본문 + 목차(PostPage 소유),
 *   에디터 = 폭 제한 없는 넓은 캔버스.
 */
function AppFrame() {
  const { pathname } = useLocation()
  const { posts } = usePostIndex()
  // 저작권 연도는 데이터에서 — 빌드 시점과 열람 시점의 시계가 달라도 hydration이 일치한다
  const year = posts[0]?.date.slice(0, 4) ?? '2026'
  // 사이드바 오버레이(1024px 미만)는 열린 시점의 경로를 함께 저장 — 이동하면 자동으로 닫힌 상태가 된다
  const [menuAt, setMenuAt] = useState<string | null>(null)
  const menuOpen = menuAt === pathname

  const wide = pathname.startsWith('/editor')
  const post = pathname.startsWith('/post/')
  const withPanel = !wide && !post

  return (
    <div className="app">
      <Sidebar open={menuOpen} onNavigate={() => setMenuAt(null)} />
      {menuOpen && (
        <button type="button" className="scrim" onClick={() => setMenuAt(null)} aria-label="메뉴 닫기" />
      )}
      <div className="app-main">
        <TopBar onMenu={() => setMenuAt(pathname)} />
        <div
          className={`app-body${wide ? ' app-body--wide' : ''}${withPanel ? ' app-body--panel' : ''}`}
        >
          <main className="app-content" key={pathname}>
            <Outlet />
          </main>
          {withPanel && <SidePanel />}
        </div>
        <footer className="app-footer">
          <p>
            © {year} Nephthys · Built with React &amp; Vite · Hosted on GitHub Pages
          </p>
        </footer>
      </div>
    </div>
  )
}

export default AppFrame
