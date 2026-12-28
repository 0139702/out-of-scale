# 기술 구조 — v0.9 로컬 코드 기준 (v0.8 배포본 + 미배포 변경)

분석한 ZIP: `out_of_scale_v08_source.zip`. 파일 크기(app.js 12847, index.html 1850, projects.js 5443, README.md 5693, scene.js 47494, style.css 16181 bytes)는 사용자가 로컬 `ls`로 보여준 것과 일치. 원격 커밋 자체는 확인하지 못함.

## 파일

| 파일 | 책임 |
|---|---|
| index.html | 공통 상단바, #main, footer, 초기 테마, script 순서 |
| face/glb.js | glTF 2.0 바이너리(GLB) 리더. 프리미티브 하나를 저장된 순서 그대로 읽음(재인덱싱, 정점 병합 없음). 확장 필수 항목, 노드 변환, 외부 이미지는 거부 |
| face/assets.js | Éliane 에셋 관리: 파싱한 GLB는 페이지 전체 캐시(모드 전환 시 재다운로드 없음), GPU 버퍼와 텍스처는 WebGL 컨텍스트마다 생성과 해제. 파생 데이터(삼각형 모서리, 면적 가중 점 샘플, 기준점) 지연 생성. CPU용 삼각형별 색 |
| face/lod.js | 투영된 흉상 높이(캔버스 px)로 LOD 선택, 경계마다 ±12% 히스테리시스 |
| face/render.js | Éliane 전용 WebGL 프로그램과 얼굴 파이프라인 단계(아래 "Éliane") |
| assets/models/eliane/ | 공개 모델: LOD0/1/2, Papercraft GLB, High Poly를 뺀 기준점 JSON, CREDITS.txt |
| style.css | 공통 디자인 시스템, 갤러리, 상세, About, 3D 오버레이 |
| projects.js | `window.PORTFOLIO`: settings, profile, rooms, projects |
| app.js | 해시 라우팅, 카드, 검색/필터/정렬, 북마크, 테마, 장면 수명주기 |
| scene.js | 독립 `window.OOSScene.mount`, 절차적 메시, 카메라, WebGL/CPU fallback, 선택, 라벨, 손, 상태 |
| README.md | 실행/기능 설명 (v0.7 문구 일부와 v0.8 추가사항이 공존) |
| studio/ | Portfolio Studio(v0.12): 로컬 전용 Node 서버(`server.mjs`), 데이터 변환과 projects.js 생성(`lib/portfolio.mjs`), 기술 블록 렌더링(`lib/technical.mjs`, v0.14), 편집 화면(`app/`), KaTeX 복사 스크립트(`scripts/vendor.mjs`). `docs/STUDIO.md` |
| demos/demos.js | 인터랙티브 개념 데모(v0.15): Smoothstep, Material alpha. 데모 블록이 있는 상세 페이지에서만 app.js가 불러옴 |
| lib/katex/ | KaTeX CSS와 woff2 폰트(MIT, v0.14). 수식이 있는 상세 페이지에서만 불러옴. `npm run vendor`로 생성 |
| _config.yml | Pages(Jekyll) 빌드에서 `studio/`, `local/`, 로컬 레퍼런스 제외 |

코드 형식(v0.9.7 이후 정리): 모든 파일을 Prettier 3로 한 번 정리했다(설정 파일 · package.json 없음. 다시 맞출 때 `npx --yes prettier@3 --no-config --print-width 100 --single-quote --arrow-parens avoid --write app.js projects.js scene.js style.css index.html`). 셰이더 문자열(VS/FS)은 Prettier가 건드리지 않아 문장 단위로 따로 줄바꿈했다. 파일과 섹션마다 `/* ── English · 한국어 ── */` 제목을 달았고, 세부 주석은 영어. `scene.js`는 머리말에 읽는 순서(수학 → 효과음 → 방 데이터 → 셰이더 → 메시 · 텍스처 → 종이 손 → mount: 렌더러 → 생성 도우미 → 소품 → 방 → 손 → 동작 → 월드 업데이트 → 그리기 → 프레임 루프 → 입력 → 정리)를 적어 두었다.

