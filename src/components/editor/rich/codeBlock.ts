import { textblockTypeInputRule, type Editor } from '@tiptap/core'
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
import { Plugin, TextSelection, type EditorState } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import { common, createLowlight } from 'lowlight'
import { backspaceEdit, enterEdit, exitPoint, shiftLines, tabEdit, typeEdit, type CodeEdit } from './codeIndent'

/** 코드 블록 언어 선택지 (lowlight common 번들에 포함된 언어) */
const CODE_LANGS = [
  '', 'bash', 'c', 'cpp', 'csharp', 'css', 'diff', 'go', 'java', 'javascript', 'json',
  'kotlin', 'markdown', 'python', 'rust', 'sql', 'swift', 'typescript', 'xml', 'yaml',
]

/** 흔히 쓰는 별칭 → 선택지의 정식 이름 */
const LANG_ALIASES: Record<string, string> = {
  'c++': 'cpp', cc: 'cpp', hpp: 'cpp', h: 'c', 'c#': 'csharp', cs: 'csharp',
  js: 'javascript', jsx: 'javascript', mjs: 'javascript', ts: 'typescript', tsx: 'typescript',
  py: 'python', sh: 'bash', zsh: 'bash', shellscript: 'bash', html: 'xml', svg: 'xml',
  yml: 'yaml', md: 'markdown', rs: 'rust', kt: 'kotlin', golang: 'go', patch: 'diff',
  text: '', txt: '', plaintext: '',
}

/** 언어 표기를 선택지의 정식 이름으로 바꾼다 — 모르는 이름은 소문자로만 정리해 그대로 둔다 */
export function normalizeCodeLang(lang: string | null | undefined): string {
  const name = (lang ?? '').trim().toLowerCase()
  return Object.hasOwn(LANG_ALIASES, name) ? LANG_ALIASES[name] : name
}

/** 언어 선택 목록 — 선택지에 없는 언어로 저장된 블록도 실제 값을 보여준다 */
export function codeLangOptions(lang: string): string[] {
  return CODE_LANGS.includes(lang) ? CODE_LANGS : [...CODE_LANGS, lang]
}

const lowlight = createLowlight(common)

type HighlightNode = ReturnType<typeof lowlight.highlight>['children'][number]

function highlightDom(node: HighlightNode): Node {
  if (node.type !== 'element') return document.createTextNode(node.type === 'text' ? node.value : '')
  const el = document.createElement('span')
  el.className = [node.properties.className ?? []].flat().join(' ')
  el.append(...(node.children as HighlightNode[]).map(highlightDom))
  return el
}

/** 요소마다 지금 그려 둔 조각 — 다음에 달라진 곳만 찾는다 */
const painted = new WeakMap<HTMLElement, string[]>()

/**
 * host에 구문 색 클래스(.hljs-*)를 붙인 코드를 그린다. 글의 코드 블록과 같은 규칙을 쓴다.
 * 긴 스크립트도 입력에 늦지 않도록, 앞뒤로 같은 조각은 두고 가운데 달라진 조각만 바꾼다.
 * host의 내용은 이 함수만 바꿔야 한다.
 */
export function paintCode(host: HTMLElement, code: string, lang: string): void {
  // 마지막 줄이 비어 있어도 한 줄 높이를 차지하도록 줄바꿈을 하나 더 넣는다
  const nodes: HighlightNode[] = [...lowlight.highlight(lang, code).children, { type: 'text', value: '\n' }]
  const next = nodes.map((n) => JSON.stringify(n))
  const old = painted.get(host) ?? []
  let head = 0
  while (head < old.length && head < next.length && old[head] === next[head]) head += 1
  let tail = 0
  while (tail < old.length - head && tail < next.length - head && old[old.length - 1 - tail] === next[next.length - 1 - tail]) tail += 1
  const range = document.createRange()
  range.setStart(host, head)
  range.setEnd(host, old.length - tail)
  range.deleteContents()
  const middle = document.createDocumentFragment()
  middle.append(...nodes.slice(head, next.length - tail).map(highlightDom))
  host.insertBefore(middle, host.childNodes[head] ?? null)
  painted.set(host, next)
}

