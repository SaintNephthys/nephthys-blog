import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import AppFrame from './components/layout/AppFrame'
import HomePage from './pages/HomePage'
import PostsPage from './pages/PostsPage'
import CategoriesPage from './pages/CategoriesPage'
import TagsPage from './pages/TagsPage'
import TagPage from './pages/TagPage'
import BooksPage from './pages/BooksPage'
import CategoryPage from './pages/CategoryPage'
import SearchPage from './pages/SearchPage'

// 게시물 본문(그래프 마운트 등)은 열람 시에만 로드
const PostPage = lazy(() => import('./pages/PostPage'))
// 에디터는 로컬 dev 전용 — 프로덕션 빌드에서는 라우트와 청크가 모두 제거된다
const EditorPage = import.meta.env.DEV
  ? lazy(() => import('./pages/EditorPage'))
  : null

const loading = <div className="loading">불러오는 중…</div>

/**
 * 라우트 정의 — 브라우저(main.tsx, BrowserRouter)와 정적 프리렌더(entry-server.tsx,
 * StaticRouter)가 공유한다. 경로 형태는 lib/posts.ts의 paths와 일치해야 한다.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppFrame />}>
        <Route index element={<HomePage />} />
        <Route path="posts" element={<PostsPage />} />
        <Route
          path="post/:slug"
          element={
            <Suspense fallback={loading}>
              <PostPage />
            </Suspense>
          }
        />
        <Route path="categories" element={<CategoriesPage />} />
        <Route path="category/:category" element={<CategoryPage />} />
        <Route path="tags" element={<TagsPage />} />
        <Route path="tag/:tag" element={<TagPage />} />
        <Route path="books" element={<BooksPage />} />
        <Route path="search" element={<SearchPage />} />
        {EditorPage && (
          <Route
            path="editor"
            element={
              <Suspense fallback={loading}>
                <EditorPage />
              </Suspense>
            }
          />
        )}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
