#!/usr/bin/env node
// 1초 정적 무결성·구문·버전·HTML·에셋·보안 통합 점검기 (외부 의존성 0개)
// 사용법: npm run doctor (pretest 및 .githooks/pre-commit에서 자동 실행)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { scanFunctions, scanWindowExports, isWrappedInIIFE } from './lib/scan.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

let errors = 0;
function fail(label, detail) {
  errors++;
  console.error(`[doctor] FAIL (${label}): ${detail}`);
}
function pass(label, detail = '') {
  console.log(`[doctor] OK   (${label})${detail ? ` — ${detail}` : ''}`);
}
function warn(label, detail) {
  console.warn(`[doctor] WARN (${label}) — ${detail}`);
}

// 0. Node 버전 점검 (node --test 글로브 패턴은 Node 21+ / LTS 22+ 권장)
const nodeMajor = Number(process.versions.node.split('.')[0]);
if (Number.isFinite(nodeMajor) && nodeMajor < 22) {
  warn('node', `현재 Node ${process.versions.node} — node --test 글로브 패턴은 Node 22+ 권장`);
}

// 1. 번들 동기화 검사 (src/app/*.js → app.js, src/styles/*.css → styles.css)
try {
  execFileSync(process.execPath, [path.join(__dirname, 'build-bundles.mjs'), '--check'], {
    cwd: rootDir,
    stdio: 'pipe',
    encoding: 'utf8'
  });
  pass('bundles', 'app.js · styles.css 최신 상태');
} catch (err) {
  const msg = (err.stderr || err.stdout || err.message || '').trim();
  fail('bundles', msg || '번들 불일치 → npm run build 필요');
}

// 2. JS 구문 무결성 검사 (app.js + 선택적 worker.js)
const appPath = path.join(rootDir, 'app.js');
if (fs.existsSync(appPath)) {
  try {
    const appCode = fs.readFileSync(appPath, 'utf8');
    new vm.Script(appCode, { filename: 'app.js' });
    pass('syntax:app.js', '구문 정상');
  } catch (err) {
    fail('syntax:app.js', err.message);
  }
}

const workerPath = path.join(rootDir, 'worker.js');
if (fs.existsSync(workerPath)) {
  try {
    const workerCode = fs.readFileSync(workerPath, 'utf8');
    execFileSync(process.execPath, ['--check', '--input-type=module'], {
      cwd: rootDir,
      input: workerCode,
      stdio: ['pipe', 'pipe', 'pipe'],
      encoding: 'utf8'
    });
    pass('syntax:worker.js', 'ESM 구문 정상');
  } catch (err) {
    const msg = (err.stderr || err.message || '').trim();
    fail('syntax:worker.js', msg);
  }
}