/** 선택 영역이 한 코드 블록 안에 있으면 코드 텍스트와 그 안의 오프셋, 아니면 null */
function codeContext(state: EditorState) {
  const { $from, $to, empty } = state.selection
  if ($from.parent.type.name !== 'codeBlock' || !$from.sameParent($to)) return null
  return {
    base: $from.start(),
    text: $from.parent.textContent,
    from: $from.parentOffset,
    to: $to.parentOffset,
    lang: normalizeCodeLang($from.parent.attrs.language as string | null),
    empty,
  }
}

function applyEdit(view: EditorView, base: number, edit: CodeEdit | null): boolean {
  if (!edit) return false
  const tr = view.state.tr.insertText(edit.insert, base + edit.from, base + edit.to)
  view.dispatch(tr.setSelection(TextSelection.create(tr.doc, base + edit.caret)).scrollIntoView())
  return true
}

function shiftSelection(editor: Editor, dir: 'in' | 'out'): boolean {
  const c = codeContext(editor.state)
  if (!c) return false
  if (dir === 'in' && c.empty) return applyEdit(editor.view, c.base, tabEdit(c.text, c.from, c.lang))
  const { tr } = editor.state
  for (const e of shiftLines(c.text, c.from, c.to, c.lang, dir).reverse()) {
    tr.insertText(e.insert, c.base + e.from, c.base + e.to)
  }
  if (tr.docChanged) editor.view.dispatch(tr.scrollIntoView())
  return true // 바꿀 것이 없어도 포커스가 에디터 밖으로 나가지 않게 한다
}

/**
 * 구문 강조 코드 블록.
 * - 언어 미지정·미지원 코드는 자동 추측하지 않는다 — 공개 페이지(rehype-highlight detect: false)와 같은 표시
 * - ```c++ · ```js 처럼 기호·별칭이 든 울타리 입력도 받아 정식 언어 이름으로 저장한다
 * - 코드 에디터식 들여쓰기(규칙: codeIndent.ts) — Enter 자동 들여쓰기, 닫는 기호 자동 내어쓰기,
 *   Tab / Shift+Tab, 들여쓰기를 한 단계씩 지우는 Backspace
 */
export const CodeBlock = CodeBlockLowlight.extend({
  addInputRules() {
    return [/^```([a-z0-9+#._-]+)?\s$/i, /^~~~([a-z0-9+#._-]+)?\s$/i].map((find) =>
      textblockTypeInputRule({
        find,
        type: this.type,
        getAttributes: (match) => ({ language: normalizeCodeLang(match[1]) || null }),
      }),
    )
  },

  addKeyboardShortcuts() {
    const parent = this.parent?.() ?? {}
    return {
      ...parent,
      Tab: ({ editor }) => shiftSelection(editor, 'in'),
      'Shift-Tab': ({ editor }) => shiftSelection(editor, 'out'),
      Backspace: (props) => {
        const c = codeContext(props.editor.state)
        if (c?.empty && applyEdit(props.editor.view, c.base, backspaceEdit(c.text, c.from, c.lang))) return true
        return parent.Backspace?.(props) ?? false
      },
      Enter: ({ editor }) => {
        const c = codeContext(editor.state)
        if (!c) return false
        // 코드 셀에서는 빈 줄을 이어 넣어도 셀을 벗어나지 않는다(나가는 키는 codeCellNode.ts)
        const inCell = editor.state.selection.$from.node(-1).type.name === 'codeCell'
        const exit = c.empty && !inCell ? exitPoint(c.text, c.from) : -1
        if (exit >= 0) {
          return editor
            .chain()
            .command(({ tr }) => {
              tr.delete(c.base + exit, c.base + c.from)
              return true
            })
            .exitCode()
            .run()
        }
        return applyEdit(editor.view, c.base, enterEdit(c.text, c.from, c.to, c.lang))
      },
    }
  },

  addProseMirrorPlugins() {
    return [
      ...(this.parent?.() ?? []),
      new Plugin({
        props: {
          handleTextInput: (view, from, to, input) => {
            const c = codeContext(view.state)
            // 조합 중이거나 선택 영역과 다른 범위의 입력은 기본 처리에 맡긴다
            if (!c || view.composing || from !== c.base + c.from || to !== c.base + c.to) return false
            return applyEdit(view, c.base, typeEdit(c.text, c.from, c.to, input, c.lang))
          },
        },
      }),
    ]
  },
}).configure({
  lowlight: { ...lowlight, highlightAuto: (code: string) => lowlight.highlight('plaintext', code) },
  defaultLanguage: null,
})
