# 선택 조립 모듈 목록 (Modules — 2차 확장 예정)

공통 부품을 1차 스캐폴딩에 억지로 넣지 않고, 2차 단계에서 검증된 코드 조각으로 하나씩 추가합니다.
현재 상태가 `예정`인 모듈은 필요 시 기존 실전 앱(`feedback-hub` 등)을 참고해 개별 구현합니다.

| 모듈 | 역할 | 참고 원본 | 상태 |
|---|---|---|---|
| `feedback-widget` | 연동 웹앱용 경량 건의 모달 + 미열람 배지 | `feedback-hub` API 규격 | 예정 |
| `admin-session` | `HttpOnly` 쿠키 로그인 + Rate Limit + CSRF 검증 | `feedback-hub/worker/index.ts` | 예정 |
| `gemini-failover` | 무료 키 → 429 시 유료 키 자동 전환 래퍼 | `feedback-hub/worker/ai.ts` | 예정 |
| `pwa-webpush` | Service Worker + App Badging + Web Push | `feedback-hub/worker/webpush.ts` | 예정 |
| `kakao-escape` | 카카오톡 인앱 브라우저 외부 열기 유도 | 바닐라 키트 / 기존 앱 패턴 | 예정 |
