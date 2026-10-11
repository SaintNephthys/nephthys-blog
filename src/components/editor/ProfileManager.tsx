import { useCallback, useRef, useState } from 'react'
import Panel from '../widgets/Panel'
import { deleteProfileImage, uploadProfileImage } from '../../lib/editorApi'
import { avatarUrl, invalidatePostIndex } from '../../lib/posts'
import { usePostIndex } from '../../lib/usePostIndex'

/**
 * 에디터 "프로필" 탭 — 사이드바 프로필 이미지 교체.
 * 서버가 가운데 기준 정사각 512px WebP로 변환해 content/profile/에 저장하고(커밋 대상),
 * 빌드가 해시를 붙인 경로를 index.json의 site.avatar로 싣는다. 반영은 배포 시점.
 */
function ProfileManager() {
  const { site } = usePostIndex()
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null)

  const run = useCallback(async (task: () => Promise<unknown>, done: string) => {
    setBusy(true)
    try {
      await task()
      invalidatePostIndex() // 사이드바·미리보기가 새 이미지(새 해시 경로)로 즉시 갱신
      setStatus({ text: done })
    } catch (err) {
      setStatus({ text: (err as Error).message, error: true })
    } finally {
      setBusy(false)
    }
  }, [])

  const upload = (files: FileList | File[] | null | undefined) => {
    const file = Array.from(files ?? []).find((f) => f.type.startsWith('image/'))
    if (!file) {
      setStatus({ text: '이미지 파일을 선택하세요.', error: true })
      return
    }
    void run(() => uploadProfileImage(file), '프로필 이미지를 교체했습니다. 배포하면 블로그에 반영됩니다.')
  }

  const reset = () => {
    if (!window.confirm('프로필 이미지를 기본 이미지로 되돌릴까요?')) return
    void run(deleteProfileImage, '기본 이미지로 되돌렸습니다. 배포하면 블로그에 반영됩니다.')
  }

  const custom = Boolean(site?.avatar)

  return (
    <div className="profile-manager">
      <Panel title="프로필 이미지">
        <div className="profile-manager__body">
          <div
            className={`profile-manager__drop${dragOver ? ' is-over' : ''}`}
            onDragOver={(e) => {
              if (!e.dataTransfer.types.includes('Files')) return
              e.preventDefault()
              setDragOver(true)
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragOver(false)
              upload(e.dataTransfer.files)
            }}
          >
            <span className="profile-manager__avatar">
              {site && <img src={avatarUrl(site)} alt="현재 프로필 이미지" />}
            </span>
            <span className="profile-manager__hint">이미지를 끌어다 놓아도 됩니다</span>
          </div>

          <div className="profile-manager__info">
            <p className="profile-manager__current">
              {site === null ? '불러오는 중…' : custom ? '사용자 지정 이미지' : '기본 이미지 (favicon.svg)'}
            </p>
            <p className="profile-manager__desc">
              JPG·PNG·WebP·GIF는 가운데를 기준으로 정사각형으로 잘라 512px WebP로 저장합니다. SVG는 원본 그대로
              저장합니다. 교체한 이미지는 <code>content/profile/</code>에 저장되어 다음 배포 때 함께 올라갑니다.
            </p>
            <div className="profile-manager__actions">
              <button type="button" className="btn btn--primary" disabled={busy} onClick={() => fileRef.current?.click()}>
                {busy ? '처리 중…' : '이미지 선택'}
              </button>
              <button type="button" className="btn" disabled={busy || !custom} onClick={reset}>
                기본 이미지로
              </button>
            </div>
            {status && <p className={`editor__status${status.error ? ' error' : ''}`}>{status.text}</p>}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              upload(e.target.files)
              e.target.value = '' // 같은 파일 재선택 허용
            }}
          />
        </div>
      </Panel>
    </div>
  )
}

export default ProfileManager
