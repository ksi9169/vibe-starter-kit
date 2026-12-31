# 프로젝트 스택 및 품질 규칙 (Stack Rules)

새 웹앱을 설계·구현할 때 아래 원칙을 기본값으로 지킵니다.

## 1. 버전과 설정 파일 격리
- `vite.config.ts`, `wrangler.jsonc`, `tsconfig*.json`은 반드시 **`vibe-starter-kit` 템플릿 기준**을 사용합니다.
- 참고 저장소가 Vite 6/7/8 등 다른 버전을 쓰더라도, **화면 구성과 로직 패턴만** 가져오고 설정 파일은 복사하지 않습니다.
- 유형 B 기본 스택: `React 19 + Vite 8 + Tailwind CSS v4 + TypeScript + Hono + Cloudflare Workers + D1` (`@cloudflare/vite-plugin` 단일 개발 서버).

## 2. 라우터와 UI 체계 일관성
- **라우터**: `react-router-dom`을 기본으로 유지합니다. TanStack Router 기반 참고 저장소(`shadcn-admin` 등)에서는 화면 레이아웃과 필터 UX만 참고합니다.
- **UI 체계 단일화**: 앱 하나에서는 **Tailwind v4 + `lucide-react` 단독** 또는 **shadcn/ui 도입** 중 하나만 선택합니다. 두 스타일 체계를 섞지 않습니다.

## 3. 모바일·한국어 UX 표준
- **360px 모바일 우선 & 가로 넘침 차단**: `html, body`는 `position: sticky`를 깨뜨리는 `overflow-x: hidden` 대신 **`overflow-x: clip`**을 사용하고, flex·grid 자식에 `min-width: 0`을 지정합니다. 버튼 줄바꿈 방지(`white-space: nowrap`)와 `min-h-dvh`를 기본 적용합니다.
- **iOS Safari · 계층형 뒤로가기 대응**: 입력창(`input`/`select`/`textarea`) `16px` 확대 방지, 모달은 `useModalEffects` · 내부 편집/선택 단계는 `useBackStep` · 탭/종료 가드는 `BackNav.setRootBackHandler` + `enableExitGuard`, 배경 오닫힘은 `useBackdropClose`로 처리합니다.
- **무괄호 UI 레이블**: 화면 버튼·탭·카드 제목·표 머리글·드롭다운 옵션에 부연 설명용 괄호 표기 금지.
- **세련된 미니멀 디자인 가드**:
  - 시안과 실제 화면 모두 천편일률적인 보라색 그라데이션, 1·2·3단계 중첩 테두리 카드 나열을 피하고, 도메인에 맞는 최신 미니멀 레퍼런스(Toss · Apple · Linear · Raycast 스타일)의 넉넉한 여백·얇은 헤어라인·명확한 타이포 위계(`Pretendard`)·핵심 콘텐츠 중심 캔버스를 기본으로 적용한다.
  - 모바일에서는 카드 속 카드를 해체해 **풀블리드 흰색 면 + 섹션 간 `8px` 구분띠 + 내부 `1px` 플랫 구분선 리스트**를 기본으로 삼고, 주요 실행 버튼은 엄지 영역(하단 플로팅 도크 또는 자연스러운 도달 위치)에 배치한다.
- **군더더기 배지·안내 주석 제거**:
  - 상단 헤더·빈 화면·작업 캔버스에 자기소개성 장식 배지(예: `로컬 처리`, `100% 브라우저 처리`, `AI 자동화` 등)나 뻔한 조작 힌트 줄(예: `누르면 전환됩니다`, `미리보기 모드` 등)을 습관적으로 넣지 않는다.
  - 사용자가 상태 변화나 조작을 판단하는 데 꼭 필요한 요소만 노출하고, 불필요한 부연 설명·주석 문구는 제거한다.
- **상단 액션 단일화 & 상세 바텀시트**:
  - 모바일 화면당 **`⋯` 오버플로우 메뉴 1개 · `+` 추가 버튼 1개** 원칙을 지키고, 필터나 옵션이 활성화된 상태면 `⋯` 버튼 우상단에 `6px` 포인트 점(`.has-active-flag`)을 표시한다. PC 전용 1줄 빠른 입력 바는 모바일에서 숨긴다.
  - 목록 행은 핵심 2줄만 노출하고 상세 정보·부가 액션은 상세 보기 바텀시트 모달로 분리한다. 입력·편집 모달은 상단 `[× · 제목 · 저장]` 고정 헤더를 우선 적용한다.
