/**
 * 정적 페이지 프리렌더 — `vite build`(클라이언트) + `vite build --ssr`(entry-server) 이후 실행.
 *
 * 모든 공개 라우트를 dist/<경로>/index.html로 렌더해 GitHub Pages가 실제 URL로 서빙하게 한다
 * (Jekyll 블로그와 같은 디렉터리 구조 — 검색 엔진·링크 미리보기가 본문을 읽는다).
 * 각 페이지는 hydration용 데이터(<script id="__NEPHTHYS_DATA__">)를 품는다 — 본문 HTML은
 * 이미 DOM에 있으므로 중복 임베드하지 않고, 인덱스는 searchText를 뺀 사본만 싣는다.
 *
 * 함께 생성: 404.html(프리렌더되지 않은 경로의 클라이언트 렌더 폴백), sitemap.xml, feed.xml(Atom).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, 'dist')
const SSR_ENTRY = path.join(ROOT, 'dist-ssr', 'entry-server.js')
const BASE = '/nephthys-blog/'
const SITE_URL = `https://saintnephthys.github.io${BASE}`
const SITE_TITLE = 'Nephthys Blog'
const SITE_DESC = 'Nephthys Blog — 수학, 과학, 코드에 관한 기록'

const { render } = await import(pathToFileURL(SSR_ENTRY).href)
const template = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8')
const fullIndex = JSON.parse(fs.readFileSync(path.join(DIST, 'posts', 'index.json'), 'utf8'))
const index = {
  posts: fullIndex.posts,
  categories: fullIndex.categories ?? [],
  site: { avatar: fullIndex.site?.avatar ?? null },
}
// 페이지 임베드용 경량 인덱스 — 검색 텍스트는 검색 페이지가 index.json에서 따로 받는다
const embedIndex = { ...index, posts: index.posts.map((meta) => ({ ...meta, searchText: undefined })) }

const escapeHtml = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
/** <script> 안 JSON — </script 조기 종료와 U+2028/2029를 막는다 */
const safeJson = (v) =>
  JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')

/** 디렉터리 이름으로 쓸 수 없는 세그먼트(/·. ·..)는 프리렌더를 건너뛴다 — 404.html 폴백이 처리 */
const safeSegment = (s) => s && !s.includes('/') && !s.includes('\\') && s !== '.' && s !== '..'

function head({ title, description, url, type = 'website' }) {
  const fullTitle = title ? `${title} | ${SITE_TITLE}` : SITE_TITLE
  return {
    title: fullTitle,
    tags: [
      `<link rel="canonical" href="${escapeHtml(url)}" />`,
      `<meta property="og:site_name" content="${SITE_TITLE}" />`,
      `<meta property="og:type" content="${type}" />`,
      `<meta property="og:title" content="${escapeHtml(fullTitle)}" />`,
      `<meta property="og:description" content="${escapeHtml(description)}" />`,
      `<meta property="og:url" content="${escapeHtml(url)}" />`,
    ].join('\n    '),
  }
}

function page(markup, meta, data) {
  const { title, tags } = head(meta)
  return template
    .replace(/<title>.*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
    .replace(
      /<meta name="description" content="[^"]*" \/>/,
      `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    )
    .replace('</head>', `    ${tags}\n  </head>`)
    .replace(
      '<div id="root"></div>',
      `<div id="root">${markup}</div>\n    <script id="__NEPHTHYS_DATA__" type="application/json">${safeJson(data)}</script>`,
    )
}

function write(route, html) {
  const dir = path.join(DIST, ...route.split('/').filter(Boolean))
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'index.html'), html)
}

const routes = [
  { route: '/', title: '', description: SITE_DESC },
  { route: '/posts/', title: '게시물', description: `전체 게시물 ${index.posts.length}건` },
  { route: '/categories/', title: '카테고리', description: '카테고리별 게시물' },
  { route: '/tags/', title: '태그', description: '태그별 게시물' },
  { route: '/books/', title: '책장', description: '독서 기록' },
  { route: '/search/', title: '검색', description: '게시물 검색' },
]
for (const name of new Set([...index.categories, ...index.posts.map((p) => p.category)])) {
  if (safeSegment(name))
    routes.push({ route: `/category/${name}/`, title: name, description: `카테고리: ${name}` })
}
for (const tag of new Set(index.posts.flatMap((p) => p.tags))) {
  if (safeSegment(tag)) routes.push({ route: `/tag/${tag}/`, title: `#${tag}`, description: `태그: ${tag}` })
}

let count = 0
for (const r of routes) {
  const markup = await render(encodeURI(r.route), { index })
  write(r.route, page(markup, { title: r.title, description: r.description, url: SITE_URL + encodeURI(r.route.slice(1)) }, { index: embedIndex }))
  count += 1
}

for (const post of index.posts) {
  const body = JSON.parse(fs.readFileSync(path.join(DIST, 'posts', `${post.slug}.json`), 'utf8'))
  const route = `/post/${post.slug}/`
  const markup = await render(encodeURI(route), { index, post: { slug: post.slug, body } })
  write(
    route,
    page(
      markup,
      { title: post.title, description: post.summary || SITE_DESC, url: SITE_URL + encodeURI(route.slice(1)), type: 'article' },
      { index: embedIndex, post: { slug: post.slug, toc: body.toc } },
    ),
  )
  count += 1
}

// 404 — 프리렌더되지 않은 경로(특수문자 태그 등)를 클라이언트 렌더로 처리
fs.writeFileSync(
  path.join(DIST, '404.html'),
  template.replace('<head>', '<head>\n    <meta name="robots" content="noindex" />'),
)

// sitemap.xml
const urls = [...routes.map((r) => r.route), ...index.posts.map((p) => `/post/${p.slug}/`)]
fs.writeFileSync(
  path.join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${escapeHtml(SITE_URL + encodeURI(u.slice(1)))}</loc></url>`)
    .join('\n')}\n</urlset>\n`,
)

// feed.xml (Atom) — 최신 20건
const updated = index.posts[0]?.date ?? new Date().toISOString().slice(0, 10)
const entries = index.posts.slice(0, 20).map((p) => {
  const url = SITE_URL + encodeURI(`post/${p.slug}/`)
  return `  <entry>
    <title>${escapeHtml(p.title)}</title>
    <link href="${escapeHtml(url)}" />
    <id>${escapeHtml(url)}</id>
    <updated>${p.date}T00:00:00+09:00</updated>
    <summary>${escapeHtml(p.summary)}</summary>${p.category ? `\n    <category term="${escapeHtml(p.category)}" />` : ''}
  </entry>`
})
fs.writeFileSync(
  path.join(DIST, 'feed.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>${SITE_TITLE}</title>
  <subtitle>${escapeHtml(SITE_DESC)}</subtitle>
  <link href="${SITE_URL}" />
  <link rel="self" href="${SITE_URL}feed.xml" />
  <id>${SITE_URL}</id>
  <updated>${updated}T00:00:00+09:00</updated>
  <author><name>Nephthys</name></author>
${entries.join('\n')}
</feed>
`,
)

console.log(`[prerender] ${count} pages + 404.html, sitemap.xml, feed.xml`)
