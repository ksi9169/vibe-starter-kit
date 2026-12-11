// 공용 함수·주석 스캐너 (외부 의존성 0개 — find-fn, gen-codemap, doctor 공용)

const FN_PATTERNS = [
  /^\s{0,8}(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/,
  /^\s{0,8}(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>/,
  /^\s{0,8}(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?[A-Za-z_$][\w$]*\s*=>/,
  /^\s{0,8}(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?function\b/
];

/**
 * 소스 코드에서 함수 선언·화살표 함수·함수 표현식을 추출한다.
 * @param {string} code
 * @returns {{ name: string, line: number, indent: number }[]}
 */
export function scanFunctions(code) {
  const lines = String(code || '').split(/\r?\n/);
  const fns = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const re of FN_PATTERNS) {
      const m = line.match(re);
      if (m) {
        const indent = (line.match(/^[ \t]*/) || [''])[0].length;
        fns.push({ name: m[1], line: i + 1, indent });
        break;
      }
    }
  }
  return fns;
}

/**
 * window.<name> = ... 형태로 전역에 노출된 식별자 목록을 수집한다.
 * @param {string} code
 * @returns {Set<string>}
 */
export function scanWindowExports(code) {
  const names = new Set();
  for (const m of String(code || '').matchAll(/\bwindow\.([A-Za-z_$][\w$]*)\s*=/g)) {
    names.add(m[1]);
  }
  return names;
}

/**
 * 파일 첫 줄의 `// 역할 요약` 주석을 추출한다. (shebang은 건너뜀)
 * @param {string} code
 * @returns {string}
 */
export function extractRoleComment(code) {
  const lines = String(code || '').split(/\r?\n/);
  for (const raw of lines.slice(0, 4)) {
    const t = raw.trim();
    if (!t || t.startsWith('#!')) continue;
    if (t.startsWith('//')) return t.replace(/^\/\/\s*/, '').trim();
    if (t.startsWith('/*')) return t.replace(/^\/\*\*?\s*/, '').replace(/\*\/$/, '').trim();
    break;
  }
  return '';
}

/**
 * 파일이 최상위 IIFE로 감싸져 있는지 판별한다.
 * @param {string} code
 * @returns {boolean}
 */
export function isWrappedInIIFE(code) {
  const stripped = String(code || '')
    .replace(/^\uFEFF/, '')
    .replace(/^(?:\s*(?:\/\*[\s\S]*?\*\/|\/\/[^\n]*\n?))+/g, '');
  return /^\s*(?:;?\s*\(\s*(?:async\s+)?(?:function\b|\([^)]*\)\s*=>)|!\s*function\b)/.test(stripped);
}
