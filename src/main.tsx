import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import 'katex/dist/katex.min.css'
import './theme/light.css'
import './theme/graph.css'
import './theme/dsviz.css'
import { AppRoutes } from './App.tsx'
import { primePostBody, primePostIndex, type PostIndex, type TocEntry } from './lib/posts'

const BASE = import.meta.env.BASE_URL // '/nephthys-blog/'

/**
 * 구 HashRouter 링크(#/post/x, #/search/q …)를 정적 경로로 옮긴다.
 * 이미 공유된 URL이 깨지지 않도록 하기 위한 하위 호환 — 이동이 필요하면 true.
 */
function redirectLegacyHash(): boolean {
  const hash = window.location.hash
  if (!hash.startsWith('#/')) return false
  const route = hash.slice(2)
  const search = /^search\/(.+)$/.exec(route)
  const target = search
    ? `search/?q=${search[1]}`
    : route === ''
      ? ''
      : `${route.replace(/\/$/, '')}${route.startsWith('editor') ? '' : '/'}`
  window.location.replace(BASE + target)
  return true
}

interface EmbeddedData {
  index: PostIndex
  post?: { slug: string; toc: TocEntry[] }
}

if (!redirectLegacyHash()) {
  const container = document.getElementById('root')!
  const app = (
    <StrictMode>
      <BrowserRouter basename={BASE.replace(/\/$/, '')}>
        <AppRoutes />
      </BrowserRouter>
    </StrictMode>
  )
  // 정적 프리렌더 페이지면 임베드된 데이터로 캐시를 채운 뒤 hydrate —
  // 첫 렌더가 서버 마크업과 같아야 한다. 본문 HTML은 중복 임베드하지 않고 DOM에서 읽는다.
  const dataEl = document.getElementById('__NEPHTHYS_DATA__')
  if (dataEl?.textContent) {
    const data = JSON.parse(dataEl.textContent) as EmbeddedData
    primePostIndex(data.index)
    if (data.post) {
      const html = container.querySelector('[data-post-html]')?.innerHTML ?? ''
      primePostBody(data.post.slug, { html, toc: data.post.toc })
    }
    hydrateRoot(container, app)
  } else {
    // dev 서버·404.html 폴백(프리렌더되지 않은 경로) — 클라이언트 렌더
    createRoot(container).render(app)
  }
}
