# themes/ — 은퇴한 테마 보존소

Nephthys Blog는 2026-10 기준으로 React SPA의 2테마 체제(**CITYRUIN** / **TOKYOSKY**)를 걷어내고
범용 라이트 테마 + 정적 HTML 페이지 + TipTap WYSIWYG 에디터 구조로 이행한다. 이 폴더는 두 테마를
**나중에 다른 마크업 구조 위에서도 충실하게 재구현할 수 있도록** 남긴 스타일 정의 문서와 원본 구현
사본이다. 앱 런타임은 이 폴더를 import하지 않는다(문서·참고 자료 전용).

| 테마 | 한 줄 정의 | 레퍼런스 이미지 |
|---|---|---|
| **CITYRUIN** | NieR:Automata UI — 세피아 종이, 잉크 반전, 직각, 하드 오프셋 그림자, 마름모 불릿 | `reference-files/nier_theme.jpeg` |
| **TOKYOSKY** (구 기본값) | 푸른 하늘의 22세기 도쿄 — '하늘색 느낌이 나는 흰색', 파스텔 4패밀리, 라운드·소프트 그림자·글래스 | `reference-files/newtheme.jpg` |

> `reference-files/`·`docs/`는 gitignore 대상이라 저장소 클론에는 없을 수 있다. 이미지가 없을 때를
> 대비해 각 STYLE.md에 레퍼런스의 시각적 요지를 글로 적어 두었다.

## 폴더 구성

```
themes/
├── README.md                 ← 이 문서 (구조·레이어링·재구현 가이드)
├── cityruin/
│   ├── STYLE.md              ← CITYRUIN 디자인 명세 (토큰·타이포·형태·컴포넌트·배경·애니메이션)
│   └── source/
│       ├── nier.css          ← CITYRUIN 값 + 두 테마 공용 구조 스타일시트 (원본 src/theme/nier.css)
│       └── draw-palette.ts   ← 도형(다이어그램) 팔레트 9 role — NieR 색 파생 (원본 src/lib/draw/palette.ts)
├── tokyosky/
│   ├── STYLE.md              ← TOKYOSKY 디자인 명세 (nier.css를 베이스로 전제)
│   └── source/
│       └── tokyosky.css      ← html[data-theme='tokyosky'] 오버라이드 (원본 src/theme/tokyosky.css)
└── shared/source/            ← 두 테마가 공유하던 마크업·스위칭 코드
    ├── Background.tsx        ← 배경 레이어 — 두 테마 분기가 한 파일에 (CornerFigure / TokyoHalo / TokyoSkyline)
    ├── BookCard.tsx          ← BookCover(마도서 장정 마크업) + BookBanner
    ├── BookShelf.tsx         ← 진열장 그리드 마크업 (.bookshelf / .book-slot)
    ├── book.ts               ← bookVariant() — bookcategory 해시 → 장정 변형 v0~v4
    ├── theme.ts              ← ThemeId·저장 키·기본값·applyTheme (단일 원천)
    ├── ThemeToggle.tsx       ← ◐ 팝오버의 TOKYOSKY|CITYRUIN 세그먼트 토글
    ├── FontSizeControl.tsx   ← 루트 font-size 12~22px 조절 (rem 체계의 전제)
    ├── TopBar.tsx            ← 상단 크롬 마크업 + 세그먼트 내비 SVG 아이콘 5종
    └── index-head.snippet.html ← index.html의 Google Fonts 링크 + FOUC 방지 인라인 스크립트
```

`source/` 아래 파일은 전부 `cp`로 떠 온 **무수정 원본**이다(2026-10-11, 브랜치 `feature/html-posts`
시점). 수정하지 말 것 — 재구현 시 대조용이다. Background.tsx처럼 두 테마가 한 파일을 공유하던 것은
중복 복사 대신 `shared/source/`에 한 벌만 둔다.

## 레이어링 구조 (원래 구현)

1. **nier.css = 베이스 + CITYRUIN.** `:root`의 `--nier-*` 변수가 CITYRUIN 값이면서 동시에 두 테마
   공용의 **시맨틱 슬롯**이었다. 모든 컴포넌트 구조(레이아웃·패딩·폰트 크기·기본 상태)가 이 파일에
   있다. 즉 CITYRUIN은 "오버라이드 없음" 상태다.
