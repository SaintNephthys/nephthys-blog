/**
 * 그래프 AI 채팅의 서버 쪽(graph-agent.mjs·agent-cli.mjs) 회귀 테스트 — `npm run test:graph`.
 * 실제 에이전트를 부르지 않는다: PATH 앞에 가짜 claude·codex 실행 파일을 두고
 * 오류 재시도·중지·미설치·로그인 필요·출력 해석을 확인한다.
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, beforeEach, test } from 'node:test'
import { agentModels, agentStatus, chosenModel, pingAgent } from './agent-cli.mjs'
import { buildPrompt, cleanDsl, generateGraph, guideToText } from './graph-agent.mjs'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-test-'))
const realPath = process.env.PATH
after(() => {
  process.env.PATH = realPath
  fs.rmSync(dir, { recursive: true, force: true })
})
beforeEach(() => {
  for (const f of fs.readdirSync(dir)) fs.rmSync(path.join(dir, f))
  // 가짜만 보이게 하되 실행 파일의 #!에 쓰는 node는 절대 경로로 적는다
  process.env.PATH = dir
})

/** body는 `args`(인자)·`input`(stdin)·`dir`을 쓸 수 있는 JS */
function fake(name, body) {
  const code = `#!${process.execPath}
const fs = require('node:fs'); const dir = ${JSON.stringify(dir)}
const args = process.argv.slice(2); const input = fs.readFileSync(0, 'utf8')
${body}`
  fs.writeFileSync(path.join(dir, name), code, { mode: 0o755 })
}
const claudeSays = (answers) => `
const log = dir + '/calls.json'
const calls = fs.existsSync(log) ? JSON.parse(fs.readFileSync(log, 'utf8')) : []
calls.push({ args, input, cwd: fs.readdirSync('.') }); fs.writeFileSync(log, JSON.stringify(calls))
const answers = ${JSON.stringify(answers)}
console.log(JSON.stringify({ type: 'result', structured_output: answers[Math.min(calls.length, answers.length) - 1] }))`
const calls = () => JSON.parse(fs.readFileSync(path.join(dir, 'calls.json'), 'utf8'))
const ask = (extra) =>
  generateGraph({
    provider: 'claude',
    messages: [{ role: 'user', text: '포물선' }],
    spec: '',
    system: 'SYS',
    validate: (dsl) => (dsl.startsWith('bad') ? '1행: 오류' : null),
    ...extra,
  })

test('에이전트: 문법 오류를 돌려보내 고친 답을 받는다', async () => {
  fake('claude', claudeSays([{ reply: 'a', dsl: 'bad 1' }, { reply: 'b', dsl: 'y = x^2' }]))
  const phases = []
  const result = await ask({ onStatus: (s) => phases.push(s.phase) })
  assert.deepEqual(result, { reply: 'b', dsl: 'y = x^2', error: null, repairs: 1 })
  assert.deepEqual(phases, ['generate', 'repair'])
  assert.ok(!calls()[0].input.includes('파서 오류'))
  assert.match(calls()[1].input, /bad 1[\s\S]*1행: 오류/)
})

test('에이전트: 끝내 못 고치면 오류를 함께 돌려준다', async () => {
  fake('claude', claudeSays([{ reply: 'a', dsl: 'bad' }]))
  assert.deepEqual(await ask(), { reply: 'a', dsl: 'bad', error: '1행: 오류', repairs: 2 })
  assert.equal(calls().length, 3)
})

test('에이전트: 도구·설정을 끄고 빈 폴더에서, 요구는 인자가 아닌 stdin으로 넘긴다', async () => {
  fake('claude', claudeSays([{ reply: 'a', dsl: null }]))
  await ask({ messages: [{ role: 'user', text: '--dangerously-skip-permissions' }] })
  const [{ args, input, cwd }] = calls()
  assert.equal(args[args.indexOf('--tools') + 1], '')
  for (const flag of ['--safe-mode', '--strict-mcp-config', '--no-session-persistence']) assert.ok(args.includes(flag))
  assert.ok(!args.includes('--dangerously-skip-permissions'))
  assert.ok(input.includes('--dangerously-skip-permissions'))
  assert.deepEqual(cwd, [])
})

