// 시스템 뒤로가기(BackNav) 및 모달 드래그 오닫힘 방지(bindBackdropClose · createBackdropHandlers)

export interface ExitGuardOptions {
  onPrompt?: () => void;
  timeoutMs?: number;
  immediate?: boolean;
}

interface NavEntry {
  kind: 'overlay' | 'view';
  id: string;
  onClose: () => void;
}

const stack: NavEntry[] = [];
let ignorePopCount = 0;
let pendingBackCount = 0;
let backFlushScheduled = false;
let listening = false;
let exitGuardEnabled = false;
let exitGuardArmed = false;
let exitGuardPrompt: (() => void) | null = null;
let exitGuardTimeoutMs = 2000;
let lastRootBackAt = 0;
let rootBackHandler: (() => boolean) | null = null;

function safePushState(stateObj: Record<string, unknown>) {
  try {
    if (typeof history !== 'undefined' && typeof history.pushState === 'function') {
      history.pushState(stateObj, '');
    }
  } catch {}
}

function safeReplaceState(stateObj: Record<string, unknown>) {
  try {
    if (typeof history !== 'undefined' && typeof history.replaceState === 'function') {
      history.replaceState(stateObj, '');
    }
  } catch {}
}

function safeHistoryBack() {
  try {
    if (typeof history !== 'undefined' && typeof history.back === 'function') {
      ignorePopCount++;
      history.back();
    }
  } catch {
    ignorePopCount = Math.max(0, ignorePopCount - 1);
  }
}

function safeHistoryGo(delta: number) {
  if (delta >= 0) return;
  if (delta === -1) {
    safeHistoryBack();
    return;
  }
  try {
    if (typeof history !== 'undefined' && typeof history.go === 'function') {
      ignorePopCount++;
      history.go(delta);
      return;
    }
  } catch {
    ignorePopCount = Math.max(0, ignorePopCount - 1);
    return;
  }
  for (let i = 0; i < Math.abs(delta); i++) {
    safeHistoryBack();
  }
}

function flushPendingBacks() {
  backFlushScheduled = false;
  if (pendingBackCount <= 0) return;
  const count = pendingBackCount;
  pendingBackCount = 0;
  safeHistoryGo(-count);
}

function schedulePendingBack() {
  pendingBackCount++;
  if (backFlushScheduled) return;
  backFlushScheduled = true;
  if (typeof queueMicrotask === 'function') {
    queueMicrotask(flushPendingBacks);
  } else {
    setTimeout(flushPendingBacks, 0);
  }
}

function armExitGuardOnce() {
  if (!exitGuardEnabled || exitGuardArmed) return;
  exitGuardArmed = true;
  safePushState({ __vibeNav: 'root-guard' });
}

function handleBackInternal(fromPopState = false): boolean {
  if (stack.length > 0) {
    const top = stack.pop()!;
    if (!fromPopState) safeHistoryBack();
    try {
      top.onClose();
    } catch {}
    return true;
  }

  // 모달·하위 단계가 비었을 때 이전 탭 복귀 등 루트 이전 단계 처리
  if (rootBackHandler) {
    let handled = false;
    try {
      handled = Boolean(rootBackHandler());
    } catch {
      handled = false;
    }
    if (handled) {
      lastRootBackAt = 0;
      if (exitGuardEnabled) {
        exitGuardArmed = true;
        if (fromPopState) safePushState({ __vibeNav: 'root-guard' });
      }
      return true;
    }
  }

  if (exitGuardEnabled) {
    const now = Date.now();
    if (now - lastRootBackAt < exitGuardTimeoutMs) {
      lastRootBackAt = 0;
      exitGuardArmed = false;
      if (fromPopState) safeHistoryBack();
      return false;
    }
    lastRootBackAt = now;
    exitGuardArmed = true;
    safePushState({ __vibeNav: 'root-guard' });
    try {
      exitGuardPrompt?.();
    } catch {}
    return true;
  }

  return false;
}

function onPopState() {
  if (ignorePopCount > 0) {
    ignorePopCount--;
    return;
  }
  handleBackInternal(true);
}

function ensureListening() {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('popstate', onPopState);
}

