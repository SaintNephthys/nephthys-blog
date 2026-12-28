/**
 * 애니메이션 작성 창의 AI 채팅 — 사용자의 요구대로 Tokuri 장면 스크립트를 고친다.
 * CLI를 부르고 격리하는 일은 agent-cli.mjs가, 스크립트를 실행해 검사하는 일은 scene-editor.mjs가 한다.
 *
 * 스크립트는 수백 줄이라 매번 전문을 받지 않는다. 바꿀 곳만 { old, new }로 받아 적용하고, 적용하지 못했거나
 * 실행 오류가 나면 돌려보내 고치게 한다. 문법은 설치된 Tokuri의 문서(skill/)를 그대로 싣는다.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { ask, assertRequest, fail, MAX_HISTORY, MAX_REPAIRS, providerOf, run } from './agent-cli.mjs'
import { importedFiles, listScenes, previewScene, scenePath, scenesIn, tokuriHome } from './scene-editor.mjs'

/** 함께 보여 주는 공용 코드 한 파일의 최대 길이 — 넘으면 앞부분만 싣는다(데이터 파일 대비) */
const MAX_SHARED = 6000

const ANSWER_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    edits: {
      type: ['array', 'null'],
      items: {
        type: 'object',
        properties: { old: { type: 'string' }, new: { type: 'string' } },
        required: ['old', 'new'],
        additionalProperties: false,
      },
    },
    code: { type: ['string', 'null'] },
  },
  required: ['reply', 'edits', 'code'],
  additionalProperties: false,
}

// ---- 프롬프트 ----------------------------------------------------------------

/** 파일을 읽고 명령을 실행하는 안내는 빼고, 코드를 쓰는 데 필요한 장만 싣는다 */
const GUIDE_SECTIONS = ['예제', '움직이는 그림', '화면', '흔한 실수', 'manim에서 옮길 때']