Vanilla JavaScript, HTML, CSS. 공개 사이트에는 npm, 빌드, React, Three.js, 서버, 데이터베이스 없음(npm과 Node 서버는 로컬 전용 `studio/`에만 있음). 외부 의존성은 선택적 CDN 폰트와 수식 페이지의 `lib/katex/`(직접 호스팅, v0.14). 초기에는 Three.js/React Three Fiber/TypeScript/Blender를 검토했으나 오프라인 제약으로 네이티브 WebGL을 직접 구현. 마이그레이션은 필요와 사용자의 동의에 따라 결정, 현재 기능을 삭제하지 않는다.

## 데이터 계약

v0.12부터 `projects.js`는 Portfolio Studio가 쓴다(Prettier 형식과 필드 순서 유지, 손으로 고친 내용은 Studio가 감지해 가져오기 가능). 작업 원본은 `studio/drafts/portfolio.json`(gitignore)이며 공개 상태(`publicationStatus`), 비공개 메모(`notes`), 블록 `id`는 공개 데이터에 들어가지 않는다. 공개 필드 중 빈 선택 필드는 생략한다.

`settings.interactiveReady: false` → 초기 gallery, 버튼 순서 gallery/house. true → 초기 house, 순서 house/gallery. `settings.handStyle`('paper' 기본 / '3d')와 `settings.handImages`(자세별 `{src, anchor:[u,v], size}`, 기본 null)는 app.js가 `OOSScene.mount` 옵션으로 넘긴다. `profile`에는 name, headline, bio(줄바꿈 `\n` 유지), interests, education, github, email, resume (linkedin 옵션). `education`은 `[{text, period?}]` 배열이고, 예전 문자열 값도 한 항목으로 그린다. 이메일/CV는 현재 비어 있음. 선택 필드 `skills: [{title, items}]`, `publications: [{citation, url?, project?}]`, `awards: [{title, event?, year?, url?, project?}]`가 있으면 About에 Skills, Publications, Awards 섹션을 그린다(`project`는 공개된 프로젝트일 때만 링크). Studio는 이 목록과 Education을 작업본 `about`에 항목별 Draft/Published로 두고, Published만 `profile`로 내보낸다.

```js
{
  id: 'example-project', // 안정적인 URL 및 북마크 키
  priority: 25, // 낮을수록 앞
  title: 'Example project', category: 'Graphics',
  projectType: 'Individual', individualRole: 'Graphics programming',
  room: 'workshop', featured: false, year: '2026',
  tags: ['Rendering', 'C++'], summary: 'Short summary.',
  image: 'assets/example/cover.webp', imageAlt: 'Descriptive text',
  body: 'Fallback detail text.', links: [],
  content: [
    { type: 'image', src: 'assets/example/cover.webp', alt: 'Cover' },
    { type: 'text', heading: 'Implementation', text: 'Paragraph one.\n\nParagraph two.' },
    { type: 'video', src: 'assets/example/demo.mp4', caption: 'Demonstration' }
  ]
}
```

