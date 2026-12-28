/**
 * 에디터의 AI 채팅이 쓰는 로컬 CLI 연결 — 설치·로그인된 Claude Code / Codex CLI를 불러 정해진 형식의 답을 받는다.
 * dev 서버 전용(editor-plugin.mjs가 /api/agent/*로 연결). API 키를 다루지 않고 CLI의 로그인을 그대로 쓴다.
 * 무엇을 요구하고 답을 어떻게 검사하는지는 graph-agent.mjs(그래프)·scene-agent.mjs(애니메이션)에 있다.
 *
 * 격리 — 글로 답하는 용도로만 쓰므로 파일·셸 권한이 필요 없다:
 *   Claude Code  도구 전부 끔(--tools ""), 사용자 설정·CLAUDE.md·MCP·훅 끔(--safe-mode), 세션 미저장
 *   Codex        셸 도구 끔 + 읽기 전용 샌드박스, 사용자 config·rules 무시, 세션 미저장
 *   둘 다 빈 임시 폴더에서 실행하고, 프롬프트는 인자가 아니라 stdin으로 넘긴다.
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/**
 * 생성 한 번의 제한 시간 / 상태·모델 목록 확인의 제한 시간.
 * effort를 높이면 몇 분씩 걸린다. 화면에 중지 버튼이 있으므로, 멈춘 CLI를 정리할 만큼만 막는다.
 */
const ASK_TIMEOUT = 900_000
const CHECK_TIMEOUT = 15_000
/** 모델 목록을 다시 받지 않고 쓰는 시간 */
const MODELS_TTL = 600_000
/** 오류를 에이전트에게 돌려보내 고치게 하는 횟수 */
export const MAX_REPAIRS = 2
/** 프롬프트에 싣는 이전 대화의 수 */
export const MAX_HISTORY = 12

const PING_SCHEMA = {
  type: 'object',
  properties: { reply: { type: 'string' } },
  required: ['reply'],
  additionalProperties: false,
}

export const fail = (message, status = 502) => Object.assign(new Error(message), { status })

