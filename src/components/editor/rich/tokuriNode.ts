/**
 * Tokuri 장면 노드 — <tokuri-scene name="장면" background? loop? controls? paused? style? data-tokuri?>SVG</tokuri-scene>.
 * 그림(SVG)과 재생 데이터(data-tokuri)는 애니메이션 작성 창(SceneComposer)이나 `tokuri build content/posts --in-place`가 채운다.
 * 다시 저장해도 태그와 이미 채워진 내용이 남도록 그대로 왕복시킨다. 편집 화면에는 정지 그림만 보여 준다.
 */
import { mergeAttributes, Node, type Editor } from '@tiptap/core'
import type { SceneTag } from '../../../lib/editorApi'
import { flagsOf, SCENE_FLAGS, type SceneFlags } from '../../../lib/sceneFlags'
import { insertBlock } from './sceneDraftNode'

/** Tokuri가 내보내는 태그와 속성만 — 붙여넣은 HTML의 스크립트·이벤트 속성이 에디터에서 실행되지 않게 한다 */
const ALLOWED: Record<string, readonly string[]> = {
  svg: ['xmlns', 'role', 'aria-label', 'viewBox', 'style'],
  path: ['d', 'style'],
  text: ['x', 'y', 'transform', 'textLength', 'lengthAdjust', 'style'],
}
const SVG_NS = 'http://www.w3.org/2000/svg'

function cleanSvg(source: Element): Element {
  const copy = document.createElementNS(SVG_NS, source.localName)
  for (const name of ALLOWED[source.localName]) {
    const value = source.getAttribute(name)
    if (value !== null) copy.setAttribute(name, value)
  }
  if (source.localName === 'text') copy.textContent = source.textContent
  else for (const child of source.children) if (Object.hasOwn(ALLOWED, child.localName)) copy.append(cleanSvg(child))
  return copy
}

/** 태그 안의 그림 — 없거나 Tokuri의 그림이 아니면 빈 문자열 */
function readSvg(host: Element): string {
  const svg = host.querySelector(':scope > svg')
  return svg ? cleanSvg(svg).outerHTML : ''
}

function toElement(attrs: Record<string, string>, svg: string): HTMLElement {
  const host = document.createElement('tokuri-scene')
  for (const [name, value] of Object.entries(attrs)) host.setAttribute(name, value)
  host.innerHTML = svg
  return host
}

/** 글에서 장면을 쓰는 방법 — 노드 속성 가운데 사람이 정하는 것 */
export interface SceneUse extends SceneTag, SceneFlags {}

/** 빌드가 채우는 속성 */
function builtAttrs(html: string) {
  const tpl = document.createElement('template')
  tpl.innerHTML = html
  const el = tpl.content.querySelector('tokuri-scene')
  if (!el) throw new Error('만든 장면을 읽을 수 없습니다.')
  return { style: el.getAttribute('style'), 'data-tokuri': el.getAttribute('data-tokuri'), svg: readSvg(el) }
}

/** 빌드한 HTML → 장면 노드의 속성 */
export const sceneAttrs = (use: SceneUse, html: string) => ({ ...use, ...builtAttrs(html) })

/** 빌드한 HTML → 재생할 수 있는 요소 (작성 창의 미리보기) */
export function sceneElement(use: SceneUse, html: string): HTMLElement {
  const { svg, ...built } = builtAttrs(html)
  const attrs: Record<string, string> = { name: use.name }
  for (const { key } of SCENE_FLAGS) if (use[key]) attrs[key] = ''
  for (const [key, value] of Object.entries(built)) if (value !== null) attrs[key] = value
  return toElement(attrs, svg)
}

const useOf = (attrs: Record<string, unknown>) =>
  ({ name: attrs.name, background: attrs.background, ...flagsOf(attrs) }) as SceneUse

/** 글에 놓인 장면과 그 자리 */
export interface PlacedScene {
  pos: number
  use: SceneUse
}

/** 글에 있는 장면들 — 글에 나온 순서대로 */
export function placedScenes(editor: Editor): PlacedScene[] {
  const found: PlacedScene[] = []
  editor.state.doc.descendants(({ type, attrs }, pos) => {
    if (type.name === 'tokuriScene' && attrs.name) found.push({ pos, use: useOf(attrs) })
  })
  return found
}