위 예시는 가상의 데이터 구조 설명. `teamSize`, `duration` 옵션. `tech`(사용 기술 배열, v0.17)는 `tags`와 분리된 옵션으로 상세 상단에 "Built with" 줄로 표시하고 카드에는 표시하지 않으며 검색에는 포함한다. 비어 있으면 Studio가 내보내지 않는다. `contributions`, `role`, `status`, `art`, `color` 등 이전 필드도 남아 있으나 별도 기여 박스는 없음. `content`가 없으면 cover/body/placeholder 블록을 자동 생성. 이미지 `ratio:'wide'`는 빈 자리 비율용(실제 이미지는 원본 비율). `storyBlock()`은 image/text/video/markdown/code(v0.12), math/diagram/chart(v0.14), demo(v0.15)를 처리. demo `{type, demo, params, html, caption}`은 `.demo-root[data-demo][data-params]`로 그리고 `loadDemos()`가 `demos/demos.js`를 한 번만 불러와 `OOSDemos.mount()`로 정적 그래프(`html`)를 바꾼다. 실패하면 정적 그래프가 남는다. markdown 블록은 `{type, md, html}`이며 `html`은 Studio가 markdown-it(raw HTML 끔, 펜스 코드 문법 강조, `$수식$`)으로 만든 결과라 사이트는 파서를 불러오지 않는다. `html`이 없으면 `md`를 이스케이프한 문단으로 표시. code 블록 `{type, language, filename, code, html, caption}`의 `html`은 highlight.js 강조 결과(없으면 `code`를 이스케이프해 표시). math `{type, tex, html, caption}`(KaTeX HTML+MathML), diagram `{type, source, alt, html, caption}`(Mermaid 13이 Node에서 만든 인라인 SVG, 색은 `--mermaid-*` CSS 변수), chart `{type, chart, title, xLabel, yLabel, data, alt, html, caption}`(Studio 자체 SVG, 데스크톱과 휴대폰용 두 장과 데이터 표). 원문 필드(`code`, `tex`, `source`, `data`)는 Studio 가져오기와 왕복 검사용으로 함께 남긴다. 페이지에 `.katex`가 있으면 `loadMathStyles()`가 `lib/katex/katex.min.css`를 한 번 붙이고, 로드 전에는 수식을 숨기며 실패하면 MathML을 보인다. video는 `poster` 옵션. 새 유형은 명시적으로 추가. `links`와 `tags` 배열은 현 코드에서 필요. 상대 경로 사용, 사용자 입력은 `esc()`로 이스케이프. 외부 링크 URL 검증은 추후 보강.

## 라우팅, 상태

- `#/` = Work. `#/project/<id>` = 프로젝트. `#/about` = About. `#/cv`, `#/contact` = About의 해당 섹션(이전 경로 호환).
- `state`: mode/category/query/sort/room. `route()`에서 `closeScene()`, body dataset 초기화, `main.innerHTML` 렌더, title 변경, `window.scrollTo(0,0)`. `home()` → `view()` → Gallery 또는 mount. `view()`도 이전 scene dispose. 같은 모드 클릭 시 재마운트가 일어날 수 있음(개선 후보).
- `oos-theme` (light/dark, 없으면 system), `oos-saved` (ID 배열) = localStorage. 검색/카테고리/모드와 물체 위치는 현 세션만. mode를 URL에 따로 저장하지 않음. 새로고침 시 기본 mode로 돌아갈 수 있음.
- `ResizeObserver`로 실제 상단바 높이를 `--header-height`에 동기화. 라우팅 흔들림 관련 `BUGS.md` 참고.

## Scene 내부

`plans`는 6개 방 rect/색상/패턴/조명. `prop()`로 hit volume, 제목, project ID, action 및 객체 그룹 연결. `add`, box/cyl/sphere 등으로 mesh 인스턴스 생성. `geometry()`에 정점/노멀/UV, `headPoint/frontZ`에 얼굴 형상. `makeTexture()`는 Canvas 텍스처. `typeCode()`로 동적 텍스처 갱신.

직교 카메라, 직접 행렬 및 벡터 연산, `ray`/`hitBox`/`pick`으로 근사 ray picking. 물건 drag는 `planePoint`/`moveGrab`에서 화면→평면 계산, `setOffset`에서 경계 제한, `nudgeHeld`가 키보드 이동. `worldState`(lights/power/offsets/doors/variants/drawers)는 논리 상태, `held`, `pulse`, `grabDrag`, `hoverWeights`는 상호작용 상태.