// 3. 버전 정합성 검사 (package.json, index.html ?v= 2곳, 선택적 sw.js CACHE_NAME)
const htmlPath = path.join(rootDir, 'index.html');
const swPath = path.join(rootDir, 'sw.js');
const SW_CACHE_RE = /const\s+CACHE_NAME\s*=\s*(['"`])([A-Za-z0-9_.-]+-v)(\d+)\1/;
const SW_VER_RE = /const\s+SHELL_VERSION\s*=\s*(['"`])([^'"`]+)\1/;

if (fs.existsSync(htmlPath)) {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
    const html = fs.readFileSync(htmlPath, 'utf8');
    const sw = fs.existsSync(swPath) ? fs.readFileSync(swPath, 'utf8') : '';

    const cssM = [...html.matchAll(/href=["']styles\.css\?v=([^"']+)["']/g)];
    const jsM = [...html.matchAll(/src=["']app\.js\?v=([^"']+)["']/g)];
    const swM = sw ? sw.match(SW_CACHE_RE) : null;
    const swVerM = sw ? sw.match(SW_VER_RE) : null;

    if (cssM.length !== 1 || jsM.length !== 1) {
      fail('version', `index.html ?v= 매칭 이상 (css=${cssM.length}, js=${jsM.length})`);
    } else if (cssM[0][1] !== jsM[0][1]) {
      fail('version', `index.html 내부 버전 불일치 (css=${cssM[0][1]}, js=${jsM[0][1]})`);
    } else if (pkg.version !== jsM[0][1]) {
      fail('version', `package.json(${pkg.version}) ≠ index.html(${jsM[0][1]}) → npm run version:bump -- --sync-pkg 필요`);
    } else if (sw && !swM) {
      fail('version', "sw.js CACHE_NAME('<prefix>-vNN') 누락");
    } else if (swVerM && swVerM[2] !== pkg.version) {
      fail('version', `sw.js SHELL_VERSION(${swVerM[2]}) ≠ package.json(${pkg.version})`);
    } else {
      const swInfo = swM ? ` / ${swM[2]}${swM[3]}` : '';
      pass('version', `v${pkg.version}${swInfo}`);
    }
  } catch (err) {
    fail('version', err.message);
  }
}

// 4. 선택적 서비스 워커(sw.js) 필수 에셋 실존 여부 검증 (단일/큰따옴표/백틱 모두 지원)
if (fs.existsSync(swPath)) {
  try {
    const sw = fs.readFileSync(swPath, 'utf8');
    const swBlock = sw.match(/const\s+SHELL_ASSETS\s*=\s*\[([\s\S]*?)\];/);
    const missing = [];
    if (swBlock) {
      for (const m of swBlock[1].matchAll(/(['"`])([^'"`]+)\1/g)) {
        const asset = m[2];
        if (asset === '/' || /^https?:\/\//i.test(asset)) continue;
        const rel = asset.replace(/^\//, '').split('?')[0];
        if (rel && !fs.existsSync(path.join(rootDir, rel))) missing.push(`sw.js:${rel}`);
      }
    }
    if (missing.length) {
      fail('assets', `누락된 셸 에셋: ${missing.join(', ')}`);
    } else {
      pass('assets', 'sw.js 필수 에셋 모두 존재');
    }
  } catch (err) {
    fail('assets', err.message);
  }
}

// 5. HTML 로컬 참조 파일 실존 및 인라인 on* 핸들러 전역 함수 정의 검증
if (fs.existsSync(htmlPath)) {
  try {
    const html = fs.readFileSync(htmlPath, 'utf8');
    const missingRefs = [];
    for (const m of html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)=["']([^"']+)["'][^>]*>/gi)) {
      const raw = m[1].trim();
      if (!raw || /^(?:https?:|data:|mailto:|tel:|#|\/\/)/i.test(raw)) continue;
      const rel = raw.split('?')[0].replace(/^\.\//, '').replace(/^\//, '');
      if (rel && !fs.existsSync(path.join(rootDir, rel))) {
        missingRefs.push(rel);
      }
    }

    const globalFns = new Set();
    if (fs.existsSync(appPath)) {
      const appCode = fs.readFileSync(appPath, 'utf8');
      for (const w of scanWindowExports(appCode)) globalFns.add(w);
      // IIFE로 감싸진 번들은 window.X 노출만 전역으로 인정하고, 비-IIFE 번들은 최상위(들여쓰기 0) 선언도 인정
      if (!isWrappedInIIFE(appCode)) {
        for (const fn of scanFunctions(appCode)) {
          if (fn.indent === 0) globalFns.add(fn.name);
        }
      }
    }
    // 인라인 <script>는 최소 들여쓰기를 최상위로 간주
    for (const m of html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)) {
      const inlineCode = m[1];
      for (const w of scanWindowExports(inlineCode)) globalFns.add(w);
      if (!isWrappedInIIFE(inlineCode)) {
        const fns = scanFunctions(inlineCode);
        const minIndent = fns.reduce((min, f) => Math.min(min, f.indent), Infinity);
        for (const fn of fns) {
          if (fn.indent === minIndent) globalFns.add(fn.name);
        }
      }
    }

    const BUILTIN_CALLS = new Set([
      'event', 'this', 'if', 'for', 'while', 'return', 'switch', 'typeof', 'void',
      'String', 'Number', 'Boolean', 'Array', 'Object', 'Math', 'Date', 'JSON',
      'alert', 'confirm', 'prompt', 'setTimeout', 'clearTimeout', 'history', 'location', 'window', 'document'
    ]);
    const missingHandlers = new Set();
    for (const m of html.matchAll(/\son(?:click|change|input|keydown|keyup|submit|dblclick)=["']([^"']+)["']/gi)) {
      for (const cm of m[1].matchAll(/(?:^|[^\w.])([A-Za-z_$][\w$]*)\s*\(/g)) {
        const fnName = cm[1];
        if (!BUILTIN_CALLS.has(fnName) && !globalFns.has(fnName)) {
          missingHandlers.add(fnName);
        }
      }
    }

    if (missingRefs.length) {
      fail('html:refs', `index.html에서 존재하지 않는 로컬 파일 참조: ${missingRefs.join(', ')}`);
    } else if (missingHandlers.size) {
      fail('html:handlers', `index.html 인라인 이벤트에서 미정의(또는 IIFE 비노출) 함수 호출: ${[...missingHandlers].join(', ')}`);
    } else {
      pass('html', '로컬 참조 파일 및 인라인 핸들러 정상');
    }
  } catch (err) {
    fail('html', err.message);
  }
}

// 6. 프론트엔드 시크릿 하드코딩 스캔 (루트 *.html, src/app/*.js, js/**/*.js, sw.js)
try {
  const secretPatterns = [
    { name: 'Google API Key', re: /\bAIzaSy[A-Za-z0-9_-]{20,}\b/ },
    { name: 'Supabase Secret Key', re: /\bsb_secret_[A-Za-z0-9_-]{10,}\b/ },
    { name: 'Telegram Bot Token', re: /\b\d{8,10}:AA[A-Za-z0-9_-]{30,}\b/ },
    { name: 'OpenAI Key', re: /\bsk-(?:proj-|svcacct-|admin-)?(?=[A-Za-z0-9_-]*\d)[A-Za-z0-9_-]{32,}\b/ },
    { name: 'GitHub Token', re: /\b(?:ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})\b/ },
    { name: 'Stripe Live Key', re: /\bsk_live_[A-Za-z0-9]{20,}\b/ },
    { name: 'PEM Private Key', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ }
  ];

  const scanFiles = [];
  for (const f of fs.readdirSync(rootDir)) {
    if (f.endsWith('.html') || f === 'sw.js') scanFiles.push(path.join(rootDir, f));
  }
  const walkJs = dir => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walkJs(full);
      else if (entry.name.endsWith('.js') || entry.name.endsWith('.mjs')) scanFiles.push(full);
    }
  };
  walkJs(path.join(rootDir, 'src/app'));
  walkJs(path.join(rootDir, 'js'));

  const hits = [];
  for (const fp of scanFiles) {
    const text = fs.readFileSync(fp, 'utf8');
    for (const pat of secretPatterns) {
      if (pat.re.test(text)) {
        hits.push(`${path.relative(rootDir, fp)} (${pat.name})`);
      }
    }
  }
  if (hits.length) {
    fail('secrets', `프론트엔드 민감 키 의심 패턴 발견: ${hits.join(', ')}`);
  } else {
    pass('secrets', '프론트엔드 시크릿 하드코딩 없음');
  }
} catch (err) {
  fail('secrets', err.message);
}

if (errors > 0) {
  console.error(`\n[doctor] 총 ${errors}건의 문제가 발견되었습니다.`);
  process.exit(1);
}
console.log('[doctor] 모든 정적 점검 통과');
