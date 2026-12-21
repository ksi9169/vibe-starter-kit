# __NAME__ — 작업 맥락 및 인수인계 노트 (GEMINI.md)

> 전체 누적 작업 내역은 [`docs/CHANGELOG.md`](./docs/CHANGELOG.md), 참고 저장소 검증 기록은 [`docs/REFERENCES.md`](./docs/REFERENCES.md), 자동 생성 코드 위치 지도는 [`docs/CODEMAP.md`](./docs/CODEMAP.md)를 참고하세요.
> 개발 가드·탐색 명령: `npm run doctor`, `npm run find -- <키워드>`, `npm run codemap`, 새 PC 커밋 가드 활성화 `npm run hooks:install` (Windows PowerShell은 `npm.cmd`).

## 1. 프로젝트 개요 및 배포 환경
- **프로젝트명**: `__NAME__` (`__SLUG__`) — __DESC__
- **배포 도메인 (Cloudflare Workers)**: `https://__SLUG__.h1s.workers.dev`
- **GitHub 원격 저장소**: `https://github.com/ksi9169/__SLUG__`
- **원격 D1**: `__SLUG__-db` (`wrangler.jsonc`의 `database_id`를 `wrangler d1 create` 결과 ID로 교체)
- **기술 스택**:
  - **프론트엔드**: React 19 + Vite 8 + TypeScript + Tailwind CSS v4 (`Pretendard`, `lucide-react`, `react-router-dom`)
  - **백엔드**: Cloudflare Workers + Hono (`worker/index.ts`, `@cloudflare/vite-plugin` 통합 로컬 실행)
  - **DB**: Cloudflare D1 (`migrations/0001_init.sql`)

## 2. 최근 완료된 작업 내역
- `v0.1.0` (__DATE__): `new-web-app` 템플릿 생성 및 초기 구조 세팅.

## 3. 핵심 설계 철학 및 결정 맥락
- **UI 텍스트 규칙**: 모든 화면 레이블·버튼·카드 제목·표 머리글·드롭다운 옵션에 부연 설명용 괄호 표기 금지.
- **모바일·iOS Safari 대응**: `360px` 폭 기준 레이아웃, 입력창 `16px` 확대 방지, `min-h-dvh`, `useModalEffects` · `BackNav` 기본 탑재.
- **보안 및 무토큰 기본 운영**: 시크릿은 프론트엔드 하드코딩 금지(Worker Secrets 또는 `.dev.vars` 전용). AI 호출 기능이 있다면 운영자/사용자가 명시적으로 클릭할 때만 호출.

## 4. 다음 이어서 할 작업 (Next Steps)
1. `migrations/0001_init.sql`과 `worker/index.ts`, `src/App.tsx`를 핵심 도메인 스키마와 첫 화면으로 교체
2. 원격 배포 전 `npx wrangler d1 create __SLUG__-db` 실행 후 `wrangler.jsonc`의 `database_id` 반영
