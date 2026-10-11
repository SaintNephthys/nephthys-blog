# TOKYOSKY — 스타일 명세

> 원본: `source/tokyosky.css`. **단독으로 완결되지 않는다** — 모든 구조(레이아웃·패딩·폰트 크기·기본
> 상태)는 `../cityruin/source/nier.css`가 베이스이고, tokyosky.css는 그 위에서
> `html[data-theme='tokyosky']` 스코프로 색·폰트·형태만 갈아끼운다. 이 문서에 적히지 않은 치수(패딩,
> 폰트 크기, 그리드)는 `../cityruin/STYLE.md`의 값을 그대로 쓴다고 보면 된다.
> 2026-08-03 ~ 10-11 동안 사이트 **기본 테마**였다.

## 1. 컨셉·무드

- **푸른 하늘의 22세기 도쿄.** 레퍼런스 `reference-files/newtheme.jpg`: 맑은 하늘 아래 흰 고층 빌딩 숲,
  화면 중앙을 관통하는 초고층 스파이어, 스파이어 꼭대기의 강한 백색 광원과 그 주위로 하늘에 떠 있는
  **얇은 동심 타원 링**(헤일로), 멀리 산·수평선, 전체가 흰빛에 가까운 하늘색.
- **색 원칙: '하늘색 느낌이 나는 흰색'.** 바탕·면은 흰색 기조에 하늘색 기운만 옅게, 면 채움은 옅은
  파스텔, 글자는 진한 잉크 블루. **`--nier-dark`는 잉크·보더 전용 — 면 채움 금지**(CITYRUIN의 반전
  문법을 버린다). 구조는 "흰 표면 / 하늘 캔버스 / 백색 광선" 3층 대비.
- **형태 원칙:** 라운드(8/12/16px, 알약 999px), 이중 레이어 소프트 그림자, 틴트 호버(파스텔 fill로
  물들임), 리프트 호버(translateY -1~-2px + 그림자 심화), 백색 글래스 표면(반투명 흰색 +
  backdrop-filter blur), 원형 불릿(마름모 → 원), 그라데이션 프라이머리.
- 배경도 CITYRUIN과 같은 "선으로 이루어진 배경" 원칙 — 단, 선이 빛난다.

## 2. 색 토큰

### 2.1 시맨틱 슬롯 재정의 (`html[data-theme='tokyosky']`)

| 토큰 | 값 | 역할 |
|---|---|---|
| `--nier-bg` | `#eef5fb` | 페이지 바탕(실제 화면은 배경 레이어 그라데이션이 덮는다) |
| `--nier-bg-dim` | `#e7f0f8` | 보조 바탕 |
| `--nier-panel` | `#ffffff` | 카드·패널 표면 (순백) |
| `--nier-panel-dim` | `#f5f9fd` | 보조 표면 |
| `--nier-dark` | `#2e6396` | **잉크·보더 전용** 딥 스카이 블루 — 링크 글자, 로고 마크, 아이콘 글자 |
| `--nier-dark-soft` | `#4a7fb0` | 보조 잉크 |
| `--nier-text` | `#22405c` | 본문 잉크 블루 |
| `--nier-text-dim` | `#52708e` | 메타·부제 |
| `--nier-text-inv` | `#f4faff` | 반전 글자(잔존 반전 요소용) |
| `--nier-line` | `#bfd7e9` | 주 보더·격자 |
| `--nier-line-soft` | `#dfebf4` | 약한 구분선 |
| `--nier-accent` | `#4d9fd6` | **비비드 하늘** — 원형 불릿, 카드 좌측 바, 게이지, 포커스 링, 내비 아이콘 |
| `--nier-alert` | `#d0493c` | 朱(도쿄 버밀리언) — 경고·그래프 c1 |

### 2.2 TOKYOSKY 전용 토큰

| 토큰 | 값 | 역할 |
|---|---|---|
| `--tk-radius-s` / `-m` / `-l` | `8px` / `12px` / `16px` | 곡률 단계 |
| `--tk-shadow-1` | `0 1px 2px rgba(58,104,146,.07), 0 3px 12px rgba(58,104,146,.07)` | 기본 떠 있음 |
| `--tk-shadow-2` | `0 4px 14px rgba(58,104,146,.12), 0 12px 36px rgba(58,104,146,.09)` | 호버·팝오버·필터바 |
| `--tk-primary-grad` | `linear-gradient(135deg, var(--tk-sky-fill), var(--tk-sky-soft))` | 활성/주요 면 |