v0.9 모션 계층: `worldState`는 즉시 바뀌는 논리 상태이고, 화면에 보이는 값은 `spring(key,target,dt,k,z,floor,bounce,onImpact)`이 매 프레임 쫓아간다(감쇠 스프링, 선택적 바닥 반발로 낙하 반동). `kick`은 흔들림 충격. `updateWorld(dt,now)`가 기존 `updateHover`를 대체하며 각 오브젝트를 base 값에서 다시 계산한다(`basePos/baseRot/baseScale/baseAxis/...`). 그룹 회전은 `applyGroup`이 world 회전을 `uAxis`에 접어 넣는다(셰이더가 yaw를 axis 뒤에 적용하므로 `axis' = Ry(-rot)·R·Ry(rot)·axis`). 3×3 행렬은 column-major로 WebGL `uAxis`와 CPU `basis()`가 동일하게 해석. `pending` 큐는 손끝 접촉 시점에 `applyAction`을 실행한다. 손은 `handRig`/`solveThumb`/`contactOf`/`handTouch`/`animateHand`(자세는 `POSES`). 손 그림자와 들린 물건 그림자는 alpha 평면이므로 반투명 패스가 `hand` 배열도 그린다. 방 조명은 `roomLight[roomId]`(0–1)로 WebGL과 CPU 렌더러 모두 같은 값을 쓴다. `render(now)`는 `dt`(최대 50ms)를 계산하고, 움직임이 없으면 루프를 멈추며 `lastNow`를 초기화한다. 사운드는 모듈 수준 `sfx(name)`(Web Audio 합성, `soundOn` 기본 false, 재마운트 사이 유지).

v0.9.1 종이 손: 모듈 수준 `drawHandCard(pose)`(임시 일러스트를 Canvas 2D로 그림, 512px), `fitCard(img,anchor)`(사진을 1024px 정사각형에 맞추고 anchor 재계산), `stickerize`(흰 테두리). `cardTexture`는 mipmap + LINEAR 필터(기존 화면 텍스처는 NEAREST 유지). 프래그먼트 셰이더 `uPattern` 6 = 알파 컷아웃 카드(alpha<.5 discard, 조명 30%만 반영), 7 = 같은 텍스처 알파를 마스크로 쓰는 그림자. 카드는 불투명 패스, 그림자는 반투명 패스. `placeCard`는 카메라 right/up 평면에 카드를 두고 anchor가 접촉점에 오도록 중심을 역산, 직교 투영이므로 카메라 쪽으로 1.4 당겨도 화면 위치가 변하지 않아 만지는 물건에 묻히지 않는다. 그림자는 카드 축을 조명 방향(-.55,1,.43)으로 표면에 투영한 비정규 축 행렬. `paperOn`은 WebGL이고 `handStyle!=='3d'`일 때만. `roomProjects()`는 현재 분류 및 featured로 필터. `makeLabels()`는 투영된 HTML 버튼 생성. `render()`는 필요할 때 requestAnimationFrame으로 재그리기. `dispose()`는 frame, ResizeObserver, MutationObserver, media query, WebGL 버퍼/텍스처/프로그램 삭제. 반복 마운트 메모리 누수 점검 필요.

v0.9.2: `geometry()`에 `frustum`(램프 갓), `cup`(두께 있는 컵/화분, 안쪽 바닥 포함), `torus`(손잡이·테이프·화분 테두리) 추가. 앞의 둘은 단면을 회전시키는 lathe, CPU 렌더러는 일반 삼각형 경로로 그린다. `add()`는 `opt.axis`(3×3 column-major, 모듈 수준 `axisRot`/`RZ`/`RX`)와 `opt.part`를 받고 만든 객체를 반환한다. 소품 빌더: `cabinetProp`(속이 빈 몸체 + 서랍마다 앞판·손잡이(`part:'front'`)·트레이·`drawerFill` 내용물, `o.drawer=i`, yaw 회전, `front` 방향 벡터로 슬라이드, 닫히면 앞판 외 숨김), `chairProp`(`pull`, `front`), `plantProp`(`part:'foliage'`). 새 action: drawer / chair / book / table / plant / ball. `act(p, point)`는 포인터가 맞은 지점(`pick`이 반환)을 받아 서랍 높이를 고른다. 다음 서랍은 손이 닿기 전 연타에도 순서가 맞도록 `p._intent`(가장 최근 의도 상태, Tidy 때 초기화)에서 계산한다. 냉장고 문 스프링은 열림 양(0–1.35)을 쫓고 0을 바닥으로 둬서 닫힐 때 문틀을 넘지 않는다. CPU painter sort 전용 깊이 보정 `zb`(`onTop()` 안에서 만든 물체는 큰 받침면보다 늦게 그림, WebGL은 무시). 종이 손 팔: `drawSleeve()` 텍스처, 아래팔 `sleeveStrip` + 위팔 `upperStrip` 평면. 두 평면은 축 열에 실제 변 벡터를 넣은(scale 1) 평행사변형으로, 팔꿈치의 같은 마이터 선에서 맞물린다. 굽힘은 `upperDir(E,dir,N)`(카메라 평면 시계 방향 0.35–0.91 rad, 약 0.6 선호 + 화면 밖까지 거리 최소, `bendNow`로 완화). 3D 손의 `upperSleeve`/`elbowBall`도 같은 함수를 쓴다, `drawHandCard`가 `sleeve{from,dir,width}`를 반환, `fitCard(img,anchor,sleeve)`는 사진용 sleeve를 같은 좌표로 변환.

