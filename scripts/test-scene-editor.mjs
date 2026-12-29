/**
 * 애니메이션 작성 창의 서버 쪽(scene-editor.mjs·scene-agent.mjs) 회귀 테스트 — `npm run test:scenes`.
 * 실제 Tokuri와 에이전트를 부르지 않는다: PATH에 가짜 tokuri·claude를 두고, 저장하지 않는 미리보기·
 * 빌드 실패와 충돌에서 파일이 그대로인지·다른 글 다시 만들기·AI 답의 적용과 재시도를 확인한다.
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, beforeEach, test } from 'node:test'
import { applyAnswer, buildScenePrompt, generateScene, pickSections } from './scene-agent.mjs'
import { renderPostHtml } from './post-html.mjs'
import { buildScenes, importedFiles, listScenes, listScripts, missingScenesMessage, previewScene, readScene, scenePath, scenesIn, stalePosts, syncSceneFiles } from './scene-editor.mjs'
import { findSceneFile, liveScenes, pruneSceneCache } from './scene-files.mjs'

const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'scene-test-')))
const root = path.join(top, 'blog')
const bin = path.join(top, 'bin')
const realPath = process.env.PATH
after(() => {
  process.env.PATH = realPath
  fs.rmSync(top, { recursive: true, force: true })
})

const write = (file, text) => {
  const full = path.join(root, file)
  fs.mkdirSync(path.dirname(full), { recursive: true })
  fs.writeFileSync(full, text)
}
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const script = (file, body) => {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `#!${process.execPath}\n${body}`, { mode: 0o755 })
}

/** 장면 이름마다 스크립트 전체의 길이를 그림으로 넣는다. BROKEN이 있으면 실패하고, ESCAPE가 있으면 밖에 쓰려 한다 */
const FAKE_TOKURI = `
import fs from 'node:fs'
import path from 'node:path'
const all = fs.readdirSync('content/scenes', { recursive: true }).filter((f) => f.endsWith('.ts')).map((f) => fs.readFileSync(path.join('content/scenes', f), 'utf8')).join('')
const escape = /ESCAPE (\\S+)/.exec(all)
if (escape) fs.writeFileSync(escape[1], 'x')
const done = (report, code) => { console.log(JSON.stringify(report)); process.exitCode = code }
if (all.includes('BROKEN')) done({ ok: false, scenes: [], diagnostics: [
  { code: 'type-error', severity: 'error', file: 'content/scenes/a.ts', line: 3, message: 'broken' },
  { code: 'unknown-scene', severity: 'error', file: 'pages/preview.html', line: 1, message: '장면이 없습니다' },
] }, 1)
else {
  const written = []
  for (const f of fs.readdirSync('pages')) {
    const html = fs.readFileSync('pages/' + f, 'utf8')
    if (html.includes('<html>') && all.includes('LIVE')) {
      // 실제 Tokuri처럼 완전한 문서에 넣은 조작 장면만 코드 파일을 만든다
      fs.mkdirSync('pages/tokuri/scenes', { recursive: true })
      for (const [, n] of html.matchAll(/name="(\\w+)"/g)) fs.writeFileSync('pages/tokuri/scenes/' + n + '-' + all.length + '.js', '/*tokuri-scene*/' + n)
      fs.writeFileSync('pages/tokuri/player.js', 'player 2')
      fs.writeFileSync('pages/tokuri/live.js', 'engine 2')
    }
    const next = html.replace(/<tokuri-scene name="(\\w+)"([^>]*?)(?: data-tokuri="\\d+")?>.*?<\\/tokuri-scene>/g, (_, n, rest) => '<tokuri-scene name="' + n + '"' + rest + ' data-tokuri="' + all.length + '"><svg></svg></tokuri-scene>')
    if (next !== html) { fs.writeFileSync('pages/' + f, next); written.push('pages/' + f) }
  }
  done({ ok: true, scenes: [{ name: 'A', duration: 2 }], diagnostics: [], written, unchanged: [] }, 0)
}`

