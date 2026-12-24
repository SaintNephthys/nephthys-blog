// "오픈 웨이트 LLM은 GPU에서 어떻게 답을 만들까?"(content/posts/llm-serving-gpu.html)의 장면
// 색: 가중치 파랑, KV 캐시 초록, 입력 노랑, 답변 토큰 주황
import { add, Arrow, BLUE, Circle, Cancel, DARK_GRAY, Dot, DOWN, FadeIn, FadeOut, GRAY, GREEN, GrowArrow, Indicate, LaggedStart, LIGHT_GRAY, Line, linear, ORANGE, PINK, Rectangle, RED, ReplacementTransform, RIGHT, scene, TEAL, Text, Transform, UP, VGroup, WHITE, YELLOW, type Vec } from 'tokuri'
import { blank, cacheBlocks, card, cells, chat, chip, frame, numbers, sendButton } from './lib/serving.ts'
import { rename, subtitles, tag } from './lib/subtitle.ts'

const label = (text: string, at: Vec, color: string = WHITE, size = 44) => tag(text, at, color, false, size)
/** 왼쪽 끝을 맞춘 글자 */
const leftText = (text: string, [x, y]: Vec, options: { size?: number; color?: string; font?: string } = {}) => {
  const words = Text(text, { fontSize: options.size ?? 42, color: options.color ?? WHITE, ...(options.font ? { font: options.font } : {}) })
  return words.moveTo([x + words.getWidth() / 2, y])
}
/** 고정폭 글자. 글꼴이 달라도 자리가 맞도록 너비를 정해 둔다 */
const mono = (text: string, [x, y]: Vec, color: string = LIGHT_GRAY, size = 36) => {
  const width = (text.length * size * 0.6) / 72
  return Text(text, { fontSize: size, font: 'monospace', color, width }).moveTo([x + width / 2, y])
}
const arrow = (start: Vec, end: Vec, color: string = GRAY) => Arrow({ start, end, color, buff: 0.12, strokeWidth: 6 })

// ── 1부. 서버가 요청을 받기 전까지 ──────────────────────────────

export const LLMSend = scene({ description: '사용자가 채팅창에서 “한국의 수도는?”을 보내면 서버가 요청을 받고, GPU가 계산한 뒤 첫 글자 “서”가 채팅창에 나타난다' }, (s) => {
  const say = subtitles(s), typed: Vec = [-4.15, -1.65], sent: Vec = [-2.75, 1.65]
  const server = frame('서버', { at: [4.5, 0.5], w: 4.4, h: 5.5 }), gpu = chip([4.5, 0.2], 2.1)
  const button = sendButton([-1.15, -1.65])
  s.add(chat([-3.6, 0.5], 6.3, 5.5), Rectangle({ width: 4.7, height: 0.95, color: GRAY, strokeWidth: 3 }).moveTo(typed), button, server, gpu, Line({ start: [-0.45, 0.5], end: [2.3, 0.5], color: GRAY, strokeWidth: 5 }))
  const question = Text('한국의 수도는?', { fontSize: 46 }).moveTo(typed).setZIndex(3)
  s.play(FadeIn(question), { runTime: 0.6 })
  say('질문을 보내면', 0.2)
  s.play(Indicate(button, { scaleFactor: 0.8, color: WHITE }), { runTime: 0.5 })
  s.play(question.animate.moveTo(sent), FadeIn(Rectangle({ width: 4.2, height: 1, color: YELLOW, fillOpacity: 0.3, strokeWidth: 3 }).moveTo(sent)), { runTime: 0.8 })
  const packet = card('요청', { at: [0.2, 0.5], w: 1.4, h: 0.85, color: YELLOW, fill: 0.9, size: 42 })
  packet.children[1]!.setColor('#000000')
  s.play(FadeIn(packet), { runTime: 0.3 })
  s.play(packet.animate.moveTo([1.9, 0.5]), { runTime: 0.8 })
  s.play(FadeOut(packet, { shift: RIGHT }), server.children[0]!.animate.setColor(YELLOW), { runTime: 0.4 })
  say('서버가 요청을 받는다', 0.6)
  const dots = VGroup(...[0, 1, 2].map((i) => Dot({ point: [-6 + i * 0.4, 0.15], radius: 0.12, color: ORANGE })))
  s.play(FadeIn(Rectangle({ width: 1.7, height: 1, color: ORANGE, fillOpacity: 0.2, strokeWidth: 3 }).moveTo([-5.6, 0.15])), FadeIn(dots), { runTime: 0.4 })
  say('첫 글자가 뜨기까지', 0.1)
  s.play(Indicate(gpu, { scaleFactor: 1.12, color: YELLOW }), { runTime: 0.9 })
  s.play(Indicate(gpu, { scaleFactor: 1.12, color: YELLOW }), { runTime: 0.9 })
  s.play(FadeOut(dots), { runTime: 0.2 })
  s.play(FadeIn(Text('서', { fontSize: 50 }).moveTo([-5.6, 0.15])), { runTime: 0.3 })
  say('GPU는 무엇을 계산할까?', 1.8)
})

export const LLMWeights = scene({ description: '서버가 시작할 때 모델 파일의 가중치를 GPU에 한 번 올린다. 그 뒤 요청 A와 B는 같은 가중치로 계산되고, 가중치를 다시 불러오지 않는다' }, (s) => {
  const say = subtitles(s), gpu: Vec = [0.3, 0.4]
  const file = card('모델 파일', { at: [-5.2, 2.2], w: 3, h: 1.3, color: BLUE })
  const weights = numbers(4, 8, 3, { at: [0.3, 0.9], w: 0.5, h: 0.5, color: BLUE })
  s.add(frame('GPU 워커', { at: gpu, w: 5.4, h: 5.8 }), file)
  say('서버를 켤 때', 0.2)
  s.play(GrowArrow(arrow([-3.7, 2.2], [-2.4, 2.2], BLUE)), { runTime: 0.5 })
  s.play(LaggedStart(...weights.children.map((c) => FadeIn(c, { shift: RIGHT })), { lagRatio: 0.06, runTime: 1.6 }))
  const loaded = label('로딩 1번', [5.1, 2.2], BLUE, 46)
  s.play(FadeIn(label('가중치', [0.3, -0.65], BLUE)), FadeIn(loaded), { runTime: 0.4 })
  say('가중치를 한 번 올려 둔다', 0.8)
  say('요청이 들어올 때마다', 0.1)
  for (const [name, color, y] of [['A', YELLOW, 0.2], ['B', PINK, -1.6]] as const) {
    const ask = card(`요청 ${name}`, { at: [-5.2, y], w: 2.4, h: 1.1, color })
    s.play(FadeIn(ask, { shift: RIGHT }), { runTime: 0.4 })
    s.play(ask.animate.moveTo([0.3, -1.7]), { runTime: 0.8 })
    s.play(...weights.children.map((c) => Indicate(c, { scaleFactor: 1.1, color })), { runTime: 0.8 })
    s.play(FadeOut(ask, { shift: RIGHT }), FadeIn(card(`답 ${name}`, { at: [5.1, y], w: 2.4, h: 1.1, color }), { shift: RIGHT }), { runTime: 0.6 })
  }
  say('같은 가중치로 계산한다', 0.4)
  s.play(Indicate(loaded, { color: WHITE }), { runTime: 0.9 })
  s.wait(1.2)
})