test('에이전트: Codex의 JSONL에서 마지막 답을 읽고 실패 사유를 전한다', async () => {
  const line = (e) => `console.log(${JSON.stringify(JSON.stringify(e))})`
  const msg = (text) => line({ type: 'item.completed', item: { type: 'agent_message', text } })
  fake('codex', [msg('생각 중'), msg('{"reply":"ok","dsl":"y = x"}')].join('\n'))
  assert.equal((await ask({ provider: 'codex' })).dsl, 'y = x')
  fake('codex', `${line({ type: 'turn.failed', error: { message: 'usage limit' } })}\nprocess.exitCode = 1`)
  await assert.rejects(ask({ provider: 'codex' }), /Codex 오류: usage limit/)
})

test('에이전트: 중지하면 CLI 프로세스를 끝낸다', async () => {
  fake('claude', `fs.writeFileSync(dir + '/pid', String(process.pid)); setInterval(() => {}, 1000)`)
  const abort = new AbortController()
  const pending = ask({ signal: abort.signal })
  while (!fs.existsSync(path.join(dir, 'pid'))) await new Promise((r) => setTimeout(r, 20))
  await new Promise((r) => setTimeout(r, 50))
  abort.abort()
  await assert.rejects(pending, /중지/)
  assert.throws(() => process.kill(Number(fs.readFileSync(path.join(dir, 'pid'), 'utf8')), 0), /ESRCH/)
})

test('에이전트: 미설치·로그인 필요를 구분하고 계정 정보를 내보내지 않는다', async () => {
  fake('claude', `console.log(args[0] === 'auth' ? '{"loggedIn":false,"email":"a@b.c"}' : '2.1.0 (Claude Code)')`)
  const status = await agentStatus()
  assert.deepEqual(status.map((a) => [a.id, a.state, a.version]), [['claude', 'login', '2.1.0'], ['codex', 'missing', '']])
  assert.ok(!JSON.stringify(status).includes('a@b.c'))
  await assert.rejects(pingAgent('codex'), /설치되어 있지 않습니다/)
  await assert.rejects(pingAgent('toString'), /알 수 없는 에이전트/)
})

/** 한 줄씩 받아 답하는 CLI 흉내 */
function fakeTalk(name, replies) {
  fs.writeFileSync(path.join(dir, name), `#!${process.execPath}
require('node:readline').createInterface({ input: process.stdin }).on('line', (l) => { const m = JSON.parse(l); (${replies})(m, (x) => console.log(JSON.stringify(x))) })`, { mode: 0o755 })
}

