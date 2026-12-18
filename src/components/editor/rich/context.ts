import { createContext, useContext } from 'react'

/**
 * 리치 에디터 노드 뷰(이미지·그래프)가 쓰는 에디터 외부 기능 — EditorContent 하위
 * 노드 뷰는 React 포털로 렌더되므로 RichEditor가 제공하는 컨텍스트를 그대로 읽는다.
 */
export interface RichEditorEnv {
  /** 게시물 이미지 디렉터리 URL — 본문의 상대 src(파일명)를 해석한다 */
  assetBase: string
  /** 그래프 작성 창 열기 — initialSpec이 있으면 편집, apply가 결과를 반영한다 */
  openGraph: (initialSpec: string | undefined, apply: (spec: string) => void) => void
  /** 자료구조 시각화 작성 창 열기 — initialSpec이 있으면 편집 */
  openDsViz: (initialSpec: string | undefined, apply: (spec: string) => void) => void
  /** 로컬 도형 SVG 재편집 (DrawComposer) */
  editDrawing: (fileName: string) => void
}

export const RichEditorContext = createContext<RichEditorEnv>({
  assetBase: '',
  openGraph: () => {},
  openDsViz: () => {},
  editDrawing: () => {},
})

export const useRichEditorEnv = () => useContext(RichEditorContext)

/** 외부 URL·절대 경로·data URI가 아닌 상대 참조(게시물 이미지 파일명) */
export const isRelativeSrc = (src: string) => /^(?![a-z][a-z0-9+.-]*:|\/|#)/i.test(src)
