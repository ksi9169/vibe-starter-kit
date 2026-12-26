// 선택 모듈(modules/**/*.ts, .js) 및 유형 B uxUtils.ts 단위·교차 회귀 테스트 (Node TS 타입 제거 실행)
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAppHooks, makeMemoryStorage } from './helpers/app-sandbox.mjs';
import * as uxUtils from '../variants/vite-ts/src/lib/uxUtils.ts';
import {
  buildAndroidChromeIntentUrl,
  detectDeviceTab,
  detectPwaPlatform,
  isInAppBrowser,
  isIosDevice,
} from '../modules/pwa-install-escape/pwaInstall.ts';
import {
  clampStepIndex,
  createTutorialStorage,
  recordVisitedTab,
} from '../modules/onboarding-tutorial/tutorialCore.ts';
import {
  createFeedbackHubClient,
  detectDefaultDeviceModel,
  normalizeFeedbackItem,
} from '../modules/feedback-hub/feedbackHubClient.ts';
import { createFeedbackHubWidget } from '../modules/feedback-hub/feedbackHubWidget.js';

test('유형 A(010-utils.js)와 유형 B(uxUtils.ts) 핵심 유틸 결과가 100% 일치한다', () => {
  const { hooks } = loadAppHooks([
    'extractChoseong',
    'matchesSearchQuery',
    'getTodayKST',
    'formatDateYMD',
    'sanitizeTelHref',
  ]);

  assert.equal(uxUtils.extractChoseong('김성일 보건실'), hooks.extractChoseong('김성일 보건실'));
  assert.equal(
    uxUtils.matchesSearchQuery('김성일 교무실', 'ㄱㅅㅇ ㄱㅁ'),
    hooks.matchesSearchQuery('김성일 교무실', 'ㄱㅅㅇ ㄱㅁ')
  );
  assert.equal(
    uxUtils.matchesSearchQuery('김성일 교무실', 'ㅎㅈㅅ'),
    hooks.matchesSearchQuery('김성일 교무실', 'ㅎㅈㅅ')
  );

  const utcEdge = new Date('2026-12-25T15:30:00Z');
  assert.equal(uxUtils.getTodayKST(utcEdge), hooks.getTodayKST(utcEdge));
  assert.equal(uxUtils.getTodayKST(utcEdge), '2026-12-26');
  assert.equal(uxUtils.formatDateYMD('2026-03-02'), hooks.formatDateYMD('2026-03-02'));
  assert.equal(uxUtils.sanitizeTelHref('627-8630', '032'), hooks.sanitizeTelHref('627-8630', '032'));
  assert.equal(uxUtils.sanitizeTelHref('javascript:alert(1)', '032'), '');

  const mem = makeMemoryStorage();
  const store = uxUtils.createExpandedStore('ux_ts_expanded', mem);
  assert.equal(store.isCollapsed('sec_a'), true);
  assert.equal(store.toggle('sec_a'), true);
  assert.equal(store.isExpanded('sec_a'), true);
  assert.deepEqual(uxUtils.createExpandedStore('ux_ts_expanded', mem).list(), ['sec_a']);
});

