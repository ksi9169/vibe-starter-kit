// 시스템 뒤로가기(BackNav) 및 모달 드래그 오닫힘 방지(bindBackdropClose)
  const BackNav = (function createBackNav() {
    const stack = []; // { kind: 'overlay' | 'view', id: string, onClose: Function }
    let ignorePopCount = 0;
    let listening = false;
    let exitGuardEnabled = false;
    let exitGuardArmed = false;
    let exitGuardPrompt = null;
    let exitGuardTimeoutMs = 2000;
    let lastRootBackAt = 0;

    function safePushState(stateObj) {
      try {
        if (typeof history !== 'undefined' && typeof history.pushState === 'function') {
          history.pushState(stateObj, '');
        }
      } catch (_) {}
    }

    function safeHistoryBack() {
      try {
        if (typeof history !== 'undefined' && typeof history.back === 'function') {
          ignorePopCount++;
          history.back();
        }
      } catch (_) {
        ignorePopCount = Math.max(0, ignorePopCount - 1);
      }
    }

    function armExitGuardOnce() {
      if (!exitGuardEnabled || exitGuardArmed) return;
      exitGuardArmed = true;
      safePushState({ __vibeNav: 'root-guard' });
    }

    function handleBack(fromPopState = false) {
      if (stack.length > 0) {
        const top = stack.pop();
        if (!fromPopState) {
          safeHistoryBack();
        }
        try {
          if (typeof top.onClose === 'function') top.onClose();
        } catch (_) {}
        return true;
      }

      if (exitGuardEnabled) {
        const now = Date.now();
        if (now - lastRootBackAt < exitGuardTimeoutMs) {
          lastRootBackAt = 0;
          exitGuardArmed = false;
          return false; // 2회차 뒤로가기: 정상 종료 허용
        }
        lastRootBackAt = now;
        exitGuardArmed = true;
        safePushState({ __vibeNav: 'root-guard' });
        try {
          if (typeof exitGuardPrompt === 'function') exitGuardPrompt();
        } catch (_) {}
        return true;
      }

      return false;
    }

    function onPopState() {
      if (ignorePopCount > 0) {
        ignorePopCount--;
        return;
      }
      handleBack(true);
    }

    function ensureListening() {
      if (listening || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
      listening = true;
      window.addEventListener('popstate', onPopState);
    }

    function pushEntry(kind, id, onClose) {
      ensureListening();
      if (exitGuardEnabled && !exitGuardArmed) armExitGuardOnce();
      const idx = stack.findIndex(item => item.kind === kind && item.id === id);
      if (idx >= 0) {
        stack[idx].onClose = onClose;
        return;
      }
      stack.push({ kind, id, onClose });
      safePushState({ __vibeNav: kind, id });
    }

    function popEntry(kind, id) {
      const idx = stack.findIndex(item => item.kind === kind && item.id === id);
      if (idx < 0) return false;
      const isTop = idx === stack.length - 1;
      stack.splice(idx, 1);
      // X 버튼 등으로 직접 닫을 때 최상단 유령 히스토리 정리
      if (isTop) {
        safeHistoryBack();
      }
      return true;
    }

    function enableExitGuard(options = {}) {
      ensureListening();
      exitGuardEnabled = true;
      exitGuardPrompt = typeof options.onPrompt === 'function' ? options.onPrompt : null;
      if (Number.isFinite(options.timeoutMs) && options.timeoutMs > 0) {
        exitGuardTimeoutMs = options.timeoutMs;
      }
      if (options.immediate) {
        armExitGuardOnce();
      } else if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        const arm = () => {
          armExitGuardOnce();
          window.removeEventListener('pointerdown', arm);
          window.removeEventListener('keydown', arm);
        };
        window.addEventListener('pointerdown', arm, { once: true, passive: true });
        window.addEventListener('keydown', arm, { once: true, passive: true });
      }
    }

    function resetForTest() {
      stack.length = 0;
      ignorePopCount = 0;
      exitGuardEnabled = false;
      exitGuardArmed = false;
      exitGuardPrompt = null;
      lastRootBackAt = 0;
    }

    return {
      pushOverlay: (id, onClose) => pushEntry('overlay', id, onClose),
      popOverlay: id => popEntry('overlay', id),
      pushView: (id, onBack) => pushEntry('view', id, onBack),
      popView: id => popEntry('view', id),
      enableExitGuard,
      handleBack: () => handleBack(false),
      getStackDepth: () => stack.length,
      _onPopState: onPopState,
      _resetForTest: resetForTest
    };
  })();

  /**
   * 모달 내부에서 텍스트 드래그 시작 후 배경에서 마우스를 놓아도 닫히지 않도록 보호한다.
   * pointerdown이 배경(backdropEl) 자체에서 시작하고 click도 배경일 때만 onClose를 호출한다.
   */
  function bindBackdropClose(backdropEl, onClose) {
    if (!backdropEl || typeof backdropEl.addEventListener !== 'function') {
      return () => {};
    }
    let startedOnBackdrop = false;
    const onDown = e => {
      startedOnBackdrop = Boolean(e && e.target === backdropEl);
    };
    const onClick = e => {
      const shouldClose = startedOnBackdrop && Boolean(e && e.target === backdropEl);
      startedOnBackdrop = false;
      if (shouldClose && typeof onClose === 'function') {
        onClose(e);
      }
    };
    const downEvent = typeof window !== 'undefined' && 'PointerEvent' in window ? 'pointerdown' : 'mousedown';
    backdropEl.addEventListener(downEvent, onDown);
    backdropEl.addEventListener('click', onClick);
    return () => {
      backdropEl.removeEventListener(downEvent, onDown);
      backdropEl.removeEventListener('click', onClick);
    };
  }
