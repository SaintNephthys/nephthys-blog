/**
 * Tokuri 장면 코드(content/scenes)의 git 추적 — 초안이 쓰는 장면은 저장소에 올리지 않는다.
 *
 * content/scenes/는 .gitignore에 있어 새 장면 코드는 `git add`에 잡히지 않는다. 공개 글이 쓰는 파일만
 * 여기서 추적에 넣는다(이미 추적 중인 파일에는 .gitignore가 적용되지 않아 그 뒤로는 평소처럼 커밋된다).
 *   - 공개 글이 쓰는데 추적되지 않는 파일 → `git add -N -f` (이름만 등록. 내용은 커밋할 때 담긴다)
 *   - 초안만 쓰는데 추적 중인 파일(발행 취소) → `git rm --cached` (파일은 그대로 두고 저장소에서만 뺀다)
 * 어느 글도 쓰지 않는 파일은 건드리지 않는다.
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
export const SCENES = 'content/scenes'

// 재생 데이터 속성에 > 나 name= 이 들어 있어도 헷갈리지 않도록 속성을 하나씩 읽는다
const TAG_RE = /<tokuri-scene((?:\s+[\w:-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)/g
const ATTR_RE = /([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g

/** 본문의 장면 태그 — 태그마다 속성 이름 → 적힌 값 */
export function sceneTags(html) {
  return [...html.matchAll(TAG_RE)].map(([, attrs]) =>
    Object.fromEntries([...attrs.matchAll(ATTR_RE)].map(([, key, a, b, c]) => [key, a ?? b ?? c])),
  )
}

/** 본문이 쓰는 장면 이름 */
export function sceneNames(html) {
  return new Set(sceneTags(html).flatMap(({ name }) => (name === undefined ? [] : [name])))
}

function listFiles(dir) {
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.join(e.parentPath, e.name))
}

/** 상대 경로 import가 가리키는 파일. 장면 폴더 밖이거나 없으면 null */
export function resolveImport(from, spec, scenesDir) {
  const base = path.resolve(path.dirname(from), spec)
  if (!base.startsWith(scenesDir + path.sep)) return null
  const candidates = [base, `${base}.ts`, `${base}.js`, path.join(base, 'index.ts'), path.join(base, 'index.js')]
  return candidates.find((f) => fs.existsSync(f) && fs.statSync(f).isFile()) ?? null
}

/** 추적에 넣을 파일과 뺄 파일 (저장소 기준 경로) */
export async function planSceneTracking(root) {
  const scenesDir = path.join(root, SCENES)
  const sources = new Map(
    listFiles(scenesDir)
      .filter((f) => /\.[jt]s$/.test(f))
      .map((f) => [f, fs.readFileSync(f, 'utf8')]),
  )
  const owners = new Map() // 장면 이름 → 그 이름을 내보내는 파일들
  for (const [file, code] of sources) {
    for (const [, name] of code.matchAll(/^export\s+(?:const|let|function)\s+([\w$]+)/gm)) {
      owners.set(name, [...(owners.get(name) ?? []), file])
    }
  }

  /** 글들이 쓰는 장면 파일과, 그 파일이 import하는 파일 전부 */
  const usedBy = (dir, isPublic) => {
    const queue = []
    if (fs.existsSync(dir)) {
      for (const name of fs.readdirSync(dir).filter((f) => f.endsWith('.html'))) {
        const html = fs.readFileSync(path.join(dir, name), 'utf8')
        const head = /^---\r?\n([\s\S]*?)\r?\n---/.exec(html)?.[1] ?? ''
        if (isPublic && /^draft:\s*true\s*$/m.test(head)) continue
        for (const scene of sceneNames(html)) queue.push(...(owners.get(scene) ?? []))
      }
    }
    const used = new Set()
    while (queue.length > 0) {
      const file = queue.pop()
      if (used.has(file)) continue
      used.add(file)
      for (const [, spec] of (sources.get(file) ?? '').matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) {
        const next = resolveImport(file, spec, scenesDir)
        if (next) queue.push(next)
      }
    }
    return new Set([...used].map((f) => path.relative(root, f).split(path.sep).join('/')))
  }

  const published = usedBy(path.join(root, 'content/posts'), true)
  const drafts = usedBy(path.join(root, 'content/drafts'), false)
  const { stdout } = await execFileAsync('git', ['ls-files', '-z', '--', SCENES], { cwd: root })
  const tracked = new Set(stdout.split('\0').filter(Boolean))
  return {
    add: [...published].filter((f) => !tracked.has(f)).sort(),
    remove: [...tracked].filter((f) => drafts.has(f) && !published.has(f)).sort(),
  }
}

/** 계획을 git 색인에 적용한다. 작업 폴더의 파일은 바꾸지 않는다 */
export async function applySceneTracking(root) {
  const plan = await planSceneTracking(root)
  if (plan.add.length > 0) await execFileAsync('git', ['add', '-N', '-f', '--', ...plan.add], { cwd: root })
  // -f: 내용을 고친 뒤 스테이징해 둔 파일도 뺀다. --cached이므로 작업 폴더의 파일은 남는다
  if (plan.remove.length > 0) await execFileAsync('git', ['rm', '--cached', '-f', '-q', '--', ...plan.remove], { cwd: root })
  return plan
}