function parseJson(text) {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

const jsonLines = (text) => text.split('\n').map(parseJson).filter(Boolean)

// ---- CLI별 차이 --------------------------------------------------------------
// 모델 목록(listModels) — 두 CLI 모두 모델을 부르지 않고 알려 준다. 목록의 첫 항목은 id가 ''인 기본 모델이고,
// 고르면 CLI에 모델을 지정하지 않는다. efforts는 그 모델이 받는 effort다(없으면 빈 배열).

export const PROVIDERS = {
  claude: {
    name: 'Claude Code',
    bin: 'claude',
    login: 'claude auth login',
    statusArgs: ['auth', 'status'],
    isLoggedIn: ({ code, stdout }) => parseJson(stdout)?.loggedIn ?? code === 0,
    askArgs: ({ system, schema, model, effort }) => [
      '-p',
      ...(model ? ['--model', model] : []),
      ...(effort ? ['--effort', effort] : []),
      '--output-format', 'json',
      '--json-schema', JSON.stringify(schema),
      '--tools', '',
      '--safe-mode',
      '--strict-mcp-config',
      '--no-session-persistence',
      '--system-prompt', system,
    ],
    // 초기화 응답에 계정 정보도 들어 있다 — 모델만 꺼내 쓴다
    async listModels() {
      const { models } = await converse(
        'claude',
        [
          '-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose',
          '--tools', '', '--safe-mode', '--strict-mcp-config', '--no-session-persistence',
        ],
        (send) => {
          send({ type: 'control_request', request_id: 'models', request: { subtype: 'initialize' } })
          return (e) => (e.type === 'control_response' ? (e.response?.response ?? {}) : null)
        },
      )
      const read = (m) => ({
        name: m.displayName,
        description: m.description ?? '',
        efforts: m.supportedEffortLevels ?? [],
        defaultEffort: null,
        older: m.overflow === true,
      })
      const preset = models.find((m) => m.value === 'default')
      return [
        // 지정하지 않으면 사용자가 Claude Code에서 고른 모델을 쓰므로 이름을 단정하지 않는다
        { ...read(preset ?? {}), id: '', name: null, description: 'Claude Code에 설정된 모델', older: false },
        ...models.filter((m) => m !== preset).map((m) => ({ id: m.value, ...read(m) })),
      ]
    },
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
    askArgs: ({ schemaFile, model, effort }) => [
      'exec',
      ...(model ? ['--model', model] : []),
      ...(effort ? ['-c', `model_reasoning_effort=${JSON.stringify(effort)}`] : []),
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
    async listModels() {
      const { data } = await converse('codex', ['app-server'], (send) => {
        send({ id: 1, method: 'initialize', params: { clientInfo: { name: 'local-editor', title: null, version: '0' } } })
        return (e) => {
          if (e.error) throw fail(`Codex 오류: ${e.error.message}`)
          if (e.id === 1) {
            send({ method: 'initialized' })
            send({ id: 2, method: 'model/list', params: { limit: 100 } })
          }
          return e.id === 2 ? e.result : null
        }
      })
      const models = data
        .filter((m) => !m.hidden)
        .map((m) => ({
          id: m.model,
          name: m.displayName,
          description: m.description ?? '',
          efforts: (m.supportedReasoningEfforts ?? []).map((e) => e.reasoningEffort),
          defaultEffort: m.defaultReasoningEffort ?? null,
          older: false,
        }))
      const preset = models.find((m) => data.some((d) => d.isDefault && d.model === m.id)) ?? models[0]
      return [{ ...preset, id: '' }, ...models]
    },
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
export function run(bin, args, { input = '', cwd, env, signal, timeout }) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(fail('중지했습니다.', 499))
    const child = spawn(bin, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] })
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

/**
 * 줄마다 JSON을 주고받는 CLI에 묻고, 필요한 답을 받으면 끝낸다.
 * talk(send)는 줄마다 부를 함수를 돌려준다 — 그 함수가 null이 아닌 값을 돌려주면 그것이 답이다.
 */
function converse(bin, args, talk) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { cwd: os.tmpdir(), stdio: ['pipe', 'pipe', 'ignore'] })
    let rest = ''
    const finish = (settle, value) => {
      clearTimeout(timer)
      child.kill()
      settle(value)
    }
    const timer = setTimeout(() => finish(reject, fail('모델 목록을 받지 못했습니다(시간 초과).', 504)), CHECK_TIMEOUT)
    child.on('error', (err) =>
      finish(reject, err.code === 'ENOENT' ? fail(`'${bin}' 명령을 찾을 수 없습니다.`) : err),
    )
    child.on('close', () => finish(reject, fail('모델 목록을 받지 못했습니다.')))
    child.stdin.on('error', () => {})
    const read = talk((message) => child.stdin.write(`${JSON.stringify(message)}\n`))
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk) => {
      const lines = (rest + chunk).split('\n')
      rest = lines.pop()
      try {
        for (const line of lines) {
          const event = parseJson(line)
          const answer = event && read(event)
          if (answer) return finish(resolve, answer)
        }
      } catch (err) {
        finish(reject, err)
      }
    })
  })
}