const A = `import { scene } from 'tokuri'
import { helper } from './lib/helper.ts'
export const A = scene({ description: '첫 장면' }, (s) => {})
export const B = scene((s) => {})
`
const post = (names, extra = '') => `---\ntitle: '제목 ${names}'\n${extra}---\n<p>본문</p>\n${[...names].map((n) => `<tokuri-scene name="${n}"></tokuri-scene>`).join('\n')}\n`

beforeEach(() => {
  fs.rmSync(top, { recursive: true, force: true })
  write('content/scenes/a.ts', A)
  write('content/scenes/lib/helper.ts', 'export const helper = 1\n')
  write('content/posts/one.html', post('A'))
  write('content/posts/plain.html', post(''))
  write('content/drafts/two.html', post('AB', 'draft: true\n'))
  // 설치된 패키지와 같은 배치 — bin/tokuri는 dist/cli/bin.js를 가리킨다
  script(path.join(top, 'tokuri/dist/cli/bin.js'), FAKE_TOKURI)
  fs.writeFileSync(path.join(top, 'tokuri/package.json'), '{"type":"module"}')
  fs.mkdirSync(bin, { recursive: true })
  fs.symlinkSync('../tokuri/dist/cli/bin.js', path.join(bin, 'tokuri'))
  process.env.PATH = `${bin}${path.delimiter}/usr/bin${path.delimiter}/bin`
})

test('장면: 스크립트의 장면과 설명, 불러오는 공용 코드를 읽는다', () => {
  assert.deepEqual(scenesIn(A), [
    { name: 'A', line: 3, description: '첫 장면' },
    { name: 'B', line: 4, description: '' },
  ])
  assert.deepEqual(listScenes(root).map((f) => [f.file, f.scenes.length]), [['a.ts', 2], ['lib/helper.ts', 0]])
  assert.deepEqual(importedFiles(root, 'a.ts', A).map((f) => f.file), ['lib/helper.ts'])
  for (const bad of ['../a.ts', '/etc/a.ts', 'a.js', 'lib/../../a.ts', '', undefined]) assert.throws(() => scenePath(root, bad), /파일 이름/)
})

test('장면: 스크립트마다 그 장면을 쓰는 글을 최근 글부터 알려 준다', () => {
  write('content/posts/old.html', post('B', "date: '2026-01-01'\n"))
  write('content/posts/new.html', post('A', "date: '2026-02-01'\n"))
  const [a, helper] = listScripts(root)
  assert.deepEqual(a.posts.map((p) => p.slug), ['new', 'old', 'one', 'two'])
  assert.equal(a.posts[0].title, '제목 A')
  assert.deepEqual(helper.posts, [])
})

test('장면: 미리보기는 고친 스크립트로 만들고 프로젝트에는 아무것도 쓰지 않는다', async () => {
  const code = `${A}// 고침\n`
  const res = await previewScene(root, { file: 'a.ts', code, tag: { name: 'A', background: '#fff"' } })
  assert.equal(res.ok, true)
  assert.equal(res.duration, 2)
  assert.match(res.html, /^<tokuri-scene name="A" background="#fff&quot;" data-tokuri="\d+">/)
  assert.equal(read('content/scenes/a.ts'), A)
  assert.deepEqual(fs.readdirSync(root), ['content'])
})

test('장면: 실패의 원인이 있으면 임시 페이지에서 난 오류는 뺀다', async () => {
  const res = await previewScene(root, { file: 'a.ts', code: `${A}// BROKEN`, tag: { name: 'A' } })
  assert.equal(res.ok, false)
  assert.equal(res.html, null)
  assert.deepEqual(res.diagnostics.map((d) => d.message), ['broken'])
})

test('장면: 스크립트는 임시 폴더 밖에 쓸 수 없다', { skip: process.platform !== 'darwin' }, async () => {
  const outside = path.join(top, 'escaped')
  await assert.rejects(previewScene(root, { file: 'a.ts', code: `${A}// ESCAPE ${outside} `, tag: { name: 'A' } }), /실행하지 못했습니다/)
  assert.equal(fs.existsSync(outside), false)
})

