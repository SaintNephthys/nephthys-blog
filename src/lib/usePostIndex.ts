import { useEffect, useState } from 'react'
import {
  fetchPostIndex,
  getCachedPostIndex,
  subscribePostIndex,
  type PostMeta,
  type SiteInfo,
} from './posts'

interface PostIndexState {
  posts: PostMeta[]
  /** 전체 카테고리 이름 (게시물 0개 카테고리 포함) */
  categories: string[]
  /** 사이트 설정(프로필 이미지 등) — 로딩 전에는 null */
  site: SiteInfo | null
  loading: boolean
  error: string | null
}

/** 캐시가 채워져 있으면(프리렌더·hydration) 첫 렌더부터 데이터로 그린다 */
function initialState(): PostIndexState {
  const cached = getCachedPostIndex()
  return cached
    ? { posts: cached.posts, categories: cached.categories, site: cached.site, loading: false, error: null }
    : { posts: [], categories: [], site: null, loading: true, error: null }
}

export function usePostIndex(): PostIndexState {
  const [state, setState] = useState<PostIndexState>(initialState)
  // invalidatePostIndex()가 호출되면 version이 올라가 재조회 effect가 다시 실행된다
  const [version, setVersion] = useState(0)

  useEffect(() => subscribePostIndex(() => setVersion((v) => v + 1)), [])

  useEffect(() => {
    let cancelled = false
    fetchPostIndex()
      .then(({ posts, categories, site }) => {
        if (!cancelled) setState({ posts, categories, site, loading: false, error: null })
      })
      .catch((err: Error) => {
        if (!cancelled)
          setState({ posts: [], categories: [], site: null, loading: false, error: err.message })
      })
    return () => {
      cancelled = true
    }
  }, [version])

  return state
}
