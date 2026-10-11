import { NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react'
import { isRelativeSrc, useRichEditorEnv } from './context'

/**
 * 본문 이미지 — HTML 원본 규격: <img src="파일명" alt="…" data-size="50">.
 * src는 게시물 이미지 디렉터리 기준 파일명이라 표시할 때만 assetBase로 해석한다.
 * data-size(1~99) = 기본 표시 크기(min(원본, 컨테이너 폭)) 대비 %. 선택하면 크기·대체 텍스트
 * 도구가 열리고, 로컬 도형 SVG는 '도형 편집'으로 DrawComposer를 연다.
 * 인라인 노드 — 이관된 글의 <p><img><br>글</p> 구조를 그대로 왕복하기 위해서다.
 */
const SIZES = [25, 50, 75, 100]

function ImageView({ node, updateAttributes, selected, deleteNode }: ReactNodeViewProps) {
  const { assetBase, editDrawing } = useRichEditorEnv()
  const src = String(node.attrs.src ?? '')
  const alt = String(node.attrs.alt ?? '')
  const size = Number(node.attrs.size) || 100
  const local = isRelativeSrc(src)
  const resolved = local ? assetBase + encodeURIComponent(src) : src
  const drawing = local && /\.svg$/i.test(src)

  return (
    <NodeViewWrapper as="span" className={`rimg${selected ? ' is-selected' : ''}`} data-drag-handle="">
      <img
        src={resolved}
        alt={alt}
        draggable={false}
        // 게시물과 같은 크기 규칙: min(원본×N% px, 컨테이너×N%) — 원본 폭은 로드 후에만 안다
        ref={(img) => {
          if (!img) return
          const apply = () => {
            img.style.width =
              size < 100 && img.naturalWidth
                ? `min(${Math.round((img.naturalWidth * size) / 100)}px, ${size}%)`
                : ''
          }
          if (img.complete) apply()
          else img.addEventListener('load', apply, { once: true })
        }}
      />
      {selected && (
        <span className="rimg__bar" contentEditable={false}>
          {SIZES.map((n) => (
            <button
              key={n}
              type="button"
              className={size === n ? 'active' : undefined}
              onClick={() => updateAttributes({ size: n === 100 ? null : n })}
            >
              {n}%
            </button>
          ))}
          <input
            value={alt}
            placeholder="대체 텍스트"
            onChange={(e) => updateAttributes({ alt: e.target.value })}
          />
          {drawing && (
            <button type="button" onClick={() => editDrawing(src)}>
              도형 편집
            </button>
          )}
          <button type="button" onClick={() => deleteNode()}>
            삭제
          </button>
        </span>
      )}
    </NodeViewWrapper>
  )
}

export default ImageView
