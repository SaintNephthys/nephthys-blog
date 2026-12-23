import { useRef, type MouseEvent, type PointerEvent } from 'react'

/**
 * 모달 바깥(backdrop) 클릭으로 닫기 — 누르기까지 바깥에서 시작했을 때만 닫는다.
 * 창 안에서 글자를 끌어 선택하다 밖에서 놓아도 click은 공통 조상인 backdrop에서
 * 발생하므로, click만 보면 편집 중이던 창이 닫힌다. 반환값을 backdrop 요소에 펼쳐 쓴다.
 */
export function useBackdropClose(onClose: () => void) {
  const pressedOutside = useRef(false)
  return {
    onPointerDown: (e: PointerEvent) => {
      pressedOutside.current = e.target === e.currentTarget
    },
    onClick: (e: MouseEvent) => {
      if (pressedOutside.current && e.target === e.currentTarget) onClose()
    },
  }
}