export const LLMFiles = scene({ description: '저장소의 파일을 가중치, 모델 설정, 토크나이저, 채팅 템플릿으로 나눈다. 앞의 둘은 GPU 워커가, 뒤의 둘은 API 서버가 쓴다' }, (s) => {
  const say = subtitles(s)
  const files = ([['*.safetensors', '가중치', BLUE], ['config.json', '모델 설정', TEAL], ['tokenizer.json', '토크나이저', YELLOW], ['tokenizer_config.json', '채팅 템플릿', ORANGE]] as const).map(([name, kind, color], i) => {
    const y = 3 - i * 1.5
    return { y, kind, color, box: Rectangle({ width: 6.4, height: 1.3, color: GRAY, fillOpacity: 0.12 }).moveTo([-3.6, y]), name: mono(name, [-3.6 - (name.length * 34 * 0.3) / 72, y], LIGHT_GRAY, 34) }
  })
  s.play(LaggedStart(...files.map((f) => FadeIn(VGroup(f.box, f.name), { shift: DOWN })), { lagRatio: 0.3, runTime: 1.4 }))
  say('저장소에서 받은 파일을', 0.2)
  say('하는 일에 따라 나눈다', 0.1)
  for (const f of files) s.play(f.box.animate.setColor(f.color).setFill({ opacity: 0.2 }), f.name.animate.shift([0, -0.34]), FadeIn(Text(f.kind, { fontSize: 46, color: f.color, weight: 700 }).moveTo([-3.6, f.y + 0.28])), { runTime: 0.6 })
  s.wait(0.4)
  const users = [card('GPU 워커', { at: [4.9, 2.25], w: 3.6, h: 1.6, size: 50 }), card('API 서버', { at: [4.9, -0.75], w: 3.6, h: 1.6, size: 50 })]
  const connect = (i: number) => { const f = files[i]!; return GrowArrow(arrow([-0.35, f.y], [3.05, i < 2 ? 2.25 + 0.35 - i * 0.7 : -0.75 + 0.35 - (i - 2) * 0.7], f.color)) }
  s.play(FadeIn(users[0]!), connect(0), connect(1))
  say('GPU 워커는 계산에 쓰고', 0.7)
  s.play(FadeIn(users[1]!), connect(2), connect(3))
  say('API 서버는 글을 토큰으로 바꿀 때 쓴다', 1.8)
})

export const LLMCopy = scene({ description: '디스크의 가중치 파일 네 개가 GPU 메모리로 복사된다. 원본은 디스크에 남고, GPU에는 약 14.2 GiB의 가중치와 별도로 작업 공간과 KV 캐시가 필요하다' }, (s) => {
  const say = subtitles(s), ys = [1.75, 0.75, -0.25, -1.25]
  const files = ys.map((y, i) => card(`가중치 ${i + 1}`, { at: [-4.8, y], w: 3.3, h: 0.85, color: BLUE, size: 42 }))
  s.add(frame('디스크', { at: [-4.8, 0.45], w: 4.2, h: 5.6 }), frame('GPU 메모리', { at: [2.6, 0.45], w: 8.6, h: 5.6, color: LIGHT_GRAY }), ...files)
  say('파일을 GPU 메모리로 복사한다', 0.1)
  const copies = files.map((f) => f.copy().setZIndex(4))
  for (const c of copies) c.children[0]!.setFill({ color: '#1D4F63', opacity: 1 })
  s.play(LaggedStart(...copies.map((c, i) => c.animate.moveTo([0.6, ys[i]!])), { lagRatio: 0.35, runTime: 2.6 }))
  say('원본은 디스크에 그대로 남는다', 0.1)
  s.play(...files.map((f) => Indicate(f, { scaleFactor: 1.05, color: WHITE })), { runTime: 0.9 })
  s.play(...copies.map((c) => FadeOut(c)), FadeIn(card('가중치\n76.1억 × 2바이트\n약 14.2 GiB', { at: [0.7, 0.25], w: 4.4, h: 3.85, color: BLUE, fill: 0.35, size: 40 })), { runTime: 0.7 })
  say('가중치만 약 14.2 GiB다', 1)
  s.play(FadeIn(card('작업 공간', { at: [5, 1.3], w: 3.4, h: 1.75, color: ORANGE })), { runTime: 0.6 })
  s.play(FadeIn(card('KV 캐시', { at: [5, -0.8], w: 3.4, h: 1.75, color: GREEN })), { runTime: 0.6 })
  say('작업 공간과 KV 캐시도 필요하다', 1.8)
})

export const LLMBoot = scene({ description: 'GPU 워커가 가중치를 불러오고 메모리 사용량을 점검한다. 엔진 코어가 남은 메모리에 KV 캐시 공간을 확보하면 API 서버가 요청을 받기 시작한다' }, (s) => {
  const say = subtitles(s), names = ['API 서버', '엔진 코어', 'GPU 워커'], xs = [-4.7, 0, 4.7], y = 2.9, mid = -1.05
  const parts = names.map((n, i) => card(n, { at: [xs[i]!, y], w: 3.7, h: 1.15, color: GRAY, fill: 0.12, size: 46 }))
  s.add(...parts, leftText('GPU 메모리', [-6.6, 0.45], { color: LIGHT_GRAY }), Rectangle({ width: 13.2, height: 1.9, color: LIGHT_GRAY }).moveTo([0, mid]))
  const doing = (i: number, text: string, color: string) => { s.play(parts[i]!.children[0]!.animate.setColor(color).setFill({ opacity: 0.3 }), { runTime: 0.4 }); const t = label(text, [xs[i]!, y - 1], color, 42); s.play(FadeIn(t), { runTime: 0.3 }); return t }
  const first = doing(2, '모델 불러오기', BLUE)
  const block = (w: number) => Rectangle({ width: w, height: 1.7, color: BLUE, fillOpacity: 0.45, strokeWidth: 0 }).moveTo([-6.5 + w / 2, mid])
  const weights = block(0.05)
  s.add(weights)
  s.play(Transform(weights, block(6)), { runTime: 1.5 })
  s.play(FadeIn(label('가중치', [-3.5, mid])), { runTime: 0.3 })
  say('GPU 워커가 가중치를 올리고', 0.3)
  rename(s, first, label('메모리 점검', [xs[2]!, y - 1], BLUE, 42))
  const scan = Line({ start: [-6.5, mid - 1.1], end: [-6.5, mid + 1.1], color: YELLOW, strokeWidth: 8 }).setZIndex(5)
  s.play(FadeIn(scan), { runTime: 0.2 })
  s.play(scan.animate.shift([13, 0]), { runTime: 1.5 })
  s.play(FadeOut(scan), FadeIn(card('작업 공간', { at: [0.75, mid], w: 2.3, h: 1.7, color: ORANGE, fill: 0.35, size: 40 })), { runTime: 0.4 })
  say('메모리 사용량을 점검한다', 0.4)
  doing(1, '캐시 공간 확보', GREEN)
  s.play(LaggedStart(...cells(36, { at: [4.25, mid], w: 0.43, h: 0.5, gap: 0.07, perRow: 9, color: GREEN, fill: 0.6 }).children.slice(0, 27).map((c) => FadeIn(c.shift([0, -0.25]))), { lagRatio: 0.1, runTime: 1.3 }), FadeIn(label('KV 캐시', [4.25, 0.45], GREEN, 42)))
  say('엔진이 KV 캐시 공간을 확보하면', 0.5)
  doing(0, '요청 받는 중', YELLOW)
  say('서버가 요청을 받기 시작한다', 1.8)
})

