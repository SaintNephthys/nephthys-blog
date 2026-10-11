import { NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react'
import { lazy, Suspense } from 'react'
import { useRichEditorEnv } from './context'

const FunctionGraph = lazy(() => import('../../post/graph/FunctionGraph'))

/**
 * 인터랙티브 그래프 노드 — HTML 원본 규격: <pre data-graph>DSL</pre>.
 * 에디터에서도 게시물과 같은 FunctionGraph로 렌더하고, hover 시 편집·삭제 칩을 띄운다.
 * 편집은 GraphComposer(팔레트 + DSL 버퍼 + 실시간 미리보기)가 담당한다.
 */
function GraphView({ node, updateAttributes, deleteNode, selected }: ReactNodeViewProps) {
  const { openGraph } = useRichEditorEnv()
  const spec = String(node.attrs.spec ?? '')

  return (
    <NodeViewWrapper className={`rgraph${selected ? ' is-selected' : ''}`} data-drag-handle="">
      <div className="rgraph__chips" contentEditable={false}>
        <button type="button" onClick={() => openGraph(spec, (next) => updateAttributes({ spec: next }))}>
          그래프 편집
        </button>
        <button type="button" onClick={() => deleteNode()}>
          삭제
        </button>
      </div>
      <div className="rgraph__body" contentEditable={false}>
        <Suspense fallback={<div className="fngraph fngraph--loading">그래프 불러오는 중…</div>}>
          <FunctionGraph spec={spec} />
        </Suspense>
      </div>
    </NodeViewWrapper>
  )
}

export default GraphView
