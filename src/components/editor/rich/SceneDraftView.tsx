import { NodeViewContent, NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react'
import { useContext } from 'react'
import { flagsOf } from '../../../lib/sceneFlags'
import SceneFlagFields from '../SceneFlagFields'
import { SceneJobsContext } from './sceneJobs'

/**
 * 애니메이션 블록 — 맨 위에 재생 방법, 그 아래에 작업 목록을 쓰는 칸.
 * 생성하는 동안에는 보낸 내용과 어긋나지 않게 편집을 막는다.
 */
function SceneDraftView({ node, updateAttributes, deleteNode, selected }: ReactNodeViewProps) {
  const job = useContext(SceneJobsContext)[String(node.attrs.job)]
  const running = job?.state === 'running'
  const empty = node.childCount === 1 && node.firstChild?.type.name === 'paragraph' && node.firstChild.childCount === 0

  return (
    <NodeViewWrapper className={`rdraft${selected ? ' is-selected' : ''}${running ? ' rdraft--running' : ''}`}>
      <div className="rdraft__head" contentEditable={false}>
        <SceneFlagFields
          className="rdraft__flags"
          value={flagsOf(node.attrs)}
          onChange={(key, on) => updateAttributes({ [key]: on })}
        />
        <button type="button" disabled={running} onClick={() => deleteNode()}>
          삭제
        </button>
      </div>
      <div className="rdraft__body" contentEditable={running ? false : undefined} suppressContentEditableWarning>
        {empty && (
          <p className="rdraft__hint" contentEditable={false}>
            애니메이션으로 보여 줄 일을 차례로 적으세요. -와 스페이스 바로 목록을 만듭니다.
          </p>
        )}
        <NodeViewContent />
      </div>
      <p
        className={`rdraft__state${job?.state === 'error' ? ' rdraft__state--error' : ''}`}
        contentEditable={false}
        role="status"
      >
        {!job
          ? "애니메이션 블록 · 도구바의 '애니메이션 생성'을 누르면 애니메이션으로 바뀝니다"
          : job.state === 'queued'
            ? '차례를 기다리는 중'
            : job.state === 'running'
              ? job.text
              : `만들지 못했습니다: ${job.message}`}
      </p>
    </NodeViewWrapper>
  )
}

export default SceneDraftView
