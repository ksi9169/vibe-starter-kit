# 변경 이력 (CHANGELOG)

## `v0.2.0` (2026-12-21)
- 유형 B 최소 실행 템플릿(`templates/vite-react-hono-d1/`: React 19 + Vite 8 + Tailwind v4 + Hono + Cloudflare Workers + D1) 추가.
- 결정론적 새 프로젝트 생성기(`scripts/new-app.mjs`, `--type a|b`, `--dry-run`) 및 `npm run new` 추가.
- 새 웹앱 시작 전역 스킬(`skills/new-web-app/`: Plan-First 절차, 참고 카탈로그, 스택 규칙, GitHub 저장소 검증기 `check-repos.mjs`) 및 회귀 테스트(`new-app.test.mjs`, `check-repos.test.mjs`) 추가.

## `v0.1.0` (YYYY-MM-DD)
- 무의존 코드 분할(`src/app/`, `src/styles/`), 정적 점검(`doctor.mjs`), 버전 일괄 갱신(`bump-version.mjs`), 커밋 가드(`.githooks/pre-commit`) 초기 구성.