v0.9.4: `cameraProp(id,title,x,z,tx,tz)`(목표를 향한 yaw, `front`, 셔터 위치 `btn`, `part:'photo'` 인화지 3장(`o.k`)), `lampProp(id,x,z,style)`(`'floor'` 당김줄 / `'studio'` 스위치), `plantProp(id,x,z,kind)`(`leafy`/`cactus`/`tree`/`voxel`, 꽃은 `part:'bloom'` + 성장 원점 `o.bo`), `duckProp`, `teapotProp`, `toasterProp`(v0.9.5 제거), `clockProp`(`part:'hand'`·`o.hk`, `part:'pend'`), 장식 `evidenceBoard`. 소품 옵션 `pose`(poseFor 덮어쓰기), `touchAt`, `chain`, `rest`(공·오리 찌그러짐 중심), `center`. 새 action: camera / duck / teapot / toaster / clock, plant는 `variants`(회전 횟수, `pspin` 스프링 2π씩)와 `power`(개화, `bloom` 스프링). 카메라 플래시는 `shotAt` 기준 지수 감쇠로 `roomFlash[room]`을 채우고, WebGL 유니폼과 CPU `addFace`가 둘 다 방 조명에 더한다. 화면 깜빡임은 캔버스 뒤에 넣은 `.scene-flash` div(동작 줄이기 시 생략, dispose에서 제거). 시계는 거실이 열려 있을 때 1초 간격 `wake()`(dispose에서 해제). `photoAt`/`shotAt`/`brewAt`은 Tidy에서 초기화. `pick()`은 맞은 상자를 모두 모아, 가장 가까운 소품의 바닥 면적 안에 들어가는 더 작은 소품이 함께 맞았으면 그것을 고른다. CPU 렌더러(`gl` 없음)에서는 `wall()`을 약 1m 조각으로 나눠 face 평균 깊이 정렬이 벽에 붙은 물건을 덮지 않게 한다. 스포트라이트: 셰이더 유니폼 `uSpotPos`/`uSpotDir`/`uSpotColor`(하나, smoothstep(.9,.965) 원뿔, 거리 감쇠, n·l), CPU `addFace`도 같은 식. `spot`은 매 프레임 `updateWorld`가 초기화 후 스튜디오 조명(`p.spot`, 자기 `power`로 토글, `S[id]` 깜빡임 스프링)이 채우고, 카메라 플래시 중에는 카메라 위치에서 `p.aim`(흉상)으로 향하는 흰 빛으로 덮어쓴다. 전체 화면 플래시 div는 제거. `circuitKit` 장식의 `part:'blink'`은 prop이 없어도 루프에서 처리(Side projects 선택 시 500ms 간격 `wake()`).

v0.9.5: 스포트라이트를 최대 4개 배열로 확장(`uSpotPos[4]`/`uSpotDir[4]`/`uSpotColor[4]` + 방 사각형 `uSpotRect[4]`). `spots`는 매 프레임 비우고 스튜디오 조명(`p.subject`로 상태 문구)과 카메라 플래시가 `{pos,dir,col,rect:roomRect(room)}`를 넣는다. 셰이더와 CPU `addFace` 모두 방 사각형 밖(가장자리 0.12m에서 부드럽게)은 빛을 0으로 해서, 실제 벽 메시 없이 빛이 옆방으로 새지 않는다. 벽 액자: `setOffset`이 `movedAt`(이동 순번)을 기록하고, `updateWorld`의 grab 분기에서 들고 있지 않은 벽 액자마다 `settleFrame`을 호출해 다른 액자와 겹치면 가장 나중에 옮긴 액자만 가장 가까운 빈 x 위치(벽 범위 안)로 보낸다(`dispOffset` 스프링이 미끄러지듯 이동). 토스터(`toasterProp`, action toaster) 제거, `circuitKit(id,x,z)`는 action `arduino` 소품(`btn` 접촉점, `part:'chase'` LED `o.k`, `part:'btn'` 눌림, 소리 `chirp`/`chirpOff`. v0.9.5의 `beep`은 로봇 소리와 이름이 겹쳐 v0.9.7에 변경).

