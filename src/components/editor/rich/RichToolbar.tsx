import type { Editor } from '@tiptap/core'
import { useEditorState } from '@tiptap/react'
import { useCallback, useRef } from 'react'
import { codeLangOptions, normalizeCodeLang } from './codeBlock'
import { insertCodeCell } from './codeCellNode'
import SceneToolbar from './SceneToolbar'
import type { GenerationStatus } from './useSceneGeneration'

interface RichToolbarProps {
  editor: Editor
  onPickImages: (files: File[]) => void
  onInsertGraph: () => void
  onInsertScene: () => void
  onInsertDraft: () => void
  generation: GenerationStatus
  onGenerate: () => void
  onStopGenerate: () => void
  onOpenDrawing: () => void
}

type BlockStyle = 'p' | 'h1' | 'h2' | 'h3'

/* 도구바 라인 아이콘 — 16px 그리드, stroke: currentColor (사이트 아이콘과 같은 문법) */
const svg = (d: string, extra?: React.ReactNode) => (
  <svg
    className="icon"
    viewBox="0 0 16 16"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={d} />
    {extra}
  </svg>
)

const I = {
  link: svg('M6.8 9.2l2.4-2.4M7.4 4.6l1-1a2.6 2.6 0 0 1 3.7 3.7l-1 1M8.6 11.4l-1 1a2.6 2.6 0 0 1-3.7-3.7l1-1'),
  bullet: svg('M6 4.5h7.5M6 8h7.5M6 11.5h7.5', <><circle cx="3" cy="4.5" r=".7" fill="currentColor" /><circle cx="3" cy="8" r=".7" fill="currentColor" /><circle cx="3" cy="11.5" r=".7" fill="currentColor" /></>),
  ordered: svg('M6.5 4.5h7M6.5 8h7M6.5 11.5h7M2.5 3.5h1v3M2.3 9.6c.3-.6 1.6-.6 1.6.2 0 .6-1.6 1.2-1.6 2h1.7'),
  quote: svg('M3 4v8M6 5.5h7M6 8h7M6 10.5h5'),
  codeBlock: svg('M2.5 2.5h11v11h-11zM6.3 6.2 4.6 8l1.7 1.8M9.7 6.2 11.4 8 9.7 9.8'),
  codeCell: svg('M2.5 2.5h11v11h-11zM2.5 9.7h11M5 4.6l1.5 1.5L5 7.6M8.5 7.6h2.5'),
  hr: svg('M2 8h12M5 4.5h6M5 11.5h6'),
  table: svg('M2.5 3h11v10h-11zM2.5 6.3h11M2.5 9.6h11M6.2 3v10M9.8 3v10'),
  image: svg('M2.5 3h11v10h-11zM2.5 10.5l3-3 3 3 2-2 3 3', <circle cx="10.5" cy="6" r="1" />),
  mathInline: svg('M11.5 3.5h-6l3 4.5-3 4.5h6'),
  mathBlock: svg('M2 2.5h12v11H2zM10 5h-4l2 3-2 3h4'),
  graph: svg('M2.5 2.5v11h11M4.5 11c1.5-6 3-6 4.5-2s2.5 2 3.5-4'),
  scene: svg('M2.5 3h11v10h-11zM6.7 5.8v4.4L10.2 8z'),
  shape: svg('M2.5 9.5h5v4h-5zM10.5 2.5l3 5h-6z', <circle cx="11" cy="11.5" r="2" />),
  clear: svg('M3 3.5h8M7 3.5l-2 9M9.5 9.5l4 4M13.5 9.5l-4 4'),
  undo: svg('M5.5 4 2.5 7l3 3M2.5 7h7a4 4 0 0 1 0 8H8'),
  redo: svg('M10.5 4l3 3-3 3M13.5 7h-7a4 4 0 0 0 0 8H8'),
}

/**
 * 블로그 에디터 서식 도구바 — 선택 영역/커서 위치에 바로 적용된다.
 * 단축키(Ctrl/⌘+B·I·U, Ctrl/⌘+Alt+1~3 등)와 마크다운식 입력 규칙(`# `, `- `, `> `, ``` 등)도 함께 동작한다.
 */
