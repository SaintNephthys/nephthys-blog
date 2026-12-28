import { createContext } from 'react'

/** 애니메이션 블록 하나의 생성 상태 */
export type SceneJob = { state: 'queued' } | { state: 'running'; text: string } | { state: 'error'; message: string }

/** 블록의 job 속성 → 상태. 블록의 노드 뷰가 읽는다 */
export const SceneJobsContext = createContext<Record<string, SceneJob>>({})
