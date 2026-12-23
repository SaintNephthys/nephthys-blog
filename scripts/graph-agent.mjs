/**
 * 그래프 작성 창의 AI 채팅 — 로컬에 설치·로그인된 Claude Code / Codex CLI를 불러 그래프 DSL을 만든다.
 * dev 서버 전용(editor-plugin.mjs가 /api/agent/*로 연결). API 키를 다루지 않고 CLI의 로그인을 그대로 쓴다.
 *
 * 격리 — 글로 답하는 용도로만 쓰므로 파일·셸 권한이 필요 없다:
 *   Claude Code  도구 전부 끔(--tools ""), 사용자 설정·CLAUDE.md·MCP·훅 끔(--safe-mode), 세션 미저장
 *   Codex        셸 도구 끔 + 읽기 전용 샌드박스, 사용자 config·rules 무시, 세션 미저장
 *   둘 다 빈 임시 폴더에서 실행하고, 프롬프트는 인자가 아니라 stdin으로 넘긴다.
 *
 * 대화는 상태를 두지 않는다 — 클라이언트가 이전 대화와 현재 DSL을 매번 보내므로
 * 사용자가 직접 고친 DSL이 항상 반영되고, 중간에 에이전트를 바꿔도 이어진다.
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/** 생성 한 번의 제한 시간 / 상태 확인의 제한 시간 */
const ASK_TIMEOUT = 180_000
const CHECK_TIMEOUT = 15_000
/** 문법 오류를 에이전트에게 돌려보내 고치게 하는 횟수 */
const MAX_REPAIRS = 2
/** 프롬프트에 싣는 이전 대화의 수 */
const MAX_HISTORY = 12

const ANSWER_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    dsl: { type: ['string', 'null'] },
  },
  required: ['reply', 'dsl'],
  additionalProperties: false,
}

const fail = (message, status = 502) => Object.assign(new Error(message), { status })

function parseJson(text) {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

const jsonLines = (text) => text.split('\n').map(parseJson).filter(Boolean)

// ---- CLI별 차이 --------------------------------------------------------------

export const PROVIDERS = {
  claude: {
    name: 'Claude Code',
    bin: 'claude',
    login: 'claude auth login',
    statusArgs: ['auth', 'status'],
    isLoggedIn: ({ code, stdout }) => parseJson(stdout)?.loggedIn ?? code === 0,
    askArgs: ({ system }) => [
      '-p',
      '--output-format', 'json',
      '--json-schema', JSON.stringify(ANSWER_SCHEMA),
      '--tools', '',
      '--safe-mode',
      '--strict-mcp-config',
      '--no-session-persistence',
      '--system-prompt', system,
    ],
    askInput: ({ prompt }) => prompt,
    readAnswer(stdout) {
      const parsed = parseJson(stdout)
      const result = Array.isArray(parsed) ? parsed.findLast((e) => e?.type === 'result') : parsed
      if (!result) return {}
      if (result.is_error) return { error: String(result.result || result.subtype || '') }
      return { answer: result.structured_output ?? parseJson(result.result ?? '') }
    },
  },
  codex: {
    name: 'Codex',
    bin: 'codex',
    login: 'codex login',
    statusArgs: ['login', 'status'],
    isLoggedIn: ({ code }) => code === 0,
    askArgs: ({ schemaFile }) => [
      'exec',
      '--json',
      '--ephemeral',
      '--ignore-user-config',
      '--ignore-rules',
      '--skip-git-repo-check',
      '--sandbox', 'read-only',
      '--disable', 'shell_tool',
      '-c', 'approval_policy="never"',
      '--output-schema', schemaFile,
      '-',
    ],
    // codex exec에는 시스템 프롬프트 인자가 없어 본문 앞에 붙인다
    askInput: ({ system, prompt }) => `${system}\n\n${prompt}`,
    readAnswer(stdout) {
      const events = jsonLines(stdout)
      const failed = events.findLast((e) => e.type === 'turn.failed' || e.type === 'error')
      const message = events.findLast(
        (e) => e.type === 'item.completed' && e.item?.type === 'agent_message',
      )
      if (message) return { answer: parseJson(message.item.text) }
      return failed ? { error: String(failed.error?.message ?? failed.message ?? '') } : {}
    },
  },
}

// ---- 프로세스 실행 -------------------------------------------------------------

/**
 * 셸을 거치지 않고 실행 — 명령이 없으면 null.
 * 프로세스 그룹을 분리하지 않는다 — 터미널에서 dev 서버를 Ctrl+C로 끄면 CLI도 함께 끝난다.
 */
export function run(bin, args, { input = '', cwd, signal, timeout }) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(fail('중지했습니다.', 499))
    const child = spawn(bin, args, { cwd, stdio: ['pipe', 'pipe', 'pipe'] })
    const out = []
    const err = []
    let timedOut = false
    const stop = () => child.kill()
    const timer = setTimeout(() => {
      timedOut = true
      stop()
    }, timeout)
    const cleanup = () => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', stop)
    }
    signal?.addEventListener('abort', stop)
    child.stdout.on('data', (d) => out.push(d))
    child.stderr.on('data', (d) => err.push(d))
    // 입력을 읽기 전에 끝난 CLI의 EPIPE — 종료 코드 쪽에서 처리한다
    child.stdin.on('error', () => {})
    child.stdin.end(input)
    child.on('error', (e) => {
      cleanup()
      if (e.code === 'ENOENT') resolve(null)
      else reject(e)
    })
    child.on('close', (code) => {
      cleanup()
      if (signal?.aborted) return reject(fail('중지했습니다.', 499))
      if (timedOut) return reject(fail(`${Math.round(timeout / 1000)}초 안에 응답이 없어 중단했습니다.`, 504))
      resolve({
        code,
        stdout: Buffer.concat(out).toString('utf8'),
        stderr: Buffer.concat(err).toString('utf8'),
      })
    })
  })
}

