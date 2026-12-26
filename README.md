# Vibe Starter Kit (무의존 모듈형 웹앱 스타터 키트)

킵타임(KEEPTIME)과 출결시스템에서 검증된 **외부 패키지 0개** 기반 코드 분할·정적 점검·버전 관리·커밋 가드·전역 규칙 기본값 세트입니다.

> **요구 환경**: Node.js `>= 22` (Windows PowerShell 실행 정책 환경에서는 `npm` 대신 `npm.cmd` 사용)

## 포함 구성

| 경로 | 역할 |
|---|---|
| `scripts/build-bundles.mjs` | `src/app/NNN-*.js` → `app.js`, `src/styles/NNN-*.css` → `styles.css` 자동 결합 |
| `scripts/split-sources.mjs` | 기존 대용량 `app.js`/`styles.css` 결정론적 분할기 (`--suggest`, `--plan`, `--check-bundle`, 바이트 동일·경계 컴파일 검증) |
| `scripts/locate-line.mjs` | 번들 줄 번호(`app.js:N:C`, URL+쿼리 포함) ↔ 원본 조각 양방향 역추적 |
| `scripts/find-fn.mjs` | 함수 선언·화살표 함수 키워드 검색 (파일·줄 범위·길이 즉시 출력) |
| `scripts/gen-codemap.mjs` | `docs/CODEMAP.md` 경량 코드 위치 지도 자동 생성 (`npm run build` 연동) |
| `scripts/doctor.mjs` | 1초 정적 점검 (번들·구문·다중 HTML/정수 버전·중복 `id`·인라인 핸들러·`sticky` 경고·`.assetsignore`·`.claspignore`·전 구간 시크릿) |
| `scripts/bump-version.mjs` | `package.json` · 루트 HTML `?v=` 전체(`--init`·정수/semver) · `sw.js` · `build.gradle` 일괄 갱신 |
| `variants/vite-ts/` | Vite/React/TS 프로젝트용 선별 적용 세트 (`doctor`·`supabase/functions`·`.env` 2단계 가드, `find-fn`, `codemap`, `pre-commit`, `modalNav.ts`, `uxUtils.ts`) |
| `templates/vite-react-hono-d1/` | 유형 B 새 웹앱 최소 실행 템플릿 (React 19 + Vite 8 + Tailwind v4 + Hono + Cloudflare Workers + D1) |
| `modules/` | 실전 검증 선택 조립 모듈 (`pwa-install-escape`, `onboarding-tutorial`, `feedback-hub` — 1차 스캐폴딩 비포함) |
| `scripts/new-app.mjs` | 새 프로젝트 결정론적 생성기 (`--type a` 바닐라 / `--type b` React+Hono+D1, `--dry-run` 지원) |
| `skills/apply-starter-kit/` | 기존 프로젝트에 계획 우선(Plan-First)으로 적용하는 Antigravity 전역 스킬 원본 |
| `skills/new-web-app/` | 새 웹앱 시작(질문→참고 검증→계획 승인→스캐폴딩→첫 화면 검증) Antigravity 전역 스킬 원본 |
| `scripts/install-hooks.mjs` | `.githooks/pre-commit` 활성화 및 실행 권한(`+x`) 보정 |
| `scripts/init-project.mjs` | 새 프로젝트 영문명·표시 이름·설정 파일 일괄 초기화 |
| `scripts/gen-brand-assets.ps1` | `.NET System.Drawing` 기반 `og-card.png`(1200×630) 및 앱 아이콘 3종 자동 생성 |
| `.githooks/pre-commit` | 커밋 직전 `doctor.mjs` + 번들 스테이징 누락 자동 차단 가드 |
| `_headers` | Cloudflare 기본 보안 HTTP 헤더 (`nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`) |
| `src/app/010-utils.js` | 공용 `maskPersonalInfo` · `fetchWithRetry` · 초성 검색 · KST 날짜 · `createExpandedStore` · 활성 칩 정렬 · `sanitizeTelHref` |
| `src/app/015-modal-nav.js` | 시스템 뒤로가기(`BackNav`) · 모달 드래그 오닫힘 방지(`bindBackdropClose`) |
| `tests/helpers/app-sandbox.mjs` | IIFE 내부 함수를 단위 테스트로 노출하는 Node `vm` 샌드박스 로더 |
| `tests/tooling/kit-scripts.test.mjs` | 스타터 키트 스크립트 회귀 테스트 |

