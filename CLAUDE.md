# OUT OF SCALE — Claude Code 작업 지침

> 사용자: Sun Cho | 기준: 2026-12-22, v0.8 소스 및 대화 합의 | 저장소: `0139702/out-of-scale`
> 이 문서는 기존 합의를 유지하기 위한 프로젝트 규칙이다. 실제 코드 상태는 로컬 파일과 Git에서 재확인한다.

## 1. 프로젝트의 목적

영문 우선의 개인 포트폴리오. 목표 직무는 Graphics Engineer / Technical Artist. 일반 갤러리로 빠르게 작업을 확인할 수 있고, Interactive에서는 방문자가 거대한 인간이 되어 미니어처 세트장의 물건을 직접 조작한다. 제목은 **OUT OF SCALE**, 슬로건은 **Please touch.** 갤러리에서 이 브랜딩을 크게 내세우지 않는다.

## 2. 반드시 유지할 결정

- Gallery는 사용자가 승인한 심플한 무채색 디자인이다. 프로젝트 이미지가 주인공. 과도한 영웅 배너, 장식용 문구, 그라데이션, 컬러 아이콘, 임의의 AI 일러스트, 큰 그림자나 과한 카드 중첩을 추가하지 않는다.
- Gallery와 Interactive는 별개의 경험이되 동일한 프로젝트 데이터와 상세 페이지를 공유한다. 갤러리 디자인이 3D 아트 디렉션을 구속하지 않는다.
- Work / About 공통 상단바는 스크롤 시 유지되고, 반투명 배경과 backdrop blur를 사용한다. 모드 버튼은 상단바 아래 화면 중앙에 고정. 스크롤해도 이동하거나 사라지지 않는다. `--z-mode`는 `--z-header`보다 높다. 현재 Work의 두 모드에서 보이고, About/상세에서는 숨기는 상태를 유지한다(변경은 사용자 확인).
- 현재는 Gallery가 왼쪽/기본 진입. 3D 완성 및 실기기 검증 이후에만 `settings.interactiveReady`를 true로 하여 Interactive를 왼쪽/기본 진입으로 전환한다.
- 기본 프로젝트 정렬은 사용자가 지정한 중요도순(`priority` 오름차순). 연대순 강제 금지. 팀 작업은 개인 역할을 명시하되 기여율·담당 범위·인원·성과를 추측하지 않는다.
- 상세 페이지는 Behance처럼 이미지/영상/문단의 자유로운 연속 배치. 고정 Contribution 박스, 필수 섹션, 우측 정보 사이드바로 회귀하지 않는다. 개인 기여는 필요한 위치의 이미지 또는 텍스트와 카드의 한 줄 역할로 표현한다.
- About에 자기소개, 학력, 관심 분야, Curriculum Vitae (CV) 다운로드 및 연락처 통합. CV/Contact 별도 메뉴로 분리하지 않는다.
- 영문 UI 우선, 한국어는 후속 추가. 약어는 처음 등장할 때 풀네임을 같이 적는다(PlayStation 1, PlayStation 2 등). 프로젝트 제목을 불명확한 일련번호/약어로 대체하지 않는다.
- 물건을 만지는 행위와 프로젝트 상세 열기를 분리한다. 조명은 켜고 끄고, 컴퓨터는 코드를 입력하고, 액자는 집고 옮긴다. 단순 hover 확대/발광만으로 끝내지 않는다. Unpacking의 물성 및 탐색 재미가 핵심.
- 방은 카테고리/전시 목적 단위, 물건은 개별 또는 여러 프로젝트를 담는다. 프로젝트마다 방을 하나씩 만들지 않는다. 거실은 대표작(중복 전시 가능). 가구 방향, 소품의 종류와 실제 쓰임새에 신경 쓴다.
- 6개 방의 개수, 크기, 평면은 유지한다. 새 방을 만들지 않고 방 안의 소품을 개선한다. 프로젝트를 갤러리에서 빼는 것과 3D 소품을 지우는 것은 별개다. 공개 프로젝트가 없는 소품은 `project: null`로 단독 인터랙션을 유지한다.
- Research 방과 얼굴 파이프라인(단계 전환, 촬영 카메라, 컴퓨터, 수사 보드)은 유지한다. v0.13부터 흉상은 사용자가 제공한 GLB 모델 'Éliane'(MakeHuman CC0 기반 오리지널 캐릭터)이며, 단계는 그래픽스 시각화 데모이지 연구 결과물이 아니다. 모델의 형태, 비율, 색, 재질, 텍스처를 바꾸거나 다시 만들지 않고, 추가 감량(decimation)하지 않는다. 정점 순서를 바꾸지 않는다(기준점 표가 원본 인덱스를 참조). 절차적 마네킹은 로드 실패 시 대체물로만 유지한다. 실제 인물을 닮게 만들지 않는다. 프로젝트 링크 없음(`project: null`).

