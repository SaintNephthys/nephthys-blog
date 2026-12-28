/**
 * 애니메이션을 글에서 재생하는 방법 — 작성 창의 라디오 버튼과 애니메이션 블록의 체크박스가 이 목록으로 만들어진다.
 * 기능을 더할 때는 여기에 한 줄을 넣는다. key가 <tokuri-scene>의 속성 이름이 되므로, 재생기(public/tokuri/player.js)가
 * 아는 이름이어야 한다. 켠 것만 속성으로 적으므로 이미 쓴 글은 그대로다.
 */
interface SceneFlagDef {
  key: string
  /** 라디오 버튼 묶음의 이름 */
  label: string
  /** 켰을 때와 껐을 때의 이름 */
  on: string
  off: string
  /** 체크박스 하나로 보일 때의 이름 */
  check: string
  /** 켰을 때 스크립트를 쓰는 AI에게 알릴 것 */
  hint: string
}

export const SCENE_FLAGS = [
  {
    key: 'loop',
    label: '반복',
    on: '반복 재생',
    off: '한번만 재생',
    check: '반복 재생',
    hint: '끝나면 처음부터 다시 재생된다. 마지막 화면을 읽을 시간을 1초 이상 둔다.',
  },
  {
    key: 'paused',
    label: '시작',
    on: '눌러야 재생',
    off: '자동 재생',
    check: '눌러야 재생',
    hint: '독자가 누르기 전에는 정지 그림(기본은 마지막 화면)이 보인다.',
  },
  {
    key: 'controls',
    label: '시간 막대',
    on: '보이기',
    off: '숨기기',
    check: '시간 막대 보이기',
    hint: '화면 아래쪽에 시간 막대가 겹친다. 중요한 글자는 화면 아래에서 2.5 이상 띄운다.',
  },
] as const satisfies readonly SceneFlagDef[]

export type SceneFlagKey = (typeof SCENE_FLAGS)[number]['key']
export type SceneFlags = Record<SceneFlagKey, boolean>

/** 속성 가운데 재생 방법만 — 없는 것은 끈 것으로 본다 */
export const flagsOf = (attrs: Partial<Record<string, unknown>> = {}): SceneFlags =>
  Object.fromEntries(SCENE_FLAGS.map(({ key }) => [key, attrs[key] === true])) as SceneFlags
