/**
 * 코드 셀 — 노트북(Jupyter·Colab)처럼 코드와 그 출력 결과를 한 덩어리로 보여 준다.
 * 코드를 실행하지는 않는다. 출력은 쓰는 사람이 직접 넣은 글자다. 원본 규격:
 *   <div data-code-cell><pre><code class="language-x">코드</code></pre><pre data-cell-output><samp>출력</samp></pre></div>
 * 코드부는 일반 코드 블록(codeBlock.ts)을 그대로 쓰므로 구문 색과 들여쓰기 규칙이 같다.
 */
import { mergeAttributes, Node, type Editor } from '@tiptap/core'
import type { Node as PMNode } from '@tiptap/pm/model'
import { TextSelection, type EditorState } from '@tiptap/pm/state'
import { ReactNodeViewRenderer } from '@tiptap/react'
import CodeCellView from './CodeCellView'
import { insertBlock } from './sceneDraftNode'

const DEFAULT_LANG = 'python'

/** 커서가 코드 셀 안에 있으면 그 셀과 커서가 있는 칸 */
function cellAt(state: EditorState) {
  const { $from, $to, empty } = state.selection
  if ($from.depth < 2 || $from.node(-1).type.name !== 'codeCell' || !$from.sameParent($to)) return null
  return {
    cell: $from.node(-1),
    before: $from.before(-1),
    after: $from.after(-1),
    inCode: $from.index(-1) === 0,
    atStart: empty && $from.parentOffset === 0,
    atEnd: empty && $from.parentOffset === $from.parent.content.size,
    /** 출력 칸의 첫 자리 */
    output: $from.start(-1) + $from.node(-1).child(0).nodeSize + 1,
  }
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    codeCell: {
      /** 커서가 코드 셀 안이면 셀 뒤에 새 문단을 만들어 옮긴다 — 다른 것을 삽입할 때 셀이 쪼개지지 않게 한다 */
      leaveCell: () => ReturnType
    }
  }
}

export const CodeOutput = Node.create({
  name: 'codeOutput',
  content: 'text*',
  marks: '',
  code: true,
  defining: true,

  parseHTML() {
    // 일반 코드 블록(pre) 규칙보다 먼저 매칭
    return [{ tag: 'pre[data-cell-output]', priority: 100, preserveWhitespace: 'full' }]
  },

  renderHTML({ HTMLAttributes }) {
    // samp로 감싸야 첫 줄이 빈 출력도 보존된다 — HTML 파서는 <pre> 바로 뒤의 줄바꿈을 버린다
    return ['pre', mergeAttributes(HTMLAttributes, { 'data-cell-output': '' }), ['samp', 0]]
  },
})

export const CodeCell = Node.create({
  name: 'codeCell',
  // 코드 블록의 단축키보다 먼저 처리한다
  priority: 200,
  group: 'block',
  content: 'codeBlock codeOutput',
  // 안에서 지우거나 줄을 바꿔도 바깥 글과 합쳐지지 않는다
  isolating: true,
  defining: true,

  parseHTML() {
    return [{ tag: 'div[data-code-cell]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-code-cell': '' }), 0]
  },

  addNodeView() {
    return ReactNodeViewRenderer(CodeCellView)
  },

  addCommands() {
    return {
      leaveCell:
        () =>
        ({ state, tr }) => {
          const at = cellAt(state)
          if (!at) return true
          tr.insert(at.after, state.schema.nodes.paragraph.create())
          tr.setSelection(TextSelection.create(tr.doc, at.after + 1)).scrollIntoView()
          return true
        },
    }
  },

  addKeyboardShortcuts() {
    // 노트북의 실행 키처럼 코드 → 출력 → 셀 다음 줄로 넘어간다
    const next = ({ editor }: { editor: Editor }) => {
      const at = cellAt(editor.state)
      if (!at) return false
      if (at.inCode) return editor.commands.setTextSelection(at.output)
      return editor.commands.leaveCell()
    }
    // 두 칸의 경계에서는 지우지 않는다. 다 비운 셀은 코드 칸의 Backspace로 지운다
    const backspace = ({ editor }: { editor: Editor }) => {
      const at = cellAt(editor.state)
      if (!at?.atStart) return false
      if (at.inCode && at.cell.textContent === '') {
        return editor
          .chain()
          .insertContentAt({ from: at.before, to: at.after }, { type: 'paragraph' })
          .setTextSelection(at.before + 1)
          .run()
      }
      return true
    }
    const del = ({ editor }: { editor: Editor }) => cellAt(editor.state)?.atEnd ?? false
    const inCell = ({ editor }: { editor: Editor }) => cellAt(editor.state) !== null
    return {
      'Mod-Enter': next,
      'Shift-Enter': next,
      Backspace: backspace,
      'Mod-Backspace': backspace,
      'Alt-Backspace': backspace,
      Delete: del,
      'Mod-Delete': del,
      'Alt-Delete': del,
      // 글의 맨 앞에 있는 셀 위로 나갈 자리를 만든다
      ArrowUp: ({ editor }) => {
        const at = cellAt(editor.state)
        if (!at?.atStart || !at.inCode || at.before > 0) return false
        return editor.commands.insertDefaultBlock({ pos: 0 })
      },
      // 문단 모양을 바꾸는 단축키는 셀에서 쓰지 않는다 — 코드의 언어가 지워진다
      ...Object.fromEntries(['0', '1', '2', '3', '4', 'c'].map((key) => [`Mod-Alt-${key}`, inCell])),
    }
  },
})

/** 커서 자리에 빈 코드 셀을 넣고 코드 칸에 커서를 둔다 */
export function insertCodeCell(editor: Editor) {
  const cells = () => {
    const found = new Map<PMNode, number>()
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name === 'codeCell') found.set(node, pos)
    })
    return found
  }
  const old = cells()
  insertBlock(editor, {
    type: 'codeCell',
    content: [{ type: 'codeBlock', attrs: { language: DEFAULT_LANG } }, { type: 'codeOutput' }],
  })
  const added = [...cells()].find(([node]) => !old.has(node))
  if (!added) return
  const { tr } = editor.state
  editor.view.dispatch(tr.setSelection(TextSelection.create(tr.doc, added[1] + 2)).scrollIntoView())
}
