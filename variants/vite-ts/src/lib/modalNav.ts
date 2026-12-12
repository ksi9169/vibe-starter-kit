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
let listening = false;
let exitGuardEnabled = false;
let exitGuardArmed = false;
let exitGuardPrompt: (() => void) | null = null;
let exitGuardTimeoutMs = 2000;
let lastRootBackAt = 0;

function safePushState(stateObj: Record<string, unknown>) {
  try {
    if (typeof history !== 'undefined' && typeof history.pushState === 'function') {
      history.pushState(stateObj, '');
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

  if (exitGuardEnabled) {
    const now = Date.now();
    if (now - lastRootBackAt < exitGuardTimeoutMs) {
      lastRootBackAt = 0;
      exitGuardArmed = false;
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
  safePushState({ __vibeNav: kind, id });
}

function popEntry(kind: 'overlay' | 'view', id: string): boolean {
  const idx = stack.findIndex(item => item.kind === kind && item.id === id);
  if (idx < 0) return false;
  const isTop = idx === stack.length - 1;
  stack.splice(idx, 1);
  if (isTop) safeHistoryBack();
  return true;
}

export const BackNav = {
  pushOverlay: (id: string, onClose: () => void) => pushEntry('overlay', id, onClose),
  popOverlay: (id: string) => popEntry('overlay', id),
  pushView: (id: string, onBack: () => void) => pushEntry('view', id, onBack),
  popView: (id: string) => popEntry('view', id),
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
  getStackDepth: () => stack.length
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
