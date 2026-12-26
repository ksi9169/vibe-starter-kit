---
name: apply-starter-kit
description: >-
  Plan-first tool for adopting Vibe Starter Kit (ksi9169/vibe-starter-kit) in any web
  project. Always runs a read-only audit first (tech stack, remote owner, clean git tree,
  Cloudflare .assetsignore exposure, GAS .claspignore, HTML/version scheme, line counts,
  and deterministic split-sources --suggest preview) and writes an implementation plan
  artifact for explicit user approval BEFORE modifying, splitting, committing, or pushing
  any target project files. Use whenever the user asks to apply the starter kit, plan or
  perform code splitting, or add doctor/pre-commit/codemap tooling.
---

# Apply Starter Kit Skill (`vibe-starter-kit` — Plan-First)

이 스킬은 **계획 우선(Plan-First) 승인 게이트** 방식으로 동작합니다.
사용자가 **"스타터키트 적용해줘"**, **"코드 분할해줘"**, **"doctor / pre-commit 붙여줘"**라고 요청해도 **절대 대상 프로젝트의 파일을 바로 수정·분할·커밋하지 않고**, 먼저 읽기 전용 진단과 맞춤 적용 계획서를 작성해 승인을 받은 뒤에만 실행합니다.

- **기준 템플릿 저장소**: `https://github.com/ksi9169/vibe-starter-kit`
  - 로컬 우선 경로 (Windows): `C:\Users\삼성\Documents\바이브 코딩\스타터키트`
  - 로컬 우선 경로 (macOS): `/Users/h1s/vibe-coding/00. 공통·환경설정/vibe-starter-kit`
  - 로컬에 없으면 임시 폴더에 `git clone --depth 1 https://github.com/ksi9169/vibe-starter-kit`로 받아 사용합니다.
- **OS별 실행 규칙**:
  - Windows PowerShell: `.ps1` 래퍼 차단 방지를 위해 항상 `npm.cmd`, `npx.cmd`를 사용합니다.
  - macOS: 비대화형 셸에서 Homebrew Node를 찾도록 필요 시 `export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"`를 선행합니다.

---

## Phase 1 — 읽기 전용 진단 및 계획서 작성 (필수, 파일 수정 0건)

이 단계에서는 대상 프로젝트의 어떤 파일도 생성·수정·삭제·커밋하지 않습니다.

### 1.1 사전 안전 점검 (읽기 전용)
1. **원격 저장소 소유자 확인**: `git remote get-url origin`이 `ksi9169/*`가 아니면(외부 협업/타인 저장소) 경고하고 계속 진행할지 질문에 포함합니다.
2. **작업 폴더 청결도 확인**: `git status --short`에 미커밋 변경이 있으면 먼저 정리할지 계획서에 명시합니다.
3. **배포·백엔드 구성 확인**:
   - `wrangler.jsonc`의 `assets.directory`가 `.`이면 `.assetsignore`에 `src`, `scripts`, `tests`, `docs`, `package.json`, `.githooks`, `*.md`, (있으면) `worker.js`가 모두 포함되어 있는지 점검합니다.
   - `.clasp.json`의 `rootDir`가 `.`이면 `.claspignore`에 `**/**` 화이트리스트가 있는지 점검합니다.
   - `.github/workflows/` 자동 배포 여부를 확인해 `main` 직푸시 위험을 체크합니다.
4. **기술 스택 판별**:
   - **유형 A (바닐라 웹앱)**: `vite.config.*`·`nuxt.config.*` 없고 `app.js`/`styles.css`/루트 `*.html` 중심
   - **유형 B (Vite / React / TypeScript 앱)**: `vite.config.ts`/`js` 또는 `tsconfig.json` 존재
   - **유형 C (다중 모듈 HTML + GAS 앱)**: `tools/verify-modules.mjs` 등 자체 모듈 체계 존재
5. **구조·버전·줄 수 점검 (유형 A)**:
   - 루트 `*.html` 전체가 로드하는 로컬 `<script src>`·`<link href>` 목록과 `?v=` 표기 방식(없음 / 정수 `36` / semver `1.2.3`) 확인
   - `app.js` 구조(IIFE / 최상위 전역 / 클래스 본문)와 `app.js`·`styles.css` 줄 수 확인

### 1.2 분할 후보 자동 분석 (유형 A, 2,500줄 초과 파일만)
- **2,500줄 이하 파일은 분할하지 않습니다.** (가드·도구만 적용)
- 2,500줄 초과 파일(`app.js` 또는 `styles.css`)이 있으면 키트의 `scripts/split-sources.mjs --suggest <파일>`을 읽기 전용으로 실행해 **깨끗한 경계 후보와 조각 목차(파일명·줄 수·시작 마커)**를 산출합니다.

