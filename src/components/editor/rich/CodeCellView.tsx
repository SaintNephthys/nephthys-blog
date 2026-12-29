import { NodeViewContent, NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react'
import { codeLangOptions, normalizeCodeLang } from './codeBlock'

/** 코드 셀 — 맨 위에 언어 선택, 그 아래에 코드 칸과 출력 칸 */
function CodeCellView({ node, editor, getPos, deleteNode, selected }: ReactNodeViewProps) {
  const code = node.child(0)
  const lang = normalizeCodeLang(code.attrs.language as string | null)

  const setLang = (language: string) => {
    const pos = getPos()
    if (pos === undefined) return
    editor.commands.command(({ tr }) => {
      // setNodeAttribute로 바꾸면 구문 색 플러그인이 변화를 알아채지 못한다
      tr.setNodeMarkup(pos + 1, undefined, { ...code.attrs, language: language || null })
      return true
    })
  }

  const classes = ['rcell']
  if (selected) classes.push('is-selected')
  if (code.childCount === 0) classes.push('rcell--no-code')
  if (node.child(1).childCount === 0) classes.push('rcell--no-output')

  return (
    <NodeViewWrapper className={classes.join(' ')}>
      <div className="rcell__head" contentEditable={false}>
        <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label="코드 셀 언어">
          {codeLangOptions(lang).map((l) => (
            <option key={l} value={l}>
              {l || '(일반 텍스트)'}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => deleteNode()}>
          삭제
        </button>
      </div>
      <NodeViewContent />
    </NodeViewWrapper>
  )
}

export default CodeCellView
