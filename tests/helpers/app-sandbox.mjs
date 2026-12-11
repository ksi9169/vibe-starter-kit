// 범용 app.js 샌드박스 로더 — IIFE·비-IIFE(전역 함수/클래스) 모두 단위 테스트에 노출
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const rootDir = path.resolve(__dirname, '../..');

export function makeMockEl(id = '') {
  const classes = new Set();
  const attrs = new Map();
  return {
    id,
    textContent: '',
    innerHTML: '',
    value: '',
    title: '',
    disabled: false,
    dataset: {},
    style: { setProperty() {}, removeProperty() {} },
    classList: {
      add(...cs) { cs.forEach(c => classes.add(c)); },
      remove(...cs) { cs.forEach(c => classes.delete(c)); },
      toggle(c, force) {
        if (force === undefined) {
          if (classes.has(c)) { classes.delete(c); return false; }
          classes.add(c);
          return true;
        }
        if (force) classes.add(c);
        else classes.delete(c);
        return Boolean(force);
      },
      contains(c) { return classes.has(c); }
    },
    setAttribute(k, v) { attrs.set(String(k), String(v)); },
    getAttribute(k) { return attrs.has(String(k)) ? attrs.get(String(k)) : null; },
    removeAttribute(k) { attrs.delete(String(k)); },
    addEventListener() {},
    removeEventListener() {},
    appendChild() {},
    removeChild() {},
    replaceChildren() {},
    children: [],
    querySelector: () => null,
    querySelectorAll: () => [],
    contains: () => false,
    focus() {},
    blur() {}
  };
}

export function makeMemoryStorage() {
  const map = new Map();
  return {
    get length() { return map.size; },
    key: idx => Array.from(map.keys())[idx] || null,
    getItem: k => (map.has(String(k)) ? map.get(String(k)) : null),
    setItem: (k, v) => { map.set(String(k), String(v)); },
    removeItem: k => { map.delete(String(k)); },
    clear: () => map.clear(),
    _map: map
  };
}

/**
 * app.js를 Node vm 샌드박스에서 로드하고 지정된 심볼을 반환한다.
 * - IIFE로 끝나면 `})();` 직전에 훅을 주입
 * - 비-IIFE(전역 함수/const/class)면 파일 맨 끝에 훅을 추가
 * @param {string[]} hookNames 노출할 함수/식별자 이름 목록
 * @param {{ fetch?: Function, extraSnippet?: string, preload?: string[], entry?: string }} [options]
 */
export function loadAppHooks(hookNames = [], options = {}) {
  const entryRel = options.entry || 'app.js';
  let appCode = fs.readFileSync(path.join(rootDir, entryRel), 'utf8');
  const hookSnippet = `
  globalThis.__appTestHooks = {
    ${hookNames.join(',\n    ')}
  };
  ${options.extraSnippet || ''}
`;

  const closeMatch = appCode.match(/\}\s*\)\s*\(\s*\)\s*;?\s*$/);
  if (closeMatch) {
    const cut = closeMatch.index;
    appCode = appCode.slice(0, cut) + hookSnippet + appCode.slice(cut);
  } else {
    appCode = appCode + '\n' + hookSnippet;
  }

  const localStorage = makeMemoryStorage();
  const sessionStorage = makeMemoryStorage();
  const elements = new Map();
  const getEl = id => elements.get(id) || null;

  const documentMock = {
    readyState: 'loading',
    visibilityState: 'visible',
    title: 'Test App',
    documentElement: makeMockEl('html'),
    body: makeMockEl('body'),
    head: makeMockEl('head'),
    getElementById: getEl,
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: tag => makeMockEl(tag),
    addEventListener() {},
    removeEventListener() {}
  };

  const windowMock = {
    location: { origin: 'https://example.test', href: 'https://example.test/', pathname: '/', search: '', hash: '' },
    navigator: { userAgent: 'NodeTest', language: 'ko-KR', onLine: true },
    document: documentMock,
    localStorage,
    sessionStorage,
    history: { pushState() {}, replaceState() {}, back() {} },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {},
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval
  };

  const sandbox = {
    window: windowMock,
    self: windowMock,
    document: documentMock,
    navigator: windowMock.navigator,
    localStorage,
    sessionStorage,
    location: windowMock.location,
    history: windowMock.history,
    console,
    Date,
    Math,
    JSON,
    URL,
    URLSearchParams,
    TextEncoder,
    TextDecoder,
    Headers,
    Request,
    Response,
    crypto: webcrypto,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    fetch: options.fetch || (async () => new Response('{}', { status: 200 }))
  };
  sandbox.globalThis = sandbox;

  vm.createContext(sandbox);
  for (const preRel of options.preload || []) {
    const preCode = fs.readFileSync(path.join(rootDir, preRel), 'utf8');
    vm.runInContext(preCode, sandbox, { filename: preRel });
  }
  vm.runInContext(appCode, sandbox, { filename: entryRel });

  return {
    hooks: sandbox.__appTestHooks,
    sandbox,
    localStorage,
    sessionStorage,
    elements
  };
}
