/**
 * 게시물 HTML 원본 → 공개 HTML 변환기 (빌드 전용, node).
 *
 * ── HTML 원본 규격 (content/{posts,drafts}/<slug>.html 본문 — 에디터(TipTap)가 생성) ──
 *   일반 블록      p · h1~h6 · ul/ol/li · blockquote · hr · table · br · a · strong/em/u/s/code
 *   코드 블록      <pre><code class="language-xxx">…</code></pre>
 *   코드 셀        <div data-code-cell><pre><code class="language-xxx">…</code></pre><pre data-cell-output><samp>…</samp></pre></div>
 *                  코드와 그 출력 결과(글자). 출력이 비어 있으면 코드만 내보낸다
 *   이미지         <img src="파일명.webp" alt="…" data-size="50">
 *                  src는 게시물 이미지 디렉터리 기준 파일명(외부 URL·절대 경로는 그대로).
 *                  data-size(1~99) = 기본 표시 크기(min(원본, 컨테이너 폭)) 대비 %
 *   수식           <span data-math="inline">LaTeX</span> · <div data-math="block">LaTeX</div>
 *   그래프         <pre data-graph>```graph DSL 문장들</pre>
 *   Tokuri 장면    <tokuri-scene name="장면" background? loop? controls? paused? style? data-tokuri?><svg>…</svg></tokuri-scene>
 *                  그림(svg)과 재생 데이터(data-tokuri)는 로컬의 `tokuri build content/posts --in-place`가
 *                  채운다(빌드는 그대로 내보냄). 재생은 index.html이 연결한 public/tokuri/player.js가 맡는다.
 *                  loop·controls·paused는 있기만 하면 켜진 것이다(값 없음)
 *   애니메이션 블록  <div data-scene-draft data-loop? data-paused? data-controls?>문단·목록</div>
 *                  아직 만들지 않은 애니메이션의 작업 목록 — 에디터가 생성하면 <tokuri-scene>으로 바뀐다. 공개하지 않는다
 *   빈 문단        <p></p> — 에디터의 빈 줄. 게시물에서도 한 줄 높이를 차지한다
 * 규격은 게시물 파일에 영속되므로 하위 호환 확장(widening)만 허용한다.
 *
 * ── 공개 산출물 ──
 *   수식은 KaTeX HTML로, 코드는 highlight.js 토큰으로 **빌드 시점에** 렌더한다
 *   (클라이언트는 KaTeX·hljs JS를 받지 않는다). 그래프는 <div class="graph-embed"
 *   data-graph="DSL">로 바뀌어 클라이언트 PostBody가 FunctionGraph를 마운트한다.
 *   코드 블록은 언어 라벨·COPY 버튼·줄 번호 거터를 가진 .codeblock 래퍼로 감싼다.
 *   코드 셀은 .codecell 안에 그 .codeblock과 출력(.codecell__output)이 차례로 놓인다.
 */
import fs from 'node:fs'
import path from 'node:path'
import { unified } from 'unified'
import rehypeParse from 'rehype-parse'
import rehypeStringify from 'rehype-stringify'
import rehypeHighlight from 'rehype-highlight'
import rehypeSlug from 'rehype-slug'
import { toString } from 'hast-util-to-string'
import { fromHtml } from 'hast-util-from-html'
import katex from 'katex'

const SITE_ORIGIN = 'https://saintnephthys.github.io'