/**
 * 만든 장면을 글에 넣는다 — pos의 장면을 use로 바꾸고(null이면 커서 자리에 새로 넣고), 같은 그림을 쓰는 나머지도 바꾼다.
 * built의 첫 항목이 use의 그림이다.
 */
export function applyScenes(editor: Editor, pos: number | null, use: SceneUse, built: { tag: SceneTag; html: string }[]) {
  const made = new Map(built.map(({ tag, html }) => [`${tag.name}|${tag.background}`, builtAttrs(html)]))
  const own = { ...use, ...made.get(`${use.name}|${use.background}`) }
  editor
    .chain()
    .command(({ tr }) => {
      tr.doc.descendants((node, at) => {
        if (node.type.name !== 'tokuriScene') return
        const next = at === pos ? own : made.get(`${node.attrs.name}|${node.attrs.background}`)
        if (next) tr.setNodeMarkup(at, undefined, { ...node.attrs, ...next })
      })
      return true
    })
    .run()
  if (pos === null) insertBlock(editor, { type: 'tokuriScene', attrs: own })
}

const optional = (name: string) => ({
  default: null,
  parseHTML: (el: HTMLElement) => el.getAttribute(name),
  renderHTML: (attrs: Record<string, unknown>) => (attrs[name] === null ? {} : { [name]: attrs[name] }),
})

/** 값이 없는 속성 — 있기만 하면 켜진 것이라 끌 때는 속성을 아예 적지 않는다 */
const flag = (name: string) => ({
  default: false,
  parseHTML: (el: HTMLElement) => el.hasAttribute(name),
  renderHTML: (attrs: Record<string, unknown>) => (attrs[name] ? { [name]: '' } : {}),
})

export interface TokuriSceneOptions {
  /** '애니메이션 편집'을 눌렀을 때 */
  onEdit: (scene: PlacedScene) => void
}

export const TokuriScene = Node.create<TokuriSceneOptions>({
  name: 'tokuriScene',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,

  addOptions() {
    return { onEdit: () => {} }
  },

  addAttributes() {
    return {
      name: { ...optional('name'), default: '' },
      background: optional('background'),
      ...Object.fromEntries(SCENE_FLAGS.map(({ key }) => [key, flag(key)])),
      style: optional('style'),
      'data-tokuri': optional('data-tokuri'),
      svg: { default: '', rendered: false, parseHTML: readSvg },
    }
  },

  parseHTML() {
    return [{ tag: 'tokuri-scene' }]
  },

  renderHTML({ node, HTMLAttributes }) {
    return toElement(HTMLAttributes, node.attrs.svg)
  },

  // React 노드 뷰를 쓰지 않는다 — 큰 재생 데이터가 prop으로 넘어가 개발용 React의 성능 기록에 쌓인다
  addNodeView() {
    return ({ node, HTMLAttributes, editor, getPos }) => {
      const dom = document.createElement('div')
      dom.className = 'rtokuri'
      const chips = document.createElement('div')
      chips.className = 'rgraph__chips'
      const chip = (label: string, run: (pos: number) => void) => {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = label
        button.addEventListener('click', () => {
          const pos = getPos()
          if (pos !== undefined) run(pos)
        })
        chips.append(button)
      }
      chip('애니메이션 편집', (pos) => {
        this.options.onEdit({ pos, use: useOf(node.attrs) })
      })
      chip('삭제', (pos) => editor.commands.deleteRange({ from: pos, to: pos + node.nodeSize }))
      dom.append(chips)
      const attrs = mergeAttributes(HTMLAttributes)
      // 재생 데이터가 없으면 재생기가 정지 그림만 보여 준다 — 편집 중에 움직이거나 버튼이 클릭을 가로채지 않는다
      delete attrs['data-tokuri']
      dom.append(toElement(attrs, node.attrs.svg))
      const caption = document.createElement('div')
      caption.className = 'rtokuri__caption'
      caption.textContent = node.attrs.svg
        ? `Tokuri 장면 · ${node.attrs.name}`
        : `Tokuri 장면 · ${node.attrs.name || '(이름 없음)'} — 애니메이션 편집에서 빌드하면 그림이 채워집니다`
      dom.append(caption)
      return { dom, stopEvent: (event) => chips.contains(event.target as globalThis.Node) }
    }
  },
})
