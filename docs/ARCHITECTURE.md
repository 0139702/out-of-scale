# 기술 구조 — v0.9 로컬 코드 기준 (v0.8 배포본 + 미배포 변경)

분석한 ZIP: `out_of_scale_v08_source.zip`. 파일 크기(app.js 12847, index.html 1850, projects.js 5443, README.md 5693, scene.js 47494, style.css 16181 bytes)는 사용자가 로컬 `ls`로 보여준 것과 일치. 원격 커밋 자체는 확인하지 못함.

## 파일

| 파일 | 책임 |
|---|---|
| index.html | 공통 상단바, #main, footer, 초기 테마, script 순서 |
| style.css | 공통 디자인 시스템, 갤러리, 상세, About, 3D 오버레이 |
| projects.js | `window.PORTFOLIO`: settings, profile, rooms, projects |
| app.js | 해시 라우팅, 카드, 검색/필터/정렬, 북마크, 테마, 장면 수명주기 |
| scene.js | 독립 `window.OOSScene.mount`, 절차적 메시, 카메라, WebGL/CPU fallback, 선택, 라벨, 손, 상태 |
| README.md | 실행/기능 설명 (v0.7 문구 일부와 v0.8 추가사항이 공존) |

Vanilla JavaScript, HTML, CSS. 현재 npm, 빌드, React, Three.js, 서버, 데이터베이스 없음. 외부 의존성은 선택적 CDN 폰트. 초기에는 Three.js/React Three Fiber/TypeScript/Blender를 검토했으나 오프라인 제약으로 네이티브 WebGL을 직접 구현. 마이그레이션은 필요와 사용자의 동의에 따라 결정, 현재 기능을 삭제하지 않는다.

## 데이터 계약

`settings.interactiveReady: false` → 초기 gallery, 버튼 순서 gallery/house. true → 초기 house, 순서 house/gallery. `settings.handStyle`('paper' 기본 / '3d')와 `settings.handImages`(자세별 `{src, anchor:[u,v], size}`, 기본 null)는 app.js가 `OOSScene.mount` 옵션으로 넘긴다. `profile`에는 name, headline, bio, education, github, email, resume (linkedin 옵션). 이메일/CV는 현재 비어 있음.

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

위 예시는 가상의 데이터 구조 설명. `teamSize`, `duration` 옵션. `contributions`, `role`, `status`, `art`, `color` 등 이전 필드도 남아 있으나 별도 기여 박스는 없음. `content`가 없으면 cover/body/placeholder 블록을 자동 생성. 이미지 `ratio:'wide'`는 빈 자리 비율용(실제 이미지는 원본 비율). `storyBlock()`은 image/text/video만 처리; 새 유형은 명시적으로 추가. `links`와 `tags` 배열은 현 코드에서 필요. 상대 경로 사용, 사용자 입력은 `esc()`로 이스케이프. 외부 링크 URL 검증은 추후 보강.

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

v0.9.2: `geometry()`에 `frustum`(램프 갓), `cup`(두께 있는 컵/화분, 안쪽 바닥 포함), `torus`(손잡이·테이프·화분 테두리) 추가. 앞의 둘은 단면을 회전시키는 lathe, CPU 렌더러는 일반 삼각형 경로로 그린다. `add()`는 `opt.axis`(3×3 column-major, 모듈 수준 `axisRot`/`RZ`/`RX`)와 `opt.part`를 받고 만든 객체를 반환한다. 소품 빌더: `cabinetProp`(속이 빈 몸체 + 서랍마다 앞판·손잡이(`part:'front'`)·트레이·`drawerFill` 내용물, `o.drawer=i`, yaw 회전, `front` 방향 벡터로 슬라이드, 닫히면 앞판 외 숨김), `chairProp`(`pull`, `front`), `plantProp`(`part:'foliage'`). 새 action: drawer / chair / book / table / plant / ball. `act(p, point)`는 포인터가 맞은 지점(`pick`이 반환)을 받아 서랍 높이를 고른다. 다음 서랍은 손이 닿기 전 연타에도 순서가 맞도록 `p._intent`(가장 최근 의도 상태, Tidy 때 초기화)에서 계산한다. 냉장고 문 스프링은 열림 양(0–1.35)을 쫓고 0을 바닥으로 둬서 닫힐 때 문틀을 넘지 않는다. CPU painter sort 전용 깊이 보정 `zb`(`onTop()` 안에서 만든 물체는 큰 받침면보다 늦게 그림, WebGL은 무시). 종이 손 소매 띠: `drawSleeve()` 텍스처 + `sleeveStrip` 평면, `drawHandCard`가 `sleeve{from,dir,width}`를 반환, `fitCard(img,anchor,sleeve)`는 사진용 sleeve를 같은 좌표로 변환.

WebGL 셰이더는 월드 좌표, normal, UV, procedural pattern, local light, emissive, alpha, debug. 실패 시 동일 메시를 Canvas 2D CPU painter sort로 투영. 깊이 순서/텍스처/조명 차이와 성능 한계가 있다. 최종 실패 시 2D 방 UI. CPU=Central Processing Unit(중앙 처리 장치), GPU=Graphics Processing Unit(그래픽 처리 장치).

## 알려진 기술 부채

- `projects.js.rooms`는 초기 5방(living/workshop/studio/utility/archive), `scene.js.plans`는 실제 6방. 실제 scene는 category 기반, fallback은 legacy room 기반. 향후 공통 room ID/메타데이터로 정리하고 기존 ID/링크 호환 보존.
- 3D 소품은 수동으로 코딩한 project ID 매핑. 새 프로젝트는 Gallery 및 방 목록에는 반영되지만 고유 3D 소품 자동 생성은 아님.
- README의 오래된 Explore/Next 문구와 v0.8 설명 충돌. 실제 동작을 우선하여 문서 갱신.
- 네이티브 WebGL 경로는 v0.9에서 로컬 Intel UHD Graphics 770(ANGLE Direct3D 11)으로 확인. 외장 GPU/모바일/Edge 미검증. 충돌/스키닝/완전한 IK/GLB 로딩/그림자 맵 없음.
- `scene.js`가 한 파일에 계속 커지고 있다(v0.9.2 약 90KB). 모듈 분리는 사용자 동의 후 별도 작업으로 진행.
- `projects.js`에 임시 내용, `Research · Research` 중복, 'scope to confirm' 표기. 공개용 실제 콘텐츠 작성 전 정리. 언어 전환 미구현.
- CSS에 이전 버전 `.detail-grid`, `.facts`, `.intro` 등이 남아 있다. 삭제 시 현재 사용 여부 확인, 일괄 재설계 금지.