/** 외부 URL(스킴)·절대 경로·data URI가 아닌, 게시물 디렉터리 기준 상대 참조 */
const RELATIVE_SRC_RE = /^(?![a-z][a-z0-9+.-]*:|\/|#)/i

const el = (tagName, properties = {}, children = []) => ({
  type: 'element',
  tagName,
  properties,
  children,
})
const text = (value) => ({ type: 'text', value })

const classesOf = (node) => {
  const c = node.properties?.className
  return Array.isArray(c) ? c.map(String) : []
}

/** 트리 순회 — fn이 배열을 반환하면 그 노드를 치환한다(자식은 재방문하지 않음) */
function mapTree(parent, fn) {
  if (!parent.children) return
  parent.children = parent.children.flatMap((node) => {
    const replaced = node.type === 'element' ? fn(node) : undefined
    if (replaced) return replaced
    mapTree(node, fn)
    return [node]
  })
}

function renderMath(latex, displayMode) {
  const html = katex.renderToString(latex, { displayMode, throwOnError: false, output: 'html' })
  return fromHtml(html, { fragment: true }).children
}

let sharpPromise = null
function loadSharp() {
  sharpPromise ??= import('sharp').then((m) => m.default).catch(() => null)
  return sharpPromise
}

/** 이미지 원본 크기 — width/height 속성(레이아웃 이동 방지)과 data-size 계산에 쓴다 */
async function imageSize(file) {
  if (!fs.existsSync(file)) return null
  const sharp = await loadSharp()
  if (!sharp) return null
  try {
    const { width, height } = await sharp(file).metadata()
    return width && height ? { width, height } : null
  } catch {
    return null
  }
}

/** 1단계(동기 불가 작업 전): 이미지 경로 해석 + 크기 주입 */
async function resolveImages(tree, { imageBase, imageDir }) {
  const images = []
  mapTree(tree, (node) => {
    if (node.tagName === 'img') images.push(node)
    return undefined
  })
  for (const img of images) {
    const src = String(img.properties.src ?? '')
    const size = Number(img.properties.dataSize)
    delete img.properties.dataSize
    img.properties.loading = 'lazy'
    img.properties.decoding = 'async'
    if (!src || !RELATIVE_SRC_RE.test(src)) continue
    let name = src
    try {
      name = decodeURIComponent(src)
    } catch {
      /* 원문 유지 */
    }
    img.properties.src = imageBase + encodeURIComponent(name)
    const dim = imageDir ? await imageSize(path.join(imageDir, name)) : null
    if (dim) {
      img.properties.width = dim.width
      img.properties.height = dim.height
    }
    if (size >= 1 && size < 100) {
      // 기본 표시 크기 대비 N% — min(원본×N% px, 컨테이너×N%)
      img.properties.style = dim
        ? `width: min(${Math.round((dim.width * size) / 100)}px, ${size}%)`
        : `width: ${size}%`
    }
  }
}

/** 쓰는 사람만 보는 블록을 뺀다 */
function dropDrafts() {
  return (tree) => mapTree(tree, (node) => (node.properties?.dataSceneDraft === undefined ? undefined : []))
}

/** 수식·그래프·링크·표 변환 (하이라이팅 전) */
function transformBlocks() {
  return (tree) => {
    mapTree(tree, (node) => {
      const math = node.properties?.dataMath
      if (math === 'inline' || math === 'block') {
        const display = math === 'block'
        return [
          el(display ? 'div' : 'span', { className: ['math', display ? 'math-display' : 'math-inline'] }, renderMath(toString(node).trim(), display)),
        ]
      }
      if (node.tagName === 'pre' && node.properties?.dataGraph !== undefined) {
        return [el('div', { className: ['graph-embed'], dataGraph: toString(node) }, [])]
      }
      if (node.properties?.dataCodeCell !== undefined) {
        // 안의 코드는 다른 코드 블록과 똑같이 하이라이팅·래퍼 단계를 거친다
        delete node.properties.dataCodeCell
        node.properties.className = ['codecell']
        return undefined
      }
      if (node.tagName === 'pre' && node.properties?.dataCellOutput !== undefined) {
        const output = toString(node).trimEnd()
        if (!output) return []
        return [
          el('div', { className: ['codecell__output'] }, [
            el('span', { className: ['codecell__label'] }, [text('출력')]),
            el('pre', {}, [el('samp', {}, [text(output)])]),
          ]),
        ]
      }
      if (node.tagName === 'table') {
        return [el('div', { className: ['table-wrap'] }, [node])]
      }
      if (node.tagName === 'a') {
        const href = String(node.properties.href ?? '')
        if (/^https?:\/\//.test(href) && !href.startsWith(SITE_ORIGIN)) {
          node.properties.target = '_blank'
          node.properties.rel = 'noopener noreferrer'
        }
      }
      return undefined
    })
  }
}

/** 하이라이팅 후: 코드 블록 래퍼(언어 라벨·COPY·줄 번호) */
function wrapCodeBlocks() {
  return (tree) => {
    mapTree(tree, (node) => {
      if (node.tagName !== 'pre') return undefined
      const code = node.children.find((c) => c.type === 'element' && c.tagName === 'code')
      if (!code) return undefined
      const lang = classesOf(code).find((c) => c.startsWith('language-'))?.slice(9) ?? ''
      const lines = Math.max(1, toString(code).replace(/\n$/, '').split('\n').length)
      node.children = [
        el('span', { className: ['codeblock__lines'], ariaHidden: 'true' }, [
          text(Array.from({ length: lines }, (_, i) => i + 1).join('\n')),
        ]),
        code,
      ]
      return [
        el('div', { className: ['codeblock'] }, [
          el('div', { className: ['codeblock__head'] }, [
            el('span', { className: ['codeblock__lang'] }, [text(lang || 'text')]),
            el('button', { type: 'button', className: ['codeblock__copy'], ariaLabel: '코드 복사' }, [text('복사')]),
          ]),
          node,
        ]),
      ]
    })
  }
}

/** 그림 속 글자는 본문이 아니다 — 목차·검색·읽기 시간에서 뺀다 */
const isScene = (node) => node.tagName === 'tokuri-scene'

/** 장면을 뺀 노드의 글자 */
function textOf(node) {
  if (isScene(node)) return ''
  return node.children ? node.children.map(textOf).join('') : toString(node)
}

/** 목차(H1·H2)와 검색 텍스트(모든 헤더 + 목록 항목의 자기 텍스트) 수집 */
function collectOutline(tree) {
  const toc = []
  const search = []
  const ownText = (li) =>
    textOf({ ...li, children: li.children.filter((c) => !(c.type === 'element' && /^(ul|ol)$/.test(c.tagName))) })
      .replace(/\s+/g, ' ')
      .trim()
  const walk = (node) => {
    if (node.type !== 'element' && node.type !== 'root') return
    if (node.type === 'element') {
      const cls = classesOf(node)
      if (cls.includes('codeblock') || cls.includes('graph-embed') || cls.includes('math')) return
      const level = /^h([1-6])$/.exec(node.tagName)?.[1]
      if (level) {
        const label = toString(node).replace(/\s+/g, ' ').trim()
        search.push(label)
        if (level === '1' || level === '2') toc.push({ id: String(node.properties.id ?? ''), text: label, level: Number(level) })
        return
      }
      if (node.tagName === 'li') {
        const t = ownText(node)
        if (t) search.push(t)
      }
    }
    node.children?.forEach(walk)
  }
  walk(tree)
  return { toc, searchText: search.join('\n') }
}

/** 본문 글자 수 기반 읽기 시간(분) — 한글 기준 분당 약 500자 */
function readMinutes(tree) {
  const chars = textOf(tree).replace(/\s+/g, '').length
  return Math.max(1, Math.round(chars / 500))
}

const parser = unified().use(rehypeParse, { fragment: true })
const transformer = unified()
  .use(dropDrafts)
  .use(transformBlocks)
  .use(rehypeHighlight, { detect: false })
  .use(rehypeSlug)
  .use(wrapCodeBlocks)
const serializer = unified().use(rehypeStringify)

/**
 * @param {string} source HTML 원본 본문
 * @param {{ imageBase: string, imageDir?: string }} opts
 * @returns {Promise<{ html: string, toc: {id:string,text:string,level:number}[], searchText: string, readMinutes: number }>}
 */
export async function renderPostHtml(source, opts) {
  const tree = parser.parse(source)
  await resolveImages(tree, opts)
  const out = await transformer.run(tree)
  const { toc, searchText } = collectOutline(out)
  return {
    html: serializer.stringify(out),
    toc,
    searchText,
    readMinutes: readMinutes(out),
  }
}

/** 본문 <img src>의 로컬 이미지 파일명을 renames(옛 이름 → 새 이름 Map)대로 바꾼다 — 게시물 주소 변경용 */
export function renameImageRefs(source, renames) {
  return source.replace(/(<img\b[^>]*\bsrc\s*=\s*["'])([^"']+)(?=["'])/gi, (whole, lead, raw) => {
    const src = raw.replace(/&amp;/g, '&')
    if (!RELATIVE_SRC_RE.test(src)) return whole
    let name = src
    try {
      name = decodeURIComponent(src)
    } catch {
      /* 원문 유지 */
    }
    const next = renames.get(name)
    // 새 이름은 원문으로 쓴다 — 빌드가 디코드하므로 %만 이스케이프하면 왕복이 보존된다
    return next ? lead + next.replace(/%/g, '%25').replace(/&/g, '&amp;') : whole
  })
}

/** 본문이 참조하는 로컬 이미지 파일명 집합 (<img src>) — 미참조 이미지 정리용 */
export function referencedImages(source) {
  const names = new Set()
  for (const m of source.matchAll(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)) {
    const src = m[1].replace(/&amp;/g, '&')
    if (!RELATIVE_SRC_RE.test(src)) continue
    try {
      names.add(decodeURIComponent(src))
    } catch {
      names.add(src)
    }
  }
  return names
}
