# 배포 및 개발 환경

- GitHub: https://github.com/0139702/out-of-scale
- GitHub Pages: https://0139702.github.io/out-of-scale/#/
- 현재 사용자 로컬: `C:\Users\Sun\Documents\Projects\out-of-scale` (Windows, VS Code).
- 기존 GitHub 프로필 저장소 `0139702/0139702`와 분리. 사용자는 `out-of-scale` 이름으로 생성 및 공개 URL 접속 성공. `0139702.github.io` 저장소를 새로 만들거나 변경할 필요 없음.

## 로컬 실행

```powershell
cd C:\Users\Sun\Documents\Projects\out-of-scale
python -m http.server 8000
```

http://localhost:8000/#/ 에서 확인. 현재 정적 사이트이므로 빌드 불필요. `index.html`은 저장소 루트. `projects.js` → `scene.js` → `app.js` script 순서를 유지. 파일 상대경로는 `/out-of-scale/` 하위에서도 동작해야 함. 프로젝트 URL은 hash 기반으로 유지해 새로고침 404를 피함.

## Portfolio Studio (로컬 편집기)

```powershell
cd C:\Users\Sun\Documents\Projects\out-of-scale\studio
npm install   # 처음 한 번
npm start     # http://127.0.0.1:4173/
```

Studio는 `projects.js`와 `assets/`만 쓰고 Git 명령은 실행하지 않는다. `lib/katex/`는 공개 사이트 파일이라 Git에 두고 배포한다(KaTeX 버전을 바꿀 때만 `npm run vendor`로 다시 생성). `_config.yml`이 `vendor/`를 빌드에서 제외하므로 이 폴더 이름을 `vendor/`로 바꾸지 않는다. 쓰기 후 Source Control에서 변경을 확인하고 직접 commit/push. 자세한 내용은 `docs/STUDIO.md`.

배포 제외: 루트 `_config.yml`의 `exclude`로 `studio/`, `local/`, `docs/references/`, `docs/previews/`, `node_modules/`를 Pages(Jekyll) 빌드에서 뺀다. `.nojekyll`을 추가하면 이 설정이 무시되므로 추가하지 않는다. push 후 `https://0139702.github.io/out-of-scale/studio/server.mjs`가 404인지 확인. 2026-12-28 배포본에서 확인: `studio/`, `local/`, `HANDOFF_START.md`, `package.json`, `_config.yml`은 404, `lib/katex/`, `demos/`, `face/`, Éliane LOD 파일은 200. Pages는 `main`에서 배포되며 push 후 약 1~2분 뒤 반영됐다.

## Git 운영 (제안)

현재 solo 개발: main=공개 안정 버전, 기능 브랜치=실험. develop은 필수 아님. 첫 작업 예시:

```powershell
git status
git switch -c fix/navigation-layout-shift
# 실제 수정/테스트 후
git add style.css
git commit -m "fix: stabilize layout across navigation"
```

문서 커밋은 `docs: document portfolio design and development handoff`. 사용자 확인 후 병합/Push. `feat/hand-interaction`, `feat/retro-rendering`, `feat/project-content` 등. 태그는 필요에 따라 v0.8.0/v0.9.0. 기존 태그와 원격 상태를 먼저 확인.

GitHub Pages 설정은 Settings → Pages → Deploy from a branch → main / root가 기존 안내였음. 실제 배포 설정은 사용자 화면에서 확인. 초기 404 후 정상 접속을 사용자 확인. Actions에서 배포 상태 확인. 개인 도메인은 선택이며 GitHub Pages에 나중에 연결 가능; 구매/이전 결정되지 않음.

## 공개 주의

- 이 handoff의 `docs/references`는 제3자 이미지 및 사용자 디자인 시안을 담은 내부 개발 참고용. 공개 저장소에 그대로 커밋하거나 배포하지 말 것. 아래처럼 로컬 제외 규칙을 두거나 이미지 패키지는 저장소 외부에 보관. `.gitignore`는 이미 추적 중인 파일에는 적용되지 않는다.
- 예시 `.git/info/exclude` 또는 `.gitignore`: `docs/references/`, `docs/previews/` (사용자가 공개 승인한 자체 제작 스크린샷만 별도 관리 가능).
- 공개 연구 결과/모델/원본 데이터는 지도교수 및 팀 권한 확인. API key, 비밀번호, 개인 정보 금지. 실제 프로젝트 미디어와 CV의 공개 범위 검토.
- 3D 모델: 공개 파일은 `assets/models/eliane/`(LOD0 2.27 MB, LOD1 0.94 MB, LOD2 0.40 MB, Papercraft 0.18 MB, 기준점 JSON 0.11 MB)만. High Poly(15.7 MB), ZIP, 렌더, 오프라인 뷰어는 `docs/local-assets/`에 두며 `.gitignore`와 `_config.yml`에서 제외. 모델은 상대 경로로 필요할 때만 받는다.
- GitHub Pages 사이트 용량/대역폭 제한과 큰 영상·모델 최적화 고려. 압축 이미지 WebP, 필요시 영상 외부 호스팅, 3D lazy loading. 실제 페이지 배포 완료와 GPU 성능 검증은 별개.