2. **tokyosky.css = 스코프 오버라이드.** 모든 규칙이 `html[data-theme='tokyosky']` 아래에 있다.
   ① 같은 `--nier-*` 슬롯에 하늘 팔레트를 대입하고 ② `--tk-*` 전용 토큰(파스텔 패밀리·곡률·그림자)을
   추가하고 ③ 컴포넌트별로 형태 언어(라운드, 소프트 그림자, 틴트 호버, 글래스 표면, 리프트)를 덮어쓴다.
   import 순서는 `main.tsx`에서 nier.css → tokyosky.css.
3. **형태 토큰.** 색과 같은 원리를 곡률·그림자로 확장한 슬롯:

   | 토큰 | CITYRUIN (`:root`) | TOKYOSKY 매핑 |
   |---|---|---|
   | `--nier-radius-s` | `0px` | `--tk-radius-s` = `8px` |
   | `--nier-radius-m` | `0px` | `--tk-radius-m` = `12px` |
   | `--nier-radius-l` | `0px` | `--tk-radius-l` = `16px` |
   | `--nier-radius-pill` | `0px` | `999px` |
   | `--nier-shadow-1` | `2px 2px 0 rgba(69,65,56,.25)` | `--tk-shadow-1` (이중 소프트) |
   | `--nier-shadow-2` | `3px 3px 0 rgba(69,65,56,.25)` | `--tk-shadow-2` (이중 소프트, 더 깊음) |

   단, 2026-08-04 이전에 작성된 다수 규칙은 그림자를 `2px 2px 0 rgba(69,65,56,.25)` 식으로 **하드코딩**
   했다(아래 "토큰 밖 하드코딩" 참조). TOKYOSKY는 그런 곳을 컴포넌트 단위로 다시 덮었다.
4. **테마 상태.** `html[data-theme]` 속성(`tokyosky` | `cityruin`)이 유일한 스위치.
   - 저장: `localStorage['nephthys-theme']`. 값이 정확히 `'cityruin'`일 때만 CITYRUIN, 그 외(미설정 포함)는
     전부 `tokyosky`(기본값).
   - `index.html` `<head>` 인라인 스크립트가 **첫 페인트 전에** 같은 규칙으로 `data-theme`를 설정(FOUC
     방지). `theme.ts`의 `loadTheme/applyTheme`와 저장 키·기본값 규칙이 반드시 일치해야 했다.
   - 전환 UI: 상단바 ◐ 팝오버(`.top-pop`) 안 `ThemeToggle`(`.theme-control`, 버튼 2개 세그먼트).
   - 배경은 CSS만으로 갈리지 않는다 — `Background.tsx`가 theme prop으로 **다른 SVG 트리**를 렌더한다.
5. **글씨 크기.** `html { font-size: 18px }` + `FontSizeControl`이 `html.style.fontSize`를 12~22px로
   바꾸고 `localStorage['nephthys-font-size']`에 저장. 모든 font-size가 rem이라 전체가 함께 스케일된다.

## 재구현 가이드

### 새 구조가 제공해야 할 토큰 슬롯

두 테마를 다시 올리려면 새 스타일시트가 최소한 아래 슬롯을 **의미 그대로** 소비해야 한다
(이름은 바꿔도 되지만 역할 분리는 유지할 것 — 특히 TOKYOSKY는 `dark`를 면 채움에 쓰지 않는다).

| 슬롯 | 역할 |
|---|---|
| `bg` / `bg-dim` | 페이지 캔버스 / 스크롤바 트랙·인라인 코드 바탕 |
| `panel` / `panel-dim` | 카드·패널·코드블럭 표면 / 호버·짝수 행·보조 표면 |
| `dark` / `dark-soft` | CITYRUIN: 반전 면(상단바·버튼 활성·th) / TOKYOSKY: 잉크·보더 전용 |
| `text` / `text-dim` / `text-inv` | 본문 / 메타·부제 / 반전 면 위 글자 |
| `line` / `line-soft` | 주 보더·구분선 / 약한 격자·보조 구분 |
| `accent` | CITYRUIN: 모래색 보조(리만합·적분 음영) / TOKYOSKY: 비비드 하늘(불릿·바·게이지) |
| `alert` | 경고·삭제·초안 배지·그래프 c1 |
| `radius-{s,m,l,pill}`, `shadow-{1,2}` | 형태 언어 |
| `font-sans`, `font-mono` | 테마별 패밀리 |
| `book-v0~v4`, `book-board` | 도서 장정 변형색·진열대 판재 |
| `fngraph-c0~c3` | 그래프 곡선 구분색 |
| (TOKYOSKY 전용) `tk-{sky,mint,lav,ice}-{fill,line,ink}`, `tk-sky-soft`, `tk-primary-grad` | 파스텔 상호작용 패밀리 |

