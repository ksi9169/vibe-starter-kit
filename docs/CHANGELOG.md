# 변경 이력 (CHANGELOG)

## `v0.3.1` (2026-12-28)
- **유형 B `BackNav` v2 + `useBackStep` 승격 (`variants/vite-ts/src/lib/modalNav.ts`, `templates/.../src/lib/useModalEffects.ts`)**: `setRootBackHandler()`(이전 탭·홈 복귀), 2회차 뒤로가기 즉시 종료(`safeHistoryBack`), 모달 즉시 전환 시 `replaceState` 재사용 및 동시 언마운트 `history.go(-N)` 병합 정리, 내부 편집/선택 단계용 `useBackStep` 훅과 단위 테스트(`tests/modal-nav-ts.test.mjs`) 추가.
- **PWA 설치 가이드 무괄호 정리 (`modules/pwa-install-escape/PwaInstallGuide.tsx`)**: `메뉴(⋮)`·`공유(□↑)` 등 괄호 UI 레이블 제거로 `stack-rules.md`와 완전 정합화.
- **유형 B 템플릿 기본기 보강 (`templates/vite-react-hono-d1/`)**: `.gitignore`에 `*.tsbuildinfo` 추가, `src/index.css`에 모바일 공통 유틸(`.section-band`, `.sheet-handle`, `.safe-bottom`, `.nav-safe`, `.no-callout`)과 여러 줄 버튼 `whitespace-normal` 안내 주석 추가.
- **`new-web-app` 규칙 보강 (`skills/new-web-app/references/stack-rules.md`)**: PC 전용 목록 선택 강조(`md:`), 하단 안전영역 `calc(...)`, `React.lazy` 조건부 마운트, Workers Service Binding 및 프로덕션 시크릿 Fail-Closed 원칙 압축 반영.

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