/** 실행용 빈 폴더 + 응답 스키마 파일 — 끝나면 지운다 */
async function withWorkDir(schema, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nephthys-agent-'))
  const cwd = path.join(dir, 'cwd')
  const schemaFile = path.join(dir, 'schema.json')
  try {
    fs.mkdirSync(cwd)
    fs.writeFileSync(schemaFile, JSON.stringify(schema))
    return await fn({ cwd, schemaFile })
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

// ---- 공개 함수 ----------------------------------------------------------------

export function providerOf(id) {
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

const modelCache = new Map()

/** 고를 수 있는 모델과 effort — 모델을 부르지 않는다 */
export async function agentModels(id, { refresh = false } = {}) {
  const provider = providerOf(id)
  const cached = modelCache.get(id)
  if (cached && !refresh && Date.now() - cached.at < MODELS_TTL) return cached.models
  let models
  try {
    models = await provider.listModels()
  } catch (err) {
    if (err.status) throw err
    // 목록의 형식이 바뀐 새 버전 — 기본 모델로는 계속 쓸 수 있다
    throw fail(`${provider.name}의 모델 목록을 읽을 수 없습니다: ${err.message}`)
  }
  modelCache.set(id, { at: Date.now(), models })
  return models
}

/** 요청한 모델과 effort가 목록에 있는지 확인한다 — 목록에 없는 값은 CLI에 넘기지 않는다 */
export async function chosenModel({ provider, model, effort }) {
  providerOf(provider)
  if (!model && !effort) return { model: '', effort: '' }
  const found = (await agentModels(provider)).find((m) => m.id === (model || ''))
  if (!found) throw fail(`쓸 수 없는 모델입니다: ${model}`, 400)
  if (effort && !found.efforts.includes(effort)) throw fail(`${found.name ?? '기본 모델'}에서 쓸 수 없는 effort입니다: ${effort}`, 400)
  return { model: found.id, effort: effort || '' }
}

/** 한 번 묻고 schema에 맞는 답을 받는다. schema에는 문자열 reply가 있어야 한다 */
export async function ask(id, { system, prompt, schema, model, effort, signal, timeout = ASK_TIMEOUT }) {
  const p = providerOf(id)
  const res = await withWorkDir(schema, ({ cwd, schemaFile }) =>
    run(p.bin, p.askArgs({ system, schema, schemaFile, model, effort }), {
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
export async function pingAgent(id, { model, effort, signal } = {}) {
  const started = Date.now()
  await ask(id, {
    system: '연결 확인용 요청이다. reply에 "ok"만 답한다.',
    schema: PING_SCHEMA,
    prompt: 'ping',
    model,
    effort,
    signal,
    timeout: 120_000,
  })
  return { ms: Date.now() - started }
}

/** 대화의 마지막이 사용자의 요구인지 확인한다 */
export function assertRequest(messages) {
  const last = Array.isArray(messages) ? messages.at(-1) : null
  if (last?.role !== 'user' || !String(last.text ?? '').trim()) throw fail('요구 내용이 비어 있습니다.', 400)
}

// ---- dev 서버 연결 --------------------------------------------------------------

/**
 * 사용자의 구독 사용량을 쓰거나 이 컴퓨터에서 코드를 실행하는 요청이므로 다른 사이트의 페이지가 부르지 못하게 한다 —
 * JSON이 아닌 단순 요청(프리플라이트 없음)과 출처가 다른 요청을 거부한다.
 */
export function assertLocalRequest(req) {
  const { origin, host } = req.headers
  if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) throw fail('JSON 요청만 받습니다.', 415)
  if (origin && URL.parse(origin)?.host !== host) throw fail('허용되지 않은 출처입니다.', 403)
}

/** 창을 닫거나 중지하면 연결이 끊긴다 → 실행 중인 명령도 끝낸다 */
export function abortOnClose(res) {
  const abort = new AbortController()
  res.on('close', () => abort.abort())
  return abort.signal
}

/**
 *   GET  /api/agent/status   설치·로그인 상태
 *   GET  /api/agent/models   ?provider=&refresh=1 → 고를 수 있는 모델과 effort { models }
 *   POST /api/agent/ping     { provider, model, effort } → 실제 응답 확인 { ms }
 *   POST /api/agent/<이름>   generators[이름](body, { onStatus, signal }) → NDJSON (status… → result | error)
 * 처리한 경로면 true.
 */
export async function handleAgentRequest(req, res, url, { readBody, sendJson, generators }) {
  const action = url.pathname.split('/')[3]
  if (req.method === 'GET' && action === 'models') {
    const refresh = url.searchParams.get('refresh') === '1'
    sendJson(res, 200, { models: await agentModels(url.searchParams.get('provider'), { refresh }) })
    return true
  }
  if (req.method === 'GET' && action === 'status') {
    sendJson(res, 200, { agents: await agentStatus() })
    return true
  }
  const generate = Object.hasOwn(generators, action ?? '') ? generators[action] : null
  if (req.method !== 'POST' || (action !== 'ping' && !generate)) return false
  assertLocalRequest(req)

  const signal = abortOnClose(res)
  const body = await readBody(req)
  Object.assign(body, await chosenModel(body))

  if (action === 'ping') {
    sendJson(res, 200, await pingAgent(body.provider, { model: body.model, effort: body.effort, signal }))
    return true
  }

  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  const send = (event) => {
    if (!res.writableEnded && !res.destroyed) res.write(`${JSON.stringify(event)}\n`)
  }
  try {
    const result = await generate(body, { onStatus: (status) => send({ type: 'status', ...status }), signal })
    send({ type: 'result', ...result })
  } catch (err) {
    send({ type: 'error', error: err.message })
  }
  res.end()
  return true
}
