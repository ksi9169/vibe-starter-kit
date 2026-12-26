# 선택 조립 모듈 목록 (Modules)

공통 부품을 1차 스캐폴딩(`new-app.mjs`)에 억지로 넣지 않고, 키트 루트의 `modules/` 폴더에 검증된 코드 조각으로 보관해 **필요한 앱에만 선택 조립**합니다.
현재 상태가 `완료`인 모듈은 키트 `modules/` 폴더에서 바로 복사해 조립하고, `예정` 모듈은 참고 원본을 확인해 개별 구현합니다.

| 모듈 | 역할 | 키트 경로 / 참고 원본 | 대상 유형 | 상태 |
|---|---|---|---|---|
| `feedback-hub` | 건의사항 허브 연동 (A안 공식 `widget.js` 임베드 / B안 직접 API 클라이언트) | `modules/feedback-hub/` (`킵타임` · `디모데` 검증) | A · B | **완료** |
| `pwa-install-escape` | PWA 설치 플랫폼 감지 + 카카오톡·네이버·인스타 인앱 브라우저 탈출 (`kakao-escape` 통합) | `modules/pwa-install-escape/` (`디모데` 검증) | B (순수 TS는 공용) | **완료** |
| `onboarding-tutorial` | 5단계 하이브리드 온보딩 (`sheet`·`coach`·`explore`·PWA/푸시 셋업) | `modules/onboarding-tutorial/` (`디모데` 검증) | B | **완료** |
| `admin-session` | `HttpOnly` 쿠키 로그인 + Rate Limit + CSRF 검증 | `feedback-hub/worker/index.ts` | B | 예정 |
| `gemini-failover` | 무료 키 → 429 시 유료 키 자동 전환 래퍼 | `feedback-hub/worker/ai.ts` | B | 예정 |
| `pwa-webpush` | Service Worker + App Badging + Web Push 서버 발송 | `feedback-hub/worker/webpush.ts` · `디모데/supabase/functions` | B | 예정 |
