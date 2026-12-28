// 유형 B(variants/vite-ts/src/lib/modalNav.ts) BackNav v2 단위 테스트
import test from 'node:test';
import assert from 'node:assert/strict';
import { BackNav } from '../variants/vite-ts/src/lib/modalNav.ts';

function setupFakeHistory() {
  let pushCount = 0;
  let replaceCount = 0;
  let backCount = 0;
  const goDeltas = [];
  const origHistory = globalThis.history;
  const origWindow = globalThis.window;
  globalThis.history = {
    pushState() {
      pushCount++;
    },
    replaceState() {
      replaceCount++;
    },
    back() {
      backCount++;
    },
    go(delta) {
      goDeltas.push(delta);
    },
  };
  globalThis.window = {
    addEventListener() {},
    removeEventListener() {},
  };
  return {
    get pushCount() {
      return pushCount;
    },
    get replaceCount() {
      return replaceCount;
    },
    get backCount() {
      return backCount;
    },
    get goDeltas() {
      return goDeltas;
    },
    restore() {
      globalThis.history = origHistory;
      globalThis.window = origWindow;
      BackNav._resetForTest();
    },
  };
}

test('BackNav(TS): 오버레이·하위 단계 LIFO 복귀 및 루트 핸들러 → 2회 종료 가드', () => {
  const env = setupFakeHistory();
  try {
    const events = [];
    let tab = 'list';
    BackNav.enableExitGuard({
      immediate: true,
      timeoutMs: 2200,
      onPrompt: () => events.push('prompt-exit'),
    });
    BackNav.setRootBackHandler(() => {
      if (tab !== 'home') {
        tab = 'home';
        events.push('tab:home');
        return true;
      }
      return false;
    });

    BackNav.pushOverlay('modal-1', () => events.push('close-modal'));
    BackNav.pushView('step-1', () => events.push('close-step'));
    assert.equal(BackNav.getStackDepth(), 2);

    BackNav._handlePopStateForTest();
    BackNav._handlePopStateForTest();
    BackNav._handlePopStateForTest();
    assert.deepEqual(events, ['close-step', 'close-modal', 'tab:home']);
    assert.equal(env.backCount, 0);

    // 홈 첫 뒤로가기 → 안내 콜백
    BackNav._handlePopStateForTest();
    assert.deepEqual(events, ['close-step', 'close-modal', 'tab:home', 'prompt-exit']);
    assert.equal(env.backCount, 0);

    // 2.2초 내 두 번째 뒤로가기 → 즉시 history.back()
    BackNav._handlePopStateForTest();
    assert.equal(env.backCount, 1);
  } finally {
    env.restore();
  }
});

test('BackNav(TS): 모달 즉시 전환 시 replaceState 재사용 및 동시 언마운트 history.go(-N) 병합', async () => {
  const env = setupFakeHistory();
  try {
    BackNav.pushOverlay('quick-add', () => {});
    BackNav.popOverlay('quick-add');
    BackNav.pushOverlay('next-modal', () => {});

    await new Promise((r) => queueMicrotask(r));
    assert.equal(env.backCount, 0);
    assert.equal(env.replaceCount, 1);
    assert.deepEqual(env.goDeltas, []);

    BackNav.pushView('inner-step', () => {});
    BackNav.popOverlay('next-modal');
    BackNav.popView('inner-step');

    await new Promise((r) => queueMicrotask(r));
    assert.equal(BackNav.getStackDepth(), 0);
    assert.deepEqual(env.goDeltas, [-2]);
  } finally {
    env.restore();
  }
});
