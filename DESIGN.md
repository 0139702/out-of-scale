# 디자인 시스템 — OUT OF SCALE

기준: 승인된 사용자 시안(2026-12-21) + v0.8 `style.css`, `index.html`, `app.js`. 혼자갈지도(`isc-review-suncho-main.zip`의 `DESIGN.md`)의 무채색 토큰과 글꼴을 가져왔으나 해당 서비스의 액센트 색, 크기 토큰, 상세 2열 구조를 그대로 복제하지 않는다. 아래 수치는 현재 포트폴리오 코드 기준이다.

## 원칙

- 결과물 중심, UI는 배경. Gallery는 깔끔한 실용적 작품 목록. Interactive는 독특한 3D 전시.
- Light / Dark / System 모두 지원. 새 UI에 임의 hex 대신 `var(--...)` 재사용. 3D 소재 색상은 방별 아트 디렉션에 따라 독립적으로 관리한다.
- 테두리, 간격, 서체로 위계 표현. 불필요한 컬러 태그, 큰 제목, 과장된 둥근 모서리와 그림자 금지.
- 이미지 없을 때 회색 플레이스홀더. 실제 결과물이 아닌 생성 일러스트를 포트폴리오에 끼워 넣지 않는다.

## 색상 (실제 CSS)

| 토큰 | Light | Dark | 용도 |
|---|---|---|---|
| `--bg` | `#f7f7f9` | `#16161a` | 페이지 배경 |
| `--bg-card` | `#ffffff` | `#1f1f24` | 카드, 버튼, 헤더 |
| `--text` | `#1c1c22` | `#e9e9ee` | 본문 |
| `--text-muted` | `#6b6b76` | `#9a9aa5` | 보조 정보 |
| `--border` | `#e5e5ea` | `#2d2d35` | 구분선 |
| `--img-bg` | `#ececed` | `#2a2a30` | 이미지 없음 |
| `--img-text` | `#74747e` | `#a0a0aa` | 이미지 없음 문구 |
| `--tag-bg` | `#f0f0f4` | `#2a2a33` | 태그 및 토글 배경 |
| `--tag-text` | `#4a4a55` | `#c7c7d1` | 태그 글자 |

테마: `:root[data-theme=dark]`와 `@media(prefers-color-scheme:dark)` 모두 확인. 시스템 테마는 `data-theme` 및 `oos-theme` 저장값 삭제. Light는 명시적 light 설정. 선택 카테고리 칩은 `--text`/`--bg-card` 반전, 모드/테마 토글은 배경 카드색과 본문색. 별도의 브랜드 강조색은 미정.

## 타이포그래피

`'Inter Tight', Freesentation, system-ui, sans-serif`. Inter Tight 400/500/600/700 (Google Fonts), Freesentation 400 (jsDelivr), 시스템 폰트 대체. 외부 폰트 연결 실패 시 레이아웃이 무너지지 않게 한다.

| 요소 | 현재 크기/굵기 |
|---|---|
| body | 16px / 400 / line-height 1.5 |
| Brand | 20px / 700, Portfolio 14px / 400 |
| Work, About | 15px |
| 필터, 검색, 정렬, 모드 | 14px (모드 500) |
| 카드 제목 | 18px / 600 / 1.35 |
| 카드 역할 | 14px / 500 / 1.45 |
| 카드 메타, 캡션 | 13px |
| 태그 | 12px |
| 기본 h1 / h2 | 28px / 700, 20px |
| 상세 제목 | 32px, 모바일 26px |
| 상세 문단 | 16px / 1.8 |
| 공간 라벨 | 13px / 500, 모바일 11px |

## 간격 및 모서리

`--space-1/2/3/4/5/6/8/10` = 4/8/12/16/20/24/32/40px. 카드 radius 12px (`--radius`), 일반 버튼/입력 8px, 그룹 토글 9px, 토글 버튼 6px, 태그 및 필터 999px. 카드 그림자는 `0 2px 10px #00000003`로 거의 보이지 않음. Hover는 테두리 색상 변화. 포커스는 2px 윤곽을 유지한다.

## 공통 상단바 및 레이어

- `body > header`: sticky, top 0, `z-index: 100`, 배경 `color-mix(in srgb,var(--bg-card) 78%,transparent)`, blur 14px. **반투명**이며 뒤 콘텐츠가 흐릿하게 비치는 사용자 시안이 기준.
- `.header-inner`: max-width 1160px, padding 16px 24px, gap 28px. 왼쪽 Sun Cho / Portfolio, 오른쪽 Work / About, 테마 아이콘 3개. 활성 메뉴 밑줄.
- `.floating-modes`: fixed, `top: calc(var(--header-height) + var(--mode-offset))`, `left:50%`, `translateX(-50%)`, `z-index:110`. 기본 헤더 높이 68px(실제 ResizeObserver로 측정), offset 40px / 모바일 20px. 버튼은 스크롤 중에도 동일 위치, 헤더 안으로 이동시키지 않는다. 배경 tag-bg 92% 혼합 + blur 12px.
- 일반 UI 레이어는 모드 버튼을 가리지 않아야 한다. 새 모달 등 예외는 접근성 포함 별도 설계. 포인터 이벤트가 3D 오브젝트 조작을 불필요하게 차단하지 않도록 한다.
- 현재 Work에서만 모드 버튼 표시. About/상세 페이지에서는 Back/Work로 복귀한다.
- `html{scrollbar-gutter:stable}`: Windows 일반 스크롤바가 경로마다 생기고 사라져 가운데 정렬이 7.5px 흔들리던 문제를 막는다(v0.8.1). Interactive에서는 예약된 영역을 장면 배경색(`#dbd9d1` / Dark `#13151b`)으로 칠한다. 이 규칙을 제거하거나 `100vw` 레이아웃으로 바꾸지 않는다.