## 2-1. 공개 콘텐츠와 문서 관리

- 미공개 연구(주제, 방법, 데이터, 결과)는 공개 데이터, 공개 문서, 공개 저장소, 배포 사이트 어디에도 넣지 않는다. CSS나 플래그로 숨기는 것으로 대신하지 않는다. 논문 등이 공개된 연구만 Research 카테고리에 추가한다. 관심 분야 이름(예: Facial Retargeting, Speech-driven Animation)은 사용자 승인에 따라 About과 Research 안내 문구에 쓸 수 있다(2026-12-28). 연구 제목, 방법, 데이터, 결과는 여전히 제외.
- 확인되지 않은 역할, 연도, 인원, 기술 태그는 쓰지 않고 필드를 생략한다. "to confirm" 같은 임시 문구를 공개 화면에 남기지 않는다.
- 공개 문서: `README.md`, `CLAUDE.md`, `DESIGN.md`, `docs/*.md`(Git 추적, 공개 저장소에 올라감).
- 로컬 문서: `local/docs/`(예: `PORTFOLIO_CONTENT.md`, `PORTFOLIO_EDITOR.md`). 로컬 레퍼런스: `docs/references/`, `docs/previews/`. 로컬 원본 에셋: `docs/local-assets/`(Éliane 원본 팩: High Poly GLB, ZIP, 렌더, 오프라인 뷰어)와 `docs/assets/`. 공개 사이트 에셋은 루트 `assets/`(예: `assets/models/eliane/`의 LOD0, LOD1, LOD2, Papercraft, High Poly를 뺀 기준점 JSON, CREDITS.txt)에만 둔다. High Poly는 공개 저장소와 사이트에 넣지 않는다. 모두 `.gitignore`로 추적과 배포에서 제외한다. Portfolio Studio의 초안, 백업과 업로드(`studio/drafts/`, `studio/uploads/`)도 같다. Studio 코드(`studio/`)는 Git에 두되 `_config.yml`로 Pages 빌드에서 제외한다.
- 사용자 화면 문구(카드, 상세, 브라우저 제목, 3D 힌트, 단계 라벨)에 가운뎃점(·), en dash(–), em dash(—)를 구분자로 반복해 쓰지 않는다. 제목, 부제, 태그, 메타데이터는 문장 부호가 아니라 레이아웃(간격, 굵기)으로 구분한다. 공식 명칭, 코드, 수식 기호(N·L 등)는 그대로 둔다.

## 2-2. 기술 원칙

- 기본은 빌드 없음, 백엔드 없음, 정적 GitHub Pages 배포다. 프레임워크로 전환하지 않고 3D 렌더러와 갤러리 디자인을 유지한다.
- 편집기나 시각화에 실제로 필요할 때만 라이브러리(예: markdown-it, DOMPurify, KaTeX, Mermaid, Chart.js)를 추가할 수 있다. 추가 전에 이유, 라이선스, 성능 영향, GitHub Pages 호환성을 확인해 문서에 적고, 해당 콘텐츠가 있는 페이지에서만 지연 로드한다.
- Portfolio Studio(관리 도구)는 로컬 전용이며 Node.js 로컬 서버를 써도 된다. 공개 사이트에는 내보낸 공개 데이터만 들어가고, 관리 도구와 초안은 Pages 배포에서 분리한다.
- GLB 지원은 외부 라이브러리 없이 자체 모듈(`face/glb.js`, `face/assets.js`, `face/lod.js`, `face/render.js`)로 한다(v0.13, Three.js 미도입. 이유: 기존 WebGL 컨텍스트의 깊이 버퍼, 카메라, 조명, 손 상호작용을 그대로 공유하고, 확장 기능 없는 단일 프리미티브 glTF라 파서가 작음). 모델 파일은 필요할 때만 지연 로드한다.
- v0.12부터 `projects.js`는 Studio가 생성한다. 코드로 데이터를 고칠 때도 형식(Prettier, 폭 100)과 필드 순서를 유지하고, `node studio/test/roundtrip.mjs`로 왕복 검사를 한다. markdown-it, highlight.js, KaTeX, Mermaid는 Studio(Node)에서만 쓰고 공개 사이트에는 파서나 그래프 라이브러리를 넣지 않는다(HTML/SVG는 Studio가 미리 생성, v0.14). 공개 사이트에 더한 것은 수식 페이지에서만 지연 로드하는 `lib/katex/`(CSS, woff2)와 데모 페이지에서만 지연 로드하는 `demos/demos.js`(자체 코드, v0.15)뿐이다. 데모는 'Concept demo'로 표시하고 프로젝트에서 확인된 사실만 설명한다. 버전은 고정하고 KaTeX를 바꾸면 `npm run vendor`를 다시 실행한다.