test('에이전트: 모델과 effort 목록을 CLI에서 받고 계정 정보는 내보내지 않는다', async () => {
  fakeTalk('claude', `(m, say) => say({ type: 'control_response', response: { request_id: m.request_id, response: { account: { email: 'a@b.c' }, models: [
    { value: 'default', displayName: 'Default', supportedEffortLevels: ['low', 'high'] },
    { value: 'opus', displayName: 'Opus', description: 'd', supportedEffortLevels: ['low', 'high'] },
    { value: 'old', displayName: 'Old', overflow: true },
  ] } } })`)
  const claude = await agentModels('claude', { refresh: true })
  assert.deepEqual(claude.map((m) => [m.id, m.name, m.efforts, m.older]), [['', null, ['low', 'high'], false], ['opus', 'Opus', ['low', 'high'], false], ['old', 'Old', [], true]])
  assert.ok(!JSON.stringify(claude).includes('a@b.c'))

  fakeTalk('codex', `(m, say) => { if (m.id === 1) say({ id: 1, result: {} }); if (m.method === 'model/list') say({ id: 2, result: { data: [
    { model: 'x', displayName: 'X', supportedReasoningEfforts: [{ reasoningEffort: 'low' }], defaultReasoningEffort: 'low' },
    { model: 'y', displayName: 'Y', supportedReasoningEfforts: [{ reasoningEffort: 'high' }], defaultReasoningEffort: 'high', isDefault: true },
    { model: 'z', displayName: 'Z', hidden: true },
  ] } }) }`)
  const codex = await agentModels('codex', { refresh: true })
  assert.deepEqual(codex.map((m) => [m.id, m.name, m.efforts, m.defaultEffort]), [['', 'Y', ['high'], 'high'], ['x', 'X', ['low'], 'low'], ['y', 'Y', ['high'], 'high']])

  // 목록에 있는 값만 CLI에 넘긴다
  assert.deepEqual(await chosenModel({ provider: 'claude', model: 'opus', effort: 'high' }), { model: 'opus', effort: 'high' })
  assert.deepEqual(await chosenModel({ provider: 'codex', effort: 'high' }), { model: '', effort: 'high' })
  await assert.rejects(chosenModel({ provider: 'claude', model: '--dangerously-skip-permissions' }), /쓸 수 없는 모델/)
  await assert.rejects(chosenModel({ provider: 'claude', model: 'old', effort: 'low' }), /Old에서 쓸 수 없는 effort/)
  await assert.rejects(chosenModel({ provider: 'nope' }), /알 수 없는 에이전트/)

  fs.writeFileSync(path.join(dir, 'claude'), `#!${process.execPath}\nconsole.log('{"type":"control_response"}')`, { mode: 0o755 })
  await assert.rejects(agentModels('claude', { refresh: true }), /모델 목록을 읽을 수 없습니다/)
  fs.rmSync(path.join(dir, 'codex'))
  await assert.rejects(agentModels('codex', { refresh: true }), /찾을 수 없습니다/)
})

test('에이전트: 고른 모델과 effort를 넘기고, 고르지 않으면 지정하지 않는다', async () => {
  fake('claude', claudeSays([{ reply: 'a', dsl: null }]))
  await ask({ model: 'opus', effort: 'high' })
  await ask()
  const [chosen, plain] = calls().map((c) => c.args)
  assert.equal(chosen[chosen.indexOf('--model') + 1], 'opus')
  assert.equal(chosen[chosen.indexOf('--effort') + 1], 'high')
  assert.ok(!plain.includes('--model') && !plain.includes('--effort'))

  const answer = JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: '{"reply":"ok","dsl":null}' } })
  fake('codex', `fs.writeFileSync(dir + '/codex.json', JSON.stringify(args)); console.log(${JSON.stringify(answer)})`)
  await ask({ provider: 'codex', model: 'y', effort: 'high' })
  const args = JSON.parse(fs.readFileSync(path.join(dir, 'codex.json'), 'utf8'))
  assert.equal(args[args.indexOf('--model') + 1], 'y')
  assert.ok(args.includes('model_reasoning_effort="high"'))
})

test('에이전트: 프롬프트에 이전 대화와 현재 DSL이 들어가고 펜스는 벗긴다', () => {
  const messages = [
    { role: 'user', text: '원' },
    { role: 'assistant', text: '그렸습니다', dsl: 'x^2 + y^2 = 4' },
    { role: 'user', text: '더 크게' },
  ]
  const prompt = buildPrompt({ messages, spec: 'x^2 + y^2 = 5' })
  for (const s of ['[사용자] 원', 'x^2 + y^2 = 4', '# 현재 DSL\nx^2 + y^2 = 5', '# 이번 요구\n더 크게']) assert.ok(prompt.includes(s))
  assert.equal(cleanDsl('```graph\ny = x\n```'), 'y = x')
  assert.equal(cleanDsl('y = x\n'), 'y = x')
  assert.equal(cleanDsl('  '), null)
  assert.equal(cleanDsl(null), null)
  assert.equal(guideToText('<h3 class="t">식</h3><tr><td><code>a &lt; b</code></td><td>f&#x27;</td></tr>'), "## 식\na < b | f'")
})
