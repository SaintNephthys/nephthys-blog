/**
 * Tokuri 장면 노드 — <tokuri-scene name="장면" background? loop? controls? paused? style? data-tokuri?>SVG</tokuri-scene>.
 * 그림(SVG)과 재생 데이터(data-tokuri)는 로컬에서 `tokuri build content/posts --in-place`가 채운다. 에디터는 만들지 않고,
 * 다시 저장해도 태그와 이미 채워진 내용이 남도록 그대로 왕복시킨다. 편집 화면에는 정지 그림만 보여 준다.
 */
import { mergeAttributes, Node } from '@tiptap/core'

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

export const TokuriScene = Node.create({
  name: 'tokuriScene',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      name: { ...optional('name'), default: '' },
      background: optional('background'),
      loop: flag('loop'),
      controls: flag('controls'),
      paused: flag('paused'),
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

  addNodeView() {
    return ({ node, HTMLAttributes }) => {
      const dom = document.createElement('div')
      dom.className = 'rtokuri'
      const attrs = mergeAttributes(HTMLAttributes)
      // 재생 데이터가 없으면 재생기가 정지 그림만 보여 준다 — 편집 중에 움직이거나 버튼이 클릭을 가로채지 않는다
      delete attrs['data-tokuri']
      dom.append(toElement(attrs, node.attrs.svg))
      const caption = document.createElement('div')
      caption.className = 'rtokuri__caption'
      caption.textContent = node.attrs.svg
        ? `Tokuri 장면 · ${node.attrs.name}`
        : `Tokuri 장면 · ${node.attrs.name || '(이름 없음)'} — tokuri build를 실행하면 그림이 채워집니다`
      dom.append(caption)
      return { dom }
    }
  },
})
