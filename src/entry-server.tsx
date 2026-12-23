/**
 * 정적 프리렌더 진입점 — `vite build --ssr`로 번들되어 scripts/prerender.mjs가
 * 라우트마다 호출한다. 브라우저 진입점(main.tsx)과 같은 AppRoutes를 렌더하고,
 * 데이터는 모듈 캐시(prime*)로 동기 공급해 hydration 첫 렌더와 일치시킨다.
 */
import { StrictMode } from 'react'
import { prerender } from 'react-dom/static'
import { StaticRouter } from 'react-router'
import { AppRoutes } from './App'
import { primePostBody, primePostIndex, type PostBody, type PostIndex } from './lib/posts'

export async function render(
  url: string,
  data: { index: PostIndex; post?: { slug: string; body: PostBody } },
): Promise<string> {
  primePostIndex(data.index)
  if (data.post) primePostBody(data.post.slug, data.post.body)
  const base = import.meta.env.BASE_URL.replace(/\/$/, '')
  // prerender는 lazy 라우트(PostPage) 등 모든 Suspense가 풀릴 때까지 기다린다
  const { prelude } = await prerender(
    <StrictMode>
      <StaticRouter basename={base} location={base + url}>
        <AppRoutes />
      </StaticRouter>
    </StrictMode>,
    // 기본값(약 12KB)보다 큰 본문은 숨긴 채 내보내고 스크립트로 꺼낸다 — JS 없이도 보이도록 항상 제자리에 쓴다
    { progressiveChunkSize: Number.MAX_SAFE_INTEGER },
  )
  return new Response(prelude).text()
}
