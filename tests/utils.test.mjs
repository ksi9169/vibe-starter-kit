// 공용 유틸(maskPersonalInfo · fetchWithRetry) 샌드박스 단위 테스트
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAppHooks } from './helpers/app-sandbox.mjs';

test('maskPersonalInfo: 전화번호·이메일·주민등록번호 자동 마스킹', () => {
  const { hooks } = loadAppHooks(['maskPersonalInfo']);
  assert.equal(hooks.maskPersonalInfo('연락처 010-1234-5678 입니다'), '연락처 010-****-5678 입니다');
  assert.equal(hooks.maskPersonalInfo('메일 user.name@example.com'), '메일 us***@example.com');
  assert.equal(hooks.maskPersonalInfo('주민 900101-1234567'), '주민 900101-*******');
  assert.equal(hooks.maskPersonalInfo(null), '');
});

test('fetchWithRetry: 503 후 재시도 성공 및 400 즉시 반환', async () => {
  let calls = 0;
  const mockFetch = async url => {
    calls++;
    if (url === '/flaky' && calls < 3) {
      return new Response('busy', { status: 503 });
    }
    if (url === '/bad') {
      return new Response('bad request', { status: 400 });
    }
    return new Response('ok', { status: 200 });
  };

  const { hooks } = loadAppHooks(['fetchWithRetry'], { fetch: mockFetch });
  const delays = [];
  const res1 = await hooks.fetchWithRetry('/flaky', {}, {
    maxRetries: 3,
    baseDelayMs: 10,
    sleep: async ms => { delays.push(ms); }
  });
  assert.equal(res1.status, 200);
  assert.equal(calls, 3);
  assert.equal(delays.length, 2);

  calls = 0;
  const res2 = await hooks.fetchWithRetry('/bad', {}, { maxRetries: 3, sleep: async () => {} });
  assert.equal(res2.status, 400);
  assert.equal(calls, 1);
});

test('fetchWithRetry: 네트워크 예외 반복 시 최종 예외 전달', async () => {
  let calls = 0;
  const { hooks } = loadAppHooks(['fetchWithRetry'], {
    fetch: async () => {
      calls++;
      throw new Error('offline');
    }
  });

  await assert.rejects(
    () => hooks.fetchWithRetry('/net', {}, { maxRetries: 2, sleep: async () => {} }),
    /offline/
  );
  assert.equal(calls, 3);
});

test('extractChoseong & matchesSearchQuery: 한글 초성·부분 일치·복합 토큰 검색', () => {
  const { hooks } = loadAppHooks(['extractChoseong', 'matchesSearchQuery']);
  assert.equal(hooks.extractChoseong('김성일 보건실 101'), 'ㄱㅅㅇ ㅂㄱㅅ 101');
  assert.equal(hooks.matchesSearchQuery('김성일 교무부장', 'ㄱㅅㅇ'), true);
  assert.equal(hooks.matchesSearchQuery('김성일 교무부장', 'ㄱㅅㅇ ㄱㅁ'), true);
  assert.equal(hooks.matchesSearchQuery('김성일 교무부장', 'ㅂㄱㅅ'), false);
  assert.equal(hooks.matchesSearchQuery('School Hub', 'hub'), true);
  assert.equal(hooks.matchesSearchQuery('아무 값', '   '), true);
});

test('getTodayKST & formatDateYMD: UTC 자정 전후 Asia/Seoul 날짜 계산', () => {
  const { hooks } = loadAppHooks(['getTodayKST', 'formatDateYMD']);
  // 2026-12-25T15:30:00Z === 2026-12-26 00:30 KST
  assert.equal(hooks.getTodayKST(new Date('2026-12-25T15:30:00Z')), '2026-12-26');
  // 2026-12-25T14:59:00Z === 2026-12-25 23:59 KST
  assert.equal(hooks.getTodayKST(new Date('2026-12-25T14:59:00Z')), '2026-12-25');
  assert.equal(hooks.formatDateYMD('2026-03-02'), '2026-03-02');
  assert.equal(hooks.formatDateYMD('invalid-date'), '');
});

test('createExpandedStore: 기본 접힘 시작·열림 기억·재로드 복원', () => {
  const { hooks, localStorage } = loadAppHooks(['createExpandedStore']);
  const s1 = hooks.createExpandedStore('test_expanded_v1');
  assert.equal(s1.isCollapsed('home_briefing'), true);
  assert.equal(s1.isExpanded('home_briefing'), false);

  assert.equal(s1.toggle('home_briefing'), true);
  assert.equal(s1.isExpanded('home_briefing'), true);
  assert.deepEqual(JSON.parse(localStorage.getItem('test_expanded_v1')), ['home_briefing']);

  // 재로드 시 기억 복원 확인
  const s2 = hooks.createExpandedStore('test_expanded_v1');
  assert.equal(s2.isExpanded('home_briefing'), true);
  assert.equal(s2.isCollapsed('home_sites'), true);

  s2.setAll(['bldg_a', 'bldg_b'], true);
  assert.equal(s2.isExpanded('bldg_a'), true);
  s2.collapse('home_briefing');
  assert.equal(s2.isCollapsed('home_briefing'), true);
});

test('sanitizeTelHref: 안전한 tel 링크 정제 및 지역번호 자동 부착', () => {
  const { hooks } = loadAppHooks(['sanitizeTelHref']);
  assert.equal(hooks.sanitizeTelHref('627-8630', '032'), 'tel:032-627-8630');
  assert.equal(hooks.sanitizeTelHref('010-1234-5678', '032'), 'tel:010-1234-5678');
  assert.equal(hooks.sanitizeTelHref('1588-0000', '032'), 'tel:1588-0000');
  assert.equal(hooks.sanitizeTelHref('+82-10-1234-5678', '032'), 'tel:+82-10-1234-5678');
  assert.equal(hooks.sanitizeTelHref('javascript:alert(1)', '032'), '');
  assert.equal(hooks.sanitizeTelHref('', '032'), '');
});
