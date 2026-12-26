# 코드 위치 지도 (CODEMAP)

> `npm run codemap`으로 자동 생성됩니다. 상세 함수 줄 번호는 `npm run find -- <키워드>`로 조회하세요.

## JavaScript 모듈

| 파일 | 줄 수 | 역할 | 주요 함수 |
|---|---:|---|---|
| `src/app/000-header.js` | 8L | IIFE 시작·상수·상태 선언 | - |
| `src/app/010-utils.js` | 191L | 공용 보안 마스킹(maskPersonalInfo) 및 지수 백오프 재시도(fetchWithRetry) | `maskPersonalInfo`, `fetchWithRetry`, `extractChoseong`, `matchesSearchQuery`, `formatDateYMD`, `getTodayKST`, `createExpandedStore`, `persist` 외 2개 |
| `src/app/015-modal-nav.js` | 174L | 시스템 뒤로가기(BackNav) 및 모달 드래그 오닫힘 방지(bindBackdropClose) | `safePushState`, `safeHistoryBack`, `armExitGuardOnce`, `handleBack`, `onPopState`, `ensureListening`, `pushEntry`, `popEntry` 외 6개 |
| `src/app/990-boot.js` | 17L | 초기 부팅 및 DOMContentLoaded 바인딩 | `boot` |
## CSS 모듈 (캐스케이드 순서)

| 파일 | 줄 수 | 역할 |
|---|---:|---|
| `src/styles/000-base.css` | 51L | 기본 레이아웃·폰트·색상 토큰 |