// ── 2부. 질문이 GPU에 도달하기까지 ──────────────────────────────

export const LLMRequest = scene({ poster: 5.6, description: '시스템 지시와 질문을 JSON의 messages에 넣고 stream을 true로 정한 뒤, 요청 본문을 서버로 보낸다' }, (s) => {
  const say = subtitles(s), row = (k: number) => 2.95 - k * 0.82
  const paper = Rectangle({ width: 8.7, height: 6.2, color: GRAY, fillOpacity: 0.12 }).moveTo([2.55, 0.5])
  const code = (text: string, x: number, k: number, color: string = LIGHT_GRAY) => mono(text, [x, row(k)], color, 34)
  const roles = [code('{"role": "system",', -1.15, 1), code('"content":', -0.85, 2), code('{"role": "user",', -1.15, 3), code('"content":', -0.85, 4)]
  const base = [code('"messages": [', -1.45, 0), ...roles, code(']', -1.45, 5)]
  s.add(paper, ...base)
  const shown: VGroup[] = [paper, ...base] as VGroup[]
  const make = (title: string, text: string, y: number, color: string) => {
    const words = Text(text, { fontSize: 40 }).moveTo([-4.6, y]), box = VGroup(label(title, [-4.6, y + 0.95], color, 42), Rectangle({ width: 4.7, height: 1.05, color, fillOpacity: 0.22 }).moveTo([-4.6, y]), words)
    s.play(FadeIn(box), { runTime: 0.4 })
    shown.push(box)
    return words.copy().setZIndex(4)
  }
  const rule = make('시스템 지시', '한 문장으로 답해.', 1.6, TEAL), question = make('질문', '한국의 수도는?', -1.2, YELLOW)
  say('지시와 질문을 messages에 넣는다', 0.1)
  const value = (words: ReturnType<typeof Text>, k: number, color: string, close: string) => {
    const w = words.getWidth() * 0.88, x = 2.45, marks = VGroup(code('"', x - 0.32, k), code(close, x + w + 0.08, k))
    s.play(words.animate.moveTo([x + w / 2, row(k)]).scale(0.88).setColor(color), { runTime: 1 })
    s.play(FadeIn(marks), { runTime: 0.2 })
    shown.push(words as unknown as VGroup, marks)
  }
  value(rule, 2, TEAL, '"},')
  value(question, 4, YELLOW, '"}')
  s.wait(0.4)
  const stream = code('"stream": true', -1.45, 6, ORANGE)
  s.play(FadeIn(stream, { shift: RIGHT }), { runTime: 0.5 })
  say('stream은 true로 정한다', 0.9)
  s.play(...shown.map((x) => FadeOut(x)), FadeOut(stream), { runTime: 0.5 })
  const body = card('JSON', { at: [-4.6, 0.3], w: 2.6, h: 1.4, color: YELLOW, size: 54 }).setZIndex(4), server = card('API 서버', { at: [4.6, 0.3], w: 3.8, h: 2.4, size: 54 })
  body.children[0]!.setFill({ color: '#4A4021', opacity: 1 })
  s.play(FadeIn(body), FadeIn(server), FadeIn(label('POST /v1/chat/completions', [0, 2.6], WHITE, 50)), FadeIn(Line({ start: [-4.6, 0.3], end: [2.7, 0.3], color: GRAY, strokeWidth: 5 })), { runTime: 0.5 })
  s.play(body.animate.moveTo([1.3, 0.3]), { runTime: 1 })
  s.play(FadeOut(body, { shift: RIGHT }), server.children[0]!.animate.setColor(YELLOW).setFill({ opacity: 0.3 }), { runTime: 0.5 })
  say('요청 본문을 서버로 보낸다', 1.6)
})

const PIECES = ['한', '국', '의', '수도', '는', '?'], IDS = ['23573', '124785', '20401', '134013', '16560', '30']

export const LLMTokens = scene({ description: '질문을 여섯 조각으로 나누어 토큰 ID로 바꾼 뒤, 시스템 12개, 사용자 11개, 답변 시작 3개를 합쳐 26토큰을 만든다' }, (s) => {
  const say = subtitles(s), x = (i: number) => (i - 2.5) * 2.25, y = 2.85
  const words = PIECES.map((p) => Text(p, { fontSize: 54 })), whole = VGroup(...words).arrange(RIGHT, { buff: 0.03 }).moveTo([0, y])
  for (const w of words.slice(0, 3)) w.shift([-0.15, 0])
  for (const w of words.slice(3)) w.shift([0.15, 0])
  // ?의 높이가 다른 글자와 같은 줄에 오도록 세로 위치는 그대로 두고 가로만 옮긴다
  s.play(FadeIn(whole))
  say('질문을 조각으로 나눈다', 0.1)
  const boxes = PIECES.map((_, i) => Rectangle({ width: 2.05, height: 1.15, color: YELLOW, fillOpacity: 0.2 }).moveTo([x(i), y]))
  s.play(...words.map((w, i) => w.animate.shift([x(i) - w.getCenter()[0] + (i === 3 ? 0.22 : 0), 0])), ...boxes.map((b) => FadeIn(b)), { runTime: 1 })
  s.play(FadeIn(blank([x(3) - 0.72, y - 0.18], 0.28)), { runTime: 0.3 })
  s.play(LaggedStart(...IDS.map((id, i) => FadeIn(Text(id, { fontSize: 42, color: YELLOW }).moveTo([x(i), y - 1.05]), { shift: DOWN })), { lagRatio: 0.3, runTime: 1.6 }))
  say('조각마다 정해진 ID가 있다', 0.8)
  const row = cells(26, { at: [0, 0.1], w: 0.44, h: 0.9, color: YELLOW, fill: 0.75 }), part = (from: number, to: number, color: string) => row.children.slice(from, to).map((c) => c.setColor(color))
  const system = part(0, 12, TEAL), user = row.children.slice(12, 23), start = part(23, 26, ORANGE), asked = user.slice(3, 9)
  s.play(...boxes.map((b, i) => ReplacementTransform(b.copy(), asked[i]!)), { runTime: 1.1 })
  say('채팅 형식의 토큰도 붙인다', 0.1)
  const rest = user.filter((c) => !asked.includes(c)).map((c) => c.setFill({ opacity: 0.35 }))
  s.play(LaggedStart(...system.map((c) => FadeIn(c)), { lagRatio: 0.1, runTime: 0.7 }), FadeIn(label('시스템 12', [-3.5, -0.9], TEAL)))
  s.play(LaggedStart(...rest.map((c) => FadeIn(c)), { lagRatio: 0.1, runTime: 0.6 }), FadeIn(label('사용자 11', [1.85, -0.9], YELLOW)))
  s.play(LaggedStart(...start.map((c) => FadeIn(c)), { lagRatio: 0.1, runTime: 0.5 }), FadeIn(label('답변 시작 3', [5.35, -0.9], ORANGE)))
  s.play(FadeIn(label('12 + 11 + 3 = 26', [0, -2.1], WHITE, 60)), { runTime: 0.5 })
  say('모델에는 26토큰이 들어간다', 1.8)
})