**파스텔 패밀리** — fill(흰색에 가까운 면)·line(보더)·ink(그 위 글자). 각 fill 위 ink 대비 6:1 이상.

| 패밀리 | fill | line | ink | 대비(ink/fill) | 담당 |
|---|---|---|---|---|---|
| 하늘 sky | `#e4f1fb` (+ `--tk-sky-soft: #f2f8fd`) | `#b9d9f0` | `#1f4a6e` | 8.08 | **모든 메뉴/내비게이션**(상단 세그먼트·모바일 메뉴·필터 알약·목차), 주요 버튼, 패널·그래프 타이틀, th, 코드 언어 라벨 |
| 민트 mint | `#e3f7f3` | `#b4e4da` | `#145f54` | 6.75 | 태그 칩, 본문 링크 호버, COPY 호버, KaTeX 바 |
| 라벤더 lav | `#eceefc` | `#ccd1f2` | `#3a4494` | 7.48 | 카테고리 칩, 에디터 탭, 인용 바 |
| 아이스 ice | `#e7f6fb` | `#b9e2ef` | `#0f5e75` | 6.59 | 일반 버튼 호버 |

> 이력: 2026-08-03 4차에 코럴(`--tk-coral-*`)·앰버(`--tk-amber-*`) 웜 패밀리와 내비 항목별 톤 분배가
> 있었으나 6차에서 "메뉴는 하늘 패밀리로 통일"로 전면 회수했다. 재도입하지 말 것(필요 시 git 이력).

### 2.3 대비 (WCAG, 실측)

