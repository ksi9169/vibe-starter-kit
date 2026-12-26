# PWA 설치 가이드 & 인앱 브라우저 탈출 (`pwa-install-escape`)

디모데 양육 앱에서 검증된 **PWA 설치 플랫폼 자동 감지** + **카카오톡·네이버·인스타그램·라인 인앱 브라우저 외부 탈출** 선택 모듈입니다.

## 포함 파일
- `pwaInstall.ts` — 외부 의존성 0개 순수 TypeScript 모듈 (`isIosDevice`, `isStandalonePwa`, `isInAppBrowser`, `detectDeviceTab`, `detectPwaPlatform`, `buildAndroidChromeIntentUrl`, `copyAppUrl`, `initPwaInstallListener`, `subscribePwaInstall`, `triggerNativePwaInstall`)
- `PwaInstallGuide.tsx` — React 19 + `lucide-react` 기반 `usePwaInstall` 훅, `PwaInstallGuide`, `PwaInstallDialog` (토스트 의존성을 `onNotify` 콜백 prop으로 분리)

## 조립 방법 (유형 B — React/TS)
1. `pwaInstall.ts`를 `src/lib/pwaInstall.ts`로, `PwaInstallGuide.tsx`를 `src/components/PwaInstallGuide.tsx`로 복사합니다.
2. `src/main.tsx` 부팅 시 `initPwaInstallListener()`를 1회 호출해 초기 `beforeinstallprompt` 이벤트를 놓치지 않게 합니다.
3. 설정 화면이나 온보딩 `setup` 시트에 `<PwaInstallGuide appName="내 앱" onNotify={showToast} />`를 배치합니다.

## 플랫폼 분기 7종 (`detectPwaPlatform`)
| 반환값 | 의미 | 권장 UI |
|---|---|---|
| `installed` | 이미 홈 화면 PWA로 실행 중 | 설치 완료 배너 + "다른 기기 보기" 접힘 |
| `native-prompt` | 브라우저 네이티브 설치 프롬프트 가능 | "지금 바로 웹앱 설치하기" 원클릭 버튼 |
| `android-inapp` | 카카오톡·네이버 등 Android 인앱 브라우저 | `buildAndroidChromeIntentUrl()` 크롬 열기 버튼 + 주소 복사 |
| `ios-inapp` | iOS 인앱 또는 Safari 외 브라우저 | Safari 안내 배너 + 주소 복사 |
| `ios-safari` | iOS Safari | 공유(□↑) → 홈 화면에 추가 체크리스트 |
| `android-manual` | 수동 메뉴 설치 필요 | 우상단 ⋮ 메뉴 안내 체크리스트 |
| `desktop-manual` | PC 브라우저 | 주소창 설치 아이콘 안내 |
