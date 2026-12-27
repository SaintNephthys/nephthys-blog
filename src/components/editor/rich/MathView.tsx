import { NodeSelection, TextSelection } from '@tiptap/pm/state'
import { NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react'
import katex from 'katex'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'

/** 입력칸이 보낸 변경이라는 표시 — 실행 취소처럼 밖에서 바뀐 값과 구별한다 */
const FROM_INPUT = 'mathInput'

/**
 * 수식 노드 — HTML 원본 규격: <span data-math="inline">LaTeX</span> / <div data-math="block">LaTeX</div>.
 * 에디터에서는 KaTeX로 렌더하고, 노드를 선택하면 아래에 LaTeX 입력란이 열린다.
 * (공개 페이지의 KaTeX 렌더는 빌드 시점 — scripts/post-html.mjs)
 */
function MathView(props: ReactNodeViewProps) {
  const { node, selected } = props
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
      {selected && <MathInput {...props} block={block} latex={latex} />}
    </NodeViewWrapper>
  )
}

/**
 * LaTeX 입력란. 입력 중인 값은 여기서 직접 갖는다 — 노드의 값은 한 박자 늦게 돌아오므로
 * 그 값을 그대로 보여 주면 커서가 끝으로 튀고 한글 조합이 깨진다.
 */
function MathInput({ editor, getPos, deleteNode, block, latex }: ReactNodeViewProps & { block: boolean; latex: string }) {
  const [draft, setDraft] = useState(latex)
  const panelRef = useRef<HTMLSpanElement>(null)
  const fieldRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null)

  useEffect(() => {
    const field = fieldRef.current
    field?.focus()
    field?.setSelectionRange(field.value.length, field.value.length)
  }, [])

  // 입력칸 밖에서 값이 바뀌면(도구바의 실행 취소 등) 따라간다
  useEffect(() => {
    const follow = ({ transaction }: { transaction: typeof editor.state.tr }) => {
      if (!transaction.docChanged || transaction.getMeta(FROM_INPUT)) return
      const pos = getPos()
      const now = pos === undefined ? null : transaction.doc.nodeAt(pos)
      if (now && 'latex' in now.attrs) setDraft(String(now.attrs.latex))
    }
    editor.on('transaction', follow)
    return () => {
      editor.off('transaction', follow)
    }
  }, [editor, getPos])

  // 줄 끝의 수식에서 입력란이 지면 밖으로 나가지 않게 당긴다 (수식 폭이 바뀌면 다시 잰다)
  useLayoutEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    panel.style.marginLeft = ''
    const over = panel.getBoundingClientRect().right - editor.view.dom.getBoundingClientRect().right
    if (over > 0) panel.style.marginLeft = `${-over}px`
  }, [editor, latex])

  const change = (value: string) => {
    setDraft(value)
    const pos = getPos()
    if (pos === undefined) return
    // 노드를 바꾸면 인라인에서는 선택이 풀려 입력란이 닫히므로 다시 선택한다
    const tr = editor.state.tr.setNodeMarkup(pos, undefined, { latex: value }).setMeta(FROM_INPUT, true)
    editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, pos)))
  }

  /** 입력을 끝내고 커서를 수식 뒤로 옮긴다. 빈 수식은 선택이 떠날 때 지워진다(nodes.ts) */
  const finish = (newLine: boolean) => {
    const pos = getPos()
    const node = pos === undefined ? null : editor.state.doc.nodeAt(pos)
    if (pos === undefined || !node) return
    const { tr } = editor.state
    const after = pos + node.nodeSize
    if (block && newLine && node.attrs.latex.trim() && !tr.doc.nodeAt(after)?.isTextblock) {
      tr.insert(after, editor.schema.nodes.paragraph.create())
    }
    editor.view.dispatch(tr.setSelection(TextSelection.near(tr.doc.resolve(after))).scrollIntoView())
    editor.view.focus()
  }

  const onKeyDown = (e: KeyboardEvent) => {
    // 한글 조합을 확정하는 Enter는 끝내기가 아니다 (Safari는 조합이 끝난 뒤 229로 알린다)
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    const enter = e.key === 'Enter' && (!block || e.metaKey || e.ctrlKey)
    if (!enter && e.key !== 'Escape') return
    e.preventDefault()
    finish(enter)
  }

  const field = {
    ref: fieldRef,
    value: draft,
    onChange: (e: { target: { value: string } }) => change(e.target.value),
    onKeyDown,
    spellCheck: false,
    'aria-label': 'LaTeX',
  }

  return (
    <span ref={panelRef} className="rmath__editor" contentEditable={false}>
      {block ? (
        <textarea
          {...field}
          rows={Math.min(8, Math.max(2, draft.split('\n').length))}
          placeholder="LaTeX (예: \int_0^1 x^2\,dx)"
        />
      ) : (
        <input {...field} placeholder="LaTeX (예: E = mc^2)" />
      )}
      <button type="button" onClick={() => finish(true)} title={block ? '입력 끝내기 (⌘/Ctrl+Enter)' : '입력 끝내기 (Enter)'}>
        완료
      </button>
      <button
        type="button"
        onClick={() => {
          deleteNode()
          editor.view.focus()
        }}
        title="수식 삭제"
      >
        삭제
      </button>
    </span>
  )
}

export default MathView