test('pwa-install-escape: 7가지 플랫폼 분기·인앱 감지·안드로이드 크롬 인텐트 URL', () => {
  const uaKakaoAndroid = 'Mozilla/5.0 (Linux; Android 14; SM-S911N) AppleWebKit/537.36 KAKAOTALK';
  const uaChromeAndroid = 'Mozilla/5.0 (Linux; Android 14; SM-S911N) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36';
  const uaIosSafari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile/15E148 Safari/604.1';
  const uaIosKakao = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 KAKAOTALK';
  const uaDesktop = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/125.0 Safari/537.36';

  assert.equal(
    detectPwaPlatform({ userAgent: uaChromeAndroid, standalone: true, hasNativePrompt: false }),
    'installed'
  );
  assert.equal(
    detectPwaPlatform({ userAgent: uaKakaoAndroid, standalone: false, hasNativePrompt: false }),
    'android-inapp'
  );
  assert.equal(
    detectPwaPlatform({ userAgent: uaChromeAndroid, standalone: false, hasNativePrompt: true }),
    'native-prompt'
  );
  assert.equal(
    detectPwaPlatform({ userAgent: uaChromeAndroid, standalone: false, hasNativePrompt: false }),
    'android-manual'
  );
  assert.equal(
    detectPwaPlatform({ userAgent: uaIosSafari, standalone: false, hasNativePrompt: false }),
    'ios-safari'
  );
  assert.equal(
    detectPwaPlatform({ userAgent: uaIosKakao, standalone: false, hasNativePrompt: false }),
    'ios-inapp'
  );
  assert.equal(
    detectPwaPlatform({ userAgent: uaDesktop, standalone: false, hasNativePrompt: false }),
    'desktop-manual'
  );

  assert.equal(isInAppBrowser(uaKakaoAndroid), true);
  assert.equal(isIosDevice(uaDesktop, 'MacIntel', 5), true); // iPadOS desktop UA
  assert.equal(detectDeviceTab(uaChromeAndroid), 'android');
  assert.equal(detectDeviceTab(uaIosSafari), 'ios');
  assert.equal(detectDeviceTab(uaDesktop), 'pc');

  assert.equal(
    buildAndroidChromeIntentUrl('https://demo.h1s.workers.dev/app?x=1#home'),
    'intent://demo.h1s.workers.dev/app?x=1#home#Intent;scheme=https;package=com.android.chrome;end'
  );
  assert.equal(buildAndroidChromeIntentUrl('javascript:alert(1)'), null);
});

test('onboarding-tutorial: 완료·스킵·리셋 상태 및 자유 둘러보기 방문 기록', () => {
  const mem = makeMemoryStorage();
  const tut = createTutorialStorage('my_app_tut:', mem);

  assert.equal(tut.hasCompleted('u1'), false);
  assert.equal(tut.getStatus('u1'), null);

  tut.markCompleted('u1', 'completed');
  assert.equal(tut.hasCompleted('u1'), true);
  assert.equal(tut.getStatus('u1'), 'completed');
  assert.equal(tut.hasCompleted('u2'), false);

  tut.reset('u1');
  assert.equal(tut.hasCompleted('u1'), false);

  assert.deepEqual(recordVisitedTab(['home'], 'feed'), ['home', 'feed']);
  assert.deepEqual(recordVisitedTab(['home', 'feed'], 'home'), ['home', 'feed']);
  assert.equal(clampStepIndex(-3, 5), 0);
  assert.equal(clampStepIndex(99, 5), 4);
});

test('feedback-hub: API 클라이언트 답변 정규화·키 필수 검증 및 위젯 래퍼 가드', async () => {
  assert.throws(() => createFeedbackHubClient({ appKey: '' }), /appKey/);

  const normalized = normalizeFeedbackItem({
    id: 'fb_1',
    title: '다크모드 개선',
    content: '대비 높여주세요',
    hasUnreadReply: true,
    deviceModel: '갤럭시 SM-S911N · Chrome',
    createdAt: '2026-12-26T01:00:00Z',
    replies: [
      { id: 'r1', message: '반영했습니다!', authorName: '운영자', createdAt: '2026-12-26T02:00:00Z' },
      { id: 'r2', message: '   ' },
    ],
    attachments: [
      { id: 'a1', file_name: 'shot.webp', url: 'https://example.test/shot.webp' },
      { id: 'a2', file_name: 'bad.png', url: 'javascript:alert(1)' },
    ],
  });
  assert.equal(normalized.hasUnreadReply, true);
  assert.equal(normalized.replies.length, 1);
  assert.equal(normalized.replies[0].content, '반영했습니다!');
  assert.equal(normalized.replies[0].author_name, '운영자');
  assert.equal(normalized.attachments.length, 1);

  assert.match(
    detectDefaultDeviceModel('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari/604.1'),
    /아이폰 iOS 18\.1 · Safari/
  );

  let notified = '';
  const widget = createFeedbackHubWidget({
    appKey: 'fbk_TEST_ONLY_KEY',
    appName: '테스트앱',
    isAuthenticated: () => false,
    onNotify: (msg) => {
      notified = msg;
    },
  });
  assert.equal(widget.open(), false);
  assert.match(notified, /로그인/);
});
