import { useEffect, useMemo, useRef } from 'react'
import { createRoot, type Root } from 'react-dom/client'

interface PostContentProps {
  /** 빌드가 렌더한 공개 HTML (수식·코드 하이라이팅 완료) */
  html: string
}

/**
 * 게시물 본문 — 빌드 산출 HTML을 그대로 꽂고, 상호작용이 필요한 부분만 붙인다:
 *   - .codeblock__copy 버튼: 위임 클릭 핸들러로 코드 복사
 *   - .graph-embed[data-graph]: FunctionGraph(동적 import 청크 — d3는 그래프 있는 글에서만 로드)를 마운트
 *   - .dsviz-embed[data-dsviz]: 자료구조 시각화 DsViz(동적 import 청크)를 마운트
 * data-post-html 속성은 hydration 시 main.tsx가 본문을 DOM에서 다시 읽는 표식이다.
 */
function PostContent({ html }: PostContentProps) {
  const ref = useRef<HTMLDivElement>(null)
  // 객체 동일성을 고정해야 한다 — 매 렌더 새 { __html }을 넘기면 React가 재렌더마다
  // innerHTML을 다시 써서 마운트해 둔 그래프가 지워진다
  const inner = useMemo(() => ({ __html: html }), [html])

  useEffect(() => {
    const host = ref.current
    if (!host) return

    const onClick = (e: MouseEvent) => {
      const btn = (e.target as Element).closest<HTMLButtonElement>('.codeblock__copy')
      if (!btn) return
      const code = btn.closest('.codeblock')?.querySelector('code')
      if (!code) return
      void navigator.clipboard.writeText(code.innerText).then(() => {
        btn.textContent = '복사됨'
        btn.classList.add('copied')
        setTimeout(() => {
          btn.textContent = '복사'
          btn.classList.remove('copied')
        }, 1500)
      })
    }
    host.addEventListener('click', onClick)

    let cancelled = false
    const roots: Root[] = []
    const mounts = host.querySelectorAll<HTMLElement>('.graph-embed[data-graph]')
    if (mounts.length > 0) {
      void import('./graph/FunctionGraph').then(({ default: FunctionGraph }) => {
        if (cancelled) return
        mounts.forEach((mount) => {
          const root = createRoot(mount)
          root.render(<FunctionGraph spec={mount.dataset.graph ?? ''} />)
          roots.push(root)
        })
      })
    }
    const vizMounts = host.querySelectorAll<HTMLElement>('.dsviz-embed[data-dsviz]')
    if (vizMounts.length > 0) {
      void import('./dsviz/DsViz').then(({ default: DsViz }) => {
        if (cancelled) return
        vizMounts.forEach((mount) => {
          const root = createRoot(mount)
          root.render(<DsViz spec={mount.dataset.dsviz ?? ''} />)
          roots.push(root)
        })
      })
    }

    return () => {
      cancelled = true
      host.removeEventListener('click', onClick)
      // 렌더 도중 동기 unmount 경고를 피해 다음 틱에 해제
      setTimeout(() => roots.forEach((r) => r.unmount()))
    }
  }, [html])

  return (
    <div
      ref={ref}
      className="post-content"
      data-post-html=""
      dangerouslySetInnerHTML={inner}
    />
  )
}

export default PostContent
