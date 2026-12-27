import type { EditorBackup } from '../../lib/editorBackup'

const timeOf = (ms: number) => new Date(ms).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })

interface RecoverDialogProps {
  backup: EditorBackup
  /** 저장된 글이 있는지 — 없으면 새 글로 이어 쓴다 */
  hasFile: boolean
  /** 임시 저장 뒤에 파일이 바뀌었는지 */
  fileChanged: boolean
  busy: boolean
  onRestore: () => void
  onDiscard: () => void
  onCancel: () => void
}

/** 저장하지 않은 작업이 남아 있을 때 — 이어서 쓸지, 버리고 저장된 글을 열지 */
export function RecoverDialog({ backup, hasFile, fileChanged, busy, onRestore, onDiscard, onCancel }: RecoverDialogProps) {
  return (
    <div className="dialog-overlay" role="dialog" aria-modal="true" aria-label="저장하지 않은 작업">
      <div className="dialog">
        <h3 className="dialog__title">저장하지 않은 작업이 있습니다</h3>
        <div className="dialog__body">
          <div className="dialog__section">
            <p>
              <strong>{backup.form.title || backup.form.slug}</strong> — {timeOf(backup.savedAt)}까지 쓴 내용이 남아 있습니다.
            </p>
          </div>
          {hasFile && fileChanged && (
            <div className="dialog__section">
              <p>그 뒤에 파일이 다른 곳에서 바뀌었습니다. 이어서 쓰면 저장할 때 어느 쪽을 남길지 다시 묻습니다.</p>
            </div>
          )}
        </div>
        <div className="dialog__actions">
          <button type="button" className="btn" disabled={busy} onClick={onCancel}>
            취소
          </button>
          <button type="button" className="btn btn--danger" disabled={busy} onClick={onDiscard}>
            {hasFile ? '버리고 저장된 글 열기' : '버리기'}
          </button>
          <button type="button" className="btn btn--primary" disabled={busy} onClick={onRestore}>
            이어서 쓰기
          </button>
        </div>
      </div>
    </div>
  )
}

interface ConflictDialogProps {
  kind: 'changed' | 'missing'
  busy: boolean
  onOverwrite: () => void
  onLoadFile: () => void
  onCancel: () => void
}

/** 글을 연 뒤에 파일이 바뀌어 저장을 멈췄을 때 */
export function ConflictDialog({ kind, busy, onOverwrite, onLoadFile, onCancel }: ConflictDialogProps) {
  const missing = kind === 'missing'
  return (
    <div className="dialog-overlay" role="dialog" aria-modal="true" aria-label="저장 충돌">
      <div className="dialog">
        <h3 className="dialog__title">{missing ? '글의 파일이 없어졌습니다' : '파일이 다른 곳에서 바뀌었습니다'}</h3>
        <div className="dialog__body">
          <div className="dialog__section">
            <p>
              {missing
                ? '글을 연 뒤에 파일이 지워지거나 옮겨졌습니다. 아직 저장하지 않았습니다.'
                : '글을 연 뒤에 tokuri build나 다른 창에서 파일이 바뀌었습니다. 아직 저장하지 않았습니다.'}
            </p>
          </div>
          <div className="dialog__section">
            <ul>
              <li>
                <strong>{missing ? '다시 만들기' : '내 내용으로 덮어쓰기'}</strong>:{' '}
                {missing ? '지금 쓰던 내용으로 파일을 새로 만듭니다.' : '파일에 생긴 변경은 사라집니다.'}
              </li>
              {!missing && (
                <li>
                  <strong>파일 내용 불러오기</strong>: 쓰던 내용은 목록의 ‘저장하지 않은 작업’에 남습니다.
                </li>
              )}
            </ul>
          </div>
        </div>
        <div className="dialog__actions">
          <button type="button" className="btn" disabled={busy} onClick={onCancel}>
            계속 편집
          </button>
          {!missing && (
            <button type="button" className="btn" disabled={busy} onClick={onLoadFile}>
              파일 내용 불러오기
            </button>
          )}
          <button type="button" className="btn btn--danger" disabled={busy} onClick={onOverwrite}>
            {missing ? '다시 만들기' : '내 내용으로 덮어쓰기'}
          </button>
        </div>
      </div>
    </div>
  )
}
