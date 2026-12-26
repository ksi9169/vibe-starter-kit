# 통합 건의사항 허브 연동 (`feedback-hub`)

`feedback-hub.h1s.workers.dev`와 연동하는 검증 완료 모듈 2종입니다. 앱 성격에 따라 **A안(공식 임베드 위젯)** 또는 **B안(자체 페이지 API 클라이언트)** 중 하나를 선택합니다.

> **앱 키 관리 원칙**: 모듈에는 실제 앱 키를 하드코딩하지 않습니다. 허브 관리자에서 발급받은 `appKey`(예: `fbk_YOUR_APP_KEY`)를 앱 설정 파일이나 환경 변수에서 주입해 사용하세요.

## A안 — 공식 임베드 위젯 (`feedbackHubWidget.js`, 바닐라·React 모두 가능)
킵타임(`v1.8.2.77~82`)에서 검증된 패턴입니다.
- `index.html`에 공식 스크립트 로드:
  ```html
  <script id="feedbackHubWidgetScript" src="https://feedback-hub.h1s.workers.dev/widget.js" defer></script>
  ```
- `launcher: false`로 기본 플로팅 버튼을 숨기고, 앱 헤더/설정 버튼에 연결합니다.
- 로그인 사용자에게만 버튼을 노출하고 로그아웃 시 `destroy()`로 정리합니다.
- `buildThemeCss` 옵션으로 Shadow DOM(`[data-feedback-hub-widget="1"]`) 테마를 앱 에디션/다크모드와 동기화합니다.
- `backNav`를 넘기면 모바일 시스템 뒤로가기로 위젯을 닫을 수 있습니다.

```js
const fbWidget = createFeedbackHubWidget({
  appKey: 'fbk_YOUR_APP_KEY',
  appName: '내 웹앱',
  isAuthenticated: () => Boolean(currentUser),
  getUser: () => ({ id: currentUser.id, name: currentUser.name, email: currentUser.email }),
  onUnreadChange: (count) => badgeEl.classList.toggle('hidden', count <= 0),
  backNav: BackNav,
});
```

## B안 — 직접 API / 하이브리드 소통함 (`feedbackHubClient.ts`, React/TS 권장)
디모데 양육 앱(`ad4f3bf`)에서 검증된 패턴입니다. 앱 자체 디자인의 건의함 페이지가 필요할 때 사용합니다.
- `getOrCreateSenderToken()`: 익명/로그인 기기 식별 토큰 유지
- `detectDefaultDeviceModel()` + `refineDeviceModelWithClientHints()`: 기기·브라우저 자동 채움
- `compressFeedbackImage(file)`: 스크린샷 `1280px` WebP/JPEG 자동 압축
- `normalizeFeedbackItem(raw)`: 허브 답변의 `message`/`content`, `authorName`/`author_name`, `createdAt`/`created_at` 필드 정규화

```ts
const hub = createFeedbackHubClient({
  appKey: import.meta.env.VITE_FEEDBACK_APP_KEY || 'fbk_YOUR_APP_KEY',
  appName: '내 웹앱',
});
const { items, unreadCount } = await hub.fetchMyFeedbacks();
```
