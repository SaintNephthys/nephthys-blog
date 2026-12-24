import { defineConfig } from 'tokuri/config'

export default defineConfig({
  scenes: ['content/scenes/**/*.{ts,js}'],
  outlineFont: ['../fonts/Pretendard-Regular.otf', '../fonts/Pretendard-Bold.otf'],
  // 재생기는 index.html이 모든 페이지에 연결한다
  warnings: { 'player-missing': 'off' },
})
