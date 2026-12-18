import type { ReactNode } from 'react'
import Panel from '../widgets/Panel'

/**
 * 에디터 "문법 가이드" 탭의 자료구조 시각화 표 — dsviz DSL(src/lib/dsviz/parse.ts) 레퍼런스.
 * ⚠ 문법과 별도 소유 — 연산·지시문을 추가하면 DsVizComposer 팔레트와 함께 갱신할 것.
 */

const c = (s: string) => <code>{s}</code>

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <table className="graph-guide__table">
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((cells, i) => (
          <tr key={i}>
            {cells.map((cell, j) => (
              <td key={j}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function DsVizGuide() {
  return (
    <div className="graph-guide">
      <Panel title="자료구조 시각화 — 연산 목록을 쓰면 코드와 단계별 애니메이션이 만들어진다">
        <Table
          head={['문장', '형태', '예', '비고']}
          rows={[
            ['선언(필수, 1회)', c('array|stack|queue 이름 = [값, …] capacity 용량'), c('array arr = [3, 1, 4] capacity 8'), '용량 1~12, 값은 -999~999 정수. capacity 생략 시 max(초기값 수 + 3, 6). 초기값 생략 = 빈 구조'],
            ['코드 언어', c('lang cpp|python'), c('lang python'), '기본 cpp — 생성되는 코드만 바뀌고 동작은 같다'],
            ['제목', c('title 텍스트'), c('title 배열의 삽입'), '블록 머리말 (생략 시 "배열 arr — 코드와 동작")'],
            ['주석', c('# …'), c('# 앞쪽 삽입'), '# 이후 무시'],
          ]}
        />
      </Panel>
      <Panel title="연산 — 줄 하나에 하나, 적은 순서대로 실행">
        <Table
          head={['구조', '연산', '예', '보여 주는 것']}
          rows={[
            ['배열', c('get 인덱스'), c('get 0'), '해당 칸이 빛나고 값을 출력 (O(1)). 유효 범위(0~n-1) 밖이면 오류'],
            ['배열', c('set 인덱스 값'), c('set 2 9'), '칸의 값 교체'],
            ['배열', c('insert 인덱스 값'), c('insert 1 7'), '뒤에서부터 한 칸씩 밀기 → 빈 자리에 쓰기 → n++ (O(n)). 가득 찼거나 범위 밖이면 가드에서 false'],
            ['배열', c('delete 인덱스'), c('delete 3'), '뒤 원소를 앞으로 당기기 → n-- (O(n)). 코드에서는 C++ 예약어를 피해 remove()'],
            ['배열', c('append 값'), c('append 6'), '맨 뒤 빈 칸에 쓰기 (O(1))'],
            ['배열', c('search 값'), c('search 4'), '앞에서부터 비교하는 선형 탐색, 인덱스(없으면 -1) 출력'],
            ['스택', c('push 값 · pop · peek'), c('push 3'), '세로로 쌓이는 칸 + top 포인터. pop·peek는 결과를 출력'],
            ['원형 큐', c('enqueue 값 · dequeue · peek'), c('enqueue 3'), 'front·rear 포인터와 (i + 1) % CAP 순환'],
          ]}
        />
        <p className="graph-guide__note">
          별칭: {c('remove')} = delete, {c('access')} = get, {c('update')} = set, {c('find')} = search · {c('set 2 = 9')}처럼 등호를 써도 된다.
          재생: ▶ 자동 재생 · ◀/▶︎| 한 단계씩 · 블록에 포커스가 있으면 ←/→/Space 키.
        </p>
      </Panel>
    </div>
  )
}

export default DsVizGuide