### 권장 작업 순서

1. **토큰 먼저.** 각 STYLE.md의 색·형태·폰트 표를 그대로 CSS 변수로 옮긴다. 테마 스위치는
   `html[data-theme]` 방식을 유지하면 tokyosky.css의 선택자 전략을 재사용하기 쉽다.
2. **폰트 로딩 + FOUC 스크립트.** `shared/source/index-head.snippet.html`을 정적 HTML 템플릿 `<head>`에
   이식(정적 페이지 구조에서는 모든 페이지 템플릿에 들어가야 한다).
3. **크롬(상단바·내비·팝오버·메뉴 패널)** → **목록(히어로·필터바·카드)** → **게시물 본문(.markdown
   규칙 전체, 코드블럭·hljs, 표, KaTeX)** → **목차·진행률·이전/다음** 순으로. 본문 타이포그래피는
   TipTap 에디터 안에도 같은 규칙이 적용되도록 콘텐츠 셀렉터를 공유할 것(구 에디터의 `.blockeditor`가
   `.markdown`과 같은 제목 크기·장식을 복제했던 것과 같은 이유).
4. **배경 아트**(STYLE.md의 기하 수치대로 SVG 재작성) → **BookCover** → **그래프 곡선색**.
5. 두 테마 × 주요 뷰포트(1440/1024/768/390/320)에서 가로 스크롤 0, 대비, 호버 상태를 확인.

### 함정 (원 구현에서 실제로 밟았던 것)

- **font-size는 반드시 rem.** px로 지정하면 글씨 크기 조절이 깨진다. 진열장 행 높이·판재·인장
  크기처럼 텍스트와 함께 스케일돼야 하는 치수도 rem이었다. (보더·그림자·패딩은 px 허용.)
- **로고 마크 회전 돌출.** CITYRUIN 로고 마크는 22px 정사각형을 45° 회전 — 꼭짓점이 레이아웃 박스
  밖으로 약 ±4.5px 돌출한다. 로고 컨테이너에 `overflow: hidden`을 걸면 잘린다. 말줄임은 텍스트
  스팬(`.top-bar__logo-text`)에만 건다. 마크는 `flex: none`(찌그러짐 방지).
- **헤일로 가로 넘침.** TOKYOSKY 헤일로 SVG는 `min(200vw, 2400px)` 폭으로 뷰포트보다 넓다(의도된
  잘림 연출). 배경 레이어(`position: fixed; inset: 0`)에 `overflow: hidden`이 없으면 가로 스크롤이 생긴다.
- **CITYRUIN 모노의 plain zero.** 0 안에 점·사선이 없어야 한다. Chivo Mono + 폴백 Courier New.
  Menlo·IBM Plex Mono·JetBrains Mono 등은 점/사선 0이라 CITYRUIN에 쓰면 안 된다(TOKYOSKY는 IBM
  Plex Mono를 의도적으로 사용 — 테마별로 모노가 갈린다).
- **선택 영역 반전.** 전역 `::selection`이 테마 정체성의 일부다(CITYRUIN 다크 반전, TOKYOSKY 하늘 틴트).
  에디터가 자체 선택 그리기(CodeMirror `drawSelection` 등)를 쓰면 이 규칙이 무력화된다 — TipTap/
  ProseMirror는 네이티브 선택이라 그대로 적용된다.
- **카드 오버레이 링크.** 카드 전체 클릭 면(`::after { inset: 0 }`)보다 태그 칩이 위에 있어야
  해서 칩에 `position: relative; z-index: 1`이 있었다.