v0.9.6: 프래그먼트 셰이더는 `OES_standard_derivatives`가 있으면 앞에 `#extension`과 매크로 `FW(x)=fwidth(x)`, `FLATN`(dFdx/dFdy 외적 면 법선)을 붙여 컴파일한다(없으면 상수 폭과 정점 법선으로 대체). 패턴 1/2/3/5는 `FW`로 필터링해서 작게 보이면 평균값으로 사라진다(회전 시 지글거림 제거). 유니폼 `uShade`(소품별 `o.shade`, 0=기본 조명)와 `uView`(카메라 쪽 방향)를 추가했다. `sampleMats`는 셰이딩 모델 목록(3 Phong, 4 Blinn-Phong, 5 Toon, 1 Flat, 2 Lambert)이고, CPU `addFace`도 같은 식을 면 법선으로 계산한다. 스포트라이트 기여는 `spotL`로 따로 모아 셰이딩 모드에서도 더한다. `wall()`의 몰딩과 앞쪽 받침 띠는 맞닿는 면보다 몇 mm 길게 만들어 같은 평면을 공유하지 않는다. `focusOn(p)`: 화면 폭(`span`)이 12.5를 넘으면 `act()`가 카메라를 소품 쪽으로 당긴다(포인터 드래그로 집는 경우는 드래그 기준이 틀어지지 않게 제외). 종이 손 크기는 `zk=clamp((span/11)^0.95,1,2.6)`배.

v0.9.7: `headPoint`는 단면 링 사이를 Catmull-Rom으로 보간(맨 위 구간은 r² 선형)하고 입술·콧방울·눈꺼풀·턱 주름 가우시안을 더 조각한다. `geometry`의 `head`는 WebGL 72×52(CPU 36×24, 링은 sin 분포로 양 극에서 촘촘), `headLow`는 같은 면 위의 12×9 로우폴리. 버텍스 셰이더가 메시 로컬 좌표 `vL`을 넘기고, 프래그먼트 셰이더는 소품별 `uFaceKind`(o.fk: 1 매끈 머리, 2 로우폴리 머리, 3 피부, 4 홍채, 5 마커, 6 점 먼지, 7 입술, 8 셔츠, 9 흰자)와 `uGrid`(와이어 격자), 프레임별 `uFace`/`uFacePrev`/`uScan`으로 단계별 렌더링을 한다(스캔 라인 위는 새 단계, 아래는 이전 단계, discard로 메시 교체). 피부 텍스처는 `skinTex(vL)` 절차 함수, 포인트 클라우드는 월드 셀 해시 점, 랜드마크는 로컬 xy 셀 해시 점. 단계는 `worldState.variants['research-head']`에서 `faceOf`로 계산(0 마네킹, 1–7 순환), `faceStages`가 상태 문구. 프래그먼트 정밀도는 가능하면 highp. 시계 `warp` 스프링 목표는 클릭당 24π(시침 한 바퀴). 효과음 `chirp`/`chirpOff`(아두이노), `scan`(단계 전환).

WebGL 셰이더는 월드 좌표, normal, UV, procedural pattern, local light, emissive, alpha, debug. 실패 시 동일 메시를 Canvas 2D CPU painter sort로 투영. 깊이 순서/텍스처/조명 차이와 성능 한계가 있다. 최종 실패 시 2D 방 UI. CPU=Central Processing Unit(중앙 처리 장치), GPU=Graphics Processing Unit(그래픽 처리 장치).

