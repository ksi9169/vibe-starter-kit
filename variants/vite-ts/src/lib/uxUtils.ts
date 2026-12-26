// 공용 생산성·모바일 UX 순수 유틸 (의존성 0개 · Node TS 실행 호환)

const CHOSEONG_LIST = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ',
  'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const;

export function extractChoseong(text: string | null | undefined): string {
  if (text == null) return '';
  let out = '';
  const str = String(text);
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code >= 0xac00 && code <= 0xd7a3) {
      out += CHOSEONG_LIST[Math.floor((code - 0xac00) / 588)];
    } else {
      out += str[i].toLowerCase();
    }
  }
  return out;
}

export function matchesSearchQuery(
  text: string | null | undefined,
  query: string | null | undefined
): boolean {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const hay = String(text || '').toLowerCase();
  const tokens = q.split(/\s+/).filter(Boolean);
  let choHay: string | null = null;
  for (const token of tokens) {
    if (hay.includes(token)) continue;
    if (/^[ㄱ-ㅎ]+$/.test(token)) {
      if (choHay === null) choHay = extractChoseong(hay).replace(/\s+/g, '');
      if (choHay.includes(token)) continue;
    }
    return false;
  }
  return true;
}

export function formatDateYMD(
  input: Date | string | number = new Date(),
  timeZone = 'Asia/Seoul'
): string {
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    return input.trim();
  }
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value || '';
  const m = parts.find((p) => p.type === 'month')?.value || '';
  const d = parts.find((p) => p.type === 'day')?.value || '';
  return y && m && d ? `${y}-${m}-${d}` : '';
}

export function getTodayKST(now: Date | string | number = new Date()): string {
  return formatDateYMD(now, 'Asia/Seoul');
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ExpandedStore {
  isExpanded(key: string): boolean;
  isCollapsed(key: string): boolean;
  expand(key: string): boolean;
  collapse(key: string): boolean;
  toggle(key: string): boolean;
  setAll(keys: Iterable<string>, expanded: boolean): void;
  list(): string[];
  clear(): void;
}

export function createExpandedStore(
  storageKey: string,
  storage?: StorageLike | null
): ExpandedStore {
  const store =
    storage !== undefined
      ? storage
      : typeof localStorage !== 'undefined'
        ? localStorage
        : null;
  const set = new Set<string>();
  try {
    if (store && storageKey) {
      const parsed: unknown = JSON.parse(store.getItem(storageKey) || '[]');
      if (Array.isArray(parsed)) {
        for (const k of parsed) {
          if (typeof k === 'string' && k) set.add(k);
        }
      }
    }
  } catch {
    // Ignore invalid JSON or restricted storage
  }

  const persist = () => {
    try {
      if (store && storageKey) {
        store.setItem(storageKey, JSON.stringify(Array.from(set)));
      }
    } catch {
      // Ignore quota / private browsing errors
    }
  };

  return {
    isExpanded(key: string) {
      return set.has(String(key));
    },
    isCollapsed(key: string) {
      return !set.has(String(key));
    },
    expand(key: string) {
      const k = String(key || '');
      if (!k) return false;
      set.add(k);
      persist();
      return true;
    },
    collapse(key: string) {
      const k = String(key || '');
      const removed = set.delete(k);
      persist();
      return removed;
    },
    toggle(key: string) {
      const k = String(key || '');
      if (!k) return false;
      const next = !set.has(k);
      if (next) set.add(k);
      else set.delete(k);
      persist();
      return next;
    },
    setAll(keys: Iterable<string>, expanded: boolean) {
      for (const key of keys) {
        const k = String(key || '');
        if (!k) continue;
        if (expanded) set.add(k);
        else set.delete(k);
      }
      persist();
    },
    list() {
      return Array.from(set);
    },
    clear() {
      set.clear();
      persist();
    },
  };
}

export function scrollActivePillIntoView(
  container: HTMLElement | null | undefined,
  selector = '.active, .is-active, [aria-selected="true"], [aria-pressed="true"]'
): void {
  if (!container) return;
  const active = container.querySelector<HTMLElement>(selector);
  if (!active) return;
  if (typeof container.scrollTo === 'function') {
    const targetLeft = Math.max(
      0,
      active.offsetLeft - (container.clientWidth - active.offsetWidth) / 2
    );
    container.scrollTo({ left: targetLeft, behavior: 'smooth' });
  } else if (typeof active.scrollIntoView === 'function') {
    active.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }
}

export function sanitizeTelHref(
  phone: string | null | undefined,
  defaultAreaCode = ''
): string {
  if (phone == null) return '';
  const trimmed = String(phone).trim();
  if (!trimmed) return '';
  const plus = trimmed.startsWith('+') ? '+' : '';
  const cleaned = trimmed.replace(/[^\d-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length < 3) return '';
  const area = String(defaultAreaCode || '').replace(/\D/g, '');
  if (
    !plus &&
    area &&
    !digits.startsWith('0') &&
    !digits.startsWith('1') &&
    digits.length >= 7 &&
    digits.length <= 8
  ) {
    return `tel:${area}-${cleaned}`;
  }
  return `tel:${plus}${cleaned}`;
}
