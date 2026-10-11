import { NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react'
import katex from 'katex'
import { useMemo } from 'react'

/**
 * 수식 노드 — HTML 원본 규격: <span data-math="inline">LaTeX</span> / <div data-math="block">LaTeX</div>.
 * 에디터에서는 KaTeX로 렌더하고, 노드를 선택하면 아래에 LaTeX 입력란이 열린다.
 * (공개 페이지의 KaTeX 렌더는 빌드 시점 — scripts/post-html.mjs)
 */
function MathView({ node, updateAttributes, selected, deleteNode }: ReactNodeViewProps) {
  const block = node.type.name === 'mathBlock'
  const latex = String(node.attrs.latex ?? '')
  const rendered = useMemo(
    () =>
      latex.trim()
        ? katex.renderToString(latex, { displayMode: block, throwOnError: false })
        : '',
    [latex, block],
  )

  return (
    <NodeViewWrapper
      as={block ? 'div' : 'span'}
      className={`rmath${block ? ' rmath--block' : ''}${selected ? ' is-selected' : ''}`}
    >
      <span
        className="rmath__render"
        contentEditable={false}
        // KaTeX 출력(신뢰된 로컬 렌더)
        dangerouslySetInnerHTML={{ __html: rendered || '<span class="rmath__empty">수식</span>' }}
      />
      {selected && (
        <span className="rmath__editor" contentEditable={false}>
          {block ? (
            <textarea
              value={latex}
              autoFocus
              rows={Math.min(8, Math.max(2, latex.split('\n').length))}
              placeholder="LaTeX (예: \int_0^1 x^2\,dx)"
              onChange={(e) => updateAttributes({ latex: e.target.value })}
              spellCheck={false}
            />
          ) : (
            <input
              value={latex}
              autoFocus
              placeholder="LaTeX (예: E = mc^2)"
              onChange={(e) => updateAttributes({ latex: e.target.value })}
              spellCheck={false}
            />
          )}
          <button type="button" onClick={() => deleteNode()} title="수식 삭제">
            삭제
          </button>
        </span>
      )}
    </NodeViewWrapper>
  )
}

export default MathView
