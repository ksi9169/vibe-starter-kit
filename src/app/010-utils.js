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