/** 실행용 빈 폴더 + 응답 스키마 파일 — 끝나면 지운다 */
async function withWorkDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nephthys-agent-'))
  const cwd = path.join(dir, 'cwd')
  const schemaFile = path.join(dir, 'schema.json')
  try {
    fs.mkdirSync(cwd)
    fs.writeFileSync(schemaFile, JSON.stringify(ANSWER_SCHEMA))
    return await fn({ cwd, schemaFile })
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

// ---- 프롬프트 ----------------------------------------------------------------

export function buildSystemPrompt({ grammar, examples }) {
  return `너는 수학 블로그 에디터의 그래프 작성 도우미다. 사용자의 요구를 아래 그래프 DSL로 옮긴다.

# 답하는 방식
- reply: 무엇을 그렸는지, 무엇을 조작할 수 있는지 1~3문장으로 쓴다. 사용자의 언어를 따르고 마크다운은 쓰지 않는다.
- dsl: 완성된 DSL 전문. 일부만 고칠 때도 전체를 다시 쓴다. 코드 펜스(\`\`\`)로 감싸지 않는다.
- 그래프를 바꿀 필요가 없는 질문이거나 이 DSL로 그릴 수 없는 요구면 dsl은 null로 두고 reply에 이유와 가능한 대안을 쓴다.
- "현재 DSL"이 있으면 사용자가 바꾸라고 한 부분만 바꾸고 나머지 문장·이름·색은 그대로 둔다.

# 작성 원칙
- 아래 문법에 있는 문장·함수만 쓴다. 없는 문법을 지어내지 않는다.
- 사용자가 움직여 볼 값이 있으면 슬라이더(param)로 만들고, 관찰할 값은 value나 도구의 readout으로 보여 준다.
- 도형·벡터·원은 view에 equal을 붙인다. 점근선이 있는 함수는 view y 범위를 지정한다.
- 슬라이더의 전 범위에서 그림이 view 안에 들어오게 하고, 글자(label)는 선·점과 겹치지 않게 조금 띄운다.
- 곡면 z = f(x, y)와 공간 곡선은 지원하지 않는다.

# 문법
${grammar}

# 올바른 예
${examples.map((e) => `## ${e.name} — ${e.desc}\n${e.spec}`).join('\n\n')}`
}

/** 이전 대화 + 현재 DSL + 이번 요구. repair가 있으면 직전 시도의 오류를 덧붙인다 */
export function buildPrompt({ messages, spec, repair }) {
  const history = messages.slice(0, -1).slice(-MAX_HISTORY)
  const parts = []
  if (history.length > 0) {
    const lines = history.map((m) =>
      m.role === 'user'
        ? `[사용자] ${m.text}`
        : `[도우미] ${m.text}${m.dsl ? `\n(작성한 DSL)\n${m.dsl}` : ''}`,
    )
    parts.push(`# 이전 대화\n${lines.join('\n\n')}`)
  }
  parts.push(`# 현재 DSL\n${spec.trim() || '(비어 있음)'}`)
  parts.push(`# 이번 요구\n${messages.at(-1).text}`)
  if (repair) {
    parts.push(
      `# 직전에 네가 쓴 DSL의 오류 — 고쳐서 전문을 다시 써라\n${repair.dsl}\n\n(파서 오류)\n${repair.error}`,
    )
  }
  return parts.join('\n\n')
}

/** 지시를 어기고 펜스로 감싼 경우만 벗긴다 */
export function cleanDsl(dsl) {
  if (typeof dsl !== 'string') return null
  const text = dsl.trim().replace(/^```[\w-]*\n([\s\S]*?)\n?```$/, '$1').trim()
  return text || null
}

// ---- 공개 함수 ----------------------------------------------------------------

function providerOf(id) {
  if (!Object.hasOwn(PROVIDERS, id)) throw fail(`알 수 없는 에이전트: ${id}`, 400)
  return PROVIDERS[id]
}

/** 설치·로그인 여부 — 모델을 부르지 않으므로 사용량이 들지 않는다. 계정 정보는 내보내지 않는다 */
export async function agentStatus() {
  return Promise.all(
    Object.entries(PROVIDERS).map(async ([id, p]) => {
      const base = { id, name: p.name, login: p.login }
      const opts = { cwd: os.tmpdir(), timeout: CHECK_TIMEOUT }
      try {
        const [version, auth] = await Promise.all([
          run(p.bin, ['--version'], opts),
          run(p.bin, p.statusArgs, opts),
        ])
        if (!version || !auth) return { ...base, state: 'missing', version: '' }
        return {
          ...base,
          state: p.isLoggedIn(auth) ? 'ready' : 'login',
          version: /\d+\.\d+\.\d+/.exec(version.stdout)?.[0] ?? '',
        }
      } catch (err) {
        return { ...base, state: 'error', version: '', error: err.message }
      }
    }),
  )
}

async function ask(id, { system, prompt, signal, timeout = ASK_TIMEOUT }) {
  const p = providerOf(id)
  const res = await withWorkDir(({ cwd, schemaFile }) =>
    run(p.bin, p.askArgs({ system, schemaFile }), {
      input: p.askInput({ system, prompt }),
      cwd,
      signal,
      timeout,
    }),
  )
  if (!res) throw fail(`${p.name}가 설치되어 있지 않습니다 — '${p.bin}' 명령을 찾을 수 없습니다.`)
  const { answer, error } = p.readAnswer(res.stdout)
  if (answer && typeof answer.reply === 'string') return answer
  const reason = error || (res.code === 0 ? '답의 형식을 읽을 수 없습니다.' : res.stderr.trim().slice(-600))
  throw fail(`${p.name} 오류: ${reason || `종료 코드 ${res.code}`}`)
}

/** 실제로 한 번 물어 응답이 오는지 확인한다(로그인 만료·사용량 한도·네트워크까지 드러난다) */
export async function pingAgent(id, { signal } = {}) {
  const started = Date.now()
  await ask(id, {
    system: '연결 확인용 요청이다. reply에 "ok", dsl에 null만 답한다.',
    prompt: 'ping',
    signal,
    timeout: 60_000,
  })
  return { ms: Date.now() - started }
}

/**
 * 요구 → DSL. validate(dsl)가 오류 문자열을 돌려주면 에이전트에게 돌려보내 고치게 하고,
 * 끝내 고치지 못하면 error를 함께 돌려준다(적용 여부는 사용자가 정한다).
 */
export async function generateGraph({ provider, messages, spec, system, validate, onStatus, signal }) {
  providerOf(provider)
  const last = Array.isArray(messages) ? messages.at(-1) : null
  if (last?.role !== 'user' || !String(last.text ?? '').trim()) throw fail('요구 내용이 비어 있습니다.', 400)

  let repair = null
  for (let attempt = 0; ; attempt += 1) {
    onStatus?.(attempt === 0 ? { phase: 'generate' } : { phase: 'repair', attempt })
    const answer = await ask(provider, {
      system,
      prompt: buildPrompt({ messages, spec: String(spec ?? ''), repair }),
      signal,
    })
    const dsl = cleanDsl(answer.dsl)
    const error = dsl ? await validate(dsl) : null
    if (!error || attempt === MAX_REPAIRS) {
      return { reply: answer.reply, dsl, error, repairs: attempt }
    }
    repair = { dsl, error }
  }
}

// ---- dev 서버 연결 --------------------------------------------------------------

/** GraphGuide가 그린 문법 표 → 프롬프트용 텍스트 (제목 → ##, 칸 → |) */
export function guideToText(html) {
  const entities = { '&lt;': '<', '&gt;': '>', '&amp;': '&', '&quot;': '"', '&#x27;': "'" }
  return html
    .replace(/<h3[^>]*>/g, '\n## ')
    .replace(/<\/t[dh]><t[dh]>/g, ' | ')
    .replace(/<\/(h3|tr|p)>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(?:lt|gt|amp|quot|#x27);/g, (e) => entities[e])
    .trim()
}

/**
 * 프롬프트의 문법·예제는 따로 적지 않고 화면이 쓰는 원본(문법 탭 GraphGuide, 프리셋)에서 만든다 —
 * 문법을 확장하며 두 곳을 고치면 에이전트도 함께 알게 된다.
 */
async function loadSystemPrompt(server) {
  const [{ default: GraphGuide }, { PRESET_TOPICS }, { createElement }, { renderToStaticMarkup }] =
    await Promise.all([
      server.ssrLoadModule('/src/components/editor/GraphGuide.tsx'),
      server.ssrLoadModule('/src/components/editor/graphPresets.ts'),
      import('react'),
      import('react-dom/server'),
    ])
  return buildSystemPrompt({
    grammar: guideToText(renderToStaticMarkup(createElement(GraphGuide))),
    examples: PRESET_TOPICS.flatMap((t) => t.items),
  })
}

/** 게시물이 쓰는 것과 같은 파서로 검사 — 오류 문자열 또는 null */
async function validateDsl(server, dsl) {
  const { parseGraphSource } = await server.ssrLoadModule('/src/lib/scene/index.ts')
  try {
    parseGraphSource(dsl)
    return null
  } catch (err) {
    return err.message
  }
}

/**
 * 사용자의 구독 사용량을 쓰는 요청이므로 다른 사이트의 페이지가 부르지 못하게 한다 —
 * JSON이 아닌 단순 요청(프리플라이트 없음)과 출처가 다른 요청을 거부한다.
 */
function assertLocalRequest(req) {
  const { origin, host } = req.headers
  if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) throw fail('JSON 요청만 받습니다.', 415)
  if (origin && URL.parse(origin)?.host !== host) throw fail('허용되지 않은 출처입니다.', 403)
}

/**
 *   GET  /api/agent/status   설치·로그인 상태
 *   POST /api/agent/ping     { provider } → 실제 응답 확인 { ms }
 *   POST /api/agent/graph    { provider, messages, spec } → NDJSON (status… → result | error)
 * 처리한 경로면 true.
 */
export async function handleAgentRequest(server, req, res, action, { readBody, sendJson }) {
  if (req.method === 'GET' && action === 'status') {
    sendJson(res, 200, { agents: await agentStatus() })
    return true
  }
  if (req.method !== 'POST' || (action !== 'ping' && action !== 'graph')) return false
  assertLocalRequest(req)

  // 창을 닫거나 중지하면 연결이 끊긴다 → CLI도 끝낸다
  const abort = new AbortController()
  res.on('close', () => abort.abort())
  const body = await readBody(req)

  if (action === 'ping') {
    sendJson(res, 200, await pingAgent(body.provider, { signal: abort.signal }))
    return true
  }

  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  const send = (event) => {
    if (!res.writableEnded && !res.destroyed) res.write(`${JSON.stringify(event)}\n`)
  }
  try {
    const result = await generateGraph({
      ...body,
      system: await loadSystemPrompt(server),
      validate: (dsl) => validateDsl(server, dsl),
      onStatus: (status) => send({ type: 'status', ...status }),
      signal: abort.signal,
    })
    send({ type: 'result', ...result })
  } catch (err) {
    send({ type: 'error', error: err.message })
  }
  res.end()
  return true
}
