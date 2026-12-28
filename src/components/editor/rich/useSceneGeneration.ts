import type { Editor } from '@tiptap/core'
import { useEffect, useRef, useState } from 'react'
import { askSceneAgent, buildScenes, listScenes, type SceneFile } from '../../../lib/editorApi'
import { flagsOf, SCENE_FLAGS } from '../../../lib/sceneFlags'
import { scenesIn } from '../../../lib/sceneScript'
import { currentAgent, refreshAgents } from '../agentStore'
import { draftBlocks, draftText } from './sceneDraftNode'
import type { SceneJob } from './sceneJobs'
import { sceneAttrs } from './tokuriNode'

/** 도구바에 보이는 진행 상황 */
export interface GenerationStatus {
  running: boolean
  /** 지금 만드는 것이 몇 번째인지 */
  current: number
  total: number
  message: string
  error?: boolean
}

const IDLE: GenerationStatus = { running: false, current: 0, total: 0, message: '' }

/** 글마다 `<주소>-1.ts`부터 비어 있는 이름. 스크립트 이름에는 영문만 쓸 수 있다 */
function newSceneFile(postSlug: string | null, files: SceneFile[]): string {
  const ascii = (postSlug ?? '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '')
  const base = /[A-Za-z0-9]/.test(ascii) ? ascii : 'scene'
  const used = new Set(files.map((f) => f.file.toLowerCase()))
  for (let n = 1; ; n += 1) {
    const file = `${base}-${n}.ts`
    if (!used.has(file.toLowerCase())) return file
  }
}

function requestText(text: string, attrs: Record<string, unknown>): string {
  const flags = flagsOf(attrs)
  const play = SCENE_FLAGS.map(({ key, label, on, off, hint }) => `- ${label}: ${flags[key] ? `${on}. ${hint}` : off}`)
  return `새 장면 하나를 만들어라. 아래 작업 목록을 적힌 순서대로 보여 주는 애니메이션이다. 장면은 하나만 내보내고, 이름은 내용에 맞는 영문 PascalCase로 짓는다.

작업 목록:
${text}

글에서 재생하는 방법:
${play.join('\n')}`
}

/**
 * 글의 애니메이션 블록을 위에서부터 하나씩 AI에 넘겨 장면으로 바꾼다.
 * 만드는 동안 글을 고쳐도 자리를 잃지 않도록 블록마다 job 표시를 붙여 두고 다시 찾는다.
 */
export function useSceneGeneration(editor: Editor | null, postSlug: string | null) {
  const [jobs, setJobs] = useState<Record<string, SceneJob>>({})
  const [status, setStatus] = useState<GenerationStatus>(IDLE)
  const abortRef = useRef<AbortController | null>(null)
  const slugRef = useRef(postSlug)
  useEffect(() => {
    slugRef.current = postSlug
  }, [postSlug])

  // 다른 글을 열어 에디터가 사라지면 CLI도 끝낸다
  useEffect(() => () => abortRef.current?.abort(), [])

  const run = async () => {
    if (!editor || abortRef.current) return
    const say = (message: string, error = false) => setStatus({ ...IDLE, message, error })
    const blocks = draftBlocks(editor)
    if (blocks.length === 0) return say("만들 애니메이션 블록이 없습니다. '애니메이션 블록 삽입'으로 먼저 넣어 주세요.")
    const filled = blocks.filter(({ node }) => draftText(node))
    if (filled.length === 0) return say('애니메이션 블록에 작업 목록을 적어 주세요.')

    const abort = new AbortController()
    abortRef.current = abort
    try {
      // 고른 에이전트가 준비되지 않았으면 다시 확인한 뒤 판단한다
      if (currentAgent().agent?.state !== 'ready') await refreshAgents()
      const { provider, choice, agent, fullLabel } = currentAgent()
      if (agent?.state !== 'ready') {
        return say(
          agent?.state === 'login'
            ? `로그인이 필요합니다. 터미널에서 ${agent.login}을 실행해 주세요.`
            : 'Claude Code나 Codex를 쓸 수 없습니다. 설치와 로그인을 확인해 주세요.',
          true,
        )
      }
      const skipped = blocks.length - filled.length
      const agreed = window.confirm(
        `애니메이션 블록 ${filled.length}개를 차례로 만듭니다. (${fullLabel})\n` +
          '하나에 몇 분씩 걸릴 수 있고, 구독 사용량을 씁니다. 만든 블록은 그 자리에서 애니메이션으로 바뀝니다.' +
          (skipped > 0 ? `\n\n내용이 빈 블록 ${skipped}개는 건너뜁니다.` : ''),
      )
      if (!agreed) return setStatus(IDLE)

      const ids = filled.map(() => crypto.randomUUID())
      // 표시를 붙이는 것은 편집이 아니다 — 실행 취소에도, 저장되지 않은 변경에도 넣지 않는다
      const mark = editor.state.tr.setMeta('addToHistory', false).setMeta('preventUpdate', true)
      filled.forEach(({ pos }, i) => mark.setNodeAttribute(pos, 'job', ids[i]))
      editor.view.dispatch(mark)
      setJobs(Object.fromEntries(ids.map((id) => [id, { state: 'queued' }])))

      let made = 0
      let failed = 0
      let warnings = 0
      for (const [i, id] of ids.entries()) {
        const find = () => (editor.isDestroyed ? undefined : draftBlocks(editor).find(({ node }) => node.attrs.job === id))
        const setJob = (job: SceneJob) => setJobs((prev) => ({ ...prev, [id]: job }))
        const block = find()
        const text = block && draftText(block.node)
        if (!block || !text) continue // 기다리는 동안 지웠거나 비웠다
        setStatus({ running: true, current: i + 1, total: ids.length, message: '' })
        setJob({ state: 'running', text: '스크립트를 작성하는 중…' })
        try {
          const file = newSceneFile(slugRef.current, (await listScenes()).files)
          const answer = await askSceneAgent(
            {
              provider,
              ...choice,
              messages: [{ role: 'user', text: requestText(text, block.node.attrs) }],
              source: '',
              file,
              name: '',
              problems: '',
            },
            (phase) =>
              setJob({
                state: 'running',
                text: phase.phase === 'generate' ? '스크립트를 작성하는 중…' : `오류를 고치는 중… (${phase.attempt}번째)`,
              }),
            abort.signal,
          )
          if (!answer.source || answer.error) throw new Error(answer.error ?? answer.reply)
          const name = scenesIn(answer.source)[0]?.name
          if (!name) throw new Error('장면이 없는 스크립트를 받았습니다.')
          abort.signal.throwIfAborted()
          setJob({ state: 'running', text: '빌드하는 중…' })
          const built = await buildScenes({ file, code: answer.source, baseVersion: null, tags: [{ name, background: null }] })
          const html = built.built[0]
          if (!built.ok || !html) throw new Error(built.diagnostics.find((d) => d.severity === 'error')?.message ?? '빌드하지 못했습니다.')
          warnings += built.diagnostics.filter((d) => d.severity === 'warning').length
          const now = find()
          if (!now) throw new Error(`블록이 없어져 글에 넣지 못했습니다. 스크립트는 ${file}에 있습니다.`)
          const scene = editor.schema.nodes.tokuriScene.create(
            sceneAttrs({ name, background: null, ...flagsOf(now.node.attrs) }, html),
          )
          editor.view.dispatch(editor.state.tr.replaceWith(now.pos, now.pos + now.node.nodeSize, scene))
          made += 1
        } catch (err) {
          if (abort.signal.aborted) break
          failed += 1
          setJob({ state: 'error', message: (err as Error).message })
        }
      }
      const parts = [
        abort.signal.aborted && '중지했습니다.',
        made > 0 && `${made}개를 만들었습니다. 글을 저장해 주세요.`,
        failed > 0 && `${failed}개는 만들지 못했습니다. 블록 아래의 이유를 확인해 주세요.`,
        warnings > 0 && `검사 경고 ${warnings}건은 '애니메이션 편집'에서 볼 수 있습니다.`,
      ]
      say(parts.filter(Boolean).join(' '), failed > 0)
      // 실패한 이유만 남긴다
      setJobs((prev) => Object.fromEntries(Object.entries(prev).filter(([, job]) => job.state === 'error')))
    } catch (err) {
      say((err as Error).message, true)
    } finally {
      abortRef.current = null
    }
  }

  return {
    jobs,
    status,
    run,
    stop: () => abortRef.current?.abort(),
    /** 지난 안내를 지운다 — 만드는 중이면 그대로 둔다 */
    clear: () => setStatus((prev) => (prev.running ? prev : IDLE)),
  }
}
