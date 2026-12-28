/**
 * 그래프 작성 창의 AI 채팅 — 사용자의 요구를 그래프 DSL로 옮긴다. CLI를 부르고 격리하는 일은 agent-cli.mjs가 한다.
 *
 * 대화는 상태를 두지 않는다 — 클라이언트가 이전 대화와 현재 DSL을 매번 보내므로
 * 사용자가 직접 고친 DSL이 항상 반영되고, 중간에 에이전트를 바꿔도 이어진다.
 */
import { ask, assertRequest, MAX_HISTORY, MAX_REPAIRS, providerOf } from './agent-cli.mjs'

const ANSWER_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    dsl: { type: ['string', 'null'] },
  },
  required: ['reply', 'dsl'],
  additionalProperties: false,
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

// ---- 생성 --------------------------------------------------------------------

/**
 * 요구 → DSL. validate(dsl)가 오류 문자열을 돌려주면 에이전트에게 돌려보내 고치게 하고,
 * 끝내 고치지 못하면 error를 함께 돌려준다(적용 여부는 사용자가 정한다).
 */
export async function generateGraph({ provider, model, effort, messages, spec, system, validate, onStatus, signal }) {
  providerOf(provider)
  assertRequest(messages)

  let repair = null
  for (let attempt = 0; ; attempt += 1) {
    onStatus?.(attempt === 0 ? { phase: 'generate' } : { phase: 'repair', attempt })
    const answer = await ask(provider, {
      system,
      prompt: buildPrompt({ messages, spec: String(spec ?? ''), repair }),
      schema: ANSWER_SCHEMA,
      model,
      effort,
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

/** POST /api/agent/graph — { provider, model, effort, messages, spec } */
export const graphGenerator = (server) => async (body, { onStatus, signal }) =>
  generateGraph({
    provider: body.provider,
    model: body.model,
    effort: body.effort,
    messages: body.messages,
    spec: body.spec,
    system: await loadSystemPrompt(server),
    validate: (dsl) => validateDsl(server, dsl),
    onStatus,
    signal,
  })
