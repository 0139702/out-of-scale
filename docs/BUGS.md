# 버그 및 검증 목록

## P0 — Work ↔ About 전환 시 화면 흔들림 — 해결 (v0.8.1, 2026-12-22)

증상: Work와 About을 왕복하면 화면이 흔들림 (사용자 보고, Windows Chrome).

### 검증된 원인

Windows Chrome의 **일반(클래식) 스크롤바(15px)** 가 페이지 높이에 따라 나타났다 사라지면서, 가운데 정렬된 header / main / footer의 기준 폭(`clientWidth`)이 바뀌어 상단바 전체가 **좌우 7.5px** 점프했다.

- Interactive는 스크롤이 없음(스크롤바 없음), About은 창 높이에 따라 스크롤 있음/없음, Gallery와 상세는 대체로 스크롤 있음. 따라서 Interactive ↔ About은 거의 항상, Gallery ↔ About은 창이 충분히 클 때(예: 1280×1100, 1600×900) 흔들렸다.
- 헤더 높이(69px), `ResizeObserver`, `route()`의 `scrollTo`, 폰트 교체, 중간 프레임은 원인이 아님을 프레임 단위 측정과 Chrome 트레이싱 스크린샷으로 확인. 3D 라벨이 마운트 직후 좌상단에 한 번 레이아웃되는 Layout Shift 기록이 있었지만 실제로 그려지는 프레임에는 나타나지 않음(수정 불필요, 참고 기록).

### 수정 (`style.css`)

```css
html{scrollbar-gutter:stable}
@supports not (scrollbar-gutter:stable){html{overflow-y:scroll}}
html:has(body[data-view=house]){background:#dbd9d1}            /* + Dark: #13151b */
```

모든 경로에서 스크롤바 자리를 항상 예약한다. Interactive에서는 예약된 15px 영역을 3D 장면 배경색(WebGL clear color와 동일)으로 칠해 전체 화면 느낌을 유지한다. `100vw`, `overflow:hidden`, 전환 애니메이션은 사용하지 않았다.

### 테스트 결과 (로컬, Windows 10, Chrome 159, Chrome DevTools Protocol로 자동 측정)

| 창 크기 | 수정 전 브랜드 x 위치 | 수정 후 |
|---|---|---|
| 1280×800 | Gallery/About 68.5 ↔ Interactive 76 | 모든 경로 68.5 고정 |
| 1280×1100 | Gallery 68.5 ↔ About/Interactive 76 | 68.5 고정 |
| 1600×900 | 228.5 ↔ 236 | 228.5 고정 |
| 900×700 | nav 617.7 ↔ 632.7 | 617.7 고정 |
| 1366×768 | — | 111.5 고정 |

경로: Gallery → About → Gallery → Interactive → About → Interactive → 상세 → Interactive → Gallery. 가로 스크롤 없음, 모드 버튼 위치 고정, Gallery 세로 스크롤 정상. Interactive 오른쪽 예약 영역 픽셀 = 장면 배경 픽셀 (Light 219,217,209 / Dark 19,21,27).

미검증: 실제 GitHub Pages 배포본(수정이 아직 push되지 않음), Edge, macOS/모바일 실기기. 오버레이 스크롤바 환경에서는 원래 흔들림이 없으므로 영향 없음.

테스트 주의: Chrome을 `--hide-scrollbars` 스위치(값과 무관)로 실행하면 스크롤바가 사라져 이 버그가 재현되지 않는다. 헤드리스/자동화 검증 시 이 스위치를 쓰지 말 것.

## 기타 우선순위

| 우선 | 항목 | 상태/완료 조건 |
|---|---|---|
| P1 | 실제 GPU 렌더링 | v0.9: 로컬 Windows Chrome 159 + Intel UHD Graphics 770 (ANGLE Direct3D 11) WebGL 경로에서 6방·손·조명·텍스처·CRT 효과 정상 확인. Edge, 외장 GPU, 모바일 GPU 미검증 |
| P1 | 터치/드래그 충돌 | v0.9: pointerup/cancel에서 pointer capture 해제. 마우스 drag/키보드 이동 자동 확인. 실제 터치·핀치 미검증 |
| P1 | 모바일 UI 오버랩 | v0.9: 360–440px에서 상태 문구와 All projects/Saved가 겹치던 문제(v0.8부터 존재) 수정. 360/390/414/480/600/720px 겹침 없음 자동 확인. 실기기 터치 미검증 |
| P1 | 현재 모드 중복 클릭 | 불필요한 dispose/mount 여부 확인, 상태 보존 |
| P2 | room 데이터 중복 | 실제 6방과 2D fallback 분류를 일치 |
| P2 | 콘텐츠 초안 | 메타 중복, 미확인 역할, 실제 이미지/CV/연락처 수정 |
| P2 | 새로고침 상태 | 테마/북마크 지속 및 세션 조작 초기화 의도 확인 |

버그 수정 후 관련 회귀: Gallery search/filter/sort/saved, detail/back, About, theme, Interactive 방/오브젝트/Tidy up, fallback, 키보드, reduced motion. 테스트하지 않은 항목은 미검증으로 남긴다.