export const LLMSchedule = scene({ description: '스케줄러가 대기열에서 요청 A를 고르고, 입력 26토큰을 담을 16칸짜리 캐시 블록 두 개를 배정한다. 7번 블록에 16개, 2번 블록에 10개가 들어간다' }, (s) => {
  const say = subtitles(s), blocks = cacheBlocks([3.35, 0.45]), left = -4.75
  const queue = (['A', 'B', 'C'] as const).map((n, i) => card(`요청 ${n}`, { at: [left, 2.35 - i * 0.95], w: 3, h: 0.8, color: i ? GRAY : YELLOW, size: 42 }))
  s.add(frame('대기열', { at: [left, 1.75], w: 4, h: 3.95 }), ...queue, ...blocks.boxes, ...blocks.names, label('캐시 블록 (16칸씩)', [3.35, 3.15], GREEN, 42))
  const desk = frame('스케줄러', { at: [left, -1.55], w: 4, h: 2.3, color: WHITE })
  s.add(desk)
  say('스케줄러가 요청 A를 고른다', 0.1)
  s.play(queue[0]!.animate.moveTo([left, -1.6]), { runTime: 0.9 })
  s.play(FadeIn(label('26 = 16 + 10', [left, -2.35], YELLOW, 44)), { runTime: 0.4 })
  say('26토큰에는 블록 두 개가 필요하다', 0.6)
  for (const [k, n] of [[7, 16], [2, 10]] as const) {
    s.play(blocks.boxes[k]!.animate.setColor(YELLOW), blocks.names[k]!.animate.setColor(YELLOW), { runTime: 0.4 })
    s.play(LaggedStart(...blocks.slots(k, n, GREEN).children.map((c) => FadeIn(c)), { lagRatio: 0.2, runTime: 0.9 }))
  }
  say('7번과 2번 블록을 배정했다', 1)
  say('이제 GPU가 계산을 시작한다', 1.6)
})

// ── 3부. 첫 토큰과 다음 토큰을 만드는 계산 ──────────────────────

export const LLMEmbed = scene({ description: '토큰 ␣수도의 ID 134013으로 임베딩 표의 한 행을 읽고, 나머지 토큰의 벡터까지 모아 26행 3,584열의 입력 행렬을 만든다' }, (s) => {
  const say = subtitles(s), at = 18, matrix = Array.from({ length: 26 }, (_, r) => numbers(1, 8, 40 + r, { at: [5.05, 2.55 - r * 0.18], w: 0.38, h: 0.15, gap: 0.03, color: BLUE }))
  const rows = [134012, 134013, 134014].map((id, i) => ({ y: 1.35 - i, name: Text(String(id), { fontSize: 40, color: LIGHT_GRAY }).moveTo([-2.05, 1.35 - i]), cells: numbers(1, 8, i === 1 ? 40 + at : 90 + i, { at: [0.75, 1.35 - i], w: 0.38, h: 0.6, gap: 0.05, color: BLUE }) }))
  const hit = rows[1]!
  s.add(frame('임베딩 표', { at: [-0.25, 0.45], w: 5.9, h: 5.3, color: BLUE }), ...rows.flatMap((r) => [r.name, r.cells]), ...[2.1, -1.4].map((y) => label('⋮', [-0.45, y], GRAY)))
  s.play(FadeIn(card('수도', { at: [-5.35, 1.55], w: 2.6, h: 1.1, color: YELLOW, size: 50 })), FadeIn(blank([-6.2, 1.4])), { runTime: 0.4 })
  const id = Text('134013', { fontSize: 46, color: YELLOW }).moveTo([-5.35, 0.35])
  s.play(FadeIn(id, { shift: DOWN }), { runTime: 0.4 })
  say('토큰 ID로 표의 한 행을 찾는다', 0.1)
  s.play(GrowArrow(arrow([-4.3, 0.35], [-3.1, 0.35], YELLOW)), hit.name.animate.setColor(YELLOW), FadeIn(Rectangle({ width: 5.6, height: 0.85, color: YELLOW, strokeWidth: 5 }).moveTo([-0.25, hit.y])), { runTime: 0.7 })
  s.wait(0.4)
  s.play(...hit.cells.children.map((c, i) => ReplacementTransform(c.copy(), matrix[at]!.children[i]!)), { runTime: 1.2 })
  say('이 행이 토큰의 벡터다', 0.6)
  say('나머지 토큰도 벡터로 바꾼다', 0.1)
  s.play(LaggedStart(...matrix.filter((_, r) => r !== at).map((r) => FadeIn(r)), { lagRatio: 0.12, runTime: 1.8 }))
  s.play(FadeIn(label('26행 × 3,584열', [4.85, 3.25], WHITE, 40)), { runTime: 0.4 })
  say('26토큰이 26개의 벡터가 된다', 1.8)
})