## Éliane (v0.13)

- 스크립트 순서: projects.js → face/glb.js → face/assets.js → face/lod.js → face/render.js → scene.js → app.js. `window.OOSFace`가 없거나 프로그램 컴파일 또는 모든 LOD 로드가 실패하면 scene.js는 절차적 마네킹(이전 얼굴 객체, `o.legacy`)과 이전 단계 라벨로 돌아간다.
- 장면 객체: `research-head` 소품 안의 `kind: 'eliane'` 객체 하나(`o.eliane`). 기존 `anim = 'head'` 경로로 hover 회전(`rotY`)을 받는다. WebGL `draw()`는 이 객체를 건너뛰고, 불투명 패스 직후 `drawFace()`가 `face/render.js`로 그린 뒤 `gl.useProgram(prog)`로 돌려준다. 렌더러는 끝날 때 텍스처 유닛 0을 활성으로, 자기 속성 배열을 꺼 둔다.
- 배치: 균일 스케일 3.12(v0.13 초안 2.4에서 +30%), 모델 y −0.218 m(받침 바닥)을 위 원판(y 0.995)에, 받침 바닥 중심(모델 z −0.069 m)을 소품 중심에. 윗면 y ≈ 2.08. 상수는 `ELIANE`.
- 받침대(`ELIANE.pedestal`): 같은 계단식 구성. 위 원판 = 흉상 받침 폭(0.342 m × 스케일) + 0.08(스케일 3.12에서 1.15), 아래 원판은 최대 0.19 바깥으로(판 안쪽 0.06까지), 그 간격이 0.08보다 좁아질 때만 판과 블록이 넓어짐(3.12에서 판 1.29, 블록 1.41). 놋쇠 명판은 블록 앞면을 따라감.
- Focus 보기: `focus = { saved }`. 진입은 패널 버튼 'Focus on Éliane'(`.touch-focus`, 소품 목록 `.touch-action`과 구분). 카메라 목표는 머리와 어깨 중앙, 화면 높이 1.45 단위(세로 화면은 폭 1.5 단위로 맞추고 패널 위로 올림). 확대 0.3–4, 기울기 −0.05–0.9, 좌우 회전은 정면 기준 ±1.25 rad(방 벽이 끼지 않게). 일반 보기의 확대 6–38과 기울기 0.27–1.35는 그대로(`zoomClamp`, `pitchClamp`, `yawClamp`). 패널은 이름, 부제, 설명 한 번, 8개 보기 버튼(`.stage-action`, `aria-pressed`). 보기 버튼은 손과 회전 반동 없이 바로 전환(`setFaceStage`), 흉상 클릭은 기존처럼 다음 단계. Escape와 ×는 저장한 카메라로 복귀, Overview와 다른 방 선택은 Focus 해제. 장면을 다시 열 때는 Focus 전 카메라를 기억.
- 스캔 라인 두께는 화면 픽셀 기준(`uScanW`, 약 3 px).
- 셰이더: 같은 정점 변환(uAxis → yaw → 위치), 같은 조명 입력(키 라이트와 `uKeyRect` 반전, 방 조명과 카메라 플래시, 스포트라이트 4개, 밤). 기본색 sRGB → 선형, 노멀 맵(탄젠트 공간, `normalTexture.scale`, 비트탄젠트 = cross(N, T) × w), metallicRoughness(G 거칠기, B 금속성), GGX + Smith + Schlick, 환경 반사는 Karis 근사, ACES filmic(노출 1.03) 후 sRGB. 툴바 Normals/Unlit 보기 지원.
- 텍스처: WebGL 1 밉맵을 위해 2의 거듭제곱이 아닌 맵(1536, 768, 384)은 다음 거듭제곱으로 확대 리샘플(내용 변경 없음). 뒤집기, 프리멀티플라이, 색 공간 변환 없이 업로드. 이방성 필터 최대 8.
- LOD: `face/lod.js` 경계 LOD1 88 px, LOD0 168 px(±12%). 실측 흉상 높이(스케일 3.12, 1280×800, DPR 1): 전체 집 약 62 px, 방 129 px, 방 최대 확대 183 px, Focus 599 px, Focus 최대 확대 1990 px(LOD0). 390 px 휴대폰: 방 77 px(LOD2), Focus 464 px(LOD0). 필요한 LOD가 로딩 중이면 가장 가까운 준비된 LOD를 그린다. Low poly 단계는 항상 LOD2, Papercraft 단계는 Papercraft GLB.
- 단계(`faceStage`, 8개 순환, `faceOf = v % 8`): 0 Rendered, 1 Clay, 2 Wireframe(고유 모서리 LINES, 화면 밀도에 따른 불투명도), 3 Low poly, 4 Point cloud(14,000점, 결정적 난수, 뒷면 점 제거), 5 Landmarks(68점 + 윤곽선), 6 Mocap markers(48점), 7 Papercraft. 스캔 라인 전환은 이전 단계를 스캔 아래(clip −1), 새 단계를 위(clip +1)로 두 번 그린다. 마네킹 대체 시 `legacyStage()`로 이전 번호에 대응.
- 기준점: `Eliane_LOD_anchors.json`의 해당 모델 `vertices × barycentric`을 로드한 정점으로 다시 계산(원본 xyz와 최대 오차 약 3×10⁻⁶ mm, Node 검사).
- CPU 대체: 흉상 객체에 `zb: -0.02`(받침 원판 뒤에 그려지지 않도록 정렬 보정, `onTop`과 같은 방식). LOD2(또는 Papercraft) 메시를 scene.js 형식(8 float)으로 바꾸고 기본색 맵 256 px 사본에서 삼각형별 색을 뽑아 `addFace(..., col)`로 칠한다. Rendered와 Papercraft 외 단계는 점토 색.
- 수치(로컬 Chrome, Intel UHD Graphics 770, ANGLE D3D11, 실측): 첫 표시 LOD2 받기와 파싱 약 46–69 ms, 업로드 약 35–75 ms. 그리기 호출 1(Rendered, Clay, Papercraft, Point cloud), 2(Wireframe, Low poly, Mocap markers), 3(Landmarks). 삼각형 2,993 / 9,796 / 28,748 / 790. 궤도 회전 중 약 60 fps(디스플레이 상한). GPU 메모리(추정): LOD2 약 7 MB, LOD1 약 13 MB, LOD0 약 29 MB(텍스처 밉맵 포함), 한 번 올린 LOD는 장면이 닫힐 때 해제.

