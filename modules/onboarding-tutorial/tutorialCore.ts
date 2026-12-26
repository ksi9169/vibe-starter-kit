// 5단계 하이브리드 온보딩 코어 엔진 (의존성 0개 · Node TS 실행 호환)
// 디모데 양육 앱(7282154 · b3fafab) 실전 패턴 기반

export type TutorialStepMode = 'sheet' | 'coach' | 'explore';

export interface TutorialStepDef {
  id: string;
  mode: TutorialStepMode;
  route?: string;
  target?: string;
  title: string;
  description: string;
  nextLabel?: string;
  metaLabel?: string;
}

export interface TutorialExploreTabDef {
  id: string;
  label: string;
  route: string;
  hint: string;
}

export interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
  bottom: number;
  right: number;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createTutorialStorage(
  prefix = 'app_tutorial_v1_done:',
  storage?: StorageLike | null
) {
  const resolveStore = (): StorageLike | null => {
    if (storage !== undefined) return storage;
    return typeof localStorage !== 'undefined' ? localStorage : null;
  };
  const keyOf = (userId: string) => `${prefix}${userId || 'anon'}`;

  return {
    hasCompleted(userId: string): boolean {
      const store = resolveStore();
      if (!store) return false;
      try {
        return Boolean(store.getItem(keyOf(userId)));
      } catch {
        return false;
      }
    },
    getStatus(userId: string): 'completed' | 'skipped' | null {
      const store = resolveStore();
      if (!store) return null;
      try {
        const v = store.getItem(keyOf(userId));
        return v === 'completed' || v === 'skipped' ? v : null;
      } catch {
        return null;
      }
    },
    markCompleted(userId: string, reason: 'completed' | 'skipped' = 'completed'): void {
      const store = resolveStore();
      if (!store) return;
      try {
        store.setItem(keyOf(userId), reason);
      } catch {
        // Ignore quota / private browsing errors
      }
    },
    reset(userId: string): void {
      const store = resolveStore();
      if (!store) return;
      try {
        store.removeItem(keyOf(userId));
      } catch {
        // Ignore storage errors
      }
    },
  };
}

export function recordVisitedTab(visited: readonly string[], tabId: string): string[] {
  if (!tabId || visited.includes(tabId)) return [...visited];
  return [...visited, tabId];
}

export function clampStepIndex(index: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(total - 1, Math.trunc(index)));
}

export function findTourTargetRect(
  targetAttr: string,
  options: { scrollIfOutOfView?: boolean; topSafePx?: number; bottomSafePx?: number } = {}
): TargetRect | null {
  if (typeof document === 'undefined' || typeof window === 'undefined' || !targetAttr) {
    return null;
  }
  const el = document.querySelector<HTMLElement>(`[data-tour="${targetAttr}"]`);
  if (!el) return null;

  if (options.scrollIfOutOfView) {
    const raw = el.getBoundingClientRect();
    const topSafe = options.topSafePx ?? 176;
    const bottomSafe = options.bottomSafePx ?? 86;
    if (raw.top < topSafe || raw.bottom > window.innerHeight - bottomSafe) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return {
    top: r.top,
    left: r.left,
    width: r.width,
    height: r.height,
    bottom: r.bottom,
    right: r.right,
  };
}
