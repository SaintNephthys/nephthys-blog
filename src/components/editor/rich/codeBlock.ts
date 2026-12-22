import { textblockTypeInputRule, type Editor } from '@tiptap/core'
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
import { Plugin, TextSelection, type EditorState } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import { common, createLowlight } from 'lowlight'
import { backspaceEdit, enterEdit, exitPoint, shiftLines, tabEdit, typeEdit, type CodeEdit } from './codeIndent'

/** 코드 블록 언어 선택지 (lowlight common 번들에 포함된 언어) */
export const CODE_LANGS = [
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

const lowlight = createLowlight(common)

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
        const exit = c.empty ? exitPoint(c.text, c.from) : -1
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
