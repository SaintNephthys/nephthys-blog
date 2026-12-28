import { useId } from 'react'
import { SCENE_FLAGS, type SceneFlagKey, type SceneFlags } from '../../lib/sceneFlags'

interface SceneFlagFieldsProps {
  className: string
  value: SceneFlags
  onChange: (key: SceneFlagKey, on: boolean) => void
}

/** 재생하는 방법 — 작성 창과 애니메이션 블록이 함께 쓴다. 항목은 SCENE_FLAGS를 따른다 */
function SceneFlagFields({ className, value, onChange }: SceneFlagFieldsProps) {
  // 블록이 여럿이어도 라디오 버튼 묶음이 섞이지 않게 한다
  const id = useId()
  return (
    <div className={className} role="group" aria-label="글에서 재생하는 방법">
      {SCENE_FLAGS.map(({ key, label, on, off }) => (
        <fieldset key={key} className="sceneflag">
          <legend>{label}</legend>
          {[true, false].map((option) => (
            <label key={String(option)}>
              <input
                type="radio"
                name={`${id}-${key}`}
                checked={value[key] === option}
                onChange={() => onChange(key, option)}
              />
              {option ? on : off}
            </label>
          ))}
        </fieldset>
      ))}
    </div>
  )
}

export default SceneFlagFields
