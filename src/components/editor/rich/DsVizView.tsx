import { NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react'
import { lazy, Suspense } from 'react'
import { useRichEditorEnv } from './context'

const DsViz = lazy(() => import('../../post/dsviz/DsViz'))

/**
 * 자료구조 시각화 노드 — HTML 원본 규격: <pre data-dsviz>DSL</pre>.
 * 에디터에서도 게시물과 같은 DsViz로 재생되고, hover 시 편집·삭제 칩을 띄운다(칩 스타일은 그래프 노드와 공용).
 */
function DsVizView({ node, updateAttributes, deleteNode, selected }: ReactNodeViewProps) {
  const { openDsViz } = useRichEditorEnv()
  const spec = String(node.attrs.spec ?? '')

  return (
    <NodeViewWrapper className={`rgraph rdsviz${selected ? ' is-selected' : ''}`} data-drag-handle="">
      <div className="rgraph__chips" contentEditable={false}>
        <button type="button" onClick={() => openDsViz(spec, (next) => updateAttributes({ spec: next }))}>
          시각화 편집
        </button>
        <button type="button" onClick={() => deleteNode()}>
          삭제
        </button>
      </div>
      <div className="rdsviz__body" contentEditable={false}>
        <Suspense fallback={<div className="dsviz-embed" />}>
          <DsViz spec={spec} />
        </Suspense>
      </div>
    </NodeViewWrapper>
  )
}

export default DsVizView