function RichToolbar({
  editor,
  onPickImages,
  onInsertGraph,
  onInsertScene,
  onInsertDraft,
  generation,
  onGenerate,
  onStopGenerate,
  onOpenDrawing,
}: RichToolbarProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      block: (e.isActive('heading', { level: 1 })
        ? 'h1'
        : e.isActive('heading', { level: 2 })
          ? 'h2'
          : e.isActive('heading', { level: 3 })
            ? 'h3'
            : 'p') as BlockStyle,
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      code: e.isActive('code'),
      link: e.isActive('link'),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      quote: e.isActive('blockquote'),
      codeCell: e.isActive('codeCell'),
      codeBlock: e.isActive('codeBlock') && !e.isActive('codeCell'),
      codeLang: normalizeCodeLang(e.getAttributes('codeBlock').language as string | null),
      table: e.isActive('table'),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  })

  const chain = () => editor.chain().focus()
  const pickImage = useCallback(() => fileRef.current?.click(), [])

  const setBlock = (v: BlockStyle) => {
    if (v === 'p') chain().setParagraph().run()
    else chain().setHeading({ level: Number(v.slice(1)) as 1 | 2 | 3 }).run()
  }

  const editLink = () => {
    const prev = String(editor.getAttributes('link').href ?? '')
    const url = window.prompt('링크 주소 (비우면 링크 제거)', prev || 'https://')
    if (url === null) return
    if (!url.trim() || url.trim() === 'https://') chain().extendMarkRange('link').unsetLink().run()
    else chain().extendMarkRange('link').setLink({ href: url.trim() }).run()
  }

  const btn = (label: React.ReactNode, title: string, onClick: () => void, active = false, disabled = false) => (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      className={active ? 'active' : undefined}
      disabled={disabled}
      // 버튼 클릭이 에디터 선택 영역을 빼앗지 않도록
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {label}
    </button>
  )

  return (
    <div className="rtoolbar" role="toolbar" aria-label="서식 도구">
      <div className="rtoolbar__row">
        <select
          className="rtoolbar__select"
          value={s.block}
          disabled={s.codeCell} // 셀 안의 칸은 문단 모양을 바꾸지 않는다
          onChange={(e) => setBlock(e.target.value as BlockStyle)}
          aria-label="문단 스타일"
        >
          <option value="p">본문</option>
          <option value="h1">제목 1</option>
          <option value="h2">제목 2</option>
          <option value="h3">제목 3</option>
        </select>
        <span className="rtoolbar__sep" />
        {btn(<b>B</b>, '굵게 (Ctrl+B)', () => chain().toggleBold().run(), s.bold)}
        {btn(<i>I</i>, '기울임 (Ctrl+I)', () => chain().toggleItalic().run(), s.italic)}
        {btn(<u>U</u>, '밑줄 (Ctrl+U)', () => chain().toggleUnderline().run(), s.underline)}
        {btn(<s>S</s>, '취소선', () => chain().toggleStrike().run(), s.strike)}
        {btn(<code>{'<>'}</code>, '인라인 코드', () => chain().toggleCode().run(), s.code)}
        {btn(I.link, '링크', editLink, s.link)}
        <span className="rtoolbar__sep" />
        {btn(I.bullet, '글머리 목록', () => chain().toggleBulletList().run(), s.bullet, s.codeCell)}
        {btn(I.ordered, '번호 목록', () => chain().toggleOrderedList().run(), s.ordered, s.codeCell)}
        {btn(I.quote, '인용', () => chain().toggleBlockquote().run(), s.quote, s.codeCell)}
        {btn(I.codeBlock, '코드 블록', () => chain().toggleCodeBlock().run(), s.codeBlock, s.codeCell)}
        {btn(I.codeCell, '코드 셀 (코드 + 출력 결과)', () => insertCodeCell(editor), s.codeCell)}
        {btn(I.hr, '구분선', () => chain().leaveCell().setHorizontalRule().run())}
        {btn(I.table, '표 삽입', () => chain().leaveMath().leaveCell().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(), s.table)}
        <span className="rtoolbar__sep" />
        <button
          type="button"
          title="이미지 (붙여넣기·드래그도 가능)"
          aria-label="이미지"
          onMouseDown={(e) => e.preventDefault()}
          onClick={pickImage}
        >
          {I.image}
        </button>
        {/* focus()를 부르지 않는다 — 포커스가 본문으로 돌아가 수식 입력란에 바로 쓸 수 없다 */}
        {btn(I.mathInline, '인라인 수식', () => editor.chain().leaveCell().insertMath(false).run())}
        {btn(I.mathBlock, '블록 수식', () => editor.chain().leaveCell().insertMath(true).run())}
        {btn(I.graph, '그래프', onInsertGraph)}
        {btn(I.shape, '도형 그리기 (SVG)', onOpenDrawing)}
        <span className="rtoolbar__sep" />
        {btn(I.clear, '서식 지우기', () => chain().unsetAllMarks().clearNodes().run(), false, s.codeCell)}
        <span className="rtoolbar__spacer" />
        {btn(I.undo, '실행 취소 (Ctrl+Z)', () => chain().undo().run(), false, !s.canUndo)}
        {btn(I.redo, '다시 실행 (Ctrl+Shift+Z)', () => chain().redo().run(), false, !s.canRedo)}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) onPickImages(Array.from(e.target.files))
            e.target.value = '' // 같은 파일 재선택 허용
          }}
        />
        <SceneToolbar
          icon={I.scene}
          onInsertScene={onInsertScene}
          onInsertDraft={onInsertDraft}
          generation={generation}
          onGenerate={onGenerate}
          onStop={onStopGenerate}
        />
      </div>

      {(s.codeBlock || s.table) && (
        <div className="rtoolbar__row rtoolbar__row--context">
          {s.codeBlock && (
            <label className="rtoolbar__ctx">
              언어
              <select
                className="rtoolbar__select"
                value={s.codeLang}
                onChange={(e) => chain().updateAttributes('codeBlock', { language: e.target.value || null }).run()}
              >
                {codeLangOptions(s.codeLang).map((l) => (
                  <option key={l} value={l}>
                    {l || '(일반 텍스트)'}
                  </option>
                ))}
              </select>
            </label>
          )}
          {s.table && (
            <>
              <span className="rtoolbar__ctx">표</span>
              {btn('행 +↑', '위에 행 추가', () => chain().addRowBefore().run())}
              {btn('행 +↓', '아래에 행 추가', () => chain().addRowAfter().run())}
              {btn('열 +←', '왼쪽에 열 추가', () => chain().addColumnBefore().run())}
              {btn('열 +→', '오른쪽에 열 추가', () => chain().addColumnAfter().run())}
              {btn('행 −', '행 삭제', () => chain().deleteRow().run())}
              {btn('열 −', '열 삭제', () => chain().deleteColumn().run())}
              {btn('머리행', '머리행 전환', () => chain().toggleHeaderRow().run())}
              {btn('표 삭제', '표 삭제', () => chain().deleteTable().run())}
            </>
          )}
        </div>
      )}
    </div>
  )
}

export default RichToolbar