- **달력·날짜 UI 표준 (Wave C)**:
  - 모바일 월간 달력 상단은 `[ ‹ | 오늘 | › ] YYYY년 M월 [⋯]` 1줄 툴바로 압축하고, 좌우 이동 버튼 터치 영역은 최소 `44×38px`를 확보한다.
  - 세로 격자선과 칩 말줄임표(`...`)를 없애고 연한 둥근 캡슐(`text-overflow: clip`) + 좌우 스와이프 월 이동을 기본 패턴으로 삼는다.
- **접이식 섹션 기본 원칙**:
  - 다중 섹션 대시보드·관리 화면은 **기본 접힘 시작 + 사용자가 연 섹션만 기억(`createExpandedStore`)**을 기본값으로 두고, 섹션 제목 탭 토글과 은은한 `▾`/`▸` 미니 표시로 조작성을 통일한다.
- **한국어 편의 기본기**: 검색창은 한글 초성 즉시 검색(`matchesSearchQuery`), 날짜는 `Asia/Seoul` 기준(`getTodayKST`), 가로 스크롤 칩 바는 선택 시 중앙 자동 정렬(`scrollActivePillIntoView`)을 우선 적용한다.
- **PC 전용 선택 강조 · 하단 안전영역 · 조건부 지연 로딩**: 마스터-디테일 목록의 첫 항목 자동 선택 배경은 PC(`md:`) 전용으로 한정하고, 하단 플로팅 액션 바는 고정 `bottom-16` 대신 `env(safe-area-inset-bottom)` 포함 `calc(...)`을 사용한다. 대형 모달 `React.lazy`는 `{open && <Suspense fallback={null}><LazyModal ... /></Suspense>}`로 실제 열릴 때만 마운트해 초기 번들에서 분리한다.
- **모달·바텀시트 뒷배경 스크롤 격리**: `useModalEffects`의 `position: fixed` 바디 잠금과 함께 백드롭·핸들·헤더에는 `overscroll-none touch-none`, 내부 스크롤 영역에는 `overscroll-contain touch-pan-y`를 적용하고, 중첩 모달이 열리면 아래쪽 바텀시트 스크롤 컨테이너를 `overflow-hidden touch-none`으로 일시 잠근다.
- **전환 잔상·응답 역전·더블 탭 방지**: 마스터-디테일/바텀시트 전환 시 클릭 즉시 목록 요약으로 선반영하고 하위 영역은 스켈레톤으로 전환하며 `scrollTop = 0` 초기화, 단조 증가 `reqSeqRef`/`AbortController`로 구응답을 폐기하고 자동저장 타이머를 취소한다. 모달은 조건부 마운트로 재오픈 잔상을 없애고 저장·전송·삭제 버튼에는 `submitting` + `disabled`를 필수로 둔다.
- **테마 시스템 바 동기화 & 터치 `:hover` 격리**: 다크/라이트 테마 전환 시 `<meta name="theme-color">`를 현재 배경색 토큰과 즉시 동기화하고, `:hover` 스타일은 `@media (hover: hover)`로 감싸 모바일 터치 잔상을 차단한다.

## 4. 운영·보안·라이선스 원칙
- **무토큰 기본 운영**: AI 기능이 있더라도 페이지 로드 시 자동 호출하지 않고, 사용자가 명시적으로 버튼을 클릭할 때만 호출합니다.
- **시크릿 보호 & Fail-Closed**: API 키·토큰은 프론트엔드에 절대 하드코딩하지 않고 Workers Secrets 또는 `.dev.vars`만 사용하며(`npm run doctor`로 상시 검증), 프로덕션에서 필수 시크릿 누락 시 개발용 기본값 폴백 없이 즉시 500으로 거부합니다.
- **라이선스 준수**: AGPL/GPL 또는 라이선스 미확인 저장소는 화면·UX 참고 전용이며 코드를 복사하지 않습니다.
- **Cloudflare Workers 기본값**: `wrangler.jsonc`에 당일 `compatibility_date`와 `observability: { enabled: true, traces: { enabled: true } }`를 유지하고, 같은 계정 `*.workers.dev` 간 호출은 `fetch()` 대신 `services`(Service Binding)를 사용합니다.
- **D1·Workers 운영 안전선**: D1 저장 이미지는 적응형 WebP(`<= 600KB`/Base64 `<= 900KB`)로 압축하고 목록 API에서 바이너리 컬럼을 조회하지 않으며, 다른 앱의 D1을 보조 바인딩으로 연결할 때 `migrations_dir`을 절대 지정하지 않습니다. Workers Web Crypto `PBKDF2`는 `60,000`회 이하 + 16바이트 랜덤 솔트를 사용합니다.
