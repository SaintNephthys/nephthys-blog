/** 초안의 장면 코드가 저장소에 올라가지 않는지 — 임시 저장소에서 실제 git으로 확인한다 (npm run test:scenes) */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { applySceneTracking, planSceneTracking, sceneNames } from './scene-tracking.mjs'

const RULES = fs.readFileSync(new URL('../.gitignore', import.meta.url), 'utf8')

function repo(t) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'scene-tracking-')))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd: root, encoding: 'utf8' })
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
    fs.writeFileSync(path.join(root, file), text)
  }
  const move = (from, to) => {
    fs.mkdirSync(path.dirname(path.join(root, to)), { recursive: true })
    fs.renameSync(path.join(root, from), path.join(root, to))
  }
  git('init', '-q')
  write('.gitignore', RULES)
  write('content/scenes/pub.ts', "import { a } from './lib/shared.ts'\nexport const Pub = a\n")
  write('content/scenes/draft.ts', "import { a } from './lib/shared.ts'\nimport { b } from './lib/only.ts'\nexport const Draft = a + b\n")
  write('content/scenes/lib/shared.ts', 'export const a = 1\n')
  write('content/scenes/lib/only.ts', 'export const b = 1\n')
  write('content/posts/pub.html', '---\ntitle: p\n---\n<tokuri-scene name="Pub"></tokuri-scene>\n')
  write('content/drafts/draft.html', '---\ntitle: d\ndraft: true\n---\n<tokuri-scene name="Draft"></tokuri-scene>\n')
  /** 배포 버튼과 같은 순서로 커밋하고, 저장소에 든 파일을 돌려준다 */
  const commit = async () => {
    await applySceneTracking(root)
    git('add', '-A')
    git('commit', '-q', '-m', 'x')
    return git('ls-tree', '-r', '--name-only', 'HEAD', '--', 'content').trim().split('\n')
  }
  return { root, git, write, move, commit }
}

const PUBLIC = ['content/posts/pub.html', 'content/scenes/lib/shared.ts', 'content/scenes/pub.ts']

test('장면 이름: 재생 데이터 속의 > 와 name= 에 속지 않는다', () => {
  const html = `<tokuri-scene data-tokuri='{"a":"x > y name=No"}' loop name="Yes"></tokuri-scene><pre>&lt;tokuri-scene name="No"&gt;</pre>`
  assert.deepEqual([...sceneNames(html)], ['Yes'])
})

test('git add만으로는 새 장면 코드가 잡히지 않는다', (t) => {
  const { git } = repo(t)
  git('add', '-A')
  assert.equal(git('ls-files', '--', 'content/scenes', 'content/drafts'), '')
})

test('공개 글이 쓰는 장면과 공용 코드만 올라간다', async (t) => {
  const { commit } = repo(t)
  assert.deepEqual(await commit(), PUBLIC)
})

test('발행하면 올라가고, 발행을 취소하면 빠지되 파일은 남는다', async (t) => {
  const { root, commit, move, write } = repo(t)
  await commit()
  move('content/drafts/draft.html', 'content/posts/draft.html')
  write('content/posts/draft.html', '---\ntitle: d\n---\n<tokuri-scene name="Draft"></tokuri-scene>\n')
  const published = await commit()
  assert.ok(published.includes('content/scenes/draft.ts') && published.includes('content/scenes/lib/only.ts'))

  move('content/posts/draft.html', 'content/drafts/draft.html')
  write('content/scenes/draft.ts', "import { b } from './lib/only.ts'\nexport const Draft = b\n")
  assert.deepEqual(await commit(), PUBLIC)
  assert.match(fs.readFileSync(path.join(root, 'content/scenes/draft.ts'), 'utf8'), /Draft = b/)
  assert.ok(fs.existsSync(path.join(root, 'content/scenes/lib/only.ts')))
})

test('추적 중인 장면은 수정과 삭제가 평소처럼 커밋되고, 쓰지 않는 파일은 그대로 둔다', async (t) => {
  const { root, git, write, commit } = repo(t)
  write('content/scenes/unused.ts', 'export const Unused = 1\n')
  git('add', '-f', 'content/scenes/unused.ts')
  await commit()
  write('content/scenes/lib/shared.ts', 'export const a = 2\n')
  assert.ok((await commit()).includes('content/scenes/unused.ts'))
  assert.match(git('show', 'HEAD:content/scenes/lib/shared.ts'), /a = 2/)
  fs.rmSync(path.join(root, 'content/scenes/unused.ts'))
  assert.deepEqual(await commit(), PUBLIC)
})

test('content/posts에 draft: true로 남은 글은 공개 글로 치지 않는다', async (t) => {
  const { root, move } = repo(t)
  move('content/drafts/draft.html', 'content/posts/draft.html')
  const { add } = await planSceneTracking(root)
  assert.deepEqual(add, ['content/scenes/lib/shared.ts', 'content/scenes/pub.ts'])
})
