/**
 * 에디터 산출 HTML → 게시물 파일에 저장할 원본 형태로 정리한다.
 * TipTap의 getHTML()은 한 줄 문자열이라 사람이 읽고 diff하기 어렵다 —
 * 최상위 블록마다 줄을 바꿔 Jekyll 블로그의 HTML 게시물처럼 읽히게 한다(의미 불변).
 */
export function formatPostHtml(html: string): string {
  const tpl = document.createElement('template')
  tpl.innerHTML = html
  // 표의 편집기 전용 레이아웃 흔적(colgroup·min-width)은 게시물 원본에 남기지 않는다
  tpl.content.querySelectorAll('table > colgroup').forEach((el) => el.remove())
  tpl.content.querySelectorAll('table[style]').forEach((el) => el.removeAttribute('style'))
  // 입력란을 연 채 저장한 빈 수식은 남기지 않는다
  tpl.content.querySelectorAll('[data-math]').forEach((el) => {
    if (!el.textContent?.trim()) el.remove()
  })
  const blocks: string[] = []
  for (const node of Array.from(tpl.content.childNodes)) {
    if (node.nodeType === Node.ELEMENT_NODE) blocks.push((node as Element).outerHTML)
    else if (node.textContent?.trim()) blocks.push(node.textContent)
  }
  // 문서 끝의 빈 문단(에디터가 커서 자리로 남기는 꼬리)은 저장하지 않는다
  while (blocks.length > 0 && blocks[blocks.length - 1] === '<p></p>') blocks.pop()
  return blocks.join('\n')
}
