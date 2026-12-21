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
- **360px 모바일 우선**: 가로 스크롤(`overflow-x: hidden`), 버튼 줄바꿈 방지(`white-space: nowrap`), `min-h-dvh` 사용.
- **iOS Safari 대응**: 입력창(`input`/`select`/`textarea`) `16px` 확대 방지, 모달은 `useModalEffects` + `BackNav` + `useBackdropClose`로 뒤로가기 및 드래그 오닫힘 방지.
- **무괄호 UI 레이블**: 화면 버튼·탭·카드 제목·표 머리글·드롭다운 옵션에 부연 설명용 괄호 표기 금지.
- **디자인 가드**: 천편일률적인 보라색 그라데이션·과한 장식 대신 목적에 맞는 명확한 위계와 여백, 가독성 중심 UI(`Pretendard`) 구성.

## 4. 운영·보안·라이선스 원칙
- **무토큰 기본 운영**: AI 기능이 있더라도 페이지 로드 시 자동 호출하지 않고, 사용자가 명시적으로 버튼을 클릭할 때만 호출합니다.
- **시크릿 보호**: API 키·토큰은 프론트엔드에 절대 하드코딩하지 않고 Workers Secrets 또는 `.dev.vars`만 사용합니다(`npm run doctor`로 상시 검증).
- **라이선스 준수**: AGPL/GPL 또는 라이선스 미확인 저장소는 화면·UX 참고 전용이며 코드를 복사하지 않습니다.
- **Cloudflare Workers 기본값**: `wrangler.jsonc`에 당일 `compatibility_date`와 `observability: { enabled: true, traces: { enabled: true } }`를 유지합니다.