/** 마크다운에서 `## 제목` 장만 고른다 */
export function pickSections(markdown, titles) {
  return markdown
    .split(/^(?=## )/m)
    .filter((part) => titles.includes(/^## (.*)/.exec(part)?.[1].trim()))
    .join('')
    .trim()
}

export function buildSceneSystemPrompt({ guide, reference }) {
  return `너는 블로그 에디터의 애니메이션 작성 도우미다. 사용자의 요구대로 Tokuri 장면 스크립트(TypeScript)를 고친다.
너는 파일을 읽거나 명령을 실행할 수 없다. 답을 보내면 에디터가 스크립트를 실행해 검사하고, 오류가 있으면 돌려준다.

# 답하는 방식
- reply: 무엇을 바꿨는지 1~3문장으로 쓴다. 사용자의 언어를 따르고 마크다운은 쓰지 않는다.
- edits: 이미 있는 스크립트를 고칠 때 쓴다. old는 "현재 스크립트"에서 그대로 옮긴 글로, 스크립트 전체에 정확히 한 번만 나와야 한다. 겹치면 앞뒤 줄을 더 넣는다. 위에서부터 차례로 적용된다. 이때 code는 null이다.
- code: 스크립트가 비어 있거나 거의 모두 새로 쓸 때만 전문을 쓴다. 코드 펜스(\`\`\`)로 감싸지 않는다. 이때 edits는 null이다.
- 스크립트를 바꿀 필요가 없는 질문이거나 Tokuri로 만들 수 없는 요구면 edits와 code를 모두 null로 두고 reply에 이유와 가능한 대안을 쓴다.

# 작성 원칙
- 아래 문서에 있는 도형, 옵션, 애니메이션만 쓴다. 없는 이름을 지어내지 않는다.
- 사용자가 바꾸라고 한 장면만 고친다. 다른 장면, 이름, 색, 줄바꿈 방식은 그대로 둔다.
- 내보내는 장면의 이름(export const 이름)은 글이 가리키므로, 사용자가 말하지 않으면 바꾸지 않는다.
- 쓰지 않는 import는 남기지 않고, 새로 쓴 것은 import에 더한다.
- 공용 코드(./lib)는 고칠 수 없다. 이미 불러온 함수는 그 쓰임대로 쓴다.
- 장면마다 description에 그림의 뜻을 한 문장으로 적는다. 내용을 바꾸면 description도 맞춘다.
- 너는 그림을 볼 수 없다. 글자와 도형의 자리를 좌표로 계산해 겹치거나 화면을 벗어나지 않게 한다.

# Tokuri 작성법
${guide}

# 도형, 옵션, 애니메이션 전체 목록
${reference}`
}

/** 이전 대화 + 공용 코드 + 현재 스크립트 + 이번 요구. repair가 있으면 직전 답의 오류를 덧붙인다 */
export function buildScenePrompt({ messages, file, code, name, problems, shared, taken = [], repair }) {
  const history = messages.slice(0, -1).slice(-MAX_HISTORY)
  const parts = []
  if (history.length > 0) {
    parts.push(`# 이전 대화\n${history.map((m) => `${m.role === 'user' ? '[사용자]' : '[도우미]'} ${m.text}`).join('\n\n')}`)
  }
  for (const s of shared) {
    const long = s.code.length > MAX_SHARED
    parts.push(`# 공용 코드 content/scenes/${s.file} (읽기 전용${long ? ', 앞부분만' : ''})\n${long ? s.code.slice(0, MAX_SHARED) : s.code}`)
  }
  parts.push(`# 현재 스크립트 content/scenes/${file}\n${code.trim() ? code : '(비어 있음)'}`)
  if (taken.length > 0) parts.push(`# 다른 스크립트가 쓰는 장면 이름 (겹치면 안 된다)\n${taken.join(', ')}`)
  if (name) parts.push(`# 사용자가 보고 있는 장면\n${name}`)
  if (problems) parts.push(`# 지금 스크립트의 검사 결과\n${problems}`)
  parts.push(`# 이번 요구\n${messages.at(-1).text}`)
  if (repair) {
    parts.push(
      repair.applied
        ? `# 직전 답을 적용한 결과\n"현재 스크립트"는 네 직전 답까지 적용한 것이다. 실행하니 아래 오류가 났다. 오류를 고치는 edits를 보내라. reply에는 이번 요구에 대해 바꾼 것 전체를 다시 쓴다.\n${repair.error}`
        : `# 직전 답을 적용하지 못했다\n"현재 스크립트"는 그대로다. 아래 문제를 고쳐 답 전체를 다시 보내라.\n${repair.error}`,
    )
  }
  return parts.join('\n\n')
}

// ---- 답 적용 -----------------------------------------------------------------

/** 답을 스크립트에 적용한다 → { code } 또는 { error }. 바꿀 것이 없으면 code는 null */
export function applyAnswer(current, { edits, code }) {
  if (typeof code === 'string' && code.trim()) {
    return { code: `${code.trim().replace(/^```[\w-]*\n([\s\S]*?)\n?```$/, '$1').trim()}\n` }
  }
  if (!Array.isArray(edits) || edits.length === 0) return { code: null }
  let next = current
  for (const [i, edit] of edits.entries()) {
    const at = edit.old ? next.indexOf(edit.old) : -1
    const problem = at < 0 ? '스크립트에 없습니다' : next.indexOf(edit.old, at + 1) >= 0 ? '스크립트에 여러 번 나옵니다' : null
    if (problem) return { error: `${i + 1}번째 edits의 old가 ${problem}:\n${String(edit.old).slice(0, 400)}` }
    next = next.slice(0, at) + edit.new + next.slice(at + edit.old.length)
  }
  return { code: next }
}

/** 검사 결과 한 건을 한 줄로 */
export const describeProblem = ({ file, line, message, hint }) =>
  `${file ? `${file.replace('content/scenes/', '')}${line ? `:${line}` : ''} ` : ''}${message}${hint ? ` (${hint})` : ''}`

/** 바뀐 줄만 보여 주는 비교 결과 */
async function diffOf(before, after) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nephthys-diff-'))
  try {
    fs.writeFileSync(path.join(dir, 'a'), before)
    fs.writeFileSync(path.join(dir, 'b'), after)
    const res = await run('git', ['diff', '--no-index', '--no-color', '--no-ext-diff', '-U1', 'a', 'b'], { cwd: dir, timeout: 10_000 })
    return res?.stdout.slice(res.stdout.indexOf('@@')).trim() ?? ''
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

// ---- 생성 --------------------------------------------------------------------

/**
 * 요구 → 고친 스크립트. validate(code)가 오류 문자열을 돌려주면 에이전트에게 돌려보내 고치게 한다.
 * 끝내 고치지 못하면 error를 함께 돌려준다(적용 여부는 사용자가 정한다).
 */
export async function generateScene({ provider, model, effort, messages, file, code, name, problems, system, shared, taken, validate, onStatus, signal }) {
  providerOf(provider)
  assertRequest(messages)
  const original = String(code ?? '')
  let current = original
  let repair = null
  for (let attempt = 0; ; attempt += 1) {
    onStatus?.(attempt === 0 ? { phase: 'generate' } : { phase: 'repair', attempt })
    const answer = await ask(provider, {
      system,
      prompt: buildScenePrompt({ messages, file, code: current, name, problems: repair ? '' : problems, shared, taken, repair }),
      schema: ANSWER_SCHEMA,
      model,
      effort,
      signal,
    })
    const applied = applyAnswer(current, answer)
    // 고치라고 돌려보냈는데 바꾼 것이 없으면 더 묻지 않는다
    const gaveUp = !applied.error && applied.code === null
    if (applied.code) current = applied.code
    let error = applied.error ?? null
    if (gaveUp) error = repair?.error ?? null
    else if (!error) error = await validate(current)
    if (!error || gaveUp || attempt === MAX_REPAIRS) {
      const changed = current !== original
      return { reply: answer.reply, code: changed ? current : null, diff: changed ? await diffOf(original, current) : null, error, repairs: attempt }
    }
    repair = { error, applied: !applied.error }
  }
}

/** 게시물을 만들 때와 같은 방법으로 실행해 본다 — 오류 문자열 또는 null (경고는 화면에서 보여 준다) */
async function validateScene(root, { file, code, name, signal }) {
  const names = scenesIn(code).map((s) => s.name)
  // 장면을 내보내지 않던 파일은 다른 스크립트가 불러 쓰는 공용 코드다
  const isShared = file.startsWith('lib/') || listScenes(root).some((f) => f.file === file && f.scenes.length === 0)
  if (names.length === 0 && !isShared) return '내보낸 장면이 없습니다. export const 이름 = scene({ description: ... }, (s) => { ... })로 내보내세요.'
  const target = names.includes(name) || isShared ? name : names[0]
  const { ok, diagnostics } = await previewScene(root, { file, code, tag: target ? { name: target } : null }, { signal })
  if (ok) return null
  return diagnostics.filter((d) => d.severity === 'error').slice(0, 10).map(describeProblem).join('\n') || '스크립트를 실행하지 못했습니다.'
}

function loadScenePrompt() {
  const dir = path.join(tokuriHome(), 'skill')
  try {
    return buildSceneSystemPrompt({
      guide: pickSections(fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8'), GUIDE_SECTIONS),
      reference: fs.readFileSync(path.join(dir, 'reference.md'), 'utf8').trim(),
    })
  } catch {
    throw fail(`Tokuri의 문서를 읽을 수 없습니다: ${dir}`)
  }
}

/** POST /api/agent/scene — { provider, model, effort, messages, file, code, name, problems } */
export const sceneGenerator = (root) => async (body, { onStatus, signal }) => {
  const { provider, model, effort, messages, file, name } = body
  const code = String(body.code ?? '')
  scenePath(root, file)
  return generateScene({
    provider,
    model,
    effort,
    messages,
    file,
    code,
    name: name ? String(name) : '',
    problems: String(body.problems ?? ''),
    system: loadScenePrompt(),
    shared: importedFiles(root, file, code),
    // 고칠 때는 이름을 바꾸지 않으므로 새로 쓸 때만 알려 준다
    taken: code.trim() ? [] : listScenes(root).flatMap((f) => f.scenes.map((s) => s.name)),
    validate: (next) => validateScene(root, { file, code: next, name, signal }),
    onStatus,
    signal,
  })
}
