# Nephthys Blog

수학·과학·코드를 다루는 개인 블로그.
React 19 + Vite + TypeScript, GitHub Pages 호스팅 — HTML 게시물 + 정적 페이지 프리렌더, Light 테마.

**Live**: https://saintnephthys.github.io/nephthys-blog/

## 주요 기능

- **게시물**: HTML 원본(frontmatter + 본문)을 빌드 시 정적 페이지(`/post/<slug>/`)로 렌더 — KaTeX 수식·코드 하이라이팅은 빌드 시점에 처리, 목차(H1·H2), 읽기 시간, 이전/다음 글
- **인터랙티브 그래프**: 수학 문장 DSL로 쓰는 함수 그래프(슬라이더·애니메이션·접선·적분 등)와 끌어서 돌려 보는 3차원 공간 그래프(벡터·직선·평면·다각형)
- **움직이는 그림**: 장면 코드(`content/scenes/`)로 만든 애니메이션을 본문에서 재생. 슬라이더나 끌기로 값을 바꾸는 그림, 돌려 보는 3D 그림도 지원 — JS가 꺼져 있으면 정지 그림으로 표시
- **탐색**: 카테고리·태그·검색(제목/태그/소제목/목록 항목), 책장(독서 기록), RSS 피드·사이트맵
- **에디터** (`/nephthys-blog/editor`, 로컬 dev 전용): 블로그형 WYSIWYG 편집기 — 서식 도구바, 이미지 붙여넣기·드래그 업로드(WebP 변환), 수식·표·코드 블록, 코드 셀(코드와 출력), 그래프 작성 창(실시간 미리보기·주제별 프리셋), 도형 다이어그램 작성기, HTML 소스 모드. 작성 → 저장 → 발행 → 배포(git push)를 한 화면에서
- **그래프 AI 채팅** (에디터): 원하는 그래프를 말로 적으면 로컬에 로그인된 Claude Code 또는 Codex CLI가 DSL로 작성. CLI가 제공하는 모델과 effort를 골라 쓸 수 있음
- **애니메이션 작성 창** (에디터): 움직이는 그림(Tokuri 장면)의 스크립트를 고치며 바로 미리 보고, 빌드해 글에 적용. 같은 AI 채팅으로 스크립트를 고칠 수 있음
- **애니메이션 블록** (에디터): 본문에 작업 목록을 적어 두고 '애니메이션 생성'을 누르면, 고른 모델이 블록을 차례로 애니메이션으로 바꿈
- **카테고리·태그 관리** (에디터): 이름을 바꾸면 쓰는 글을 모두 함께 고치고, 같은 이름의 태그는 확인 후 하나로 합침
- **작업 보호** (에디터): 저장하지 않은 글을 브라우저에 임시 저장해 복구하고, 파일이 밖에서 바뀌었으면 덮어쓰기 전에 확인
- **초안**: `content/drafts/`(gitignore)에 저장되어 저장소에 올라가지 않음 — 발행 시 `content/posts/`로 이동. 초안만 쓰는 장면 코드도 올라가지 않음
- 글씨 크기 조절, 반응형 레이아웃(사이드바 · 우측 패널 · 목차)

## 개발

```bash
npm install
npm run dev        # dev 서버 + 에디터 API (http://localhost:5173/nephthys-blog/)
npm run build      # 게시물 변환 → 타입체크 → 클라이언트/SSR 빌드 → 정적 페이지 프리렌더
npm run lint
npm run test:graph # 그래프 계산·AI 채팅 서버 테스트
npm run test:scenes # 초안의 장면 코드가 커밋에서 빠지는지, 애니메이션 작성 창 서버 테스트
```

## 글 쓰기

1. `npm run dev` 실행 후 `/nephthys-blog/editor` 접속 (또는 `content/posts/*.html` 직접 편집)
2. frontmatter: `title, date, category, tags, summary, draft` (+ BOOK 게시물은 `book: { title, category }`)
3. 본문 최상위 섹션은 '제목 1'(H1) — 우측 목차가 H1·H2를 인식한다
4. 완성되면 발행 → 배포(git push) → GitHub Actions가 자동 배포

움직이는 그림은 별도의 비공개 엔진(Tokuri)으로 미리 만들어 글에 넣어 둔다. 새로 만들거나 고칠 때만 엔진이 필요하고,
블로그를 실행하거나 빌드하는 데는 필요 없다.

## 배포

master에 push하면 `.github/workflows/deploy.yml`이 빌드 후 GitHub Pages로 배포한다.
저장소 Settings → Pages → Source를 **GitHub Actions**로 설정해야 한다.

## 문서

- 이전 테마(CITYRUIN·TOKYOSKY) 스타일 정의: [themes/README.md](themes/README.md)