## 3. 먼저 읽을 문서

- `DESIGN.md`: 실제 색상, 타이포그래피, 레이아웃, 사용자 수정 시안.
- `docs/PROJECT_BRIEF.md`: 기획 목적, 화면 및 콘텐츠 설계, 확정/보류 사항.
- `docs/INTERACTIVE.md`: 방별 아트 방향, 현재/목표 인터랙션, 손 및 렌더링.
- `docs/ARCHITECTURE.md`: v0.8 실제 소스 구조, 데이터 계약, 알려진 기술 부채.
- `docs/ROADMAP.md`: 작업 우선순위, 단계별 완료 조건 및 공개 전 검증.
- `docs/BUGS.md`: 첫 작업인 Work ↔ About 흔들림 분석 및 테스트.
- `docs/REFERENCES.md`: 사용자 제공 이미지 19장 및 적용 의도.
- `docs/DECISIONS.md`: v0.1–v0.8 히스토리, 사용자 피드백과 결정사항.
- `docs/DEPLOYMENT.md`: GitHub Pages, 로컬 실행, 브랜치 운영.
- `docs/STUDIO.md`: Portfolio Studio 사용법, 데이터 위치, 발행 절차, 보안.

## 4. 작업 방식

1. `git status`, 실제 파일 및 기존 README부터 읽고 사용자가 수정한 내용을 보존한다. 문서가 최신 코드와 불일치하면 차이를 설명하고 필요한 문서를 함께 갱신한다.
2. 우선 `docs/BUGS.md`의 P0 문제를 최소 변경으로 재현/수정한다. 요청 없이 프레임워크 전환이나 전체 리디자인을 하지 않는다.
3. 기능별 작은 변경, 원인/결과와 검증 방법을 명시한다. 기능이 바뀌면 README 및 해당 문서의 상태를 동기화한다. 기존 `projects.js`의 ID와 해시 경로를 함부로 바꾸지 않는다.
4. Gallery / Interactive / 상세 / About, Light / Dark / System, 모바일 및 키보드, 실제 그래픽 처리 장치(GPU) 경로와 대체 렌더러를 영향 범위에 맞게 확인한다. 테스트 실패/미실행을 숨기지 않는다.
5. 사용자 제공 레퍼런스는 디자인 참고용이다. 원작 그대로 복제하거나 공개 사이트 에셋으로 쓰지 않는다. 비공개 연구/팀 작업 자료는 승인 없이는 공개하지 않는다.
6. 사용자 요청 없이는 원격 push, 배포 설정 변경, 도메인 구매, 패키지 대규모 교체를 하지 않는다. 변경 후 파일·이유·테스트 결과를 한국어로 간결히 보고한다.

## 5. 실행

```powershell
python -m http.server 8000
```

`http://localhost:8000/#/` 접속. 편집기는 `cd studio; npm install; npm start` 후 `http://127.0.0.1:4173/`(`docs/STUDIO.md`). 현재 공개 사이트는 빌드/패키지 설치/백엔드 불필요(2-2 참고). `node --check app.js`, `node --check projects.js`, `node --check scene.js`, `node --check face/render.js`(face/*.js 모두)로 문법 검사를 할 수 있다.

자동 브라우저 검증 시 Chrome에 `--hide-scrollbars`를 넘기지 않는다(값과 무관하게 스크롤바가 숨겨져 레이아웃 흔들림 계열 버그가 재현되지 않음). v0.9 검증은 로컬 Chrome을 Chrome DevTools Protocol로 조작해 수행했다(`docs/BUGS.md`).

현재 공개 URL: https://0139702.github.io/out-of-scale/#/ (사용자가 접속 성공을 확인). 이 문서는 배포 소스 원격 검증이 아니라 동일한 파일 크기를 가진 v0.8 제공 ZIP을 직접 분석한 결과다.
