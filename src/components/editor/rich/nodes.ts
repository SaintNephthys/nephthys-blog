/**
 * 리치 에디터 커스텀 노드 정의 — HTML 원본 규격(scripts/post-html.mjs 상단 주석)과
 * 1:1로 대응한다. 노드 뷰(React 컴포넌트)는 각 *View.tsx가 담당한다.
 *   mathInline  <span data-math="inline">LaTeX</span>
 *   mathBlock   <div data-math="block">LaTeX</div>
 *   graph       <pre data-graph>DSL</pre>
 *   dsviz       <pre data-dsviz>DSL</pre>  (자료구조 시각화 — src/lib/dsviz)
 *   image       <img src="파일명" alt="…" data-size="50">  (인라인 — <p><img><br>글</p> 왕복 보존)
 * 규격은 게시물 파일에 영속되므로 parseHTML/renderHTML은 widening만 허용한다.
 */
import { mergeAttributes, Node } from '@tiptap/core'
import Image from '@tiptap/extension-image'
import { NodeSelection } from '@tiptap/pm/state'
import { ReactNodeViewRenderer } from '@tiptap/react'
import DsVizView from './DsVizView'
import GraphView from './GraphView'
import ImageView from './ImageView'
import MathView from './MathView'

const stopInputs = ({ event }: { event: Event }) =>
  (event.target as HTMLElement).closest?.('input, textarea, button') != null

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    math: {
      insertMath: (block: boolean, latex?: string) => ReturnType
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
        (block, latex = '') =>
        ({ chain }) => {
          const type = block ? 'mathBlock' : 'mathInline'
          return chain()
            .insertContent({ type, attrs: { latex } })
            .command(({ tr }) => {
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
    }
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

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    dsviz: {
      insertDsViz: (spec: string) => ReturnType
    }
  }
}

export const DsVizNode = Node.create({
  name: 'dsviz',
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
        tag: 'pre[data-dsviz]',
        // 일반 코드 블록(pre) 규칙보다 먼저 매칭
        priority: 100,
        getAttrs: (el) => ({ spec: (el as HTMLElement).textContent ?? '' }),
      },
    ]
  },

  renderHTML({ node, HTMLAttributes }) {
    return ['pre', mergeAttributes(HTMLAttributes, { 'data-dsviz': '' }), node.attrs.spec]
  },

  addNodeView() {
    // 재생 컨트롤·키보드(←/→/Space) 이벤트는 에디터가 가로채지 않는다
    return ReactNodeViewRenderer(DsVizView, {
      stopEvent: ({ event }) => {
        const target = event.target as HTMLElement
        return target.closest?.('.rdsviz__body, .rgraph__chips') != null && event.type !== 'dragstart'
      },
    })
  },

  addCommands() {
    return {
      insertDsViz:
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
