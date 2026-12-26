# 5단계 하이브리드 온보딩 튜토리얼 (`onboarding-tutorial`)

디모데 양육 앱(`7282154` · `b3fafab`)에서 실전 검증된 **바텀시트 + 비차단 슬림 코치바 + 자유 둘러보기 + PWA/푸시 셋업** 온보딩 모듈입니다. (유형 B — React/TS 전용)

## 포함 파일
- `tutorialCore.ts` — 의존성 0개 순수 TS 엔진 (`createTutorialStorage`, `recordVisitedTab`, `clampStepIndex`, `findTourTargetRect`)
- `TutorialOverlay.tsx` — 3모드(`sheet` · `coach` · `explore`) 범용 오버레이 컴포넌트 (도메인 문구·푸시 구독·토스트를 모두 prop/콜백으로 분리)
- `tutorial.css` — 세그먼트 진행바·바텀시트·슬림 코치바·포커스 링·알림 미리보기 CSS (라이트/다크 자동 반전)

## 권장 5단계 설계
1. `welcome` (`mode: 'sheet'`): 30초 체험 시작 바텀시트 + 핵심 여정 3줄 요약
2. 핵심 화면 진입 코치 (`mode: 'coach'`): `data-tour="home-primary-cta"` 포커스 링 추적
3. 인터랙티브 연습 (`mode: 'coach'` + `activeTargetOverride` + `showCelebration`): 실제 DB에 저장하지 않는 데모 상태로 입력→제출 체험 후 축하 바텀시트 표시
4. `explore` (`mode: 'explore'`): **홈 화면에서 시작**하는 비차단 슬림 가이드 바 (탭별 1줄 힌트 + 방문 체크, 중복 연습 안내 문구 제거)
5. `setup` (`mode: 'sheet'`): **PWA 설치 카드**(설치 완료 / 네이티브 설치 / Android 인앱 크롬 열기 / iOS Safari 가이드) + **푸시 알림 권한 프라이밍**(알림 미리보기 예시 + iOS 홈 화면 추가 선행 분기 + "나중에 켤게요" 안전한 이탈)

## 조립 방법
1. `modules/pwa-install-escape/`와 `modules/onboarding-tutorial/`을 프로젝트 `src/lib/` · `src/components/` · `src/styles/`로 복사합니다.
2. 코치 단계가 강조할 요소에 `data-tour="<target-id>"` 속성을 붙입니다.
3. 실제 데이터를 오염시키지 않도록 튜토리얼 활성 중에는 데모 목업 데이터를 렌더링하고, 제출 시 `showCelebration`만 켭니다.
4. 푸시 알림을 쓰는 앱이라면 `checkPushSubscribed`와 `onEnablePush` 콜백을 연결합니다(푸시가 없는 앱이면 두 prop을 생략하면 PWA 설치 카드만 표시됩니다).
