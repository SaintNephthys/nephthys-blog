/**
 * 애니메이션 블록 — 아직 만들지 않은 애니메이션의 작업 목록. 도구바의 '애니메이션 생성'이 내용을 AI에 넘겨
 * 만든 장면(<tokuri-scene>)으로 바꾼다. 원본 규격:
 *   <div data-scene-draft data-loop? data-paused? data-controls?>문단·목록</div>
 * 재생 방법은 sceneFlags.ts의 목록을 따른다. 공개 빌드(scripts/post-html.mjs)는 이 블록을 내보내지 않는다.
 */
import { mergeAttributes, Node, type Editor, type JSONContent } from '@tiptap/core'
import type { Node as PMNode } from '@tiptap/pm/model'
import { NodeSelection, TextSelection } from '@tiptap/pm/state'
import { ReactNodeViewRenderer } from '@tiptap/react'
import { SCENE_FLAGS } from '../../../lib/sceneFlags'
import SceneDraftView from './SceneDraftView'

export const SceneDraft = Node.create({
  name: 'sceneDraft',
  group: 'block',
  content: '(paragraph | bulletList | orderedList)+',
  // 안에서 지우거나 줄을 바꿔도 바깥 글과 합쳐지지 않는다
  isolating: true,
  defining: true,

  addAttributes() {
    return {
      ...Object.fromEntries(
        SCENE_FLAGS.map(({ key }) => [
          key,
          {
            default: false,
            parseHTML: (el: HTMLElement) => el.hasAttribute(`data-${key}`),
            renderHTML: (attrs: Record<string, unknown>) => (attrs[key] ? { [`data-${key}`]: '' } : {}),
          },
        ]),
      ),
      /** 생성하는 동안 이 블록을 다시 찾기 위한 표시 — 저장하지 않는다 */
      job: { default: null, rendered: false },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-scene-draft]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-scene-draft': '' }), 0]
  },

  addNodeView() {
    return ReactNodeViewRenderer(SceneDraftView)
  },
})

export interface DraftBlock {
  pos: number
  node: PMNode
}

/** 글에 있는 애니메이션 블록 — 나온 순서대로 */
export function draftBlocks(editor: Editor): DraftBlock[] {
  const found: DraftBlock[] = []
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === 'sceneDraft') found.push({ pos, node })
  })
  return found
}

function inlineText(node: PMNode): string {
  let out = ''
  node.forEach((child) => {
    if (child.isText) out += child.marks.some((m) => m.type.name === 'code') ? `\`${child.text}\`` : child.text
    else if (child.type.name === 'mathInline') out += `$${child.attrs.latex}$`
    else if (child.type.name === 'hardBreak') out += ' '
  })
  return out.trim()
}

/** 블록의 내용 → 마크다운 목록. 빈 줄은 뺀다 */
export function draftText(block: PMNode): string {
  const lines = (parent: PMNode, indent: string): string[] => {
    const out: string[] = []
    parent.forEach((child) => {
      const { name } = child.type
      if (name === 'bulletList' || name === 'orderedList') {
        child.forEach((item, _offset, i) => {
          const [first, ...rest] = lines(item, `${indent}  `)
          if (first !== undefined) out.push(`${indent}${name === 'orderedList' ? `${i + 1}.` : '-'} ${first.trimStart()}`, ...rest)
        })
      } else {
        const text = inlineText(child)
        if (text) out.push(indent + text)
      }
    })
    return out
  }
  return lines(block, '').join('\n')
}

/**
 * 커서 자리에 블록을 넣는다. 애니메이션 블록·코드 셀 안에 커서가 있거나 블록이 통째로 선택돼 있으면,
 * 그것을 쪼개거나 덮어쓰지 않고 바로 뒤에 넣는다.
 */
export function insertBlock(editor: Editor, content: JSONContent) {
  const { selection } = editor.state
  const { $from } = selection
  let after = selection instanceof NodeSelection && selection.node.isBlock ? selection.to : null
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    if (['sceneDraft', 'codeCell'].includes($from.node(depth).type.name)) after = $from.after(depth)
  }
  if (after === null) editor.chain().focus().leaveMath().insertContent(content).run()
  else editor.chain().focus().insertContentAt(after, content).run()
}

/** 빈 애니메이션 블록을 넣고 그 안에 커서를 둔다 */
export function insertDraft(editor: Editor) {
  const job = `new-${crypto.randomUUID()}`
  insertBlock(editor, { type: 'sceneDraft', attrs: { job }, content: [{ type: 'paragraph' }] })
  const block = draftBlocks(editor).find(({ node }) => node.attrs.job === job)
  if (!block) return
  const { tr } = editor.state
  editor.view.dispatch(tr.setSelection(TextSelection.near(tr.doc.resolve(block.pos + 1))).scrollIntoView())
}
