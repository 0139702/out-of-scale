# Project Brief

## 정체성

Sun Cho의 영문 개인 포트폴리오. Graphics Engineer / Technical Artist 지망. Computer Graphics, Character Animation, Technical Art와 인터랙티브 경험을 중심으로 서비스디자인공학 및 컴퓨터과학의 프로젝트를 함께 소개한다. 사이트 자체도 그래픽스/테크니컬 아트 개인 프로젝트로 성장시킨다. 해외 채용 담당자가 몇 번의 클릭으로 핵심 역량을 볼 수 있어야 한다.

## 컨셉의 발전

초기 세 가지: (1) 사건 파일/추리 기록, (2) 장바구니에 작품 담기, (3) 서바이벌 예능 세트장 및 미니어처 세계. 최종 중심은 3번: 인공적 전시/세트장 공간(B) + 레트로 3D 렌더링(A) + 거대한 손. 1번은 Archive/문서 소품 아이디어, 2번은 Saved 북마크 및 향후 가방/장바구니 인터랙션으로 흡수. 별도 3가지 테마를 동등하게 개발하지 않는다.

OUT OF SCALE = 프로젝트/포트폴리오 경험 이름. Please touch. = 일반 전시의 Do not touch를 뒤집는 슬로건. 사람은 거대하고 집은 작다. 아기자기한 현 프로토타입의 매력을 유지하며, 장기적으로 조금 기묘한 방송 세트, 현대미술 전시, 고전 게임 느낌을 더한다. 사용자 레퍼런스 19장과 적용 방향은 `REFERENCES.md`.

## 사용자 흐름

- 빠른 열람: Work → Gallery → 검색/분류/중요도순 → 카드 → 상세 → Back.
- 공간 탐색: Work → Interactive → 집 전체 보기 → 방 선택 → 확대된 방에서 물건 만지기 → 프로젝트 라벨 → 동일 상세 페이지 → 이전 카메라 상태 복원.
- About: 소개, 학력, 관심 분야, CV 다운로드, Contact. 이메일/LinkedIn 등은 실제 값 확인 후 노출.
- 모든 프로젝트는 3D 오브젝트 제작 여부와 무관하게 Gallery에서 접근 가능. 3D 로딩 실패 시에도 접근 가능.

## 정보 구조

| 분류 | 대표 배치 |
|---|---|
| Selected Works (Living room) | 지원 직무와 연관성 높은 대표작; 다른 방과 중복 가능 |
| Graphics | 렌더링, 셰이더, 그래픽스 개인 실험 |
| Research | 공개된 연구 프로젝트만(논문 등 공개 이후 추가). 미공개 연구는 데이터, 문서, 저장소에 넣지 않는다 |
| Development | 웹, 앱, 게임 개발 (직무 직접 관련성이 낮아도 기술 프로젝트) |
| Design | 서비스, UX/UI, 시각 디자인, 퍼소나 |
| Side projects | IoT, 하드웨어, 소규모/기타 작업 |
| All / Saved | 열람 기능, 독립 방 아님 |

방의 크기·모양을 달리 하고 실제 집처럼 출입/벽 구조를 만든다. 프로젝트마다 방을 만들지 않는다. 여러 프로젝트를 컴퓨터, 게임기, 파일함, 책장 등 하나의 오브젝트로 열람할 수 있다. 미래의 72개 프로젝트에도 공간 개수를 제한한다. 증축/층 추가는 선택 사항.

## 현재 공개 프로젝트 (v0.11)

| priority | ID | 제목 | 분류 / 유형 | 3D 연결 |
|---|---|---|---|---|
| 10 | dangun | Dangun OpenGL Animation | Graphics / Individual (featured) | Graphics 방 CRT 워크스테이션 |
| 20 | yogijogi | Yogijogi | Development / Team (featured) | Development 방 경로 지도 컴퓨터 |
| 30 | speakat | Speakat | Development / Team (featured) | 거실 TV |
| 110 | service-robot | Service platform robot | Design / Team | Design 방 로봇 |
| 120 | smart-fridge | Smart refrigerator | Side projects / Team | Side projects 방 냉장고 |

Daily Graphics Lab과 OUT OF SCALE은 갤러리에서 제외한다(Daily Graphics Lab은 About의 Currently Learning 후보, OUT OF SCALE은 사이트 자체). 관련 3D 소품(CRT 워크스테이션, 하우스 모형, 셰이딩 조각)은 프로젝트 링크 없이 단독 인터랙션으로 유지한다. SDR Quatro-S 등 다음 공개 후보와 상세 명세는 로컬 전용 `local/docs/PORTFOLIO_CONTENT.md`에서 관리한다. 확인되지 않은 역할, 연도, 기술 태그는 쓰지 않고 필드를 생략한다.

위 순서·문구·팀 기여는 초안. 실제 프로젝트 목록과 우선순위는 사용자가 확정. 미확인 수치나 수상·연구 결과를 지어내지 않는다. 카드 역할 한 줄, 상세 안에서 기여를 자연스럽게 설명. 이미지를 중심으로 팀의 결과와 개인의 구현/의사결정을 구분한다. 고정 기여도 백분율 또는 별도 Contribution 패널은 사용하지 않는다.

## 확정 / 미정

확정: 두 모드, 공유 데이터, 모드 버튼 고정, 무채색 Gallery, Light/Dark/System, 중요도순, 이미지 중심 상세, About 통합, 방별 차별화, 실물처럼 작동하는 소품, 거대한 손. 

미정: 방의 최종 치수/배치 및 모델, 최종 조명과 레트로 셰이더, 실제 프로젝트 미디어, 한국어 언어 전환 UI, 손의 외형/리그, 개인 도메인, 공개 라이선스. 사용자 동의 전 임의 확정하지 않는다.