### 1.3 맞춤 적용 계획서 아티팩트 작성 및 승인 대기
아티팩트(`request_feedback: true`, `user_facing: true`)로 아래 내용을 포함한 계획서를 작성하고 **사용자의 명시적 승인을 기다리며 턴을 종료합니다**:
- 판별된 유형(A/B/C)과 근거
- 발견된 사전 위험 요소(`.assetsignore` 누락, 버전 불일치, 외부 원격, 미커밋 파일 등)
- 추가·수정될 파일 목록 (유형 B는 `variants/vite-ts/` 그대로 복사, 배포 폴더가 `dist`면 `.assetsignore` 미수정)
- 분할 대상 파일의 조각표 (2,500줄 초과 시, 파일명·예상 줄 수·마커)
- 브랜치·커밋 전략 (기본: 작업 브랜치 `chore/starter-kit`에서 ① 가드 커밋 → ② 분할 전용 커밋 → 검증 후 `main` 병합)
- 검증 계획 (`doctor`, `build`, `test`, `--check-bundle`, 실서버 `app.js` 대조)

---

## Phase 2 — 사용자 승인 후에만 실행

사용자가 계획서를 명시적으로 승인한 경우에만 아래 순서대로 진행합니다.

### 2.1 유형 A (바닐라 웹앱)
1. **작업 브랜치 생성**: `git checkout -b chore/starter-kit` (사용자가 `main` 직접 작업을 원하면 생략)
2. **커밋 1 — 가드·도구 적용 (분할보다 먼저)**:
   - 키트 `scripts/`(`build-bundles`, `locate-line`, `find-fn`, `gen-codemap`, `doctor`, `bump-version`, `install-hooks`, `split-sources`, `lib/scan.mjs`), `.githooks/pre-commit`, `.rgignore`, `.gitattributes`, `tests/helpers/app-sandbox.mjs`, `tests/smoke.test.mjs` 복사
   - `package.json` 병합, `.assetsignore` 누락 항목 보강(`doctor` `assetsignore` 통과 필수)
   - 필요 시 `npm.cmd run version:bump -- --init` 또는 `--patch`로 버전 정합화
   - `npm.cmd run hooks:install` + `git update-index --chmod=+x .githooks/pre-commit`
   - `npm.cmd run doctor` 통과 후 **가드 커밋**
3. **커밋 2 — 결정론적 코드 분할 (승인된 2,500줄 초과 파일만)**:
   - **절대 AI 수작업으로 코드를 옮기거나 재배치·수정하지 않습니다.**
   - 계획서 조각표로 `split-plan.json`을 만들고 **`node scripts/split-sources.mjs --plan split-plan.json`**으로만 분할합니다(바이트 동일 + 3종 래퍼 경계 컴파일 / CSS 중괄호 깊이 0 자동 검증).
   - `split-plan.json` 임시 파일 삭제 → `npm.cmd run build` → `node scripts/split-sources.mjs --check-bundle app.js` (배너 제외 `git HEAD`와 바이트 동일 확인) → `npm.cmd test`
   - 분할 외 변경을 섞지 않고 **분할 전용 커밋** (`refactor: split app.js into src/ (byte-identical)`)
4. **문서 반영 & 병합·검증**:
   - 프로젝트 `GEMINI.md`에 **"`app.js`·`styles.css`는 생성 파일, `src/`만 수정 후 `npm.cmd run build` → `npm.cmd test` 실행, CSS 조각 순서 변경 금지"** 규칙과 `docs/CODEMAP.md` 안내를 추가하고 `docs/CHANGELOG.md`에 기록합니다.
   - `main` 병합·푸시 후, 자동 배포 완료 시 실서버 `app.js`와 로컬 번들이 일치하는지 확인합니다.

### 2.2 유형 B (Vite / React / TypeScript 앱)
- **키트의 `variants/vite-ts/` 파일을 그대로 복사**합니다(AI가 매번 새로 작성하지 않음):
  - `scripts/lib/scan.mjs`, `scripts/doctor.mjs`(프론트+`worker/` 시크릿 스캔), `scripts/find-fn.mjs`, `scripts/gen-codemap.mjs`, `scripts/install-hooks.mjs`, `.githooks/pre-commit`, `.rgignore`, `.gitattributes`
- `wrangler.jsonc`의 `assets.directory`가 `./dist`면 `.assetsignore`는 건드리지 않습니다.
- `package.json`에 `"doctor"`, `"find"`, `"codemap"`, `"hooks:install"`만 추가(기존 `build`/`dev`/`deploy` 보존).
- `npm.cmd run hooks:install` → `npm.cmd run doctor` → `npm.cmd run codemap` → `npm.cmd run build` 검증 후 `GEMINI.md`·`docs/CHANGELOG.md` 갱신 및 커밋·푸시.

### 2.3 유형 C (다중 모듈 HTML + GAS 앱)
- 기존 `tools/verify-modules.mjs`·`find-fn.mjs`·`gen-codemap.mjs`를 유지하고, 누락된 `.githooks/pre-commit`·시크릿 스캔·`.rgignore`/`.gitattributes`만 부분 보강합니다.