export const LLMLayer = scene({ description: '한 레이어의 계산. 입력에 가중치를 곱해 Q, K, V를 만들고, 각 위치는 자신과 앞선 위치만 참고해 V를 섞는다. 이어서 MLP가 위치마다 표현을 바꾼다' }, (s) => {
  const say = subtitles(s), rows = 6, input = numbers(rows, 4, 11, { at: [-5.2, 0.45], w: 0.42, h: 0.42, color: WHITE })
  const kinds = [['Q', YELLOW, 2.6], ['K', GREEN, 0.45], ['V', TEAL, -1.7]] as const
  const makes = kinds.map(([name, color, y], i) => ({
    weight: numbers(4, 4, 20 + i, { at: [-0.9, y], w: 0.36, h: 0.36, color: BLUE }), result: numbers(rows, 4, 30 + i, { at: [3.1, y], w: 0.36, h: 0.25, color }),
    go: arrow([-3.9, 0.45 + (1 - i) * 0.5], [-1.9, y], GRAY), out: arrow([0.1, y], [2.1, y], GRAY), name: label(name, [4.4, y], color, 64), times: label('×', [-2.05, y], WHITE, 40),
  }))
  const first = VGroup(input, label('입력', [-5.2, 2.35], WHITE))
  s.play(FadeIn(first), { runTime: 0.6 })
  say('입력에 가중치를 곱해', 0.1)
  s.play(...makes.flatMap((m) => [GrowArrow(m.go), FadeIn(m.weight)]), { runTime: 0.8 })
  s.play(...makes.flatMap((m) => [GrowArrow(m.out), FadeIn(m.result, { shift: RIGHT }), FadeIn(m.name)]), { runTime: 0.9 })
  say('Q, K, V를 만든다', 0.7)
  const rope = [2.6, 0.45].map((y) => label('+ 위치', [5.75, y], ORANGE, 44))
  s.play(...rope.map((r) => FadeIn(r)), { runTime: 0.4 })
  say('Q와 K에는 위치 정보를 적용한다', 0.9)
  s.play(...[first, ...rope, ...makes.flatMap((m) => [m.weight, m.result, m.go, m.out, m.name])].map((x) => FadeOut(x)), { runTime: 0.5 })
  // 진하기는 설명용 예시다
  const share = [[1], [0.35, 0.8], [0.3, 0.7, 0.45], [0.55, 0.9, 0.3, 0.5], [0.3, 0.65, 0.3, 0.9, 0.35], [0.5, 0.8, 0.3, 0.95, 0.3, 0.4]], size = 0.74, wide = 0.98, cell = (r: number, c: number): Vec => [-4 + c * wide, 2.2 - r * size]
  const names = ['한', '국', '의', '수도', '는', '?'], web = VGroup(...names.flatMap((_, r) => names.map((_, c) => Rectangle({ width: wide - 0.08, height: size - 0.08, color: DARK_GRAY, strokeWidth: 3 }).moveTo(cell(r, c)))))
  const heads = names.flatMap((n, i) => [label(n, add(cell(0, i), [0, 0.75]), GREEN, 38), label(n, add(cell(i, 0), [-1.15, 0]), YELLOW, 38)])
  s.play(FadeIn(web), ...heads.map((h) => FadeIn(h)), { runTime: 0.5 })
  say('자신과 앞선 위치만 참고해', 0.1)
  const mixed = names.map((_, r) => numbers(1, 6, 60 + r, { at: [4.6, cell(r, 0)[1]], w: 0.42, h: 0.5, color: TEAL })), lit: VGroup[] = [], lines: Arrow[] = []
  share.forEach((ks, r) => {
    const on = VGroup(...ks.map((k, c) => Rectangle({ width: wide - 0.08, height: size - 0.08, color: YELLOW, fillOpacity: k, strokeWidth: 0 }).moveTo(cell(r, c)))), line = arrow([1.4, cell(r, 0)[1]], [3.05, cell(r, 0)[1]], GRAY)
    lit.push(on); lines.push(line)
    s.play(FadeIn(on), GrowArrow(line), FadeIn(mixed[r]!, { shift: RIGHT }), { runTime: 0.5 })
  })
  say('앞의 문맥을 반영한다', 0.9)
  s.play(...[web, ...heads, ...lit, ...lines].map((x) => FadeOut(x)), { runTime: 0.4 })
  s.play(...mixed.map((m) => m.animate.shift([-9.2, 0])), { runTime: 0.7 })
  const mlp = card('MLP', { at: [0, 0.35], w: 3, h: 4.4, color: BLUE, size: 64 })
  s.play(FadeIn(mlp), GrowArrow(arrow([-3.1, 0.35], [-1.6, 0.35])), { runTime: 0.5 })
  s.play(Indicate(mlp.children[0]!, { scaleFactor: 1.05 }), GrowArrow(arrow([1.6, 0.35], [3.1, 0.35])), ...names.map((_, r) => FadeIn(numbers(1, 6, 80 + r, { at: [4.6, cell(r, 0)[1]], w: 0.42, h: 0.5, color: ORANGE }), { shift: RIGHT })), { runTime: 0.9 })
  say('MLP가 위치마다 표현을 바꾼다', 1.8)
})

export const LLMPrefill = scene({ description: '입력 26개 위치가 한 레이어 안에서 한꺼번에 계산되고, 레이어를 지날 때마다 그 레이어의 K와 V가 캐시에 쌓인다. 28개 레이어를 모두 거치면 프리필이 끝난다' }, (s) => {
  const say = subtitles(s), ys = [-1.35, -0.35, 0.65, 2.5], names = ['1', '2', '3', '28'], lx = -2.9, rx = 4.2
  s.add(label('레이어', [lx, 3.45], BLUE), label('KV 캐시', [rx, 3.45], GREEN), label('⋮', [lx, 1.6], GRAY), label('⋮', [rx, 1.6], GRAY))
  s.add(...ys.flatMap((y, i) => [Rectangle({ width: 6.3, height: 0.75, color: BLUE, fillOpacity: 0.15 }).moveTo([lx, y]), label(names[i]!, [-6.55, y], BLUE, 42), Rectangle({ width: 5.2, height: 0.75, color: DARK_GRAY, strokeWidth: 3 }).moveTo([rx, y])]))
  const wave = cells(26, { at: [lx, -2.35], w: 0.17, h: 0.5, color: YELLOW, fill: 0.9 }).setZIndex(3)
  s.play(FadeIn(wave), { runTime: 0.5 })
  say('입력 26개를 한꺼번에 처리한다', 0.3)
  const pass = (i: number, runTime: number) => {
    const y = ys[i]!
    s.play(wave.animate.moveTo([lx, y]), { runTime })
    s.play(GrowArrow(arrow([0.35, y], [1.55, y], GREEN)), FadeIn(cells(26, { at: [rx, y + 0.16], w: 0.13, h: 0.26, color: GREEN, fill: 0.9 }), { shift: RIGHT }), FadeIn(cells(26, { at: [rx, y - 0.16], w: 0.13, h: 0.26, color: TEAL, fill: 0.9 }), { shift: RIGHT }), { runTime })
  }
  pass(0, 0.8)
  say('레이어마다 K와 V를 저장한다', 0.1)
  pass(1, 0.6)
  pass(2, 0.5)
  pass(3, 0.9)
  say('28개 레이어를 모두 지나면', 0.5)
  say('입력 26개의 캐시가 채워진다', 1.8)
})

export const LLMFirstToken = scene({ description: '마지막 위치의 벡터를 LM Head에 넣어 후보 점수를 구하고, 점수가 가장 높은 “서”(ID 26698)를 고른다. 캐시에는 입력 26개만 있고 “서”는 다음 계산의 입력이 된다' }, (s) => {
  const say = subtitles(s), y = 1.75
  s.play(FadeIn(numbers(6, 1, 7, { at: [-6.1, y], w: 0.6, h: 0.45, color: YELLOW })), FadeIn(label('마지막 위치', [-5.55, -0.15], YELLOW, 40)), { runTime: 0.6 })
  say('마지막 위치의 벡터로', 0.1)
  s.play(GrowArrow(arrow([-5.65, y], [-4.55, y])), FadeIn(card('LM Head', { at: [-3.05, y], w: 2.8, h: 1.5, color: BLUE, size: 46 })), { runTime: 0.7 })
  s.play(GrowArrow(arrow([-1.55, y], [-0.45, y])), { runTime: 0.4 })
  const bars = ([['서', 4.2], ['한', 2.9], ['대', 2.1], ['부', 0.9]] as const).map(([n, w], i) => {
    const by = 3.2 - i * 0.95, bar = (k: number) => Rectangle({ width: k, height: 0.6, color: ORANGE, fillOpacity: 0.55, strokeWidth: 0 }).moveTo([0.75 + k / 2, by])
    return { n, by, name: label(n, [0.1, by], WHITE, 48), now: bar(0.04), full: bar(w) }
  })
  s.play(...bars.map((b) => FadeIn(b.name)), FadeIn(label('예시 점수', [5.2, 0.35], GRAY, 40)), { runTime: 0.3 })
  s.add(...bars.map((b) => b.now))
  s.play(...bars.map((b) => Transform(b.now, b.full)), { runTime: 1 })
  say('다음 토큰 후보의 점수를 구한다', 0.8)
  const best = bars[0]!
  s.play(FadeIn(Rectangle({ width: 5.4, height: 0.85, color: YELLOW, strokeWidth: 5 }).moveTo([2.45, best.by])), best.now.animate.setFill({ opacity: 1 }), ...bars.slice(1).flatMap((b) => [b.now.animate.setFill({ opacity: 0.3 })]), { runTime: 0.5 })
  s.play(FadeIn(label('26698', [6.05, best.by], YELLOW, 40)), { runTime: 0.3 })
  say('점수가 가장 높은 ‘서’를 고른다', 0.8)
  const strip = cells(26, { at: [-2.55, -1.85], w: 0.27, h: 0.7, gap: 0.05, color: GREEN, fill: 0.8 })
  s.play(FadeIn(strip), FadeIn(label('KV 캐시 26개', [-2.55, -1.05], GREEN, 42)), { runTime: 0.6 })
  const next = card('서', { at: [0.1, best.by], w: 0.9, h: 0.85, color: ORANGE, fill: 0.5, size: 48 }).setZIndex(4)
  s.play(FadeIn(next), { runTime: 0.2 })
  s.play(next.animate.moveTo([4.3, -1.85]), FadeIn(label('다음 입력', [4.3, -1.05], ORANGE, 42)), { runTime: 1 })
  say('‘서’는 아직 캐시에 없다', 1.8)
})

