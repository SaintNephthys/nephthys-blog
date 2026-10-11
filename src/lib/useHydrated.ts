import { useSyncExternalStore } from 'react'

const noopSubscribe = () => () => {}

/**
 * 정적 프리렌더·hydration 중에는 false, 그 뒤로는 true.
 * URL 쿼리처럼 서버(빌드 시점)가 알 수 없는 값은 이 값이 true일 때만 읽어야
 * hydration 첫 렌더가 프리렌더 마크업과 일치한다.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  )
}