test('장면: 빌드하면 스크립트를 저장하고 태그 순서대로 돌려준다', async () => {
  const { version } = readScene(root, 'a.ts')
  const code = `${A}// 고침\n`
  const res = await buildScenes(root, { file: 'a.ts', code, baseVersion: version, tags: [{ name: 'A' }, { name: 'Gone' }, { name: 'B' }] })
  assert.equal(res.ok, true)
  assert.deepEqual(res.built.map((html) => html && /name="(\w+)"/.exec(html)[1]), ['A', null, 'B'])
  assert.equal(read('content/scenes/a.ts'), code)
  assert.equal(res.version, readScene(root, 'a.ts').version)
})

test('장면: 오류가 있거나 파일이 바뀌었으면 저장하지 않는다', async () => {
  const { version } = readScene(root, 'a.ts')
  const tags = [{ name: 'A' }]
  assert.equal((await buildScenes(root, { file: 'a.ts', code: `${A}// BROKEN`, baseVersion: version, tags })).ok, false)
  assert.equal(read('content/scenes/a.ts'), A)

  write('content/scenes/a.ts', `${A}// 밖에서 고침\n`)
  const conflict = (body) => buildScenes(root, { code: A, tags, ...body }).then(() => null, (err) => err.conflict)
  assert.equal(await conflict({ file: 'a.ts', baseVersion: version }), 'changed')
  assert.equal(await conflict({ file: 'a.ts', baseVersion: null }), 'exists')
  assert.equal(await conflict({ file: 'none.ts', baseVersion: version }), 'missing')
  assert.match(read('content/scenes/a.ts'), /밖에서 고침/)
  assert.equal(await conflict({ file: 'a.ts', baseVersion: version, force: true }), null)
  assert.equal(read('content/scenes/a.ts'), A)
})

test('장면: 그림이 옛것인 글을 찾고, 요청할 때만 열린 글을 빼고 다시 만든다', async () => {
  const before = read('content/posts/one.html')
  assert.deepEqual((await stalePosts(root, {})).posts.map((p) => p.slug), ['one', 'two'])
  assert.equal(read('content/posts/one.html'), before)
  const res = await stalePosts(root, { exclude: 'two', write: true })
  assert.deepEqual(res.posts, [{ slug: 'one', title: '제목 A' }])
  assert.match(read('content/posts/one.html'), /^---\ntitle: '제목 A'\n---\n<p>본문<\/p>\n<tokuri-scene name="A" data-tokuri=/)
  assert.ok(!read('content/drafts/two.html').includes('data-tokuri'))
  assert.deepEqual((await stalePosts(root, { exclude: 'two' })).posts, [])
})

test('장면: Tokuri가 없으면 알린다', async () => {
  fs.rmSync(path.join(bin, 'tokuri'))
  await assert.rejects(previewScene(root, { file: 'a.ts', code: A, tag: { name: 'A' } }), /설치되어 있지 않습니다/)
})

test('장면: 아직 만들지 않은 애니메이션 블록은 공개 글·검색·읽기 시간에 나오지 않는다', async () => {
  const out = await renderPostHtml('<h1>글</h1><div data-scene-draft data-loop><ul><li><p>비밀 작업</p></li></ul></div><p>본문</p>', { imageBase: '/' })
  assert.ok(!out.html.includes('비밀') && !out.html.includes('scene-draft') && out.html.includes('본문'))
  assert.ok(!out.searchText.includes('비밀'))
})

// ---- 조작 장면의 코드 파일 ----------------------------------------------------------

/** 스크립트를 조작 장면으로 바꾸고, 그 그림이 든 글을 돌려준다 */
const HELPER = 'export const helper = 1\n'
const LIVE = `${A}// LIVE\n`
const liveId = (name, code = LIVE) => `${name}-${code.length + HELPER.length}`
const livePost = (name, extra = '', id = liveId(name)) =>
  `---\ntitle: 'L'\n${extra}---\n<tokuri-scene name="${name}" data-tokuri="{&quot;v&quot;:2,&quot;l&quot;:{&quot;n&quot;:&quot;${id}&quot;}}"><svg></svg></tokuri-scene>\n`
const published = () => {
  const dir = path.join(root, 'public/tokuri/scenes')
  return fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []
}

