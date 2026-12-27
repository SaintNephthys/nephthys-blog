import type { DeployFile, DeployPreview } from '../../lib/editorApi'

interface DeployDialogProps {
  info: { preview: DeployPreview; message: string }
  busy: boolean
  onMessageChange: (message: string) => void
  onConfirm: () => void
  onCancel: () => void
}

const CHANGE_LABEL: Record<DeployFile['change'], string> = { add: '새 파일', modify: '수정', delete: '삭제', rename: '이름 변경' }

/** 배포 확인 — 기준 브랜치 대비 공개 상태가 바뀌는 게시물, 실제로 올라가는 파일, 커밋 메시지 */
function DeployDialog({ info, busy, onMessageChange, onConfirm, onCancel }: DeployDialogProps) {
  const { preview } = info
  const nothingPublic =
    preview.publish.length === 0 &&
    preview.unpublish.length === 0 &&
    preview.update.length === 0 &&
    preview.rename.length === 0 &&
    preview.site.length === 0

  const section = (title: string, items: string[], tone?: string) =>
    items.length > 0 && (
      <div className="dialog__section">
        <h4 className={tone}>{title}</h4>
        <ul>
          {items.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>
    )

  return (
    <div className="dialog-overlay" role="dialog" aria-modal="true" aria-label="배포 확인">
      <div className="dialog">
        <h3 className="dialog__title">배포 확인</h3>
        <div className="dialog__body">
          {section('새로 공개', preview.publish, 'publish')}
          {section('비공개 전환', preview.unpublish, 'unpublish')}
          {section('내용 갱신', preview.update)}
          {section('주소 변경 (기존 URL은 더 이상 열리지 않습니다)', preview.rename)}
          {section('사이트 설정 변경', preview.site)}
          {section('초안 (공개되지 않음)', preview.drafts)}
          {nothingPublic && (
            <div className="dialog__section">
              <p>공개 상태가 바뀌는 항목이 없습니다.</p>
            </div>
          )}
          {section('이미 커밋되어 함께 올라가는 것', preview.commits)}
          <div className="dialog__section">
            <h4>올라가는 파일 {preview.files.length}개</h4>
            {preview.files.length === 0 ? (
              <p>새로 커밋할 파일이 없습니다.</p>
            ) : (
              <ul className="dialog__files">
                {preview.files.map((f) => (
                  <li key={f.path}>
                    <span className={`dialog__change dialog__change--${f.change}`}>{CHANGE_LABEL[f.change]}</span>
                    <span className="dialog__path">{f.path}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="dialog__section">
            <h4>커밋 메시지</h4>
            <input type="text" value={info.message} onChange={(e) => onMessageChange(e.target.value)} />
          </div>
        </div>
        <div className="dialog__actions">
          <button type="button" className="btn" disabled={busy} onClick={onCancel}>
            취소
          </button>
          <button type="button" className="btn btn--primary" disabled={busy} onClick={onConfirm}>
            {busy ? '배포 중…' : '배포'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default DeployDialog
