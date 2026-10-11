# CITYRUIN — 스타일 명세

> 원본: `source/nier.css`(`:root` 값 + 전 컴포넌트 기본 규칙). CITYRUIN은 오버라이드가 없는 "기본
> 상태"이므로 nier.css의 모든 규칙이 곧 CITYRUIN의 정의다. 이 문서는 그 규칙을 마크업과 무관한
> 디자인 언어로 다시 정리한 것이다. 클래스명은 원 구현 참조용으로만 병기한다.

## 1. 컨셉·무드

- **NieR:Automata의 시스템 UI.** 오래된 종이 같은 세피아 캔버스 위에 잉크색 다크 바, 반전(검은 면 +
  밝은 글자)으로 상태를 표시하는 HUD 문법. "폐허가 된 도시(City Ruins)"의 바랜 색.
- 레퍼런스 `reference-files/nier_theme.jpeg`: 베이지 바탕(#e2d6bc 계열) 위에 아주 촘촘한 모눈 격자,
  좌우 가장자리가 어두워지는 비네트, 좌상단·우하단 모서리에 걸친 **이중 원호**와 그것을 가로지르는
  **45° 평행선 다발**, 우하단의 흰 4각 별(이 별은 구현하지 않음). 전부 가는 선으로만 이루어진다.
- 형태 원칙: **직각**(radius 0), **하드 오프셋 그림자**(블러 0), **마름모(45° 회전 정사각형) 불릿**,
  **반전 호버**(배경 ↔ 글자 스왑, 0.1s), 넓은 자간의 대문자 라벨, 모노스페이스 시스템 텍스트.
- 장식은 "선"으로만 — 면 그라데이션·글로우·블러 없음(유일한 예외: 비네트와 BookCover 표지 음영).

## 2. 색 토큰

### 2.1 시맨틱 슬롯 (`:root`)

| 토큰 | 값 | RGB | 역할 |
|---|---|---|---|
| `--nier-bg` | `#e2d6bc` | 226,214,188 | 페이지 캔버스(레퍼런스 실측), 에디터 프리뷰·도형 캔버스·모바일 메뉴 패널 바탕 |
| `--nier-bg-dim` | `#d5c9ac` | 213,201,172 | 스크롤바 트랙, 인라인 코드 바탕 |
| `--nier-panel` | `#f2ecda` | 242,236,218 | 카드·패널·코드블럭·표·버튼 기본 면 |
| `--nier-panel-dim` | `#ece5cf` | 236,229,207 | 카드 호버, 표 짝수 행, 보조 표면(가이드 th·입력칸) |
| `--nier-dark` | `#4c4a43` | 76,74,67 | **반전 면**: 상단바, 활성/호버 버튼, th, 패널 타이틀바, 불릿, 1차 보더 |
| `--nier-dark-soft` | `#5d5a51` | 93,90,81 | primary 버튼·카테고리 칩의 호버 면, 진열대 판재 |
| `--nier-text` | `#454138` | 69,65,56 | 본문 글자. **모든 하드코딩 rgba 그림자의 원색** |
| `--nier-text-dim` | `#7a7666` | 122,118,102 | 메타·부제·라벨·목록 마커·눈금 |
| `--nier-text-inv` | `#ede6d2` | 237,230,210 | 반전 면 위 글자, 상단바 아이콘/보더 |
| `--nier-line` | `#a99f82` | 169,159,130 | 주 보더·구분선·밑줄 색·배경 원호 선 |
| `--nier-line-soft` | `#c6bb9b` | 198,187,155 | 배경 격자, 약한 구분선, 인라인 코드 보더 |
| `--nier-accent` | `#b7ad8f` | 183,173,143 | 모래색 보조 — 카테고리 관리 행 바, 리만합·적분 음영 |
| `--nier-alert` | `#b05a4a` | 176,90,74 | 녹슨 적갈 — 위험 버튼, 초안 배지, COPY 호버, 그래프 c1·보조선, 에러 |

### 2.2 대비 (WCAG, 실측)

| 조합 | 비율 | 비고 |
|---|---|---|
| text / bg | 7.06 | AAA |
| text / panel | 8.61 | AAA |
| text-inv / dark | 7.12 | 반전 면 |
| text-inv / dark-soft | 5.53 | 호버 면 |
| text-dim / panel | 3.86 | **AA 미달** — 메타·라벨(작은 대문자 모노) 용도로만 |
| text-dim / bg | 3.16 | 동일 |
| alert / panel | 4.04 | 경고 글자 — 큰 글자/보조 용도 |
| text-inv / alert | 3.82 | 초안 배지·에러 타이틀 |

### 2.3 알파 파생색 (하드코딩, 토큰 밖)

| 값 | 쓰임 |
|---|---|
| `rgba(74,68,54,.22)` | 좌우 비네트 가장자리 |
| `rgba(69,65,56,.25)` | 표준 하드 그림자(=`--nier-shadow-*`의 원색), `.btn`·`.theme-control`·`.font-control`·`.panel`·표·`.fngraph` |
| `rgba(69,65,56,.3)` | 이미지·코드블럭·그래프 다이얼로그 그림자 |
| `rgba(69,65,56,.15)` / `.2` | `.post-view` 그림자 / KaTeX 블록 그림자 |
| `rgba(40,38,32,.5)` | 배포 다이얼로그 `6px 6px 0` 그림자 |
| `rgba(69,65,56,.35)` | 스크림, 그래프/도형 모달 백드롭 |
| `rgba(69,65,56,.55)` | 다이얼로그 오버레이 |
| `rgba(242,236,218,.9)` | 필터바 반투명 패널 |
| `rgba(242,236,218,.78)` | 게시물 본문 패널(격자·비네트 위 가독성 확보) |
| `rgba(237,230,210,.12)` / `.55` | 상단 검색 인풋 바탕 / placeholder |
| `rgba(76,74,67,.5)` | 검색 인풋 포커스 시 placeholder |
| `rgba(69,65,56,.09)` / `.06` | 에디터 인라인 코드 / raw 블록 바탕 |
| `#4c6b3c` | 배포 다이얼로그 "공개" 항목 녹색 |

## 3. 타이포그래피

### 3.1 패밀리

| 슬롯 | 값 | 비고 |
|---|---|---|
| `--font-sans` | `'Noto Sans KR', 'Apple SD Gothic Neo', sans-serif` | 본문·제목. Google Fonts 400/500/700 |
| `--font-mono` | `'Chivo Mono', 'Courier New', monospace` | 시스템 텍스트 전반. Google Fonts 400/600/400 italic |

**plain zero 요건 (필수):** CITYRUIN 모노는 숫자 0 안에 점·사선이 없어야 한다. 2026-08-04 Google Fonts
모노 16종을 실렌더해 0 글리프를 실측 — 민무늬는 Roboto Mono·Chivo Mono뿐(IBM Plex/JetBrains/Fira/
Source Code Pro/Cousine/Overpass/Spline = 점, Noto Sans Mono/Oxygen/Inconsolata/DM/Red Hat/Fragment/
PT = 사선). Chivo Mono(SIL OFL) 채택, 폴백도 웹폰트 로드 전 슬래시 0이 보이지 않도록 Menlo 대신
Courier New(민무늬 0). 대체 폰트를 고를 때도 이 실측을 반복할 것.

### 3.2 크기 체계 (전부 rem, 루트 18px)

| 용도 | 크기 | 굵기 | 자간 |
|---|---|---|---|
| body | 1rem, line-height 1.7 | 400 | — |
| 로고 | 1rem (≤768px 0.875rem, ≤420px 0.75rem) | 700 | 0.35em (0.18em / 0.08em) |
| 홈/목록 히어로 제목 | 1.75rem | 700 | 0.3em + `text-indent: .3em`(자간 우측 쏠림 보정) |
| 에디터 페이지 제목 | 1.4375rem | 700 | 0.25em |
| 게시물 제목 | 1.6875rem | 700 | 0.05em |
| 본문(.markdown) | 1.03125rem | | |
| H1 / H2 / H3 | 1.5625 / 1.3125 / 1.125rem | 700(기본) | 0.06em, lh 1.4, margin `2em 0 .7em` |
| 카드 제목 | 1.125rem | 700 | 0.05em |
| 카드 요약 | 0.90625rem | | 3줄 말줄임 |
| 내비 항목 | 0.8125rem | 500 | 0.16em |
| 버튼 `.btn` | 0.8125rem mono | | 0.2em |
| 패널 타이틀 | 0.8125rem mono | 500 | 0.25em |
| 섹션 헤더(LATEST POSTS 등) | 0.75rem mono | 500 | 0.3em |
| 목차 제목 | 0.75rem mono | | 0.3em |
| 태그 칩 / 필터 알약 | 0.75rem mono | | 0.1em |
| 메타(날짜 등) | 0.75–0.8125rem mono | | 0.1em |
| 팝오버 라벨 | 0.6875rem mono | | 0.25em |
| 코드블럭·거터 | 0.875rem mono, lh 1.6 | | |
| 인라인 코드 | 0.88em mono | | |
| 그래프 눈금 | 0.6875rem mono | | |

### 3.3 규칙

- **대문자 라벨**: 내비(HOME·POST·TAGS·BOOK·EDITOR), 섹션 헤더(LATEST POSTS·BOOK SHELF), 목차
  CONTENTS, LOADING, READING LOG, 버튼 텍스트는 마크업에서 대문자로 쓰고 넓은 자간(0.15–0.35em)을 준다.
- **모노 = 시스템 목소리.** CITYRUIN에서는 버튼·칩·알약·메타·부제·라벨·탭·배지·상태 문구까지 전부
  모노다(TOKYOSKY는 이를 sans로 돌렸다 — CITYRUIN 재구현 시 되돌리지 말 것).
- 본문·제목·카드 제목은 sans.
- 로딩 표시: `LOADING` 뒤에 `::after` content가 `'' → '.' → '..' → '...'`로 순환(§10).

## 4. 형태 언어

| 항목 | 값 |
|---|---|
| radius | 전부 0 (`--nier-radius-{s,m,l,pill}: 0px`) — 알약형 요소도 직사각형 |
| shadow-1 | `2px 2px 0 rgba(69,65,56,.25)` |
| shadow-2 | `3px 3px 0 rgba(69,65,56,.25)` |
| 다이얼로그 그림자 | `6px 6px 0 rgba(40,38,32,.5)` (배포) / `6px 6px 0 rgba(69,65,56,.3)` (그래프·도형 모달) / `4px 4px 0 …,.3` (알림) |
| 보더 | 1px 기본. 강조 줄: 상단바 하단 2px `--nier-text`, 게시물 헤더 하단 2px dark, 카드 좌측 5px dark, 이전/다음 카드 4px, 인용·KaTeX 좌측 4px |
| 마름모 불릿 | `width/height` 6–9px, `background: --nier-dark`, `transform: rotate(45deg)` — 카드 제목 8px, H2 9px, 목차 6px(H2 하위: 5px 속 빈 테두리), 모바일 메뉴 7px, 책 배너 분류칩 7px(장정색) |
| 사각 불릿 | 패널 타이틀·그래프 타이틀 `::before` 6×6 `--nier-text-inv` 정사각형(회전 없음) |
| 파선 | `hr`: `repeating-linear-gradient(90deg, dark 0 8px, transparent 8px 14px)` 1px 높이 |
| 스크롤바 | 10px, 트랙 `--nier-bg-dim`, 썸 `--nier-dark` + 2px 트랙색 테두리(각진 썸) |
| 선택 영역 | `::selection { background: --nier-dark; color: --nier-text-inv }` — 전역 반전 |

## 5. 컴포넌트

### 5.1 상단바 (높이 `--topbar-h: 52px`, fixed, z 20)

- 면 `--nier-dark`, 글자 `--nier-text-inv`, 하단 `2px solid --nier-text`. padding `0 20px`, gap 16px
  (≤768px: `0 12px`, gap 10px).
- **로고**: 마크 + 워드마크(NEPHTHYS BLOG), gap 12px. 마크 = 22×22 정사각형 `2px solid text-inv` 테두리,
  45° 회전, 중앙에 8×8 채움 정사각형(`::after`, text-inv). ≤768px에서 마크 숨김.
- **아이콘 버튼**(≡ 햄버거 · ⌕ 검색 · ◐ 화면 설정): 2rem 정사각, 1px text-inv 테두리, 투명 바탕,
  글리프 1.4rem mono. hover/열림(`aria-expanded=true`) = text-inv 면 + dark 글자.
- **세그먼트 내비**(≥1024px): 로고 우측 margin-left 20px, 항목 gap 4px, 트랙 padding 3px(트랙 면 없음).
  항목 padding `4px 13px`, 아이콘 0.875rem + 라벨 gap 8px. 평시 text-inv 글자, hover/active = text-inv
  면 + dark 글자(반전). 아이콘은 16×16 viewBox 스트로크(1.4) SVG, `stroke: currentColor`,
  선 마감 기본값(butt/miter → 각짐). 아이콘 path는 `shared/source/TopBar.tsx`의 `NAV_ICONS`.
- **외부 링크 칩**(GITHUB): 내비와 분리해 우측(spacer 뒤). 1px text-inv 테두리, padding `4px 13px`,
  0.8125rem/500/0.16em, `::after '↗'` 0.75rem mono. hover 반전.
- **검색 드롭**(⌕): 상단바 바로 아래 fixed 풀폭 띠, dark 면 + 하단 2px text. 인풋 = 0.8125rem mono,
  자간 .1em, padding `6px 12px`, 바탕 `rgba(237,230,210,.12)`, 1px text-inv 보더, placeholder
  `rgba(237,230,210,.55)`. 포커스 시 text-inv 면 + dark 글자(인풋 자체 반전).
- **화면 설정 팝오버**(◐): fixed `top: topbar+10px; right: 14px`, 폭 15rem, padding `12px 14px 14px`,
  panel 면, 1px dark 보더, shadow-2. 라벨 0.6875rem mono 자간 .25em text-dim.
  안에 테마 토글(버튼 2개 flex 1, 0.6875rem mono, panel 면 + 1px dark + 2px 2px 하드섀도, hover/active
  반전)과 글씨 크기 컨트롤(A− / % / A+, 동일 버튼 문법, disabled opacity .4).
- **모바일 메뉴 패널**(<1024px, 햄버거): 상단바 아래 풀폭, bg 면, 하단 2px dark. 항목 = panel 면,
  **좌측 4px dark 바**, padding `10px 12px`, 0.875rem/500/자간 0.2em, shadow-1, `::before` 7px 마름모.
  hover/active = dark 면 + text-inv 글자(마름모도 text-inv). 외부 링크 항목은 우측 끝 `↗`(opacity .7).
- **스크림**: 패널 뒤 `rgba(69,65,56,.35)`, 팝오버는 투명 스크림(닫기 클릭만 받음). 한 번에 패널 하나.

### 5.2 버튼

| 종류 | 평시 | hover |
|---|---|---|
| `.btn` | panel 면, text 글자, 1px dark, `2px 2px 0 rgba(69,65,56,.25)`, 0.8125rem mono 자간 .2em, padding `7px 16px` | dark 면 + text-inv |
| primary | dark 면 + text-inv | dark-soft 면 |
| danger | 보더·글자 alert | alert 면 + text-inv |
| disabled | opacity .45, not-allowed | — |

전환은 `background .1s, color .1s` — **딱딱 끊기는 즉시 반전**이 정체성이다(이동·리프트 없음).

### 5.3 칩·알약·배지

- **태그 칩**: 투명 바탕, 1px dark, 0.75rem mono 자간 .1em, padding `1px 8px`, 직각. hover 반전.
- **카테고리 칩**: 처음부터 반전(dark 면 + text-inv), hover dark-soft.
- **필터 알약**: panel 면, 1px dark, 0.75rem mono, padding `4px 12px`, 카운트 0.6875rem opacity .7.
  hover/active 반전. 게시물 0건 카테고리 opacity .55.
- **배지**(에디터 목록): 0.6875rem mono, padding `0 6px`. draft = alert 면, published = dark 면(항목 활성
  시 text-inv 면 + dark 글자로 재반전).

### 5.4 목록 페이지

- **히어로**: 중앙 정렬, 제목 아래 `::after` 56×2px dark 막대(margin-top 12px). 부제 0.8125rem mono
  text-dim 자간 .15em.
- **필터바**: sticky `top: topbar+10px`(≤768px +6px), padding `12px 14px`, `rgba(242,236,218,.9)` 면 +
  1px line + shadow-2. 콘텐츠 폭 안에서 떠 있는 표면(풀블리드 금지 — 배경 정체성 보존). 검색 인풋
  `min(420px,100%)`, panel 면 1px dark, 포커스 `outline: 2px solid dark; outline-offset: -1px`.
  알약 행은 가로 스크롤(스크롤바 숨김), 첫/끝 요소 margin auto로 "적으면 중앙, 넘치면 좌측부터".
- **섹션 헤더**(LATEST POSTS 등): 0.75rem mono 자간 .3em text-dim, 좌우 `::before/::after`가 flex 1의
  1px line 수평선 → `——— LATEST POSTS ———`.
- **카드**: panel 면, 1px line + **좌측 5px dark**, shadow-2, padding `18px 20px 16px`, min-height 10rem.
  제목 앞 8px 마름모. 카드 hover = 면만 panel-dim(0.1s)이고 **마름모가 깜빡임**(`nier-blink .6s steps(2)
  infinite`). 요약 text-dim 3줄 말줄임. 하단 푸터(margin-top auto) = 메타(0.75rem mono text-dim) + 태그.
  2열 그리드(≥660px, gap 22px / 1열 gap 16px).

### 5.5 게시물 페이지

- **본문 패널**: `rgba(242,236,218,.78)` 면, padding `28px 32px 36px`(≤768px `20px 16px 28px`),
  `3px 3px 0 rgba(69,65,56,.15)`. 레이아웃 = 본문 44rem 레인 + 우측 목차 232px 레인(≥1280px, gap 32px).
- **헤더**: 하단 2px dark, 제목 1.6875rem, 메타 0.8125rem mono text-dim.
- **읽기 진행률**: 상단바 바로 아래 3px, dark 단색, `transform: scaleX(p)` (origin 좌측).
- **H1**: 하단 2px dark 실선, padding-bottom 6px. **H2**: 하단 1px line + 앞에 9px dark 마름모(gap 10px).
  H3 1.125rem 장식 없음. 제목 `scroll-margin-top: topbar+16px`.
- **링크**: text 색 + 밑줄(색 line, offset 3px). hover 반전(dark 면 + text-inv).
- **인용**: 좌측 4px dark, panel 면, padding `10px 18px`, 글자는 본문과 동일 text.
- **hr**: 8px 대시 + 6px 간격 dark 파선 1px, margin 2.5em.
- **목록 마커**: text-dim.
- **이미지**: block 중앙, 1px line + `3px 3px 0 rgba(69,65,56,.3)`.
- **표**: 폭 100%, 0.9375rem, panel 면 + `3px 3px 0 …,.25`. th = dark 면 + text-inv, 500, 자간 .1em,
  padding `6px 12px`. td = 1px line 보더, 짝수 행 panel-dim.
- **인라인 코드**: bg-dim 면 + 1px line-soft, padding `1px 5px`, 0.88em mono.
- **코드블럭**: panel 면, 1px dark 보더, `3px 3px 0 rgba(69,65,56,.3)`, flex(거터 + 코드), 가로 스크롤.
  거터 = sticky left, panel 면, 우측 1px line-soft, text-dim, 우측 정렬, padding `32px 10px 22px 14px`.
  코드 padding `32px 18px 22px 14px`(상단 32px는 hover 라벨 자리). hover 시 좌상단 언어 라벨(dark 면 +
  text-inv, 우·하 1px line) + 우상단 COPY(text-inv 면 + dark 글자, 좌·하 1px dark, hover alert 면),
  둘 다 0.6875rem mono, opacity 0→1 0.12s.
- **KaTeX 디스플레이**: panel 면, 좌측 4px dark, `3px 3px 0 …,.2`, padding `12px 16px`, 수식 1.08em.
- **목차**(≥1280px): sticky `top: topbar+32px`, 좌측 2px dark 세로선, padding-left 14px. 제목 CONTENTS
  0.75rem mono 자간 .3em. 항목 0.8125rem + 6px 마름모, H2 하위 16px 들여쓰기·0.75rem·5px 속 빈 마름모.
  hover 반전(마름모도 반전), 현재 위치 굵게.
- **목차 FAB**(<1280px): 우하단 18px, 2.75rem 정사각(직각), panel 면 1px dark shadow-2, 글리프 1.2rem
  mono. hover/열림 반전. 시트 = 폭 `min(320px, 100vw-28px)`, 최대 60vh, panel 면 1px dark shadow-2.
- **이전/다음**: 2열(≤560px 1열), panel 면 1px line + 좌측 4px dark(다음 카드는 우측 4px, 우측 정렬),
  shadow-1. 방향 라벨 0.6875rem mono 자간 .2em, 제목 0.9375rem 700 한 줄 말줄임. hover 전체 반전.

### 5.6 패널 (dark 타이틀바 + 밝은 본문)

panel 면, 1px line, `3px 3px 0 …,.25`. 타이틀 = dark 면 + text-inv, 0.8125rem mono 500 자간 .25em,
padding `6px 12px`, 앞에 6×6 text-inv 사각. 같은 문법이 그래프 타이틀·그래프/도형 모달 타이틀에도 쓰인다.

### 5.7 에디터 크롬 (dev 전용이었음 — TipTap 재구현 시 참고)

- 탭(포스팅 | 카테고리 편집 | 그래프 가이드): panel 면 1px dark, 0.8125rem mono 자간 .15em, padding
  `6px 20px`, hover/active 반전, 직각.
- 게시물 목록 항목: panel 면 1px line + 좌측 3px dark, 0.875rem sans, hover/active 반전.
- 폼 라벨 0.75rem mono 자간 .2em text-dim. 입력칸 panel 면 1px dark radius 0, 포커스
  `outline: 2px solid dark; outline-offset: -1px`(전 입력 공통 포커스 문법).
- 서식 도구바: 버튼 0.75rem mono, min-width 34px, panel 면 1px dark, hover 반전. CLR(서식 제거) 버튼
  alert 보더·글자 → hover alert 면. 구분자 1px line. 모드 토글은 테두리 겹친(-1px) 세그먼트, active 반전.
- 라이브 편집 표면: panel 면 1px dark, 포커스 2px dark outline. 제목 줄은 본문 H1/H2/H3와 동일 크기·
  장식(H2 앞 마름모 inline-block). 인용 줄 좌측 4px dark, 깊이당 18px 들여쓰기. 인라인 코드
  `rgba(69,65,56,.09)`, raw 블록 `rgba(69,65,56,.06)` + mono 0.875rem. 위젯 hover 1px dashed text-dim
  외곽선, EDIT 칩(0.6875rem mono, panel 면 1px dark, hover 반전).
- 프리뷰: bg 면, 1px **dashed** line 보더.
- 다이얼로그: overlay `rgba(69,65,56,.55)`, 본체 panel 면 **2px** dark 보더 + `6px 6px 0 rgba(40,38,32,.5)`.
  섹션 제목 0.8125rem mono 자간 .2em. 공개 = `#4c6b3c`, 비공개 = alert.

### 5.8 상태 요약

| 상태 | 문법 |
|---|---|
| hover (대부분) | 반전: dark 면 + text-inv 글자, `transition: background .1s, color .1s` |
| active/current | hover와 동일한 반전(고정) |
| 카드 hover | 면만 panel-dim + 마름모 blink |
| focus (입력) | `outline: 2px solid --nier-dark; outline-offset: -1px` |
| focus (상단 검색·그래프 입력) | 바탕을 text-inv로, 보더 dark |
| disabled | opacity .4–.45 |
| 위험 | alert 보더/글자 → hover alert 면 |
| 선택 영역 | dark 면 + text-inv |

## 6. 배경 아트

레이어: `position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden`. 3겹.

1. **비네트**(레이어 자체 background):
   `linear-gradient(90deg, rgba(74,68,54,.22), transparent 22%, transparent 78%, rgba(74,68,54,.22))`
   — 좌우 가장자리 22%만 어두워진다. body 바탕 `--nier-bg` 위에 얹힌다.
2. **모눈 격자**(`::before`, inset 0): 가로·세로 1px `--nier-line-soft` 선, 셀 **8×8px**, opacity **0.15**.
   ```css
   background-image:
     linear-gradient(var(--nier-line-soft) 1px, transparent 1px),
     linear-gradient(90deg, var(--nier-line-soft) 1px, transparent 1px);
   background-size: 8px 8px;
   ```
3. **모서리 도형** 2개(같은 SVG 재사용) — `color: --nier-line; opacity: .5`, 크기 **125vh × 125vh**.
   SVG `viewBox="0 0 960 960"`, `stroke="currentColor" stroke-width="1.25" fill="none"`, 모든 요소
   `vector-effect: non-scaling-stroke`(화면 크기와 무관하게 1.25px). 우하단 기준 기하:
   ```
   circle cx=1040 cy=1020 r=535     ← 중심이 viewBox 밖(우하단) → 원호만 보인다
   circle cx=1040 cy=1020 r=520     ← 15 단위 안쪽의 두 번째 원호 (이중 원호)
   line (-20,-20) → (980,980)       ← 정대각선 (45°)
   line (150,-20) → (980,810)       ← 위쪽 평행선
   line (-20,120) → (860,1000)      ← 아래쪽 평행선
   ```
   선은 viewBox 경계 밖까지 그어 잘린 끝이 보이지 않게 한다(인라인 SVG overflow hidden에 의해 클립).
   - **우하단**: `bottom: 0; left: calc(max(100vw, 100vh * 16/9) - 125vh)` — 창이 16:9보다 넓으면 우측
     끝을 따라가고, 좁으면 16:9 시점의 절대 위치에 고정되어 오른쪽부터 화면 밖으로 잘린다.
   - **좌상단**: `top: 0; left: 0; transform: rotate(180deg)` — 같은 도형을 뒤집어 재사용.
   레퍼런스의 흰 4각 별은 구현하지 않았다.

## 7. BookCover — 마도서(그리무어) 장정 (CITYRUIN)

마크업(공용, `shared/source/BookCard.tsx`): `cover > spine + frame + sigil + plate(title, cat)`.
변형은 `bookVariant(bookcategory)` = 문자열 해시(`h = (h*31 + charCode) >>> 0`, `% 5`, 빈 문자열은 0)로
결정적으로 v0~v4 배정 → `--book-accent`.

### 7.1 장정색

| 변형 | 값 | 이름 |
|---|---|---|
| `--book-v0` | `#b7ad8f` | 모래 (= accent) |
| `--book-v1` | `#a97e63` | 적갈 |
| `--book-v2` | `#8f9268` | 올리브 |
| `--book-v3` | `#7d8a8c` | 회청 |
| `--book-v4` | `#b05a4a` | 녹슨 주홍 (= alert) |
| `--book-board` | `#5d5a51` | 진열대 판재 (= dark-soft) |

### 7.2 구조와 질감 (진열장 기본 크기 기준)

- **표지**: 폭 100%(슬롯 8.5rem), `aspect-ratio: 5/7`, padding `12px 12px 12px 21px`(좌측은 등 몫),
  세로 flex 중앙 정렬. 면 = `linear-gradient(165deg, rgba(242,236,218,.18), rgba(69,65,56,.22))` 위에
  `--book-accent` 단색 → 좌상단이 살짝 밝고 우하단이 어두운 **세피아 안료 가죽**. 1px dark 보더, radius 0,
  shadow-2(`3px 3px 0`), overflow hidden.
- **등(spine)**: 좌측 13px 세로 띠 `rgba(69,65,56,.3)` + 우측 1px `rgba(69,65,56,.55)`. 안쪽 `::after`가
  top/bottom 5px, right 3px 위치의 **1px dashed `rgba(242,236,218,.55)` 스티치**(밝은 실).
- **세공 프레임**: `inset: 6px 6px 6px 18px`, 1px `rgba(69,65,56,.55)` 직각 윤곽. 상·하 중앙(top/bottom
  -4px)에 7px **마름모 징** `rgba(69,65,56,.6)`.
- **인장(sigil)**: 2.1rem 정사각, 45° 회전(=마름모), 세로 auto margin으로 표지 중앙. 1px
  `rgba(69,65,56,.75)` 테두리 + `outline: 1px rgba(69,65,56,.35); outline-offset: 3px`(이중 마름모 링).
  코어 `::before` inset 33% `rgba(69,65,56,.65)` 채움, `::after` inset 3px 1px dashed `rgba(69,65,56,.35)`
  안쪽 점선 링.
- **제첨(plate)**: 폭 100%, panel 면(양피지), 1px dark, shadow-1, padding `7px 6px`, gap 3px.
  제목 0.78125rem 700 lh 1.4 자간 .03em 3줄 말줄임, 분류 0.625rem mono 자간 .12em text-dim 한 줄.
- 장식 선이 전부 잉크(rgb 69,65,56) 알파라 어떤 장정색 위에서도 성립한다.

### 7.3 진열장

- 그리드 `repeat(auto-fill, minmax(8.5rem, 1fr))`, 행 높이 `--book-row: 14.5rem`, 판재 `--board-h: .5rem`,
  column-gap 14px, 책은 행 바닥 정렬(`align-items: end`), 슬롯 padding-bottom = 판재 높이.
- 판재 = 반복 그라데이션: 각 행의 마지막 0.5rem만 `--book-board` 띠
  (`repeating-linear-gradient(to bottom, transparent 0, transparent calc(row - board), board calc(row - board), board row)`).
- hover: 슬롯 `translateY(-6px)`(0.15s ease) + 인장 코어 `nier-blink .6s steps(2) infinite`.
- 미니 진열장(홈): 행 10.75rem, 슬롯 6.25rem, gap 12px, 표지 padding `9px 9px 9px 17px`, 등 11px, 프레임
  inset `5px 5px 5px 14px`, 인장 1.6rem(outline-offset 2px), 제첨 padding `5px 4px` gap 2px, 제목 0.65625rem,
  분류 0.5625rem.
- ≤660px: 행 12.5rem, 슬롯 7rem.
- **도서 배너**(에디터 프리뷰): panel 면 1px line + 좌측 5px `--book-accent`, shadow-1, padding
  `16px 20px`(≤660px `14px 16px`, gap 14px). 표지 5.75rem(≤660px 4.75rem), padding `8px 8px 8px 16px`,
  shadow-1, 등 10px, 프레임 inset `4px 4px 4px 13px`, 인장 1.4rem(outline-offset 2px, 안쪽 점선 inset 2px),
  제첨 padding `4px` gap 2px, 제목 0.625rem 2줄, 분류 0.5625rem. 정보: READING LOG 라벨(0.6875rem mono 자간 .2em
  text-dim), 도서 제목 1.1875rem 700, 분류 칩(1px dark, 0.6875rem mono, 앞에 7px 장정색 마름모).

## 8. 코드 하이라이팅 (highlight.js)

NieR:Automata Light(shelune/vscode-nier-automata-light) 색상 hue를 유지하되 채도·명도를 올린 비비드
톤. 각 토큰은 코드 배경 `#f2ecda` 위 WCAG AA(4.5:1)를 만족하는 가장 밝은 값.

| hljs 클래스 | 색 | 대비 | 스타일 |
|---|---|---|---|
| comment, quote | `#6e6a58` | 4.60 | italic |
| keyword, selector-tag, doctag | `#c63316` 벽돌 적색 | 4.58 | |
| string, regexp, deletion | `#597310` 올리브 녹 | 4.58 | |
| number, literal, symbol, link, meta | `#5252d6` 인디고 | 5.03 | |
| title, title.function_, built_in, addition, selector-class | `#ba430c` 번트 오렌지 | 4.57 | |
| title.class_, name, section | `#597310` | 4.58 | 600 |
| type, attr, attribute, selector-pseudo, selector-attr, template-variable | `#03786c` 틸 | 4.55 | italic |
| params, selector-id, subst | `#c02491` 마젠타 | 4.56 | |
| variable, property, punctuation | `--nier-text` `#454138` | 8.61 | |
| operator | `#5f646b` | 5.05 | |
| variable.language_ (self/this) | `#c63316` | | italic |
| emphasis / strong | | | italic / 700 |

원 VSCode 테마 참고값(구현 초기 매핑): 배경 `#DAD3BA`, 키워드 `#B56151`, 문자열 `#727B5B`, 함수 `#CC654C`,
타입 `#3BA49A`.

## 9. 그래프(fngraph) 색

| 변수/요소 | 값 |
|---|---|
| `--fngraph-c0` | `var(--nier-dark)` #4c4a43 |
| `--fngraph-c1` | `var(--nier-alert)` #b05a4a |
| `--fngraph-c2` | `#3d7f77` (NieR 코드 테마 틸 계열) |
| `--fngraph-c3` | `#6d7a4f` (올리브) |
| 곡선 | stroke-width 2, 선언 순서대로 c0~c3 순환 |
| 격자 / 0축 / 프레임 | line-soft opacity .45 / line opacity .9 / line |
| 눈금 글자 | 0.6875rem mono, text-dim |
| 크로스헤어 | alert, dasharray `4 3` |
| 호버 점 / 추적점 | alert 채움 / panel 채움 + alert 2px 링 |
| 리만 막대 | accent fill .45 + alert stroke .55 |
| 적분 음영 / 경계선 | accent fill .5 / alert .7 |
| 접선·할선 | alert 1.5px |
| 벡터 | dark 2px + dark 화살촉 |
| 선분·직선 | text-dim 1.5px, dasharray `5 3` |
| 방향장 | text-dim .7 |
| 컨테이너 | panel 면, 1px line, `3px 3px 0 rgba(69,65,56,.25)`, 타이틀바 = 패널 타이틀 문법(0.75rem) |
| 슬라이더 | 트랙 2px line, 핸들 **9×16 직사각형** dark(radius 0), hover/active alert — "NieR 설정 화면풍" |
| 재생 토글 | panel-dim 면 1px line, hover/pressed 반전 |
| 오류 | 보더 alert, 타이틀바 alert 면, 메시지 alert mono |

## 10. 도형(다이어그램) 팔레트 — `source/draw-palette.ts`

테마 무관 콘텐츠 자산이지만 색은 NieR에서 파생됐다(fill = panel × 강조색 20% 틴트). 원 대응표:
`reference-files/g1gc-palette-nier.svg`.

| role | 이름 | stroke | fill | label |
|---|---|---|---|---|
| plain | 기본(윤곽) | `#4c4a43` | none | `#454138` |
| alert | 적갈 | `#b05a4a` | `#e5cfbd` | `#454138` |
| teal | 청록 | `#3d7f77` | `#ced6c6` | `#454138` |
| dark | 무채 | `#4c4a43` | `#d1ccbc` | `#454138` |
| orange | 주황 | `#ba430c` | `#e7cab1` | `#454138` |
| olive | 올리브 | `#6d7a4f` | `#d7d5be` | `#454138` |
| free | 중립(점선) | `#a99f82` | `#ece5cf` | `#7a7666` |
| danger | 경고(반전) | `#c63316` | `#b05a4a` | `#ede6d2` |
| note | 패널 | `#b7ad8f` | `#f2ecda` | `#454138` |

## 11. 모션

| 이름 | 정의 | 쓰임 |
|---|---|---|
| `nier-blink` | `50% { opacity: .2 }`, `0.6s steps(2) infinite` | 카드 hover 시 제목 마름모, 책 hover 시 인장 코어 — 디지털 HUD 깜빡임(보간 없음) |
| `nier-dots` | `0% ''`, `25% '.'`, `50% '..'`, `75% '...'` content 순환, `1.2s steps(4) infinite` | LOADING 말줄임표 |
| 반전 전환 | `background .1s, color .1s` | 거의 모든 상호작용 |
| 코드블럭 라벨 | `opacity .12s` | 언어·COPY hover 노출 |
| 책 슬롯 | `transform .15s ease`, `translateY(-6px)` | 진열장 hover — CITYRUIN 유일의 이동 모션 |

리프트·스케일·그림자 확대는 쓰지 않는다(TOKYOSKY와 대비되는 핵심).

## 12. 반응형 분기 (구조 공용)

1360px(에디터 프리뷰 접힘) · 1280px(목차 레인 ↔ FAB) · 1024px(내비 ↔ 햄버거) · 768px(여백 축소·로고 마크
숨김·본문 패널 패딩 축소) · 660px(카드 2열 ↔ 1열, 진열장 축소) · 560px(이전/다음 1열) · 420px(로고 자간
축소). 전 구간 가로 스크롤 0.
