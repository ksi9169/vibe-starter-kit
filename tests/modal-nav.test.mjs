// 시스템 뒤로가기(BackNav) 및 모달 드래그 오닫힘 방지(bindBackdropClose) 단위 테스트
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAppHooks } from './helpers/app-sandbox.mjs';

function makeEventTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    emit(type, evt) {
      for (const fn of [...(listeners.get(type) || [])]) fn(evt);
    }
  };
}

test('bindBackdropClose: 모달 내부 드래그 후 배경 릴리스는 닫히지 않고, 배경 클릭만 닫힌다', () => {
  const { hooks } = loadAppHooks(['bindBackdropClose']);
  const backdrop = makeEventTarget();
  const dialog = {};
  let closed = 0;

  const cleanup = hooks.bindBackdropClose(backdrop, () => { closed++; });

  // 1) 모달 본문에서 드래그 시작 → 배경에서 click 종료: 닫히면 안 됨
  backdrop.emit('mousedown', { target: dialog });
  backdrop.emit('click', { target: backdrop });
  assert.equal(closed, 0);

  // 2) 배경에서 클릭 시작 → 배경에서 click 종료: 정상 닫힘
  backdrop.emit('mousedown', { target: backdrop });
  backdrop.emit('click', { target: backdrop });
  assert.equal(closed, 1);

  // 3) 배경에서 시작 → 모달 본문에서 종료: 닫히면 안 됨
  backdrop.emit('mousedown', { target: backdrop });
  backdrop.emit('click', { target: dialog });
  assert.equal(closed, 1);

  // 4) cleanup 이후에는 동작하지 않음
  cleanup();
  backdrop.emit('mousedown', { target: backdrop });
  backdrop.emit('click', { target: backdrop });
  assert.equal(closed, 1);
});

test('BackNav: 중첩 모달 LIFO 뒤로가기 닫기 및 X 버튼 직접 닫기 경합 방지', () => {
  const { hooks, sandbox } = loadAppHooks(['BackNav']);
  const pushed = [];
  let backCalls = 0;
  sandbox.history.pushState = s => pushed.push(s);
  sandbox.history.back = () => {
    backCalls++;
    // 실제 브라우저처럼 history.back()이 popstate를 발생시키는 상황 시뮬레이션
    hooks.BackNav._onPopState();
  };

  const closed = [];
  hooks.BackNav.pushOverlay('modal-1', () => closed.push('modal-1'));
  hooks.BackNav.pushOverlay('modal-2', () => closed.push('modal-2'));
  assert.equal(hooks.BackNav.getStackDepth(), 2);
  assert.equal(pushed.length, 2);

  // X 버튼으로 modal-2 직접 닫기 → history.back()이 popstate를 유발해도 modal-1이 닫히면 안 됨
  hooks.BackNav.popOverlay('modal-2');
  assert.equal(backCalls, 1);
  assert.deepEqual(closed, []);
  assert.equal(hooks.BackNav.getStackDepth(), 1);

  // 시스템 뒤로가기 → 남아 있던 modal-1 닫힘
  hooks.BackNav._onPopState();
  assert.deepEqual(closed, ['modal-1']);
  assert.equal(hooks.BackNav.getStackDepth(), 0);
});

test('BackNav: 서브뷰 뒤로가기 복귀, 루트 2회 뒤로가기 종료 가드, Capacitor handleBack', () => {
  const { hooks, sandbox } = loadAppHooks(['BackNav']);
  const pushed = [];
  sandbox.history.pushState = s => pushed.push(s);
  sandbox.history.back = () => hooks.BackNav._onPopState();

  let prompts = 0;
  let viewBackCount = 0;
  hooks.BackNav.enableExitGuard({
    immediate: true,
    timeoutMs: 2000,
    onPrompt: () => { prompts++; }
  });

  // 1) 서브뷰 진입 후 Capacitor handleBack()으로 복귀
  hooks.BackNav.pushView('detail', () => { viewBackCount++; });
  assert.equal(hooks.BackNav.handleBack(), true);
  assert.equal(viewBackCount, 1);

  // 2) 루트 화면 1회차 뒤로가기 → 종료 차단 + 안내 콜백 호출
  assert.equal(hooks.BackNav.handleBack(), true);
  assert.equal(prompts, 1);

  // 3) 2초 이내 2회차 뒤로가기 → 종료 허용(false 반환)
  assert.equal(hooks.BackNav.handleBack(), false);
  assert.equal(prompts, 1);
});
