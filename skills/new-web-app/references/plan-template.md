# Phase 3 — 새 웹앱 구현 계획서 양식 (Plan Template)

Phase 3 아티팩트(`request_feedback: true`, `user_facing: true`) 작성 시 아래 목차를 사용합니다.

```markdown
# <표시 이름> (`<slug>`) 구현 계획서

## 1. 앱 개요 및 범위
- **대상·사용 상황**: ...
- **핵심 기능**: 1) ... 2) ... 3) ...
- **이번에 안 넣을 것**: ...
- **앱 유형**: 유형 A (바닐라 정적) / 유형 B (React 19 + Vite 8 + Hono + D1)
- **생성 경로**: `<부모 폴더>/<slug>`
- **구현 단위**:
  - [ ] 화면 1~2개 미니 앱 → MVP 일괄 구현
  - [ ] 화면 3개 이상 → 핵심 1화면(v0.1) 먼저 구현·확인 후 나머지 순차 진행
- **GitHub 저장소**: 로컬 첫 커밋 후 승인 시 `gh repo create` (기본)

## 2. 검증된 참고 저장소 (`check-repos.mjs` 결과)
| 저장소 | 용도 | 가져올 것 | 버릴 것 | 라이선스 | 판정 |
|---|---|---|---|---|---|
| ... | ... | ... | ... | ... | OK / 보기만 |

## 3. 화면 및 데이터 설계
- **확정된 UI 시안**: (선택한 시안 톤·레이아웃·사용자 피드백 반영 사항)
- **화면 목록**: (1차 구현 대상 표시)
- **D1 테이블 및 API** (유형 B):
  - `migrations/0001_init.sql` 요약
  - 주요 `/api/*` 엔드포인트 목록
- **선택 모듈**: (`references/modules.md` 기준 필요 시 표기)

## 4. 실행 및 검증 계획
1. `node <키트>/scripts/new-app.mjs --type <a|b> --slug <slug> --name "<표시명>" --desc "<설명>" --dest "<부모폴더>"`
2. `git init` · `npm run hooks:install` · (유형 B: `npm install` · `npm run db:migrate:local`)
3. 첫 화면(또는 MVP) 구현
4. 검증: `npm run build` · `npm run doctor` · `npm run codemap` · 로컬 실행 확인
5. `GEMINI.md` · `docs/REFERENCES.md` · `docs/CHANGELOG.md` 갱신 및 첫 커밋
```