export const LLMDecode = scene({ description: '직전에 고른 토큰을 입력하고 캐시를 읽어 다음 토큰을 고른다. 한 번 돌 때마다 캐시가 26칸에서 한 칸씩 늘고, 답변은 서, 서울, 서울입니다, 서울입니다.로 길어지다가 종료 토큰에서 멈춘다' }, (s) => {
  const say = subtitles(s), y = 1.15, inAt: Vec = [-5.2, y], outAt: Vec = [5.2, y]
  const strip = cells(30, { at: [0, -2.05], w: 0.38, h: 0.7, color: GREEN, fill: 0.75 }), slots = cells(30, { at: [0, -2.05], w: 0.38, h: 0.7, color: DARK_GRAY, fill: 0, stroke: 3 })
  const gpu = card('28개 레이어', { at: [0, y], w: 4.4, h: 1.7, color: BLUE, size: 48 }).setZIndex(2)
  const token = (t: string, at: Vec) => card(t, { at, w: 2.3, h: 1.1, color: ORANGE, fill: 0.35, size: 50 }).setZIndex(3)
  const count = (n: number) => label(`${n}칸`, [-3.55, -1.25], GREEN, 46), answer = (t: string) => leftText(t, [-3.3, 3.2], { size: 54 })
  s.add(slots, VGroup(...strip.children.slice(0, 26)), gpu, arrow([-4, y], [-2.2, y]), arrow([2.2, y], [4, y]), leftText('KV 캐시', [-6.55, -1.25], { size: 44, color: GREEN }), label('입력', [-5.2, 2.15], LIGHT_GRAY, 40), label('선택', [5.2, 2.15], LIGHT_GRAY, 40), leftText('답변', [-5.1, 3.2], { size: 46, color: ORANGE }), Rectangle({ width: 7.4, height: 0.95, color: ORANGE, strokeWidth: 3 }).moveTo([0, 3.2]))
  let out = token('서', outAt), shown = answer('서'), total = count(26)
  s.add(out, shown, total)
  say('프리필에서 ‘서’를 골랐다', 0.6)
  const steps = [['울', '서울'], ['입니다', '서울입니다'], ['.', '서울입니다.'], ['종료', '서울입니다.']] as const
  steps.forEach(([next, text], i) => {
    if (i === 0) say('‘서’를 입력으로 넣고', 0)
    if (i === 1) say('같은 과정을 반복한다', 0)
    const read = arrow([-0.9, -1.65], [-0.9, 0.3], GREEN), slot = strip.children[26 + i]!, write = arrow([1.2, 0.3], add(slot.getCenter(), [0, 0.35]), GREEN)
    const back = out.copy().moveTo(inAt), quick = i === 0 ? 1 : 0.75
    s.play(ReplacementTransform(out, back, { pathArc: -1.05 }), { runTime: quick })
    s.play(back.animate.moveTo([-1.4, y]).setOpacity(0), GrowArrow(read), gpu.children[0]!.animate.setFill({ opacity: 0.6 }), { runTime: quick * 0.7 })
    s.remove(back)
    if (i === 0) say('캐시를 읽어 다음 토큰을 고른다', 0)
    const more = count(27 + i)
    out = token(next, outAt)
    s.play(FadeOut(read), GrowArrow(write), FadeIn(slot), FadeOut(total), gpu.children[0]!.animate.setFill({ opacity: 0.22 }), FadeIn(out, { shift: RIGHT }), { runTime: quick * 0.6 })
    s.remove(shown)
    shown = answer(text); total = more
    s.add(shown)
    s.play(FadeIn(total), { runTime: 0.2 })
    s.wait(0.3)
    s.play(FadeOut(write), { runTime: 0.2 })
  })
  s.play(Indicate(out, { color: RED }), { runTime: 0.7 })
  say('종료 토큰이 나오면 멈춘다', 1.8)
})

export const LLMStream = scene({ description: 'GPU가 토큰을 만드는 동안 API 서버는 토큰을 글자로 되돌려 “서울”과 “입니다.” 두 조각으로 보내고, 생성이 끝나면 종료 사유 stop을 보낸다' }, (s) => {
  const say = subtitles(s), gx = -5.3, sx = -0.7, cx = 4.75, ty = (i: number) => 1.95 - i * 0.92
  s.add(frame('GPU', { at: [gx, 0.45], w: 3, h: 5.9, color: BLUE }), frame('API 서버', { at: [sx, 0.45], w: 4.2, h: 5.9 }), chat([cx, 0.45], 4.4, 5.9))
  const tokens = ['서', '울', '입니다', '.', '종료'].map((t, i) => card(t, { at: [gx, ty(i)], w: 2.3, h: 0.78, color: i === 4 ? RED : ORANGE, size: 42 }))
  const born = (i: number) => FadeIn(tokens[i]!, { shift: RIGHT })
  const bubble = Rectangle({ width: 3.8, height: 1.05, color: ORANGE, fillOpacity: 0.2, strokeWidth: 3 }).moveTo([cx, 1.6]), said = (t: string) => leftText(t, [cx - 1.65, 1.6], { size: 48 })
  const join = (i: number, text: string, y: number) => {
    const pair = [tokens[i]!.copy(), tokens[i + 1]!.copy()], piece = card(text, { at: [sx, y], w: 2.8, h: 1, color: YELLOW, size: 48 }).setZIndex(4)
    s.play(pair[0]!.animate.moveTo([sx, y + 0.42]), pair[1]!.animate.moveTo([sx, y - 0.42]), { runTime: 0.7 })
    s.play(FadeOut(...pair), FadeIn(piece), { runTime: 0.4 })
    return piece
  }
  s.play(born(0), { runTime: 0.4 }); s.play(born(1), { runTime: 0.4 })
  say('토큰을 글자로 되돌린다', 0)
  const one = join(0, '서울', 1.6)
  say('조각을 보내는 동안', 0)
  s.play(one.animate.moveTo([cx, 1.6]), born(2), { runTime: 1.1 })
  const early = said('서울')
  s.play(FadeOut(one), FadeIn(bubble), FadeIn(early), born(3), { runTime: 0.5 })
  say('GPU는 다음 토큰을 계산한다', 0.3)
  const two = join(2, '입니다.', 0)
  s.play(two.animate.moveTo([cx, 0.2]), born(4), { runTime: 1.1 })
  s.remove(early)
  s.add(said('서울입니다.'))
  s.play(FadeOut(two, { shift: UP }), { runTime: 0.4 })
  s.wait(0.4)
  const end = card('종료 사유\nstop', { at: [sx, -1.4], w: 3, h: 1.4, color: RED, size: 42 }).setZIndex(4)
  s.play(FadeIn(end, { shift: RIGHT }), { runTime: 0.5 })
  s.play(end.animate.moveTo([cx, -1.4]), { runTime: 0.9 })
  say('끝나면 종료 사유를 보낸다', 1.8)
})

