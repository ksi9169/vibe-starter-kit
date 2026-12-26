---
name: new-web-app
description: >-
  Plan-first workflow for starting a brand-new web app from an idea (Korean or English),
  using vibe-starter-kit templates. Runs short intake questions, finds and VERIFIES reference
  repos (existence, stars, recency, license), shows refined interactive UI mockup options
  for user selection before coding, writes an implementation plan for approval, then scaffolds
  deterministically with scripts/new-app.mjs and builds one verified vertical slice. Use when
  the user says "새 웹앱/새 앱 만들자", "new web app", or wants to start a project from scratch.
  Not for existing projects (use apply-starter-kit).
---

# New Web App Skill (`vibe-starter-kit` — Plan-First)

새 웹앱을 처음부터 시작할 때 **질문 → 검증된 참고·UI 레퍼런스 탐색 → 인터랙티브 UI 시안 확정 → 계획 승인 → 결정론적 스캐폴딩 → 핵심 화면 검증 → 문서 마감** 순서로 진행합니다.

- **기준 키트 저장소**: `https://github.com/ksi9169/vibe-starter-kit`
  - macOS 로컬 경로: `/Users/h1s/vibe-coding/00. 공통·환경설정/vibe-starter-kit`
  - Windows 로컬 경로: `C:\Users\삼성\Documents\바이브 코딩\스타터키트`
- **역할 경계**: 이 스킬이 새 앱의 질문→계획 단계를 단독 담당합니다. `superpowers:brainstorming`, `writing-plans`, `spec-kit`, `apply-starter-kit`을 중복 실행하지 않습니다. (기존 프로젝트 개선은 `apply-starter-kit` 사용)
- **OS별 실행 규칙**:
  - Windows PowerShell: `.ps1` 래퍼 차단 방지를 위해 항상 `npm.cmd`, `npx.cmd` 사용.
  - macOS: 비대화형 셸에서 Homebrew Node를 찾도록 필요 시 `export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"` 선행.

---

## Phase 1 — 짧은 질문으로 방향 잡기 (파일 수정 0건)

- [references/intake.md](./references/intake.md)를 읽고, 이미 대화에서 답이 나온 항목을 제외하고 핵심 질문 3~4개만 **한 번에 하나씩** 또는 간결하게 확인합니다.
- 아직 세부 구현 계획을 길게 쓰지 않습니다.

## Phase 2 — 검증된 참고 샘플 탐색 (파일 수정 0건)

1. 먼저 [references/reference-catalog.md](./references/reference-catalog.md)에서 도메인·UX 샘플 1~2개와 UI 샘플 1개를 고릅니다.
2. 목록에 없는 도메인 및 최신 UI 디자인 레퍼런스(Toss · Apple · Linear · Raycast 등 해당 앱 성격에 맞는 미니멀 사례)를 웹검색으로 보충합니다.
3. **필수 검증**: 계획서에 올릴 모든 GitHub 저장소는 `scripts/check-repos.mjs`로 실존·별 수·최근 커밋·라이선스를 확인합니다.
   - `NOT_FOUND` / `ARCHIVED` / `LOW_SIGNAL`(별 50 미만)은 제외합니다.
   - `COPYLEFT`(AGPL·GPL) 또는 `NO_LICENSE`는 계획서에 **"보기만 (코드 복사 금지)"** 꼬리표를 붙입니다.

## Phase 2.5 — 인터랙티브 UI 시안 선확정 (파일 수정 0건)

- 코드 작성·스캐폴딩 전에 반드시 `generative_ui` 단독 HTML 아티팩트(`ui_mockup.html`)로 **세련된 클릭형 UI 시안 2종**(예: 에어리 라이트 / 시크릿 다크 등 도메인에 맞는 2가지 무드 + 모바일 `360px` · PC 전환 토글)을 먼저 제시하고 사용자에게 선택·피드백을 받습니다.
- 시안 작성 시 Phase 2에서 찾은 UI 레퍼런스의 여백·타이포·정보 위계를 반영하며, [references/stack-rules.md](./references/stack-rules.md)의 **중첩 박스 금지·군더더기 배지/주석 제거** 기준을 시안 단계부터 적용합니다.
- 사용자가 "시안 생략하고 바로 만들어줘"라고 명시한 경우에만 이 단계를 건너뜁니다.

