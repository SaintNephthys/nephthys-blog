import { TableKit } from '@tiptap/extension-table'
import { Placeholder } from '@tiptap/extensions'
import { TextSelection } from '@tiptap/pm/state'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react'
import GraphComposer from '../GraphComposer'
import SceneComposer from '../SceneComposer'
import { CodeBlock } from './codeBlock'
import { CodeCell, CodeOutput } from './codeCellNode'
import { RichEditorContext, type RichEditorEnv } from './context'
import { GraphNode, MathBlock, MathInline, PostImage } from './nodes'
import RichToolbar from './RichToolbar'
import { insertDraft, SceneDraft } from './sceneDraftNode'
import { SceneJobsContext } from './sceneJobs'
import { applyScenes, placedScenes, TokuriScene, type PlacedScene } from './tokuriNode'
import { useSceneGeneration } from './useSceneGeneration'

export interface RichEditorHandle {
  /** 커서 위치에 이미지(게시물 이미지 디렉터리 기준 파일명) 삽입 */
  insertImage: (fileName: string) => void
  /** 현재 본문 HTML */
  getHTML: () => string
}

interface RichEditorProps {
  /** 초기 본문 HTML — 게시물 전환·HTML 소스 모드 복귀는 key 리마운트로 처리한다 */
  initialContent: string
  onChange: (html: string) => void
  assetBase: string
  /** 저장된 글의 주소 — 저장하기 전인 새 글은 null */
  postSlug: string | null
  /** 이미지 파일 업로드 위임 — 업로드 후 handle.insertImage로 삽입된다 */
  onUploadImages: (files: File[]) => void
  onOpenDrawing: (fileName: string | null) => void
  /** 애니메이션 생성을 시작하거나 마쳤을 때 — 생성하는 동안 에디터를 닫으면 중단된다 */
  onGenerating: (running: boolean) => void
  handleRef: Ref<RichEditorHandle>
}

/**
 * 게시물 본문 WYSIWYG 에디터 (TipTap/ProseMirror).
 * 편집 표면이 공개 페이지와 같은 .post-content 스타일을 쓰므로 보이는 그대로 게시된다.
 * 산출물은 HTML 원본 규격(scripts/post-html.mjs 상단 주석)을 따른다.
 */
function RichEditor({
  initialContent,
  onChange,
  assetBase,
  postSlug,
  onUploadImages,
  onOpenDrawing,
  onGenerating,
  handleRef,
}: RichEditorProps) {
  const [graphDlg, setGraphDlg] = useState<{
    initialSpec?: string
    apply: (spec: string) => void
  } | null>(null)
  // 애니메이션 작성 창 — target이 있으면 그 장면을 고치고, 없으면 커서 자리에 넣는다
  const [sceneDlg, setSceneDlg] = useState<{ target: PlacedScene | null } | null>(null)

  // useEditor 옵션은 생성 시점에 고정되므로 콜백은 ref로 최신값을 참조한다
  const onChangeRef = useRef(onChange)
  const onUploadRef = useRef(onUploadImages)
  useEffect(() => {
    onChangeRef.current = onChange
    onUploadRef.current = onUploadImages
  })

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        heading: { levels: [1, 2, 3, 4] },
        link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
      }),
      CodeBlock,
      CodeCell,
      CodeOutput,
      TableKit.configure({ table: { resizable: false } }),
      PostImage,
      MathInline,
      MathBlock,
      GraphNode,
      SceneDraft,
      TokuriScene.configure({ onEdit: (target) => setSceneDlg({ target }) }),
      Placeholder.configure({ placeholder: '내용을 입력하세요…  (이미지는 붙여넣기·끌어다 놓기로 추가)' }),
    ],
    content: initialContent,
    editorProps: {
      attributes: { class: 'post-content rich-editor__surface', spellcheck: 'false' },
      // 클립보드·드래그로 들어온 이미지 파일은 서버에 업로드한 뒤 파일명으로 삽입한다
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'))
        if (files.length === 0) return false
        event.preventDefault()
        onUploadRef.current(files)
        return true
      },
      handleDrop: (view, event) => {
        const files = Array.from(event.dataTransfer?.files ?? []).filter((f) => f.type.startsWith('image/'))
        if (files.length === 0) return false
        event.preventDefault()
        // 놓은 위치로 커서를 옮겨 두면 업로드 후 그 자리에 삽입된다
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })
        if (pos) {
          view.dispatch(view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(pos.pos))))
        }
        onUploadRef.current(files)
        return true
      },
    },
    onUpdate: ({ editor: e }) => onChangeRef.current(e.getHTML()),
  })

  useImperativeHandle(
    handleRef,
    () => ({
      insertImage: (fileName) => {
        editor?.chain().focus().leaveMath().leaveCell().setImage({ src: fileName, alt: '' }).run()
      },
      getHTML: () => editor?.getHTML() ?? '',
    }),
    [editor],
  )

  const generation = useSceneGeneration(editor, postSlug)
  const generating = generation.status.running
  const onGeneratingRef = useRef(onGenerating)
  useEffect(() => {
    onGeneratingRef.current = onGenerating
  })
  useEffect(() => {
    if (!generating) return
    onGeneratingRef.current(true)
    return () => onGeneratingRef.current(false)
  }, [generating])

  const env = useMemo<RichEditorEnv>(
    () => ({
      assetBase,
      openGraph: (initialSpec, apply) => setGraphDlg({ initialSpec, apply }),
      editDrawing: (fileName) => onOpenDrawing(fileName),
    }),
    [assetBase, onOpenDrawing],
  )

  if (!editor) return null

  return (
    <RichEditorContext.Provider value={env}>
      <div className="rich-editor">
        <RichToolbar
          editor={editor}
          onPickImages={onUploadImages}
          onInsertGraph={() =>
            setGraphDlg({ apply: (spec) => editor.chain().focus().leaveMath().leaveCell().insertGraph(spec).run() })
          }
          onInsertScene={() => setSceneDlg({ target: null })}
          onInsertDraft={() => {
            insertDraft(editor)
            generation.clear()
          }}
          generation={generation.status}
          onGenerate={() => void generation.run()}
          onStopGenerate={generation.stop}
          onOpenDrawing={() => onOpenDrawing(null)}
        />
        <SceneJobsContext.Provider value={generation.jobs}>
          <EditorContent editor={editor} />
        </SceneJobsContext.Provider>
      </div>
      {graphDlg && (
        <GraphComposer
          initialSpec={graphDlg.initialSpec}
          onApply={graphDlg.apply}
          onClose={() => setGraphDlg(null)}
        />
      )}
      {sceneDlg && (
        <SceneComposer
          initial={sceneDlg.target}
          postSlug={postSlug}
          postScenes={() => placedScenes(editor)}
          onApply={(pos, use, built) => applyScenes(editor, pos, use, built)}
          onClose={() => setSceneDlg(null)}
        />
      )}
    </RichEditorContext.Provider>
  )
}

export default RichEditor
