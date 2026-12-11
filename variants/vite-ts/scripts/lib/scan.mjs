// TS/TSX/JS/JSX 공용 함수·컴포넌트·역할 주석 스캐너 (외부 의존성 0개)

const FN_PATTERNS = [
  /^\s{0,8}(?:export\s+default\s+|export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*(?:<[^>]+>)?\s*\(/,
  /^\s{0,8}(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)(?:\s*:\s*[^=]+)?\s*=\s*(?:async\s*)?(?:<[^>]+>\s*)?\([^)]*\)(?:\s*:\s*[^=]+)?\s*=>/,
  /^\s{0,8}(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)(?:\s*:\s*[^=]+)?\s*=\s*(?:async\s+)?[A-Za-z_$][\w$]*\s*=>/,
  /^\s{0,8}(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)(?:\s*:\s*[^=]+)?\s*=\s*(?:async\s+)?function\b/
];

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
