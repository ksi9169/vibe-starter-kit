// 공용 보안 마스킹(maskPersonalInfo) 및 지수 백오프 재시도(fetchWithRetry)
  function maskPersonalInfo(input) {
    if (input == null) return '';
    return String(input)
      // 주민등록번호 (예: 900101-1234567 → 900101-*******)
      .replace(/\b(\d{6})[-.\s]?[1-4]\d{6}\b/g, '$1-*******')
      // 휴대폰·유선 전화번호 (예: 010-1234-5678 → 010-****-5678)
      .replace(/(^|[^\d])(01[016789]|02|0[3-9]\d)[-.\s]?(\d{3,4})[-.\s]?(\d{4})(?!\d)/g, '$1$2-****-$4')
      // 이메일 (예: user@example.com → us***@example.com)
      .replace(/\b([A-Za-z0-9._%+-]{1,2})[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g, '$1***@$2');
  }

  async function fetchWithRetry(url, options = {}, config = {}) {
    const maxRetries = Number.isInteger(config.maxRetries) ? config.maxRetries : 3;
    const baseDelayMs = Number.isFinite(config.baseDelayMs) ? config.baseDelayMs : 300;
    const sleep = config.sleep || (ms => new Promise(resolve => setTimeout(resolve, ms)));

    let lastError = null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const res = await fetch(url, options);
        if (res.ok || (res.status < 500 && res.status !== 429)) {
          return res;
        }
        lastError = new Error(`HTTP ${res.status}`);
        if (attempt === maxRetries) return res;
      } catch (err) {
        lastError = err;
        if (attempt === maxRetries) throw err;
      }
      const jitter = Math.floor(Math.random() * 50);
      await sleep(baseDelayMs * Math.pow(2, attempt) + jitter);
    }
    throw lastError;
  }

  // 한글 초성 즉시 검색 (extractChoseong · matchesSearchQuery)
  const CHOSEONG_LIST = [
    'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ',
    'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'
  ];

  function extractChoseong(text) {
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

  function matchesSearchQuery(text, query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return true;
    const hay = String(text || '').toLowerCase();
    const tokens = q.split(/\s+/).filter(Boolean);
    let choHay = null;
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

  // KST(Asia/Seoul) 날짜 유틸 (getTodayKST · formatDateYMD)
  function formatDateYMD(input = new Date(), timeZone = 'Asia/Seoul') {
    if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
      return input.trim();
    }
    const date = input instanceof Date ? input : new Date(input);
    if (Number.isNaN(date.getTime())) return '';
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(date);
    const y = parts.find(p => p.type === 'year')?.value || '';
    const m = parts.find(p => p.type === 'month')?.value || '';
    const d = parts.find(p => p.type === 'day')?.value || '';
    return y && m && d ? `${y}-${m}-${d}` : '';
  }

  function getTodayKST(now = new Date()) {
    return formatDateYMD(now, 'Asia/Seoul');
  }

  // 기본 접힘 시작 + 열림 상태 화이트리스트 기억 저장소 (createExpandedStore)
  function createExpandedStore(storageKey, storage) {
    const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    const set = new Set();
    try {
      if (store && storageKey) {
        const raw = store.getItem(storageKey);
        const parsed = JSON.parse(raw || '[]');
        if (Array.isArray(parsed)) {
          parsed.forEach(k => {
            if (typeof k === 'string' && k) set.add(k);
          });
        }
      }
    } catch (_) {}

    function persist() {
      try {
        if (store && storageKey) {
          store.setItem(storageKey, JSON.stringify(Array.from(set)));
        }
      } catch (_) {}
    }

    return {
      isExpanded(key) { return set.has(String(key)); },
      isCollapsed(key) { return !set.has(String(key)); },
      expand(key) {
        const k = String(key || '');
        if (!k) return false;
        set.add(k);
        persist();
        return true;
      },
      collapse(key) {
        const k = String(key || '');
        const removed = set.delete(k);
        persist();
        return removed;
      },
      toggle(key) {
        const k = String(key || '');
        if (!k) return false;
        const next = !set.has(k);
        if (next) set.add(k);
        else set.delete(k);
        persist();
        return next;
      },
      setAll(keys, expanded) {
        for (const key of keys || []) {
          const k = String(key || '');
          if (!k) continue;
          if (expanded) set.add(k);
          else set.delete(k);
        }
        persist();
      },
      list() { return Array.from(set); },
      clear() {
        set.clear();
        persist();
      }
    };
  }

  // 가로 스크롤 필터·서브탭 활성 칩 중앙 정렬
  function scrollActivePillIntoView(container, selector = '.active, .is-active, [aria-selected="true"], [aria-pressed="true"]') {
    if (!container || typeof container.querySelector !== 'function') return;
    const active = container.querySelector(selector);
    if (!active) return;
    if (typeof container.scrollTo === 'function' && typeof active.offsetLeft === 'number') {
      const targetLeft = Math.max(0, active.offsetLeft - (container.clientWidth - active.offsetWidth) / 2);
      container.scrollTo({ left: targetLeft, behavior: 'smooth' });
    } else if (typeof active.scrollIntoView === 'function') {
      active.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }

  // 안전한 tel: 링크 정제 및 선택적 지역번호 자동 부착
  function sanitizeTelHref(phone, defaultAreaCode = '') {
    if (phone == null) return '';
    const trimmed = String(phone).trim();
    if (!trimmed) return '';
    const plus = trimmed.startsWith('+') ? '+' : '';
    const cleaned = trimmed.replace(/[^\d-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
    const digits = cleaned.replace(/\D/g, '');
    if (digits.length < 3) return '';
    const area = String(defaultAreaCode || '').replace(/\D/g, '');
    if (!plus && area && !digits.startsWith('0') && !digits.startsWith('1') && digits.length >= 7 && digits.length <= 8) {
      return `tel:${area}-${cleaned}`;
    }
    return `tel:${plus}${cleaned}`;
  }
