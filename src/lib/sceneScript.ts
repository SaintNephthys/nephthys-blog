/** 스크립트가 내보내는 장면 — `export const 이름 = scene(`. 서버(scripts/scene-editor.mjs)의 EXPORT_RE와 같은 규칙 */
export function scenesIn(code: string): { name: string; line: number }[] {
  return [...code.matchAll(/^export\s+const\s+([\w$]+)(?:\s*:[^=\n]+)?\s*=\s*scene\s*\(/gm)].map((m) => ({
    name: m[1],
    line: code.slice(0, m.index).split('\n').length,
  }))
}
