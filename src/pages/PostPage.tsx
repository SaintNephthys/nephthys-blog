import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PostViewer from '../components/post/PostViewer'
import ReadingProgress from '../components/post/ReadingProgress'
import TableOfContents from '../components/post/TableOfContents'
import {
  fetchPostBody,
  fetchPostIndex,
  getCachedPostBody,
  getCachedPostIndex,
  paths,
  type PostBody,
  type PostMeta,
} from '../lib/posts'
import { useDocumentTitle } from '../lib/useDocumentTitle'

interface LoadedPost {
  slug: string
  meta: PostMeta
  body: PostBody
  /** 날짜 내림차순 목록에서의 이웃 — older = 이전(과거) 글, newer = 다음(최신) 글 */
  older: PostMeta | null
  newer: PostMeta | null
}

function assemble(slug: string, posts: PostMeta[], body: PostBody): LoadedPost | null {
  const idx = posts.findIndex((p) => p.slug === slug)
  if (idx === -1) return null
  return {
    slug,
    meta: posts[idx],
    body,
    // index.json은 날짜 내림차순 — 다음 원소가 과거 글, 이전 원소가 최신 글
    older: posts[idx + 1] ?? null,
    newer: posts[idx - 1] ?? null,
  }
}

/** 캐시(프리렌더·hydration 데이터)로 즉시 조립 가능하면 첫 렌더부터 본문을 그린다 */
function fromCache(slug: string | undefined): LoadedPost | null {
  if (!slug) return null
  const index = getCachedPostIndex()
  const body = getCachedPostBody(slug)
  return index && body ? assemble(slug, index.posts, body) : null
}

function PostPage() {
  const { slug } = useParams<{ slug: string }>()
  const [loaded, setLoaded] = useState<LoadedPost | null>(() => fromCache(slug))
  const [failure, setFailure] = useState<{ slug: string; message: string } | null>(null)

  useEffect(() => {
    if (!slug) return
    let cancelled = false
    Promise.all([fetchPostIndex(), fetchPostBody(slug)])
      .then(([index, body]) => {
        if (cancelled) return
        const post = assemble(slug, index.posts, body)
        if (post) setLoaded(post)
        else setFailure({ slug, message: '게시물을 찾을 수 없습니다.' })
      })
      .catch((err: Error) => {
        if (!cancelled) setFailure({ slug, message: err.message })
      })
    return () => {
      cancelled = true
    }
  }, [slug])

  // slug가 바뀌면 이전 게시물/오류 상태는 무시하고 로딩으로 처리
  const post = loaded && loaded.slug === slug ? loaded : null
  const error = failure && failure.slug === slug ? failure.message : null
  useDocumentTitle(post?.meta.title)

  if (error) {
    return (
      <>
        <div className="empty-note">{error}</div>
        <p className="more-link more-link--center">
          <Link to={paths.posts}>← 게시물 목록으로</Link>
        </p>
      </>
    )
  }

  if (!post) {
    return <div className="loading">불러오는 중…</div>
  }

  return (
    <div className="post-layout">
      <ReadingProgress />
      <div className="post-layout__main">
        <PostViewer meta={post.meta} html={post.body.html} />
        {(post.older || post.newer) && (
          <nav className="post-nav" aria-label="이전/다음 글">
            {post.older ? (
              <Link className="post-nav__card" to={paths.post(post.older.slug)}>
                <span className="post-nav__dir">이전 글</span>
                <span className="post-nav__title">{post.older.title}</span>
              </Link>
            ) : (
              <span aria-hidden="true" />
            )}
            {post.newer && (
              <Link className="post-nav__card post-nav__card--next" to={paths.post(post.newer.slug)}>
                <span className="post-nav__dir">다음 글</span>
                <span className="post-nav__title">{post.newer.title}</span>
              </Link>
            )}
          </nav>
        )}
      </div>
      <aside className="post-layout__aside">
        <TableOfContents entries={post.body.toc} />
      </aside>
    </div>
  )
}

export default PostPage