## 알려진 기술 부채

- `projects.js.rooms`는 초기 5방(living/workshop/studio/utility/archive), `scene.js.plans`는 실제 6방. 실제 scene는 category 기반, fallback은 legacy room 기반. 향후 공통 room ID/메타데이터로 정리하고 기존 ID/링크 호환 보존.
- 3D 소품은 수동으로 코딩한 project ID 매핑. 새 프로젝트는 Gallery 및 방 목록에는 반영되지만 고유 3D 소품 자동 생성은 아님.
- README의 오래된 Explore/Next 문구와 v0.8 설명 충돌. 실제 동작을 우선하여 문서 갱신.
- 네이티브 WebGL 경로는 v0.9에서 로컬 Intel UHD Graphics 770(ANGLE Direct3D 11)으로 확인. 외장 GPU/모바일/Edge 미검증. 충돌/스키닝/완전한 IK/GLB 로딩/그림자 맵 없음.
- `scene.js`가 한 파일에 계속 커지고 있다(정리 후 약 5,300줄). 읽기 좋게 줄바꿈 · 섹션 제목은 달았지만 모듈 분리는 사용자 동의 후 별도 작업으로 진행.
- v0.10: `projects.js`는 공개 확인된 내용만 담는다(미확인 역할·연도는 필드 생략). 삭제된 id의 예전 링크는 'Project not available' 페이지, 저장 목록은 로드 시 존재하는 id만 남긴다. 프로젝트가 없는 3D 소품은 `project: null`로 단독 인터랙션. 언어 전환 미구현.
- CSS에 이전 버전 `.detail-grid`, `.facts`, `.intro` 등이 남아 있다. 삭제 시 현재 사용 여부 확인, 일괄 재설계 금지.