| 조합 | 비율 |
|---|---|
| text / panel(#fff) | 10.74 |
| text / bg | 9.76 |
| text-dim / panel | 5.16 |
| text-dim / bg | 4.69 |
| dark(링크) / panel | 6.28 |
| alert / panel | 4.47 |
| accent / panel | **2.90** — 글자에 쓰지 말 것(불릿·바·아이콘·게이지 장식 전용) |
| 선택 영역 `#16324a` / `#a8d8f5` | 8.69 |
| 인라인 코드 `#16497a` / `#eef5fb` | 8.42 |
| 위험 호버 `#a83428` / `#fbe9e6` | 5.62 |

### 2.4 하드코딩 색 (토큰 밖)

| 값 | 쓰임 |
|---|---|
| `rgba(46,99,150, .05/.06/.08/.12/.14/.18/.2/.22/.24/.25/.26/.3/.5)` | `--nier-dark`(46,99,150)의 알파 — 글래스 위 보더·인풋 바탕·트랙·장식선 |
| `rgba(58,104,146, …)` | 그림자 원색 |
| `rgba(77,159,214, .16/.2/.3/.5/.55)` | accent 알파 — 포커스 링, 링크 밑줄, 인장 광휘, 프레임 징 |
| `rgba(255,255,255, .5~.96)` | 글래스 표면 |
| `#8cc6ea` | 하늘 그라데이션 끝점(히어로 막대·진행률·불릿·H2 원) |
| `#a8d8f5` / `#16324a` | `::selection` 바탕 / 글자 |
| `#bcd4e7` / `#eef5fb` | 스크롤바 썸 / 트랙 |
| `#f3f4fd` | 인용 바탕 |
| `#f7fafd` | 표 짝수 행 |
| `#eef5fb` / `#dceaf4` / `#16497a` | 인라인 코드 바탕/보더/글자 |
| `#f9fcfe` / `#e2eef7` / `#f2f7fc` / `#7c93aa` | 코드블럭 바탕 / 보더 / 거터 바탕 / 거터 글자(2.95 — 장식 숫자) |
| `#fbe9e6` / `#a83428` | 위험 버튼 호버 바탕/글자 |
| `#d8ddf8` | 카테고리 칩 호버 |
| `rgba(62,176,160,.16)` | 본문 링크 호버 바탕(민트 틴트) |
| `rgba(34,64,92, .25/.4/.45)` | 스크림, placeholder |
| `#cfe5f6` `#dfeefa` `#e9f3fb` `#f0f7fc` | 배경 하늘 그라데이션 |
| `#b0cfe7` | 스카이라인 선 |
| `rgba(120,180,235, .6/.4/.25)` | 헤일로 하늘빛 확산광 |

## 3. 타이포그래피

| 슬롯 | 값 |
|---|---|
| `--font-sans` | `'Outfit', 'IBM Plex Sans KR', 'IBM Plex Sans JP', 'Apple SD Gothic Neo', sans-serif` |
| `--font-mono` | `'IBM Plex Mono', 'Menlo', monospace` |

- 전부 SIL OFL, Google Fonts: Outfit 400/500/600/700, IBM Plex Sans KR·JP 400/500/700, IBM Plex Mono
  400/600/400 italic. 라틴·숫자는 Outfit(기하학 숫자), 한글·일본어는 Plex Sans로 폴백 합성.
- IBM Plex Mono의 0은 **점 0** — CITYRUIN의 plain zero 요건은 TOKYOSKY에 적용되지 않는다(가독성 우선).
- 이력: 첫 구현은 모노에 M PLUS 1 Code를 썼다가 숫자 가독성 문제로 폐기(3차).

### 3.1 UI 크롬 = sans (모노 축소 원칙)

모노는 **진짜 코드·수학 문맥**(코드블럭·거터·인라인 코드·그래프 눈금/readout·책 배너 이외의 에디터
raw)에만 남기고, UI 크롬은 sans로 바꾼다.

- **sans + 자간 0.06em**으로 재정의: 버튼, 태그 칩, 테마/글씨 크기 토글, 에디터 탭, 필터 알약, 필터 검색
  인풋, 외부 링크 칩, 상단 검색 인풋, 카드 메타, 게시물 메타, 이전/다음 방향 라벨, 페이지 부제, 히어로 부제.
- **sans, 넓은 자간 유지**(시스템 라벨): 팝오버 라벨, 섹션 헤더(LATEST POSTS), 목차 제목, LOADING/빈 상태,
  에디터 그룹 제목.
- 책 제첨 분류 0.06em, 책 배너 라벨·분류 칩 0.08em(sans).
- 굵기 변화: 내비 항목 600(active 700), 외부 링크 칩 600, primary 버튼 600, 활성 테마 토글 600, 활성
  필터 알약 700, 활성 모바일 메뉴 700, th 600.
- 로고 자간 0.35em → **0.28em**.
- 대문자 라벨 사용은 마크업 공용이라 CITYRUIN과 동일.

## 4. 형태 언어

| 항목 | 값 |
|---|---|
| 형태 토큰 매핑 | `--nier-radius-s/m/l` → 8/12/16px, `--nier-radius-pill` → 999px, `--nier-shadow-1/2` → `--tk-shadow-1/2` |
| 개별 곡률 | `.btn` 10px, 에디터 탭 `10px 10px 0 0`, 목차 링크 6px, 인라인 코드 6px, 링크 3px, 책 프레임 6px, mdbar 버튼 6px, 히어로 막대 3px, hr 2px, 게시물 패널 16px(≤768px 12px) |
| 불릿 | 마름모 → **원**(`border-radius: 50%; transform: none`), 색 accent 또는 `linear-gradient(135deg, #4d9fd6, #8cc6ea)` |
| 글래스 | 반투명 흰색 + `backdrop-filter: blur(12~14px)`(상단바·필터바는 `saturate(1.4)` 추가) |
| 보더 | 잉크 알파 1px(`rgba(46,99,150,.12~.3)`), 강조 바는 accent(카드 좌 5px, 메뉴·이전/다음 4px) |
| 포커스 | `border-color: accent; box-shadow: 0 0 0 3px rgba(77,159,214,.2)` + 흰 바탕 (outline 없음) |
| 선택 영역 | `#a8d8f5` 바탕 + `#16324a` 글자 |
| 스크롤바 | 트랙 `#eef5fb`, 썸 `#bcd4e7` + 2px 트랙색 테두리 + radius 8px |
| hr | 2px, radius 2px, `linear-gradient(90deg, transparent, var(--nier-line) 18% 82%, transparent)` — 양끝이 사라지는 실선 |

## 5. 컴포넌트

### 5.1 상단바 — 백색 글래스

- 면 `rgba(255,255,255,.8)` + `backdrop-filter: blur(14px) saturate(1.4)`, 글자 text, 하단
  `1px rgba(46,99,150,.12)`, `box-shadow: 0 1px 12px rgba(58,104,146,.05)`.
- **로고 마크 = 헤일로 링**: 22px 원(`border-radius: 50%`, 회전 없음), `2px solid --nier-dark` 테두리,
  중앙 8px 원 accent 채움.
- 아이콘 버튼: 1px `rgba(46,99,150,.3)` 보더, dark 글자, radius 8px. hover/열림 = sky-fill + sky-ink.
- **세그먼트 내비**: 트랙 `rgba(46,99,150,.06)` + `inset 0 0 0 1px rgba(46,99,150,.08)`, 알약(999px).
  항목 text 글자 600, 아이콘은 `stroke-linecap/linejoin: round` + 평시 accent 색. hover =
  `rgba(255,255,255,.85)` 면 + sky-ink(아이콘도 sky-ink). **active = 순백 알약 + sky-ink 700 +
  tk-shadow-1**, 아이콘 accent. 전환 0.15s.
- 외부 링크 칩: 1px `rgba(46,99,150,.3)`, dark 글자 600, 알약. hover sky-fill/sky-ink/sky-line 보더.
- 검색 드롭: `rgba(255,255,255,.85)` + blur(14px), 하단 `1px rgba(46,99,150,.14)`. 인풋 바탕
  `rgba(46,99,150,.05)`, 보더 `rgba(46,99,150,.2)`, 알약, placeholder `rgba(34,64,92,.45)`. 포커스 = 흰
  바탕 + accent 보더 + 3px accent .2 링.
- 화면 설정 팝오버: `rgba(255,255,255,.95)` + blur(12px), 1px `rgba(46,99,150,.18)`, radius 12px,
  tk-shadow-2. 토글 버튼: `rgba(255,255,255,.92)` + 1px `rgba(46,99,150,.24)` + radius 8px + shadow-1.
  hover = sky-soft/sky-ink/sky-line. 활성 테마 = primary-grad + sky-line 보더 + sky-ink 600.
- 모바일 메뉴 패널: `rgba(246,251,254,.94)` + blur(12px), 하단 1px line-soft. 항목 =
  `rgba(255,255,255,.92)` + **좌측 4px accent**, radius 8px, 불릿은 accent 원. hover = sky-soft + sky-ink +
  `translateX(3px)`(불릿 sky-ink). active = primary-grad + sky-ink 700 + `inset 0 0 0 1px sky-line,
  tk-shadow-1`, 불릿 dark.
- 스크림 `rgba(34,64,92,.25)`.

### 5.2 버튼

| 종류 | 평시 | hover |
|---|---|---|
| `.btn` | `rgba(255,255,255,.9)`, 1px `rgba(46,99,150,.26)`, radius 10px, shadow-1 | **아이스**: ice-fill/ice-ink/ice-line + `translateY(-1px)` + shadow-2 |
| primary | primary-grad, sky-line 보더, sky-ink 600 | sky-fill, accent 보더 (+리프트) |
| danger | 보더 `rgba(208,73,60,.45)`, alert 글자 | `#fbe9e6` 면, alert 보더, `#a83428` 글자 |

전환: `background .15s, color .15s, border-color .15s, transform .12s, box-shadow .12s`.

### 5.3 칩·알약

- **태그 칩(민트)**: `rgba(255,255,255,.7)`, 1px mint-line, 999px, padding `1px 10px`. hover mint-fill +
  mint-ink 보더·글자.
- **카테고리 칩(라벤더)**: lav-fill, lav-line, lav-ink. hover `#d8ddf8` + lav-ink 보더.
- **필터 알약(하늘)**: `rgba(255,255,255,.75)` + 1px sky-line, 999px. hover sky-soft/sky-ink/accent 보더.
  active = primary-grad + sky-ink 700 + sky-line 보더 + `inset 0 0 0 1px sky-line`.
- **에디터 탭(라벤더)**: `rgba(255,255,255,.75)`, 1px `rgba(46,99,150,.22)`, `10px 10px 0 0`. hover/active
  lav-fill/lav-line/lav-ink.

### 5.4 목록 페이지

- 히어로 막대: 56×**3px**, radius 3px, `linear-gradient(90deg, accent, #8cc6ea)`.
- 필터바: `rgba(255,255,255,.82)` + blur(14px) saturate(1.4), 1px `rgba(46,99,150,.14)`, radius 12px,
  shadow-2. 검색 인풋 = 상단 검색과 같은 글래스 인풋 문법(포커스 3px 링).
- **카드**: `rgba(255,255,255,.94)`, 1px `rgba(46,99,150,.12)` + **좌측 5px accent**, radius 12px,
  shadow-1. 제목 불릿 = 8px 원 `linear-gradient(135deg, #4d9fd6, #8cc6ea)`. hover = 순백 + sky-line 보더 +
  `translateY(-2px)` + shadow-2, 불릿은 깜빡임 대신 `box-shadow: 0 0 0 4px rgba(77,159,214,.2)` 광륜.
  전환 0.15s(background·transform·box-shadow·border-color).
- 패널: 1px line-soft, radius 12px, overflow hidden, shadow-1. 타이틀바 = primary-grad + sky-ink + 하단
  1px sky-line, 불릿 accent 원.

### 5.5 게시물 페이지

- 본문 패널: `rgba(255,255,255,.9)`, 1px `rgba(255,255,255,.7)`, radius 16px, shadow-1. 헤더 하단 1px
  line-soft(2px dark 아님).
- 진행률 게이지: `linear-gradient(90deg, accent, #8cc6ea)`.
- **H1**: 보더 없음, padding-bottom 8px, 배경 이미지로 **좌→우로 사라지는 2px 하늘선**
  `linear-gradient(90deg, accent, rgba(77,159,214,0)) left bottom / 100% 2px no-repeat`.
- **H2**: 하단 1px line-soft, 앞 9px 원 그라데이션(`#4d9fd6 → #8cc6ea`, 135°).
- **링크**: dark 글자, 밑줄 `rgba(77,159,214,.55)` 두께 1.5px, radius 3px. hover(민트)
  `rgba(62,176,160,.16)` 바탕 + mint-ink.
- **인용(라벤더)**: 좌측 4px lav-line, `#f3f4fd` 면, `0 8px 8px 0` 라운드.
- **hr**: §4 페이드 실선.
- **이미지**: 1px `rgba(46,99,150,.12)`, radius 12px, shadow-1.
- **목록 마커**: accent.
- **표**: `border-collapse: separate; border-spacing: 0`, 1px line-soft 외곽, radius 12px, overflow hidden,
  shadow-1. th = primary-grad + sky-ink 600 + 하단 1px sky-line, th 사이 `1px rgba(31,74,110,.12)`.
  td = 상단 1px line-soft(첫 행 제외) + 좌측 1px line-soft(첫 열 제외), 짝수 행 `#f7fafd`.
- **인라인 코드**: `#eef5fb` 면, 1px `#dceaf4`, radius 6px, 글자 `#16497a`.
- **코드블럭(하늘빛 라이트 터미널)**: `#f9fcfe` 면, 1px `#e2eef7`, radius 12px, shadow-1. 거터 `#f2f7fc`
  면 + `#7c93aa` 글자 + 우측 1px `#e2eef7`. 언어 라벨 = sky-fill + sky-ink, 보더 없음, radius
  `12px 0 8px 0`(블록 모서리와 맞물림). COPY = `rgba(255,255,255,.92)` + dark 글자 + 1px
  `rgba(46,99,150,.26)`, radius `0 12px 0 8px`, hover 민트(mint-fill/mint-ink).
- **KaTeX(민트)**: 좌측 4px mint-line, `0 8px 8px 0`, shadow-1.
- **목차**: 좌측 2px **line-soft**. 항목 radius 6px, padding `1px 6px`, margin-left -6px(텍스트 정렬 유지).
  불릿 accent 원(H2 하위: 속 빈 원 accent 테두리). hover = sky-soft + sky-ink(불릿 sky-ink). 현재 위치
  dark 글자 + 700.
- **목차 FAB**: `rgba(255,255,255,.92)`, 1px `rgba(46,99,150,.26)`, dark 글자, **원형**(999px), shadow-2.
  hover/열림 sky-fill/sky-ink. 시트 = `rgba(255,255,255,.96)` + blur(12px) + 1px `rgba(46,99,150,.18)`.
- **이전/다음**: `rgba(255,255,255,.9)`, 1px `rgba(46,99,150,.14)` + 4px accent 바(좌/우), radius 12px.
  hover sky-soft + sky-ink + `translateY(-1px)` + shadow-2.

### 5.6 에디터 (dev 전용)

TOKYOSKY는 에디터를 최소한만 덮었다: `.editor input/textarea/select` radius 8px, mdbar 버튼·select
radius 6px, 목록 컨테이너 `padding-top: 4px`(첫 버튼 리프트 잘림 방지). 나머지(목록 항목 active,
모드 토글 active, mdbar hover, 그래프/도형 모달 타이틀바, 배지, 그래프 재생 토글)는 **nier.css의
반전 문법이 그대로 남아 `--nier-dark #2e6396` 면 + `#f4faff` 글자로 렌더됐다** — 색 원칙("dark는 면
채움 금지")의 미정리 잔존이다. 재구현 시 하늘 패밀리 active(primary-grad + sky-ink)로 정리하는 것을 권장.

### 5.7 상태 요약

| 상태 | 문법 |
|---|---|
| hover (메뉴·내비·목차) | 하늘: sky-soft 또는 반투명 흰 면 + sky-ink |
| hover (일반 버튼) | 아이스 틴트 + 리프트 -1px + shadow-2 |
| hover (태그·링크·COPY) | 민트 틴트 |
| hover (카드) | 순백 + 리프트 -2px + shadow-2 + 불릿 광륜 |
| active/current | primary-grad(또는 순백 알약) + sky-ink 굵게 + sky-line |
| focus (입력) | 흰 바탕 + accent 보더 + `0 0 0 3px rgba(77,159,214,.2)` |
| 전환 | 0.15s (리프트·그림자는 0.12s) |

## 6. 배경 아트

`shared/source/Background.tsx`가 TOKYOSKY일 때 `.bg-layer` 안에 `TokyoHalo` + `TokyoSkyline` 두 SVG를
렌더한다(CITYRUIN의 모서리 도형은 렌더하지 않음). 레이어는 `fixed; inset: 0; overflow: hidden`.

### 6.1 하늘 캔버스 (레이어 background, 2겹)

```css
background:
  radial-gradient(ellipse 58% 40% at 50% -8%, rgba(255,255,255,.9), transparent 72%),  /* 상단 중앙 광원 */
  linear-gradient(180deg, #cfe5f6 0%, #dfeefa 38%, #e9f3fb 68%, #f0f7fc 100%);       /* 위 진함 → 아래 흼 */
```
표면(흰 패널)보다 한 단계 진한 하늘톤 — 흰 헤일로 글로우가 빛으로 읽히기 위한 대비.

### 6.2 도시 블럭 격자 (`::before`)

1px `--nier-line`(#bfd7e9) 선, 셀 **56×56px**, opacity **0.06**, 마스크로 위에서 사라지고 아래(지평선)로
갈수록 또렷: `mask-image: linear-gradient(180deg, transparent 6%, rgba(0,0,0,.6) 55%, #000 100%)`.

### 6.3 헤일로 스파이어 (`.bg-tokyo__halo`)

- SVG `viewBox="0 0 1600 900"`(16:9), `stroke="currentColor" fill="none"`, 모든 요소 non-scaling-stroke,
  `g { stroke-width: 1.5 }`, `color: #ffffff`, `opacity: .9`.
- 기하:
  ```
  line    (800,900) → (800,96)            ← 스파이어 (화면 아래에서 올라오는 수직선)
  circle  cx=800 cy=82  r=12              ← 꼭대기 광원 링
  ellipse cx=800 cy=240 rx=300 ry=68  stroke-opacity .8   ← 안쪽 링
  ellipse cx=800 cy=252 rx=520 ry=118 stroke-opacity .5   ← 중간 링
  ellipse cx=800 cy=266 rx=760 ry=172 stroke-opacity .3   ← 바깥 링
  ```
  링은 바깥으로 갈수록 크고, 살짝 아래로 내려가며(cy 240→252→266), 옅어진다 — 원근감 있는 수평 링.
- 배치: `position: absolute; top: 20vh; left: 50%; transform: translateX(-50%); width: min(200vw, 2400px)`
  (높이는 종횡비로 자동). 1200px 뷰포트까지는 뷰포트 비례(200vw), 이상은 2400px 고정. 링이 좌우로 화면을
  벗어나 잘리는 것이 의도. **레이어 overflow hidden 필수**(가로 스크롤 방지).
  (TSX 주석의 "150vw"는 구버전 — CSS 값이 정답.)
- **5중 블룸**(drop-shadow는 앞 단계 결과에 누적 적용되어 번짐이 증폭):
  ```css
  filter: drop-shadow(0 0 2px  rgba(255,255,255,1))
          drop-shadow(0 0 6px  rgba(255,255,255,.7))
          drop-shadow(0 0 14px rgba(120,180,235,.6))
          drop-shadow(0 0 32px rgba(120,180,235,.4))
          drop-shadow(0 0 64px rgba(120,180,235,.25));
  ```
  흰 근접광 2겹(코어 또렷) + 하늘빛 확산광 3겹 — 밝은 배경에서 파란 광륜이 흰 코어를 "빛나는 선"으로
  읽히게 하는 원리. 정적이라 래스터화 1회 비용뿐.

### 6.4 스카이라인 (`.bg-tokyo__skyline`)

- SVG `viewBox="0 0 1600 240"`, `preserveAspectRatio="none"`(가로로 늘어남), `position: absolute;
  left/right/bottom: 0; width: 100%; height: clamp(110px, 24vh, 260px)`, `color: #b0cfe7; opacity: .4`.
- 2겹 계단 선화. 시드 배열 = 각 건물 지붕의 y(작을수록 높음), 베이스 y=240, 건물 폭 = 1600 / 개수.
  path 생성: `M0 240 L0 t0`, 각 i마다 `H (i+1)·step`, 다음이 있으면 `V t(i+1)`, 끝에 `V240`.
  - 뒷줄 `[150,108,160,92,138,118,156,84,130,100,148,112]`(12채, step 133.3), stroke-opacity .45:
    `M0 240 L0 150 H133.3 V108 H266.7 V160 H400.0 V92 H533.3 V138 H666.7 V118 H800.0 V156 H933.3 V84 H1066.7 V130 H1200.0 V100 H1333.3 V148 H1466.7 V112 H1600.0 V240`
  - 앞줄 `[196,120,172,88,152,108,180,68,142,186]`(10채, step 160), stroke-opacity .9:
    `M0 240 L0 196 H160.0 V120 H320.0 V172 H480.0 V88 H640.0 V152 H800.0 V108 H960.0 V180 H1120.0 V68 H1280.0 V142 H1440.0 V186 H1600.0 V240`
  - **안테나**: 앞줄에서 top < 100인 건물(인덱스 3: y88, 7: y68) 지붕 중앙 x=(i+.5)·160(=560, 1200)에
    길이 22의 수직선(y=top → top−22), opacity .9.
  - 모든 선 non-scaling-stroke(기본 1px).

## 7. BookCover — 별빛 유리 장정 (TOKYOSKY)

골격(크기·패딩·구조)은 CITYRUIN과 동일(`../cityruin/STYLE.md` §7), 곡률·그림자는 토큰 매핑으로 자동
라운드화(표지·제첨 radius 8px, 배너 12px). 여기서는 장정색과 질감만 바뀐다.

### 7.1 장정색 — 파스텔 패밀리의 line 톤(fill보다 한 단계 진해 흰 표지 위 식별)

| 변형 | 값 | 이름 |
|---|---|---|
| `--book-v0` | `#b9d9f0` | 하늘 |
| `--book-v1` | `#b4e4da` | 민트 |
| `--book-v2` | `#ccd1f2` | 라벤더 |
| `--book-v3` | `#b9e2ef` | 아이스 |
| `--book-v4` | `#cdd9ec` | 안개 회청 |
| `--book-board` | `#cfe0ef` | 유리 판재 |

### 7.2 질감

- **표지**: 1px `rgba(46,99,150,.2)`, shadow-1, `transition: box-shadow .15s`. 면 = 흰 별점 3개 + 장정색 →
  흰색 그라데이션:
  ```css
  background:
    radial-gradient(circle at 76% 13%, rgba(255,255,255,.95) 0 2px,   transparent 3.5px),
    radial-gradient(circle at 32% 22%, rgba(255,255,255,.85) 0 1.5px, transparent 3px),
    radial-gradient(circle at 60% 34%, rgba(255,255,255,.8)  0 1px,   transparent 2.5px),
    linear-gradient(168deg, var(--book-accent) -25%, #ffffff 80%);
  ```
- **등**: `rgba(255,255,255,.5)` 반투명 유리 띠 + 우측 1px `rgba(46,99,150,.25)`, 스티치 1px dashed
  `rgba(46,99,150,.3)`.
- **프레임**: 1px `rgba(46,99,150,.22)`, radius 6px, 상·하 징은 원(회전 없음) `rgba(77,159,214,.5)`.
- **인장 = 원형 마법진**: 원(50%), 회전 없음, 1px `rgba(46,99,150,.5)` + `outline: 1px dashed
  rgba(46,99,150,.35); outline-offset: 4px`(점선 궤도), `box-shadow: 0 0 10px rgba(77,159,214,.3)`(광휘).
  코어 원 = 장정색 + `inset 0 0 4px rgba(46,99,150,.25)`, 안쪽 링 1px dashed `rgba(46,99,150,.3)` 원.
- **제첨**: 유리 라벨판 `rgba(255,255,255,.88)`, 1px `rgba(46,99,150,.18)`, shadow-1. 분류 sans 0.06em.
- **hover**: 슬롯 리프트(-6px, 공용) + 표지 shadow-2 + 깜빡임 없음, 대신 인장 광휘 강화
  `box-shadow: 0 0 0 3px rgba(77,159,214,.16), 0 0 16px rgba(77,159,214,.5)`.
- **배너**: `rgba(255,255,255,.94)`, 1px `rgba(46,99,150,.12)` + 좌측 5px 장정색(폴백 accent), shadow-1.
  분류 칩 = sky-line 보더 + `rgba(255,255,255,.75)`, 앞 불릿 원.

## 8. 코드 하이라이팅 (highlight.js)

코드 배경 대비 전 토큰 4.5:1 이상(CSS 주석은 기준 배경을 `#f6fafe`로 적었지만 실제 pre 배경은
`#f9fcfe` — 더 밝으므로 대비는 같거나 높다).

| hljs 클래스 | 색 | 대비(주석값) |
|---|---|---|
| comment, quote | `#5a708a` (italic은 nier.css에서 상속) | 4.9 |
| keyword, selector-tag, doctag, variable.language_ | `#9333ea` 네온 퍼플 | 5.2 |
| string, regexp, deletion | `#15803d` 녹 | 4.9 |
| number, literal, symbol, link, meta | `#0369a1` 스카이 | 5.7 |
| title, title.function_, built_in, addition, selector-class | `#4338ca` 인디고 | 7.1 |
| title.class_, name, section | `#0f766e` 틸 (600 상속) | 5.3 |
| type, attr, attribute, selector-pseudo, selector-attr, template-variable | `#155e75` 딥 시안 (italic 상속) | 7.0 |
| params, selector-id, subst | `#be185d` 로즈 | 5.8 |
| operator | `#4c6076` | 5.6 |
| variable, property, punctuation | `var(--nier-text)` `#22405c` (nier.css 규칙이 변수로 자동 전환) | |

## 9. 그래프(fngraph) 색

| 변수/요소 | 값 |
|---|---|
| `--fngraph-c0` | `var(--nier-dark)` → `#2e6396` (자동 전환) |
| `--fngraph-c1` | `var(--nier-alert)` → `#d0493c` (자동 전환) |
| `--fngraph-c2` | `#0e8577` 틸 (재정의) |
| `--fngraph-c3` | `#7c6fd8` 소프트 바이올렛 (재정의) |
| 컨테이너 | 1px line-soft, radius 12px, overflow hidden, shadow-1 |
| 타이틀바 | primary-grad + sky-ink + 하단 1px sky-line, 불릿 accent 원 |
| 서브플롯 셀 | radius 8px |
| 나머지(격자·음영·보조선·슬라이더) | nier.css 규칙이 TOKYOSKY 변수로 자동 전환. 슬라이더 핸들은 9×16 **직각** dark 막대 그대로(nier.css가 radius 0 하드코딩 — 미정리) |

## 10. 모션

| 대상 | 정의 |
|---|---|
| 일반 틴트 전환 | `background/color/border-color .15s` |
| 버튼·이전/다음 리프트 | `transform .12s, box-shadow .12s`, `translateY(-1px)` |
| 카드 리프트 | `.15s`, `translateY(-2px)` + shadow-2 |
| 모바일 메뉴 항목 | hover `translateX(3px)` .15s |
| 책 슬롯 | `translateY(-6px)` .15s ease (공용) + 인장 광휘 강화 |
| 깜빡임 | **사용 안 함** — `nier-blink`를 카드 불릿·인장에서 `animation: none`으로 끈다 |
| LOADING 점 | `nier-dots` 공용(폰트만 sans) |

## 11. CITYRUIN → TOKYOSKY 번역표 (같은 DOM, 다른 형태 언어)

| 요소 | CITYRUIN | TOKYOSKY |
|---|---|---|
| 상단바 | 다크 바 + 반전 글자 | 백색 글래스 + 잉크 글자 |
| 로고 마크 | 45° 마름모 + 사각 코어 | 원 링 + accent 원 코어 |
| 내비 active | 밝은 면 반전 | 흰 알약 + 그림자 (트랙 위) |
| 불릿 | 마름모 | 원(그라데이션) |
| hover | 즉시 반전 .1s | 파스텔 틴트 + 리프트 .15s |
| 그림자 | 하드 오프셋 | 이중 소프트 블러 |
| 시스템 텍스트 | 모노 + 넓은 자간 | sans + 0.06em |
| 카드 강조 바 | dark 5px | accent 5px |
| 카드 hover 불릿 | blink | 광륜 |
| H1 밑줄 | 2px dark 실선 | 2px accent 페이드 |
| hr | 대시 파선 | 양끝 페이드 실선 |
| th / 패널 타이틀 | dark 면 반전 | primary-grad + sky-ink |
| 코드블럭 | 크림 면 + 1px dark + 하드섀도 | 하늘빛 흰 면 + 라운드 + 소프트 |
| 진행률 | dark 단색 | accent → #8cc6ea 그라데이션 |
| 배경 | 비네트 + 8px 격자 + 모서리 원호·사선 | 하늘 그라데이션 + 56px 마스크 격자 + 발광 헤일로 + 스카이라인 |
| 책 장정 | 안료 가죽 + 마름모 인장 + blink | 별점 유리 + 원형 마법진 + 광휘 |
