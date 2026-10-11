import { useEffect } from 'react'

export const SITE_TITLE = 'Nephthys Blog'

/** 클라이언트 라우팅 시 문서 제목 갱신 (정적 페이지의 첫 제목은 프리렌더가 넣는다) */
export function useDocumentTitle(title?: string): void {
  useEffect(() => {
    document.title = title ? `${title} | ${SITE_TITLE}` : SITE_TITLE
  }, [title])
}