- **TOKYOSKY 표 라운드.** `border-collapse: collapse`에서는 radius가 안 먹는다 — `separate` +
  `border-spacing: 0` + 셀 경계 재정의가 필요했다.
- **hover 리프트 잘림.** `overflow: auto` 컨테이너의 첫 요소가 `translateY(-1px)` 리프트하면 위가
  잘린다 — 컨테이너에 `padding-top: 4px` 여유.
- **모바일 font boosting.** `html { text-size-adjust: 100% }` — 없으면 실기기에서 코드블럭만 부풀고
  줄 번호 거터가 어긋난다.
- **SVG 텍스트도 rem.** 그래프 눈금은 viewBox 스케일링이 아니라 실측 폭으로 스케일을 다시 계산해
  CSS rem 폰트를 따르게 했다.

### 토큰 밖 하드코딩 (재구현 시 반드시 함께 옮길 것)

토큰만 옮기면 빠지는 값들이다. 각 STYLE.md 해당 절에 값이 있다.

- **nier.css의 CITYRUIN 하드코딩 rgba** — 거의 전부 `--nier-text`(#454138 = rgb 69,65,56) 또는
  `--nier-panel`(#f2ecda = rgb 242,236,218), `--nier-dark`(rgb 76,74,67)의 알파 변형:
  비네트 `rgba(74,68,54,.22)`, 하드 그림자 `rgba(69,65,56,.15~.3)`(`.btn`·`.panel`·`.theme-control`·
  `.font-control`·`.post-view`·`.markdown img/table/pre/.katex-display`·`.fngraph`·다이얼로그 등 토큰
  미사용), 다이얼로그 그림자 `6px 6px 0 rgba(40,38,32,.5)`, 필터바 `rgba(242,236,218,.9)`,
  게시물 패널 `rgba(242,236,218,.78)`, 상단 검색 인풋 `rgba(237,230,210,.12/.55)`·`rgba(76,74,67,.5)`,
  스크림 `rgba(69,65,56,.35)`, 다이얼로그 오버레이 `.55`, 에디터 인라인 코드/raw 블록
  `rgba(69,65,56,.09/.06)`, BookCover 장식 잉크 rgba 일체, 배포 다이얼로그 `.publish { color: #4c6b3c }`.
- **hljs 팔레트** — 전부 hex 하드코딩(테마별 표 참조). fngraph `--fngraph-c2/c3`도 hex.
- **tokyosky.css의 하드코딩** — 하늘 그라데이션 hex(#cfe5f6 …), 스카이라인 `#b0cfe7`, 헤일로 흰색 +
  `rgba(120,180,235,…)` 글로우, `#8cc6ea` 그라데이션 끝점, `::selection #a8d8f5/#16324a`, 스크롤바
  `#bcd4e7`, 인용 바탕 `#f3f4fd`, 표 짝수 행 `#f7fafd`, 인라인 코드 `#eef5fb/#dceaf4/#16497a`, 코드블럭
  `#f9fcfe/#e2eef7/#f2f7fc/#7c93aa`, 위험 버튼 호버 `#fbe9e6/#a83428`, 카테고리 칩 호버 `#d8ddf8`,
  링크 호버 `rgba(62,176,160,.16)`, 잉크 알파 `rgba(46,99,150,.05~.5)` 다수.
- **TSX 안의 하드코딩** — `DrawComposer.tsx`(에디터 전용, 이 폴더에 사본 없음)의 캔버스 오버레이:
  바인딩 힌트·스마트 가이드 `#b05a4a` 점선, 러버밴드 `rgba(76,74,67,.08)` + `#5d5a51`, 선택 박스
  `#5d5a51`, 리사이즈 핸들 `#f2ecda`/`#4c4a43` — CITYRUIN 값이 TOKYOSKY에서도 그대로 쓰였다.
  도형 팔레트(`cityruin/source/draw-palette.ts`)도 NieR hex 고정이며 테마 무관 콘텐츠 자산이다
  (이미 내보낸 SVG는 hex가 박혀 있다).
- **Background.tsx 주석 불일치** — TokyoHalo 주석은 "150vw"라고 하지만 실제 CSS는
  `min(200vw, 2400px)`이다. CSS가 정답.
