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