// ── 4부. 여러 사용자가 같은 GPU를 쓸 때 ─────────────────────────

export const LLMCacheSize = scene({ description: 'KV 캐시 용량을 같은 눈금으로 비교한 막대. 26토큰은 1.42 MiB라 선처럼 가늘고, 4,096토큰은 224 MiB, 4,096토큰 요청 8개는 1.75 GiB다' }, (s) => {
  const say = subtitles(s), left = -6.6, ys = [2.1, 0.15, -1.8], unit = 13.2 / 1792, part = 224 * unit
  const bar = (mib: number, y: number, from = 0) => Rectangle({ width: mib * unit, height: 0.8, color: GREEN, fillOpacity: 0.6, strokeWidth: 3 }).moveTo([left + (from + mib / 2) * unit, y])
  const title = (text: string, size: string, i: number) => { const v = Text(size, { fontSize: 48, color: GREEN, weight: 700 }); return [FadeIn(leftText(text, [left, ys[i]! + 0.85], { size: 44 })), FadeIn(v.moveTo([6.6 - v.getWidth() / 2, ys[i]! + 0.85]))] }
  say('토큰 하나에 56 KiB가 든다', 0.5)
  const tiny = bar(56 * 26 / 1024, ys[0]!)
  s.play(...title('요청 1개, 26토큰', '1.42 MiB', 0), FadeIn(tiny), { runTime: 0.6 })
  say('26토큰은 선처럼 가늘다', 0.9)
  const long = bar(56 * 26 / 1024, ys[1]!)
  s.play(...title('요청 1개, 4,096토큰', '224 MiB', 1), FadeIn(long), { runTime: 0.5 })
  s.play(Transform(long, bar(224, ys[1]!)), { runTime: 1.6 })
  say('문맥이 길어지면 캐시도 커진다', 0.8)
  const all = Array.from({ length: 8 }, (_, k) => bar(224, ys[2]!, k * 224))
  s.play(...title('요청 8개, 4,096토큰', '1.75 GiB', 2), ReplacementTransform(long.copy(), all[0]!), { runTime: 0.8 })
  s.play(LaggedStart(...all.slice(1).map((b) => FadeIn(b, { shift: [part * 0.4, 0] })), { lagRatio: 0.5, runTime: 2 }))
  say('동시 요청 수만큼 또 늘어난다', 1.8)
})

export const LLMPaged = scene({ description: '요청 A의 논리 블록 0과 1이 블록 표를 거쳐 물리 블록 7번과 2번에 연결된다. 7번에 16칸, 2번에 14칸을 채우고, 요청이 끝나면 두 블록을 반환한다' }, (s) => {
  const say = subtitles(s), blocks = cacheBlocks([3.4, 0.45]), lx = -6.05, tx = -2.7, ys = [1.55, -0.75], map = [[7, 16], [2, 14]] as const
  s.add(...blocks.boxes, ...blocks.names, label('GPU 메모리', [3.4, 3.2], LIGHT_GRAY, 42))
  const logic = map.map(([, n], i) => ({ box: Rectangle({ width: 1.55, height: 2, color: YELLOW }).moveTo([lx, ys[i]!]), name: Text(String(i), { fontSize: 40, color: YELLOW }).moveTo([lx, ys[i]! + 0.68]), cells: VGroup(...cells(16, { at: [lx, ys[i]! - 0.27], w: 0.29, h: 0.26, perRow: 4, color: YELLOW, fill: 0.85 }).children.slice(0, n)) }))
  const head = label('요청 A', [lx + 0.05, 3.2], YELLOW, 42)
  s.play(FadeIn(head), ...logic.flatMap((l) => [FadeIn(l.box), FadeIn(l.name)]), { runTime: 0.5 })
  s.play(LaggedStart(...logic.flatMap((l) => l.cells.children).map((c) => FadeIn(c)), { lagRatio: 0.15, runTime: 1.2 }))
  say('요청 A의 캐시는 30칸이다', 0.4)
  const heading = label('블록 표', [tx, 3.2], WHITE, 42), rows = map.map(([k], i) => card(`${i} → ${k}`, { at: [tx, ys[i]!], w: 2.4, h: 1.1, size: 52 })), links = ys.map((y) => arrow([lx + 0.8, y], [tx - 1.2, y], YELLOW))
  s.play(FadeIn(heading), ...rows.map((r) => FadeIn(r)), ...links.map((l) => GrowArrow(l)), { runTime: 0.7 })
  say('블록 표가 실제 자리를 가리킨다', 0.2)
  const used: VGroup[] = []
  map.forEach(([k, n], i) => {
    const slots = blocks.slots(k, n, GREEN)
    used.push(slots)
    s.play(Indicate(rows[i]!, { scaleFactor: 1.1 }), blocks.boxes[k]!.animate.setColor(YELLOW), blocks.names[k]!.animate.setColor(YELLOW), { runTime: 0.5 })
    s.play(...logic[i]!.cells.children.map((c, j) => ReplacementTransform(c.copy(), slots.children[j]!)), { runTime: 1 })
  })
  say('자리는 떨어져도 순서대로 읽는다', 1)
  s.play(...[head, heading, ...rows, ...links, ...logic.flatMap((l) => [l.box, l.name, l.cells])].map((x) => FadeOut(x)), { runTime: 0.6 })
  say('요청 A가 끝나면', 0.2)
  s.play(...used.map((u) => FadeOut(u)), ...map.flatMap(([k]) => [blocks.boxes[k]!.animate.setColor(GREEN), blocks.names[k]!.animate.setColor(GREEN)]), { runTime: 0.7 })
  s.play(FadeIn(card('반환된 블록\n7번, 2번', { at: [-3.6, 0.45], w: 4.4, h: 2, color: GREEN, size: 50 })), { runTime: 0.4 })
  say('두 블록을 다시 쓸 수 있다', 1.8)
})

