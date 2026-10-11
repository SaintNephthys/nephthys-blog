import { useSyncExternalStore } from 'react'

// index.html 인라인 스크립트가 첫 페인트 전에 같은 키·범위로 루트 크기를 적용한다 — 규칙을 일치시킬 것
const STORAGE_KEY = 'nephthys-font-size'
const DEFAULT_SIZE = 17
const MIN_SIZE = 13
const MAX_SIZE = 22

const listeners = new Set<() => void>()

function readSize(): number {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY))
    if (Number.isFinite(saved) && saved >= MIN_SIZE && saved <= MAX_SIZE) return saved
  } catch {
    /* 저장소 접근 불가 — 기본값 */
  }
  return DEFAULT_SIZE
}

function writeSize(size: number): void {
  document.documentElement.style.fontSize = `${size}px`
  try {
    localStorage.setItem(STORAGE_KEY, String(size))
  } catch {
    /* 저장 실패해도 현재 화면에는 적용된다 */
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * 블로그 전체 글씨 크기 조절.
 * 모든 font-size가 rem 단위이므로 루트 font-size만 바꾸면 전체가 함께 조절된다.
 * 가운데 버튼(%)을 누르면 기본 크기로 돌아간다. 정적 프리렌더·hydration 중에는
 * 기본값으로 그리고(getServerSnapshot) 직후 저장값으로 갱신된다.
 */
function FontSizeControl() {
  const size = useSyncExternalStore(subscribe, readSize, () => DEFAULT_SIZE)

  return (
    <div className="font-control" role="group" aria-label="글씨 크기 조절">
      <button
        type="button"
        disabled={size <= MIN_SIZE}
        onClick={() => writeSize(Math.max(MIN_SIZE, size - 1))}
        title="글씨 작게"
      >
        A−
      </button>
      <button type="button" onClick={() => writeSize(DEFAULT_SIZE)} title="기본 크기로">
        {Math.round((size / DEFAULT_SIZE) * 100)}%
      </button>
      <button
        type="button"
        disabled={size >= MAX_SIZE}
        onClick={() => writeSize(Math.min(MAX_SIZE, size + 1))}
        title="글씨 크게"
      >
        A+
      </button>
    </div>
  )
}

export default FontSizeControl