test('조작 장면: 번호를 따옴표 종류와 상관없이 읽고, 조작하지 않는 장면은 뺀다', () => {
  const single = `<tokuri-scene name="B" data-tokuri='{"v":2,"l":{"n":"B-1"}}'></tokuri-scene><tokuri-scene name="C" data-tokuri='{"v":2}'></tokuri-scene>`
  assert.deepEqual([...liveScenes(livePost('A') + single)], [[liveId('A'), 'A'], ['B-1', 'B']])
})

test('조작 장면: 발행을 취소하면 공개 폴더에서 빠지고, 다시 발행하면 돌아온다', async () => {
  write('content/scenes/a.ts', LIVE)
  write('content/posts/live.html', livePost('A'))
  write('content/drafts/other.html', livePost('B', 'draft: true\n'))
  const file = `${liveId('A')}.js`
  assert.deepEqual((await syncSceneFiles(root)).added, [liveId('A')])
  assert.deepEqual(published(), [file]) // 초안의 B는 없다

  fs.rmSync(path.join(root, 'content/posts/live.html'))
  write('content/drafts/live.html', livePost('A', 'draft: true\n'))
  assert.deepEqual((await syncSceneFiles(root)).removed, [liveId('A')])
  assert.deepEqual(published(), [])
  assert.ok(findSceneFile(root, file)) // 작성 창에서는 계속 조작할 수 있다

  // 보관한 파일을 쓰므로 Tokuri가 없어도 된다
  fs.rmSync(path.join(bin, 'tokuri'))
  fs.rmSync(path.join(root, 'content/drafts/live.html'))
  write('content/posts/live.html', livePost('A'))
  assert.deepEqual((await syncSceneFiles(root)).missing, [])
  assert.deepEqual(published(), [file])
})

test('조작 장면: 보관함을 비웠어도 다시 만들고, 겹쳐 불러도 한 번씩 처리한다', async () => {
  write('content/scenes/a.ts', LIVE)
  write('content/posts/live.html', livePost('A'))
  await syncSceneFiles(root)
  fs.rmSync(path.join(root, 'public/tokuri'), { recursive: true })
  pruneSceneCache(root, Date.now() + 31 * 86_400_000)
  assert.equal(findSceneFile(root, `${liveId('A')}.js`), null)
  const [first, second] = await Promise.all([syncSceneFiles(root), syncSceneFiles(root)])
  assert.deepEqual([first.added, second.added], [[liveId('A')], []])
  assert.deepEqual(published(), [`${liveId('A')}.js`])
})

test('조작 장면: 그림이 스크립트보다 옛것이거나 Tokuri가 없으면 이유를 알린다', async () => {
  write('content/scenes/a.ts', LIVE)
  write('content/posts/live.html', livePost('A', '', 'A-1'))
  assert.match(missingScenesMessage(await syncSceneFiles(root)), /A\(live\).*옛것/)
  fs.rmSync(path.join(bin, 'tokuri'))
  assert.match(missingScenesMessage(await syncSceneFiles(root)), /설치되어 있지 않습니다/)
  assert.deepEqual(published(), [])
})

test('조작 장면: 미리보기는 공개 폴더에 넣지 않고, 엔진은 재생기와 같은 판일 때만 바꾼다', async () => {
  write('public/tokuri/player.js', 'player 1')
  write('public/tokuri/live.js', 'engine 1')
  const code = `${LIVE}// 고침\n`
  await previewScene(root, { file: 'a.ts', code, tag: { name: 'A' } })
  assert.ok(findSceneFile(root, `${liveId('A', code)}.js`))
  assert.deepEqual(published(), [])
  assert.equal(read('public/tokuri/live.js'), 'engine 1')
  write('public/tokuri/player.js', 'player 2')
  await previewScene(root, { file: 'a.ts', code, tag: { name: 'A' } })
  assert.equal(read('public/tokuri/live.js'), 'engine 2')
  for (const bad of ['../player.js', 'x.txt', '..']) assert.equal(findSceneFile(root, bad), null)
})

test('조작 장면: 직접 넣은 다른 파일은 건드리지 않는다', async () => {
  write('public/tokuri/scenes/mine.js', 'x')
  write('public/tokuri/scenes/Old-1.js', '/*tokuri-scene*/')
  assert.deepEqual((await syncSceneFiles(root)).removed, ['Old-1'])
  assert.deepEqual(published(), ['mine.js'])
})