export const LLMBatching = scene({ description: '계산 단계마다 배치를 새로 짠다. 1~3단계는 A와 B의 디코드를 함께 처리하고, A가 끝난 4단계에는 B의 디코드와 C의 프리필을 함께 처리한다' }, (s) => {
  const say = subtitles(s), x = (k: number) => -4.35 + k * 1.75, ys = [1.75, 0.3, -1.15], colors = [YELLOW, PINK, TEAL]
  s.add(leftText('단계', [-6.75, 3.15], { color: LIGHT_GRAY, size: 40 }), ...Array.from({ length: 7 }, (_, k) => label(String(k + 1), [x(k), 3.15], LIGHT_GRAY, 44)), ...['A', 'B', 'C'].map((n, i) => label(n, [-6.2, ys[i]!], colors[i], 64)))
  const box = (i: number, k: number, text: string, fill: number) => FadeIn(card(text, { at: [x(k), ys[i]!], w: 1.6, h: 1.15, color: colors[i]!, fill, size: 40 })), wait = (i: number, k: number, text: string) => FadeIn(label(text, [x(k), ys[i]!], GRAY, 40))
  const now = Rectangle({ width: 1.75, height: 5.75, color: WHITE, strokeWidth: 6 }).moveTo([x(0), 0.8]).setZIndex(5)
  s.play(FadeIn(now), { runTime: 0.3 })
  const run = (k: number) => {
    if (k) s.play(now.animate.moveTo([x(k), 0.8]), { runTime: 0.35 })
    const a = k < 3 ? box(0, k, '디코드', 0.25) : k === 3 ? wait(0, k, '끝') : undefined
    const c = k < 3 ? wait(2, k, '대기') : k === 3 ? box(2, k, '프리필', 0.75) : box(2, k, '디코드', 0.25)
    s.play(...(a ? [a] : []), box(1, k, '디코드', 0.25), c, { runTime: 0.45 })
  }
  run(0)
  say('A와 B를 한 배치로 처리한다', 0.2)
  run(1); run(2)
  say('A가 끝나 자리가 나면', 0.2)
  run(3)
  say('B를 이어 가며 C를 시작한다', 0.6)
  run(4); run(5); run(6)
  say('가중치는 함께, 캐시는 각자 쓴다', 1.8)
})

export const LLMLatency = scene({ description: '두 시간표를 비교한다. 위는 첫 토큰까지의 시간인 TTFT가 길고, 아래는 첫 토큰은 빠르지만 토큰 사이의 시간인 ITL이 길다' }, (s) => {
  const say = subtitles(s), x0 = -6.5, x1 = 6.5, ys = [2.05, -0.95], times = [[1.6, 2.5, 3.4, 4.3, 5.2], [-4.9, -2.6, -0.3, 2, 4.3]] as const
  const names = ['첫 토큰이 늦는 경우', '토큰 사이가 벌어지는 경우']
  s.add(...ys.flatMap((y, i) => [leftText(names[i]!, [x0, y + 1.05], { size: 44, color: i ? PINK : ORANGE }), Line({ start: [x0, y], end: [x1, y], color: GRAY, strokeWidth: 5 }), Line({ start: [x0, y - 0.3], end: [x0, y + 0.3], color: WHITE, strokeWidth: 8 })]))
  const hands = ys.map((y) => Line({ start: [x0, y - 0.45], end: [x0, y + 0.45], color: YELLOW, strokeWidth: 6 }).setZIndex(5))
  s.add(...hands)
  say('두 답변을 나란히 받아 본다', 0)
  const events = times.flatMap((ts, i) => ts.map((x) => ({ x, i }))).sort((a, b) => a.x - b.x)
  let from = x0, waiting: ReturnType<typeof FadeIn>[] = []
  for (const { x, i } of [...events, { x: x1, i: -1 }]) {
    s.play(...hands.map((h) => h.animate({ rateFunc: linear, runTime: (x - from) * 0.45 }).shift([x - from, 0])), ...waiting)
    waiting = i < 0 ? [] : [FadeIn(Circle({ radius: 0.27, color: i ? PINK : ORANGE, fillOpacity: 1, strokeWidth: 0 }).moveTo([x, ys[i]!]).setZIndex(3), { runTime: 0.15, scale: 0.4 })]
    from = x
  }
  s.play(...hands.map((h) => FadeOut(h)), { runTime: 0.2 })
  const span = (a: number, b: number, y: number, text: string, color: string) => { const t = y - 0.62; return VGroup(Line({ start: [a, t], end: [b, t], color, strokeWidth: 6 }), ...[a, b].map((x) => Line({ start: [x, t - 0.16], end: [x, t + 0.16], color, strokeWidth: 6 })), ...(text ? [label(text, [(a + b) / 2, t - 0.45], color, 42)] : [])) }
  s.play(FadeIn(span(x0, 1.6, ys[0]!, 'TTFT', ORANGE)), { runTime: 0.5 })
  say('위는 대기와 프리필을 살핀다', 1.1)
  s.play(...times[1].slice(1).map((b, k) => FadeIn(span(times[1][k]! + 0.1, b - 0.1, ys[1]!, 'ITL', PINK))), { runTime: 0.5 })
  say('아래는 디코드와 동시 요청을 살핀다', 1.8)
})

export const LLMPrefix = scene({ description: '두 질문의 토큰을 앞에서부터 비교한다. 15번째까지 같고 16번째가 “한”에서 “프”로 달라진다. 16칸짜리 첫 블록이 서로 달라 캐시를 재사용할 수 없다' }, (s) => {
  const say = subtitles(s), w = 0.72, x = (k: number) => -6.18 + k * 0.765, ys = [2.15, 0.25], tails = [['한', '국'], ['프', '랑']]
  s.add(...['한국의 수도는?', '프랑스의 수도는?'].map((q, i) => leftText(q, [-6.55, ys[i]! + 0.9], { size: 44, color: i ? PINK : YELLOW })))
  const rows = ys.map((y, i) => Array.from({ length: 17 }, (_, k) => k < 15 ? VGroup(Rectangle({ width: w - 0.04, height: 0.9, color: GRAY, fillOpacity: 0.2, strokeWidth: 3 }).moveTo([x(k), y])) : card(tails[i]![k - 15]!, { at: [x(k), y], w: w - 0.04, h: 0.9, color: GRAY, size: 42 })))
  s.play(...rows.flat().map((c) => FadeIn(c)), { runTime: 0.6 })
  say('두 입력을 앞에서부터 비교한다', 0.1)
  s.play(LaggedStart(...Array.from({ length: 15 }, (_, k) => rows.map((r) => r[k]!.children[0]!.animate.setColor(TEAL).setFill({ opacity: 0.65 }))).flat(), { lagRatio: 0.25, runTime: 2 }))
  say('15번째 토큰까지는 같다', 0.8)
  s.play(...rows.map((r) => r[15]!.children[0]!.animate.setColor(RED).setFill({ opacity: 0.6 })), { runTime: 0.4 })
  s.play(FadeIn(label('16번째', [x(15), 3.05], RED, 42)), { runTime: 0.3 })
  say('16번째에서 처음 달라진다', 0.9)
  const block = Rectangle({ width: 16 * 0.765 + 0.1, height: 3, color: WHITE, strokeWidth: 6 }).moveTo([x(7.5), 1.2]).setZIndex(4), note = label('첫 블록 16칸', [x(7.5), -0.9], WHITE, 46)
  s.play(FadeIn(block), FadeIn(note), { runTime: 0.5 })
  s.wait(0.6)
  s.play(Cancel(note, { color: RED, strokeWidth: 8 }), { runTime: 0.5 })
  say('첫 블록이 달라 캐시는 못 쓴다', 1)
  s.play(FadeIn(card('가중치는 그대로 쓴다', { at: [x(7.5), -2.05], w: 6.4, h: 0.95, color: BLUE, size: 42 })), { runTime: 0.4 })
  say('올려 둔 가중치는 다시 쓴다', 1.8)
})
