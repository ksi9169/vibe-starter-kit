# <표시 이름> — 작업 맥락 및 인수인계 노트 (GEMINI.md)

## 1. 프로젝트 개요 및 배포 환경
- **프로젝트명**: `<표시 이름>` (`<project>`) — 한 줄 설명
- **배포 도메인 (Cloudflare Workers)**: `https://<project>.h1s.workers.dev`
- **GitHub 원격 저장소**: `https://github.com/ksi9169/<project>`
- **기술 스택**: 바닐라 HTML/CSS/JS + Cloudflare Workers (필요 시 Supabase/GAS 추가)

## 2. 최근 완료된 작업 내역
*(최근 3건만 한 줄씩 요약, 전체 이력은 [docs/CHANGELOG.md](docs/CHANGELOG.md) 참조)*
- `v0.3.0` (2026-12-26): 공용 UX 유틸 5종(유형 A/B), `overflow-x: clip`, 선택 모듈 3종(`modules/`), `doctor.mjs` 강화(중복 `id`·`supabase/functions`·`.env` 2단계), 스킬 규칙·테스트 대폭 보강.
- `v0.2.0` (2026-12-21): `templates/vite-react-hono-d1/`, `scripts/new-app.mjs`, `skills/new-web-app/` (`check-repos.mjs` 포함) 및 회귀 테스트 추가.
- `v0.1.0` (YYYY-MM-DD): 초기 프로젝트 구조 및 스타터 키트 적용.

## 3. 핵심 설계 철학 및 결정 맥락
- **UI 텍스트 규칙**: 모든 화면 레이블·버튼·카드 제목·표 머리글·드롭다운 옵션에 부연 설명용 괄호 표기 금지.
- **보안 및 개인정보 보호**: 민감 API 키·시크릿은 프론트엔드 하드코딩 금지(Worker Secrets 또는 `.dev.vars` 전용). 공개 소통 공간 입력값은 `maskPersonalInfo`로 자동 마스킹.
- **모바일 UX 및 복원력**: 카카오톡 인앱 브라우저 외부 탈출, 시스템 뒤로가기(`BackNav`), 모달 드래그 오닫힘 방지(`bindBackdropClose`), 지수 백오프 재시도(`fetchWithRetry`) 기본 탑재.

## 4. 다음 이어서 할 작업 (Next Steps)
- `src/app/020-*.js`에 핵심 기능 구현 시작.

## 5. 코드 지도 및 작업 규칙
- **코드 지도**: `npm run codemap`으로 자동 생성되는 [docs/CODEMAP.md](docs/CODEMAP.md) 참조.
- **분할 소스 수정 원칙**: `app.js`·`styles.css`는 생성 파일이다. **수정은 `src/app/*.js`·`src/styles/*.css`에서만** 하고, 수정 후 `npm.cmd run build` → `npm.cmd test`를 실행한다.
- **신규 조각 추가**: `NNN-kebab-name.js` 형식으로 번호 사이에 끼워 넣는다(예: `020-feature.js`를 `990-boot.js` 앞에 추가). CSS 조각의 **순서 변경 및 조각 간 규칙 이동은 금지**하며, 새 스타일은 마지막 번호 뒤에 추가한다.
- **릴리스 버전 갱신**: `npm.cmd run version:bump -- --patch`로 `package.json` + `index.html ?v=` (+ `sw.js` `CACHE_NAME`)를 일괄 갱신한다.
- **디버깅·탐색**: 에러 줄 번호 역추적은 `npm.cmd run locate -- app.js:<줄>:<열>`, 함수 검색은 `npm.cmd run find -- <키워드>`.
- **새 PC 커밋 가드 활성화**: `npm.cmd run hooks:install`.
