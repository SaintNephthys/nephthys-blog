/**
 * 리치 에디터 커스텀 노드 정의 — HTML 원본 규격(scripts/post-html.mjs 상단 주석)과
 * 1:1로 대응한다. 노드 뷰(React 컴포넌트)는 각 *View.tsx가 담당한다.
 *   mathInline  <span data-math="inline">LaTeX</span>
 *   mathBlock   <div data-math="block">LaTeX</div>
 *   graph       <pre data-graph>DSL</pre>
 *   image       <img src="파일명" alt="…" data-size="50">  (인라인 — <p><img><br>글</p> 왕복 보존)
 * 규격은 게시물 파일에 영속되므로 parseHTML/renderHTML은 widening만 허용한다.
 */
import { mergeAttributes, Node } from '@tiptap/core'
import Image from '@tiptap/extension-image'
import type { Node as PMNode } from '@tiptap/pm/model'
import { NodeSelection, Plugin, TextSelection } from '@tiptap/pm/state'
import { ReactNodeViewRenderer } from '@tiptap/react'
import GraphView from './GraphView'
import ImageView from './ImageView'
import MathView from './MathView'

const stopInputs = ({ event }: { event: Event }) =>
  (event.target as HTMLElement).closest?.('input, textarea, button') != null

const isMath = (node: PMNode) => node.type.name === 'mathInline' || node.type.name === 'mathBlock'

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    math: {
      /** 커서 자리에 수식을 넣고 입력란을 연다. 선택한 글자가 있으면 그 글자를 수식으로 바꾼다 */
      insertMath: (block: boolean) => ReturnType
      /** 수식이 선택돼 있으면 커서를 그 뒤로 옮긴다 — 다른 것을 삽입할 때 쓰던 수식을 덮어쓰지 않게 한다 */
      leaveMath: () => ReturnType
    }
  }
}

export const MathInline = Node.create({
  name: 'mathInline',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    // 값은 요소의 텍스트로 직렬화한다(renderHTML) — HTML 속성으로는 내보내지 않는다
    return { latex: { default: '', rendered: false } }
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-math="inline"]',
        getAttrs: (el) => ({ latex: (el as HTMLElement).textContent ?? '' }),
      },
    ]
  },

  renderHTML({ node, HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { 'data-math': 'inline' }), node.attrs.latex]
  },

  renderText({ node }) {
    return `$${node.attrs.latex}$`
  },

  addNodeView() {
    return ReactNodeViewRenderer(MathView, { stopEvent: stopInputs })
  },

  addCommands() {
    return {
      // 삽입한 수식 노드를 바로 선택해 LaTeX 입력란이 열린 상태로 둔다
      insertMath:
        (block) =>
        ({ chain, state }) => {
          const type = block ? 'mathBlock' : 'mathInline'
          const { selection, doc } = state
          const { $from, $to, from, to } = selection
          // 한 문단 안에서 선택한 글자는 수식의 처음 내용이 된다. 그 밖의 선택(쓰던 수식·이미지·여러 문단)은
          // 바꿔치기하지 않고 그 뒤에 넣는다
          const inText = selection instanceof TextSelection && $from.sameParent($to)
          const latex = inText
            ? doc.textBetween(from, to, ' ', (leaf) => (isMath(leaf) ? leaf.attrs.latex : '')).trim()
            : ''
          return chain()
            .insertContentAt(inText ? { from, to } : to, { type, attrs: { latex } })
            .command(({ tr }) => {
              // 블록은 삽입하면 바로 선택된다. 앞에 다른 수식이 있을 수 있으므로 먼저 확인한다
              if (tr.selection instanceof NodeSelection && tr.selection.node.type.name === type) return true
              const { $from } = tr.selection
              const before = $from.nodeBefore
              if (before?.type.name === type) {
                tr.setSelection(NodeSelection.create(tr.doc, $from.pos - before.nodeSize))
                return true
              }
              let found = -1
              tr.doc.nodesBetween(Math.max(0, $from.pos - 4), $from.pos, (node, pos) => {
                if (node.type.name === type) found = pos
              })
              if (found >= 0) tr.setSelection(NodeSelection.create(tr.doc, found))
              return true
            })
            .run()
        },
      leaveMath:
        () =>
        ({ tr }) => {
          const { selection } = tr
          if (selection instanceof NodeSelection && isMath(selection.node)) {
            tr.setSelection(TextSelection.near(selection.$to))
          }
          return true
        },
    }
  },

  // 비워 둔 채 떠난 수식은 지운다 — 인라인과 블록 모두 여기서 처리한다
  addProseMirrorPlugins() {
    return [
      new Plugin({
        appendTransaction: (transactions, old, state) => {
          if (!(old.selection instanceof NodeSelection) || !isMath(old.selection.node)) return null
          const pos = transactions.reduce((at, tr) => tr.mapping.map(at), old.selection.from)
          const node = state.doc.nodeAt(pos)
          if (!node || !isMath(node) || node.attrs.latex.trim()) return null
          if (state.selection instanceof NodeSelection && state.selection.from === pos) return null
          return state.tr.delete(pos, pos + node.nodeSize)
        },
      }),
    ]
  },
})

export const MathBlock = Node.create({
  name: 'mathBlock',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    // 값은 요소의 텍스트로 직렬화한다(renderHTML) — HTML 속성으로는 내보내지 않는다
    return { latex: { default: '', rendered: false } }
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-math="block"]',
        getAttrs: (el) => ({ latex: (el as HTMLElement).textContent ?? '' }),
      },
    ]
  },

  renderHTML({ node, HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-math': 'block' }), node.attrs.latex]
  },

  addNodeView() {
    return ReactNodeViewRenderer(MathView, { stopEvent: stopInputs })
  },
})

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    graph: {
      insertGraph: (spec: string) => ReturnType
    }
  }
}

export const GraphNode = Node.create({
  name: 'graph',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return { spec: { default: '', rendered: false } }
  },

  parseHTML() {
    return [
      {
        tag: 'pre[data-graph]',
        // 일반 코드 블록(pre) 규칙보다 먼저 매칭
        priority: 100,
        getAttrs: (el) => ({ spec: (el as HTMLElement).textContent ?? '' }),
      },
    ]
  },

  renderHTML({ node, HTMLAttributes }) {
    return ['pre', mergeAttributes(HTMLAttributes, { 'data-graph': '' }), node.attrs.spec]
  },

  addNodeView() {
    // 그래프 내부(슬라이더·값 입력·재생 버튼)의 이벤트는 에디터가 가로채지 않는다
    return ReactNodeViewRenderer(GraphView, {
      stopEvent: ({ event }) => {
        const target = event.target as HTMLElement
        return target.closest?.('.rgraph__body, .rgraph__chips') != null && event.type !== 'dragstart'
      },
    })
  },

  addCommands() {
    return {
      insertGraph:
        (spec) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { spec } }),
    }
  },
})

export const PostImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      size: {
        default: null,
        parseHTML: (el) => {
          const n = Number(el.getAttribute('data-size'))
          return n >= 1 && n < 100 ? n : null
        },
        renderHTML: (attrs) => (attrs.size ? { 'data-size': String(attrs.size) } : {}),
      },
    }
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageView, {
      stopEvent: ({ event }) => (event.target as HTMLElement).closest?.('.rimg__bar') != null,
    })
  },
}).configure({ inline: true })