## 새 프로젝트 시작 방법

### 방법 1. 생성 스크립트(`new-app.mjs`)로 바로 생성 (추천)
```bash
# 유형 B (React 19 + Vite 8 + Tailwind v4 + Hono + D1)
npm run new -- --type b --slug <영문-프로젝트명> --name "<표시 이름>" --desc "<한 줄 설명>" --dest "<부모 폴더>"

# 유형 A (바닐라 무의존 웹앱)
npm run new -- --type a --slug <영문-프로젝트명> --name "<표시 이름>" --desc "<한 줄 설명>" --dest "<부모 폴더>"
```
*(Windows PowerShell에서는 `npm` 대신 `npm.cmd`를 사용하고, `--dry-run`으로 예정 파일 목록을 미리 볼 수 있습니다.)*

### 방법 2. GitHub 템플릿으로 바닐라 저장소 생성
```powershell
gh repo create ksi9169/<영문-프로젝트명> --public --template ksi9169/vibe-starter-kit --clone
cd <영문-프로젝트명>
```

### 2. 프로젝트 이름 초기화 및 브랜드 에셋 생성
```powershell
npm.cmd run init -- <영문-프로젝트명> "<표시 이름>"
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\gen-brand-assets.ps1 -Title "<표시 이름>" -Subtitle "<한 줄 설명>"
npm.cmd run hooks:install
npm.cmd run build
npm.cmd test
```

### 3. 비공개 내부망 앱이라면
`_headers`의 `/*` 블록 아래에 다음 줄을 추가해 검색엔진 색인을 차단하세요:
```
  X-Robots-Tag: noindex, nofollow
```

## 주요 명령어 (PowerShell 기준)

```powershell
npm.cmd run build                        # src/ → app.js, styles.css 생성 + CODEMAP.md 갱신
npm.cmd run check                        # 번들 동기화 여부만 확인
npm.cmd run doctor                       # 1초 정적 무결성 점검
npm.cmd test                             # doctor + tests/**/*.test.mjs 실행
npm.cmd run locate -- app.js:120:15      # 브라우저 스택 형식 그대로 원본 조각·줄 역추적
npm.cmd run locate -- css 80             # styles.css:80 → 원본 CSS 조각 확인
npm.cmd run find -- mask                 # 함수명 키워드로 파일·줄 범위·길이 즉시 검색
npm.cmd run codemap                      # docs/CODEMAP.md 수동 갱신
npm.cmd run version:status               # 현재 버전 정합성 확인
npm.cmd run version:bump -- --patch      # 패치 버전 +1 일괄 갱신 (sw.js 캐시 포함)
npm.cmd run version:bump -- --patch --dry-run  # 수정 없이 미리보기
npm.cmd run hooks:install                # 새 PC에서 pre-commit 가드 활성화
```

## 다른 PC에 전역 스킬 설치 (한 줄)

### `apply-starter-kit` (기존 프로젝트 적용용)
- **Windows PowerShell**:
```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.gemini\config\skills\apply-starter-kit" | Out-Null; Copy-Item "skills\apply-starter-kit\SKILL.md" "$env:USERPROFILE\.gemini\config\skills\apply-starter-kit\SKILL.md" -Force
```
- **macOS / Linux**:
```bash
mkdir -p ~/.gemini/config/skills/apply-starter-kit && cp skills/apply-starter-kit/SKILL.md ~/.gemini/config/skills/apply-starter-kit/SKILL.md
```

### `new-web-app` (새 웹앱 시작용)
- **Windows PowerShell**:
```powershell
Copy-Item -Recurse -Force "skills\new-web-app" "$env:USERPROFILE\.gemini\config\skills\"
```
- **macOS / Linux**:
```bash
mkdir -p ~/.gemini/config/skills && rm -rf ~/.gemini/config/skills/new-web-app && cp -R skills/new-web-app ~/.gemini/config/skills/new-web-app
```

## Cloudflare Workers + Supabase 변형 안내
기본 `wrangler.jsonc`는 정적 웹 프로젝트용(`"assets": { "directory": "." }`)입니다.
`worker.js`와 Cron Keep-Alive가 필요하면 `wrangler.jsonc`에 `"main": "worker.js"`, `"assets": { "directory": ".", "binding": "ASSETS" }`, `"triggers": { "crons": ["0 0 */3 * *"] }`를 추가하세요.
