# 검증된 참고 저장소 카탈로그 (Reference Catalog)

> 마지막 일괄 검증일: `2026-12-21`
> 새 프로젝트에서 사용할 때는 반드시 `scripts/check-repos.mjs`로 최신 상태를 재확인합니다.

## 핵심 참고 (코드 패턴 참고 가능)

| 저장소 | 용도 | 가져올 것 | 버릴 것 | 라이선스 |
|---|---|---|---|---|
| `cloudflare/templates` | Workers · Vite · D1 공식 설정 기준 | `wrangler.jsonc`, 바인딩, 배포 설정 | 사용하지 않는 프레임워크 템플릿 | MIT |
| `satnaing/shadcn-admin` | 관리자 대시보드 화면 구성 | 사이드바·필터·테이블·검색 레이아웃 패턴 | TanStack Router 라우팅 코드, Vite 설정 복붙 금지 | MIT |
| `toss/react-simplikit` | 모바일 웹 UX 훅 | `useAvoidKeyboard` 등 모바일 키보드·브라우저 대응 패턴 | 불필요한 전체 도입 | MIT |
| `toss/overlay-kit` | 모달·바텀시트 상태 관리 | 선언적 오버레이 오픈·닫힘 패턴 | 기존 `useModalEffects`와 중복되는 레이어 | MIT |
| `actualbudget/actual` | 예산·회계·잔액 관리 UX | 항목별 예산 배정·빠른 입력·잔액 요약 흐름 | 자체 sync 서버·대형 모노레포 구조 | MIT |
| `google-gemini/cookbook` | Gemini API 기능 패턴 | 구조화 JSON 출력, 프롬프트·멀티모달 레시피 | Python 전용 노트북 환경 | Apache-2.0 |
| `cloudflare/agents` | 상태 유지형 AI 에이전트·실시간 채팅 | Durable Objects 기반 에이전트 패턴(필요 시만) | 단순 CRUD 앱에 과도한 DO 도입 | MIT |
| `anthropics/skills` | UI 디자인 가드 및 스킬 설계 | `frontend-design` 디자인 원칙, `skill-creator` 구조 | Claude Artifacts 전용 단일 파일 번들러 | 폴더별 상이 |

## 보기만 가능 (코드 복사 금지)

| 저장소 | 용도 | 가져올 것 | 주의 이유 | 라이선스 |
|---|---|---|---|---|
| `getfider/fider` | 건의·피드백 수집 보드 흐름 | 상태 전이·목록 UX 아이디어만 | AGPL-3.0 + Go/Postgres | AGPL-3.0 |
| `formbricks/formbricks` | 인앱 피드백·서베이 위젯 UX | 노출 조건·질문 단계 흐름만 | AGPL/상용 혼합 라이선스 | NOASSERTION |

## 조건부 참고 (특수 목적만)

| 저장소 | 조건 | 주의 사항 | 라이선스 |
|---|---|---|---|
| `ibelick/motion-primitives` | 방탈출·인터랙티브 연출이 핵심인 앱에만 | `motion` 패키지 추가 설치 필요 | MIT |
| `honojs/examples` | Hono 미들웨어·라우팅 패턴 참고 | 최근 커밋 간격 길음(9개월+), 버전 호환 확인 필수 | 없음(패턴만) |
| `cloudflare/skills` | Cloudflare Workers/D1 공식 가이드 | 현재 Antigravity Cloudflare 플러그인에 이미 설치됨 | Apache-2.0 |
| `obra/superpowers` | 계획·디버깅·검증 방법론 | 이미 설치됨, `new-web-app`과 계획 단계 중복 실행 금지 | MIT |

## 제외 목록 (재추천 금지)

- `cosscom/coss` — 404 (존재하지 않음)
- `origin-space/origin-ui` — 404 (존재하지 않음)
- `feedback-tools-platform/react-feedback-surveys` — 별 7개 (검증 사례 부족)
- `Westerbay/Feedbacks-React-Tool` — 별 1개 (검증 사례 부족)
- `matldupont/slipway` — 별 0개 (검증 사례 부족)
- `Austin1serb/agents-md` — 라이선스 없음, 실익 적음