## Phase 3 — 계획서 작성 및 승인 대기 (파일 수정 0건)

- [references/stack-rules.md](./references/stack-rules.md)와 [references/plan-template.md](./references/plan-template.md)를 기준으로 구현 계획서 아티팩트(`request_feedback: true`, `user_facing: true`)를 작성하고 **사용자의 명시적 승인을 기다립니다**.
- 계획서에 반드시 포함할 항목:
  - 앱 유형 선택(**유형 A**: 바닐라 무의존 정적 앱 / **유형 B**: React 19 + Vite 8 + Tailwind v4 + Hono + D1)
  - 생성 대상 경로(`<부모 폴더>/<slug>`)와 GitHub 저장소 생성 여부(기본: 로컬 첫 커밋 후 승인 시 `gh repo create`)
  - 화면 목록, D1 테이블(유형 B), MVP 범위
  - **구현 단위 결정**: 화면 1~2개 미니 앱이면 일괄 구현, 3개 이상이면 **핵심 1화면(v0.1) 먼저 확인 후 이어가기**
  - 참고 저장소별 **가져올 것 / 버릴 것 / 라이선스·검증 결과**
  - 선택 모듈([references/modules.md](./references/modules.md)) 필요 여부 (`modules/feedback-hub/`, `modules/pwa-install-escape/`, `modules/onboarding-tutorial/` 등)

---

## Phase 4 — 결정론적 스캐폴딩 (승인 후 실행)

**AI가 프로젝트 뼈대 파일을 수작업으로 만들지 않습니다.** 반드시 키트의 `scripts/new-app.mjs`를 실행합니다.

```bash
node "<키트경로>/scripts/new-app.mjs" --type <a|b> --slug <slug> --name "<표시명>" --desc "<설명>" --dest "<부모폴더>" --dry-run
node "<키트경로>/scripts/new-app.mjs" --type <a|b> --slug <slug> --name "<표시명>" --desc "<설명>" --dest "<부모폴더>"
```

- 생성 후 `git init`과 `npm run hooks:install`을 실행합니다.
- 유형 B는 `npm install` 후 `npm run db:migrate:local`로 로컬 D1을 초기화합니다.

## Phase 5 — 핵심 첫 화면 구현 및 검증

- 계획서에서 합의한 첫 화면(입력 → 저장 → 조회가 끝까지 동작하는 수직 조각; 미니 앱은 전체 MVP)을 구현합니다.
- 설정 파일(`vite.config.ts`, `wrangler.jsonc`, `tsconfig*.json`)은 템플릿 기준을 유지하고, 참고 저장소에서는 화면·로직 패턴만 이식합니다.
- 완료 전 필수 검증:
  - 유형 B: `npm run build` → `npm run doctor` → `npm run codemap` → 로컬 실행(`/api/health` 및 핵심 API 응답 확인)
  - 유형 A: `npm run build` → `npm test` (내부에서 `doctor` 자동 실행)

## Phase 6 — 인수인계 문서 정리 및 첫 커밋

- `GEMINI.md`의 프로젝트 개요, 설계 결정, **남은 기능 목록(Next Steps)**을 실제 구현 상태로 갱신합니다.
- `docs/REFERENCES.md`에 Phase 2 검증 표를 기록하고 `docs/CHANGELOG.md`에 `v0.1.0` 완료 내용을 정리합니다.
- 첫 커밋을 만들고, 원격 저장소 생성(`gh repo create`)이나 다음 화면 구현으로 이어갈지 사용자에게 확인합니다.
