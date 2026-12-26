# 변경 이력 (CHANGELOG)

## `v0.3.0` (2026-12-26)
- **공용 UX 유틸 5종 추가 (`src/app/010-utils.js`, `variants/vite-ts/src/lib/uxUtils.ts`)**: 한글 초성 즉시 검색(`extractChoseong`·`matchesSearchQuery`), KST 날짜(`getTodayKST`·`formatDateYMD`), 기본 접힘·열림 기억(`createExpandedStore`), 활성 칩 중앙 스크롤(`scrollActivePillIntoView`), 안전한 전화 링크(`sanitizeTelHref`) 탑재.
- **기본 CSS 정교화 (`000-base.css`, `templates/.../src/index.css`)**: `overflow-x: hidden` → `overflow-x: clip` 교체(`position: sticky` 보존), `100dvh`, iOS `16px` 확대 방지, `.has-active-flag` 활성 점 추가.
- **실전 검증 선택 모듈 3종 신설 (`modules/`)**: `pwa-install-escape`(PWA 설치 감지 + 카톡·네이버 인앱 탈출), `onboarding-tutorial`(디모데 최신 5단계 하이브리드 온보딩 오버레이 + `tutorial.css`), `feedback-hub`(킵타임 공식 `widget.js` A안 + 디모데 API 클라이언트 B안, 실키 비포함).
- **`doctor.mjs` 가드 강화 (유형 A/B)**: HTML 중복 `id` 검출, `html/body overflow-x: hidden` 경고, 유형 B `supabase/functions/` 시크릿 스캔 및 `.env` 미무시·Git 추적 2단계 차단 추가.
- **전역 스킬·규칙 업그레이드 (`skills/new-web-app/`, `skills/apply-starter-kit/`)**: Phase 2.5 인터랙티브 UI 시안 선확정, 모바일 풀블리드·단일 `⋯`/`+`·달력 Wave C·기본 접힘 토글 규칙, macOS/Windows 듀얼 안내 및 `modules.md` 완료 승격 반영.
- **회귀 테스트 확장 (`tests/utils.test.mjs`, `tests/modules.test.mjs`, `kit-scripts.test.mjs`, `new-app.test.mjs`)**: Node TS 직접 실행 기반 모듈 테스트 및 유형 A↔B 유틸 교차 검증 추가.

## `v0.2.0` (2026-12-21)
- 유형 B 최소 실행 템플릿(`templates/vite-react-hono-d1/`: React 19 + Vite 8 + Tailwind v4 + Hono + Cloudflare Workers + D1) 추가.
- 결정론적 새 프로젝트 생성기(`scripts/new-app.mjs`, `--type a|b`, `--dry-run`) 및 `npm run new` 추가.
- 새 웹앱 시작 전역 스킬(`skills/new-web-app/`: Plan-First 절차, 참고 카탈로그, 스택 규칙, GitHub 저장소 검증기 `check-repos.mjs`) 및 회귀 테스트(`new-app.test.mjs`, `check-repos.test.mjs`) 추가.

## `v0.1.0` (YYYY-MM-DD)
- 무의존 코드 분할(`src/app/`, `src/styles/`), 정적 점검(`doctor.mjs`), 버전 일괄 갱신(`bump-version.mjs`), 커밋 가드(`.githooks/pre-commit`) 초기 구성.