function pushEntry(kind: 'overlay' | 'view', id: string, onClose: () => void) {
  ensureListening();
  if (exitGuardEnabled && !exitGuardArmed) armExitGuardOnce();
  const idx = stack.findIndex(item => item.kind === kind && item.id === id);
  if (idx >= 0) {
    stack[idx].onClose = onClose;
    return;
  }
  stack.push({ kind, id, onClose });
  // 직전 닫기(popEntry) 직후 같은 틱에서 새 모달이 열리면 history.back()+pushState() 경합 대신 엔트리 재사용
  if (pendingBackCount > 0) {
    pendingBackCount--;
    safeReplaceState({ __vibeNav: kind, id });
    return;
  }
  safePushState({ __vibeNav: kind, id });
}

function popEntry(kind: 'overlay' | 'view', id: string): boolean {
  const idx = stack.findIndex(item => item.kind === kind && item.id === id);
  if (idx < 0) return false;
  stack.splice(idx, 1);
  // 최상단 여부와 무관하게 push된 엔트리 수만큼 병합 후 history.go(-N)으로 정리 (유령 히스토리 방지)
  schedulePendingBack();
  return true;
}

export const BackNav = {
  pushOverlay: (id: string, onClose: () => void) => pushEntry('overlay', id, onClose),
  popOverlay: (id: string) => popEntry('overlay', id),
  pushView: (id: string, onBack: () => void) => pushEntry('view', id, onBack),
  popView: (id: string) => popEntry('view', id),
  setRootBackHandler(handler: (() => boolean) | null) {
    ensureListening();
    rootBackHandler = handler;
  },
  enableExitGuard(options: ExitGuardOptions = {}) {
    ensureListening();
    exitGuardEnabled = true;
    exitGuardPrompt = options.onPrompt || null;
    if (options.timeoutMs && options.timeoutMs > 0) {
      exitGuardTimeoutMs = options.timeoutMs;
    }
    if (options.immediate) {
      armExitGuardOnce();
    } else if (typeof window !== 'undefined') {
      const arm = () => {
        armExitGuardOnce();
        window.removeEventListener('pointerdown', arm);
        window.removeEventListener('keydown', arm);
      };
      window.addEventListener('pointerdown', arm, { once: true, passive: true });
      window.addEventListener('keydown', arm, { once: true, passive: true });
    }
  },
  handleBack: () => handleBackInternal(false),
  getStackDepth: () => stack.length,
  _handlePopStateForTest: () => onPopState(),
  _resetForTest() {
    stack.length = 0;
    ignorePopCount = 0;
    pendingBackCount = 0;
    backFlushScheduled = false;
    exitGuardEnabled = false;
    exitGuardArmed = false;
    exitGuardPrompt = null;
    exitGuardTimeoutMs = 2000;
    lastRootBackAt = 0;
    rootBackHandler = null;
  },
};

/**
 * DOM 요소에 직접 연결하는 모달 배경 닫기 헬퍼 (내부 드래그 → 외부 릴리스 오닫힘 방지).
 */
export function bindBackdropClose(backdropEl: HTMLElement | null, onClose: (e: MouseEvent) => void): () => void {
  if (!backdropEl) return () => {};
  let startedOnBackdrop = false;
  const onDown = (e: Event) => {
    startedOnBackdrop = e.target === backdropEl;
  };
  const onClick = (e: MouseEvent) => {
    const shouldClose = startedOnBackdrop && e.target === backdropEl;
    startedOnBackdrop = false;
    if (shouldClose) onClose(e);
  };
  const downEvent = typeof window !== 'undefined' && 'PointerEvent' in window ? 'pointerdown' : 'mousedown';
  backdropEl.addEventListener(downEvent, onDown);
  backdropEl.addEventListener('click', onClick);
  return () => {
    backdropEl.removeEventListener(downEvent, onDown);
    backdropEl.removeEventListener('click', onClick);
  };
}

/**
 * React 모달 백드롭용 핸들러 생성기:
 *   const backdropProps = useMemo(() => createBackdropHandlers(onClose), [onClose]);
 *   <div className="modal-backdrop" {...backdropProps}>...</div>
 */
export function createBackdropHandlers(onClose: () => void) {
  let startedOnBackdrop = false;
  return {
    onPointerDown(e: { target: unknown; currentTarget: unknown }) {
      startedOnBackdrop = e.target === e.currentTarget;
    },
    onClick(e: { target: unknown; currentTarget: unknown }) {
      const shouldClose = startedOnBackdrop && e.target === e.currentTarget;
      startedOnBackdrop = false;
      if (shouldClose) onClose();
    }
  };
}