// ---- AI 채팅 ------------------------------------------------------------------

const claudeSays = (answers) =>
  script(path.join(bin, 'claude'), `
const fs = require('node:fs'); const log = ${JSON.stringify(path.join(top, 'calls.json'))}
const calls = fs.existsSync(log) ? JSON.parse(fs.readFileSync(log, 'utf8')) : []
calls.push(fs.readFileSync(0, 'utf8')); fs.writeFileSync(log, JSON.stringify(calls))
const answers = ${JSON.stringify(answers)}
console.log(JSON.stringify({ type: 'result', structured_output: answers[Math.min(calls.length, answers.length) - 1] }))`)
const calls = () => JSON.parse(fs.readFileSync(path.join(top, 'calls.json'), 'utf8'))
const ask = (extra) =>
  generateScene({
    provider: 'claude',
    messages: [{ role: 'user', text: '느리게' }],
    file: 'a.ts',
    code: 'one\ntwo\n',
    name: 'A',
    problems: '경고 하나',
    system: 'SYS',
    shared: [],
    validate: (code) => (code.includes('bad') ? 'a.ts:2 오류' : null),
    ...extra,
  })
const edit = (old, next, reply = 'r') => ({ reply, edits: [{ old, new: next }], code: null })

test('장면 AI: 바꿀 곳만 받아 적용하고 바뀐 줄을 보여 준다', async () => {
  claudeSays([edit('two', 'three')])
  const res = await ask()
  assert.equal(res.code, 'one\nthree\n')
  assert.equal(res.error, null)
  assert.match(res.diff, /-two\n\+three/)
  for (const s of ['one\ntwo', '경고 하나', '느리게']) assert.ok(calls()[0].includes(s))
})

test('장면 AI: 실행 오류는 고친 스크립트와 함께 돌려보낸다', async () => {
  claudeSays([edit('two', 'bad'), edit('bad', 'good')])
  const phases = []
  const res = await ask({ onStatus: (s) => phases.push(s.phase) })
  assert.equal(res.code, 'one\ngood\n')
  assert.deepEqual(phases, ['generate', 'repair'])
  assert.match(calls()[1], /one\nbad[\s\S]*a\.ts:2 오류/)
})

test('장면 AI: 찾을 수 없는 수정은 적용하지 않고 다시 받는다', async () => {
  claudeSays([edit('nope', 'x')])
  const res = await ask()
  assert.equal(res.code, null)
  assert.match(res.error, /스크립트에 없습니다/)
  assert.equal(calls().length, 3)
})

test('장면 AI: 바꿀 것이 없는 답은 그대로 전한다', async () => {
  claudeSays([{ reply: '안 됩니다', edits: null, code: null }])
  assert.deepEqual(await ask(), { reply: '안 됩니다', code: null, diff: null, error: null, repairs: 0 })
})

test('장면 AI: 답 적용과 프롬프트', () => {
  assert.deepEqual(applyAnswer('', { edits: null, code: '```ts\nx\n```' }), { code: 'x\n' })
  assert.match(applyAnswer('a a', { edits: [{ old: 'a', new: 'b' }], code: null }).error, /여러 번/)
  assert.match(applyAnswer('a', { edits: [{ old: '', new: 'b' }], code: null }).error, /없습니다/)
  // 바꿔 넣는 글의 $ 표시를 해석하지 않는다
  assert.equal(applyAnswer('a', { edits: [{ old: 'a', new: '$&`${x}`' }], code: null }).code, '$&`${x}`')
  assert.equal(pickSections('# t\n## 가\n1\n## 나\n2\n## 다\n3', ['가', '다']), '## 가\n1\n## 다\n3')
  const long = buildScenePrompt({ messages: [{ role: 'user', text: 'q' }], file: 'a.ts', code: '', shared: [{ file: 'lib/d.ts', code: 'x'.repeat(9000) }] })
  const fresh = buildScenePrompt({ messages: [{ role: 'user', text: 'q' }], file: 'a.ts', code: '', shared: [], taken: ['A', 'B'] })
  assert.match(fresh, /겹치면 안 된다\)\nA, B/)
  assert.ok(long.includes('앞부분만') && long.length < 7000 && long.includes('(비어 있음)'))
})