## Gallery

- `main` max-width 1160px, 좌우 padding 24px(내부 유효 폭 1112px), 기본 상단 32px/하단 56px. Work 모드 상단 padding은 `calc(--mode-offset + 80px)`로 모드 버튼 공간 확보.
- 필터: All, Graphics, Research, Development, Design, Side projects, Saved. 검색/정렬 오른쪽. 프로젝트 개수 아래 표시. 별도 Projects 대제목 불필요.
- 그리드 `repeat(auto-fill,minmax(min(100%,280px),1fr))`, gap 20px. 데스크톱 3열, 너비에 따라 줄어듦. 720px 이하 좌우 16px, 카드 최소 240px, gap 14px.
- 썸네일 16:10, `object-fit:cover`. 저장 아이콘 우측 위 33px, 썸네일 안쪽 10px. 제목 / 카테고리·팀 또는 개인·연도 / 역할 한 줄 / 태그. 중복 메타와 확인용 임시 역할은 콘텐츠 채울 때 정리. 북마크 클릭은 상세 진입과 분리.
- 기본 Selected order. Newest first, A–Z 대안. Saved는 카테고리 아닌 열람 방식. 카드 전체 클릭 가능, 키보드 포커스 가능.

## 상세 페이지 / About

- Behance형 단일 컬럼 `.story` max-width 1112px, 원본 비율 이미지/영상 전체 폭, 이미지 사이 gap 0. 문단, 코드, 그림 블록도 이미지와 같은 전체 폭(v0.17, 사용자 요청으로 790px에서 통일), 문단 padding 38px 0, 모바일 26px 0. 순서는 프로젝트별 `content` 배열.
- Back → 제목, 짧은 소개, 메타, 태그, 저장 → 자유로운 콘텐츠 → 링크 → Back. 위쪽 Back 링크는 스크롤해도 헤더 아래 10px에 남는다(반투명 배경, v0.17). 저장 버튼 문구는 Save project 그대로이고 저장되면 북마크 아이콘만 채운다. 모든 프로젝트에 같은 섹션 강제 금지. Contribution을 별도 UI 박스로 뽑지 않는다.
- About `.page` max-width 740px, 소개/학력/관심 분야/CV/연락처를 통합. 순서: 인사 제목(Hello, I'm 이름.), 소개(줄바꿈 유지), Interests 한 줄(항목은 중간에서 줄바꿈하지 않음), 연락처 링크(Email, GitHub, LinkedIn, 값이 있을 때만. 이메일이 여러 개면 주소 자체를 링크 글자로), Education(기간 줄 아래 학교 줄, 끝의 괄호 설명은 다음 줄에 opacity 0.7), Research experience, 구분선 + Skills, 구분선 + Publications, 구분선 + Awards, CV. 구분선은 `.about-divider`(1px border 색). Currently learning은 표시하지 않는다. CV PDF는 확인 후 추가.
- Footer 13px, 얇은 테두리, © Sun Cho / GitHub. 현재 Interactive에서는 숨김(전체 화면 조작 우선; 사용자 초기 시안에는 footer 있음, 최종 디자인에서 재검토 가능).

## Interactive UI

전체 화면 canvas, 높이 `calc(100svh - var(--header-height))`, 최소 450px. 상단바와 모드만 공통. 공간 제목 좌상단, 카메라 조작·Tidy up·디버그 좌하단, All projects / Saved 우하단, 방 패널 우측. 라벨은 반투명 흰 알약 형태. 조작 목록 Things to touch는 현재 발견 가능성 및 키보드 접근을 위한 임시 UI; 최종 화면에서는 최소화하되 접근 대안 유지. 터치·작은 화면에서 오버랩 확인. 도구 줄의 `Sound off/on`은 기존 도구 버튼과 같은 스타일의 토글(기본 꺼짐, `aria-pressed`). 440px 이하에서는 All projects/Saved와 방 패널을 한 줄 위로 올려 상태 문구와 겹치지 않게 한다.

## 사용자 승인 시안

- [갤러리 초기](docs/references/17-gallery-initial.webp)
- [스크롤 상태](docs/references/18-gallery-scrolled.webp)
- [인터랙티브 전체화면](docs/references/19-interactive-mockup.webp)

세 번째는 사진 기반 UI 합성 참고 시안이지 구현된 실제 에셋이 아니다. 디자인 변경은 사용자 피드백을 기준으로 하며, 갤러리는 불필요하게 다시 디자인하지 않는다.
