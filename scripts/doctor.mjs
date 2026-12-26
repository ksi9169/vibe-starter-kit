#!/usr/bin/env node
// 1초 정적 무결성·구문·버전·HTML·에셋·배포 노출·보안 통합 점검기 (외부 의존성 0개)
// 사용법: npm.cmd run doctor (pretest 및 .githooks/pre-commit에서 자동 실행)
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

// 루트 HTML 파일 목록 수집
const rootHtmlFiles = fs.readdirSync(rootDir)
  .filter(f => f.endsWith('.html'))
  .sort();

// 2. JS 구문 무결성 검사 (각 HTML이 로드하는 로컬 스크립트 + app.js + 선택적 worker.js)
const checkedScripts = new Set();
const checkJsSyntax = rel => {
  if (checkedScripts.has(rel)) return;
  const full = path.join(rootDir, rel);
  if (!fs.existsSync(full)) return;
  checkedScripts.add(rel);
  try {
    new vm.Script(fs.readFileSync(full, 'utf8'), { filename: rel });
    pass(`syntax:${rel}`, '구문 정상');
  } catch (err) {
    fail(`syntax:${rel}`, err.message);
  }
};

if (fs.existsSync(path.join(rootDir, 'app.js'))) checkJsSyntax('app.js');
for (const htmlFile of rootHtmlFiles) {
  const html = fs.readFileSync(path.join(rootDir, htmlFile), 'utf8');
  for (const m of html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)) {
    const raw = m[1].trim();
    if (!raw || /^(?:https?:|data:|\/\/)/i.test(raw)) continue;
    const rel = raw.split('?')[0].replace(/^\.\//, '').replace(/^\//, '');
    if (rel.endsWith('.js')) checkJsSyntax(rel);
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

// 3. 버전 정합성 검사 (루트 HTML 전체의 styles.css?v= / app.js?v=, 정수·semver 모두 지원, ?v= 미적용 시 WARN)
const swPath = path.join(rootDir, 'sw.js');
const SW_CACHE_RE = /const\s+CACHE_NAME\s*=\s*(['"`])([A-Za-z0-9_.-]+-v)(\d+)\1/;
const SW_VER_RE = /const\s+SHELL_VERSION\s*=\s*(['"`])([^'"`]+)\1/;

if (rootHtmlFiles.length > 0 && fs.existsSync(path.join(rootDir, 'package.json'))) {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
    const sw = fs.existsSync(swPath) ? fs.readFileSync(swPath, 'utf8') : '';
    const swM = sw ? sw.match(SW_CACHE_RE) : null;
    const swVerM = sw ? sw.match(SW_VER_RE) : null;

    const foundVersions = new Map(); // version -> [tag...]
    let unversionedCoreRefs = 0;

    for (const htmlFile of rootHtmlFiles) {
      const html = fs.readFileSync(path.join(rootDir, htmlFile), 'utf8');
      for (const m of html.matchAll(/href=["'](?:\.\/)?styles\.css(?:\?v=([^"']+))?["']/g)) {
        if (m[1]) {
          if (!foundVersions.has(m[1])) foundVersions.set(m[1], []);
          foundVersions.get(m[1]).push(`${htmlFile}:styles.css`);
        } else {
          unversionedCoreRefs++;
        }
      }
      for (const m of html.matchAll(/src=["'](?:\.\/)?app\.js(?:\?v=([^"']+))?["']/g)) {
        if (m[1]) {
          if (!foundVersions.has(m[1])) foundVersions.set(m[1], []);
          foundVersions.get(m[1]).push(`${htmlFile}:app.js`);
        } else {
          unversionedCoreRefs++;
        }
      }
    }

    if (foundVersions.size === 0) {
      if (unversionedCoreRefs > 0) {
        warn('version', 'HTML에 ?v= 캐시 버스터가 없습니다 → npm.cmd run version:bump -- --init 권장');
      } else {
        pass('version', `v${pkg.version}`);
      }
    } else if (foundVersions.size > 1) {
      const detail = [...foundVersions.entries()].map(([v, refs]) => `${v}(${refs.join(',')})`).join(' ≠ ');
      fail('version', `HTML 내 버전 불일치: ${detail} → npm.cmd run version:bump -- --patch 로 통일 필요`);
    } else {
      const [onlyVer] = foundVersions.keys();
      const isIntVer = /^\d+$/.test(onlyVer);
      if (!isIntVer && pkg.version !== onlyVer) {
        fail('version', `package.json(${pkg.version}) ≠ HTML(${onlyVer}) → npm.cmd run version:bump -- --sync-pkg 필요`);
      } else if (sw && !swM) {
        fail('version', "sw.js CACHE_NAME('<prefix>-vNN') 누락");
      } else if (swVerM && !isIntVer && swVerM[2] !== pkg.version) {
        fail('version', `sw.js SHELL_VERSION(${swVerM[2]}) ≠ package.json(${pkg.version})`);
      } else {
        const swInfo = swM ? ` / ${swM[2]}${swM[3]}` : '';
        pass('version', `${isIntVer ? `v${onlyVer}` : `v${pkg.version}`}${swInfo}`);
      }
    }
  } catch (err) {
    fail('version', err.message);
  }
}

// 4. 선택적 서비스 워커(sw.js) 필수 에셋 실존 여부 검증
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

// 5. 루트 HTML 전체: 로컬 참조 파일 실존 및 인라인 on* 핸들러 전역 함수 정의 검증
if (rootHtmlFiles.length > 0) {
  try {
    const BUILTIN_CALLS = new Set([
      'event', 'this', 'if', 'for', 'while', 'return', 'switch', 'typeof', 'void',
      'String', 'Number', 'Boolean', 'Array', 'Object', 'Math', 'Date', 'JSON',
      'alert', 'confirm', 'prompt', 'setTimeout', 'clearTimeout', 'history', 'location', 'window', 'document'
    ]);
    const missingRefs = [];
    const missingHandlers = new Set();
    const duplicateIds = [];

    const collectGlobalsFromScript = code => {
      const names = new Set();
      for (const w of scanWindowExports(code)) names.add(w);
      if (!isWrappedInIIFE(code)) {
        for (const fn of scanFunctions(code)) {
          if (fn.indent === 0) names.add(fn.name);
        }
        // 최상위 const/let/var 인스턴스(예: const app = new App())는 객체 호출(app.foo())이므로 별도 처리됨
      }
      return names;
    };

    for (const htmlFile of rootHtmlFiles) {
      const html = fs.readFileSync(path.join(rootDir, htmlFile), 'utf8');
      const pageScripts = [];

      // DOM 마크업 중복 id 검출 (주석·script·style·template 내부 문자열 제외)
      const markupOnly = html
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
      const seenIds = new Set();
      const dupSet = new Set();
      for (const m of markupOnly.matchAll(/\bid=["']([^"']+)["']/g)) {
        const idVal = m[1].trim();
        if (!idVal) continue;
        if (seenIds.has(idVal)) dupSet.add(idVal);
        else seenIds.add(idVal);
      }
      if (dupSet.size) {
        duplicateIds.push(`${htmlFile}(${[...dupSet].join(', ')})`);
      }

      for (const m of html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)=["']([^"']+)["'][^>]*>/gi)) {
        const raw = m[1].trim();
        if (!raw || /^(?:https?:|data:|mailto:|tel:|#|\/\/)/i.test(raw)) continue;
        const rel = raw.split('?')[0].replace(/^\.\//, '').replace(/^\//, '');
        if (!rel) continue;
        const full = path.join(rootDir, rel);
        if (!fs.existsSync(full)) {
          missingRefs.push(`${htmlFile}:${rel}`);
        } else if (rel.endsWith('.js')) {
          pageScripts.push(full);
        }
      }

      const globalFns = new Set();
      for (const sp of pageScripts) {
        for (const n of collectGlobalsFromScript(fs.readFileSync(sp, 'utf8'))) globalFns.add(n);
      }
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

      for (const m of html.matchAll(/\son(?:click|change|input|keydown|keyup|submit|dblclick)=["']([^"']+)["']/gi)) {
        for (const cm of m[1].matchAll(/(?:^|[^\w.])([A-Za-z_$][\w$]*)\s*\(/g)) {
          const fnName = cm[1];
          if (!BUILTIN_CALLS.has(fnName) && !globalFns.has(fnName)) {
            missingHandlers.add(`${htmlFile}:${fnName}`);
          }
        }
      }
    }

    if (missingRefs.length) {
      fail('html:refs', `존재하지 않는 로컬 파일 참조: ${missingRefs.join(', ')}`);
    } else if (duplicateIds.length) {
      fail('html:duplicate-id', `중복 DOM id 발견: ${duplicateIds.join('; ')}`);
    } else if (missingHandlers.size) {
      fail('html:handlers', `인라인 이벤트 미정의(또는 IIFE 비노출) 함수 호출: ${[...missingHandlers].join(', ')}`);
    } else {
      pass('html', `${rootHtmlFiles.length}개 HTML 로컬 참조·고유 id 및 인라인 핸들러 정상`);
    }
  } catch (err) {
    fail('html', err.message);
  }
}

// 5-1. CSS sticky 깨짐 예방 경고 (html/body 최종 overflow-x: hidden 감지)
const stylesPath = path.join(rootDir, 'styles.css');
if (fs.existsSync(stylesPath)) {
  try {
    const css = fs.readFileSync(stylesPath, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const htmlBodyOverflowRe = /(?:^|[},])\s*(?:html|body)(?:[\s,]+(?:html|body))*\s*\{([^}]*)\}/gi;
    let lastOverflowX = '';
    for (const m of css.matchAll(htmlBodyOverflowRe)) {
      const ov = m[1].match(/\boverflow-x\s*:\s*([a-z-]+)/i);
      if (ov) lastOverflowX = ov[1].toLowerCase();
    }
    if (lastOverflowX === 'hidden') {
      warn('css:sticky', 'styles.css html/body에 overflow-x: hidden이 적용되어 position: sticky가 깨질 수 있습니다 → overflow-x: clip 권장');
    }
  } catch (_) {}
}

// 6. Cloudflare Workers 정적 배포 노출 검사 (wrangler.jsonc assets.directory === '.')
const wranglerPath = path.join(rootDir, 'wrangler.jsonc');
if (fs.existsSync(wranglerPath)) {
  try {
    const wRaw = fs.readFileSync(wranglerPath, 'utf8');
    const dirM = wRaw.match(/"assets"\s*:\s*\{[\s\S]*?"directory"\s*:\s*"([^"]+)"/);
    if (dirM && (dirM[1] === '.' || dirM[1] === './')) {
      const aiPath = path.join(rootDir, '.assetsignore');
      const aiLines = fs.existsSync(aiPath)
        ? fs.readFileSync(aiPath, 'utf8').split(/\r?\n/).map(l => l.trim().replace(/^\/|\/$/g, ''))
        : [];
      const aiSet = new Set(aiLines);
      const required = ['src', 'scripts', 'tests', 'docs', 'package.json', '.githooks', '*.md'];
      if (fs.existsSync(workerPath)) required.push('worker.js');
      const missing = required.filter(item => !aiSet.has(item));
      if (missing.length) {
        fail('assetsignore', `정적 배포('.') 노출 위험 — .assetsignore 누락 항목: ${missing.join(', ')}`);
      } else {
        pass('assetsignore', 'Cloudflare 정적 배포 제외 규칙 정상');
      }
    }
  } catch (err) {
    fail('assetsignore', err.message);
  }
}

// 7. Google Apps Script (.clasp.json rootDir === '.') 화이트리스트 검사
const claspPath = path.join(rootDir, '.clasp.json');
if (fs.existsSync(claspPath)) {
  try {
    const clasp = JSON.parse(fs.readFileSync(claspPath, 'utf8'));
    if (!clasp.rootDir || clasp.rootDir === '.' || clasp.rootDir === './') {
      const ciPath = path.join(rootDir, '.claspignore');
      const ciText = fs.existsSync(ciPath) ? fs.readFileSync(ciPath, 'utf8') : '';
      if (!/^\*\*\/\*\*$/m.test(ciText)) {
        fail('claspignore', '.clasp.json rootDir가 "."이지만 .claspignore에 전체 제외(**/**) 화이트리스트가 없습니다.');
      } else {
        pass('claspignore', 'GAS 화이트리스트 업로드 규칙 정상');
      }
    }
  } catch (err) {
    fail('claspignore', err.message);
  }
}

// 8. 시크릿 하드코딩 스캔 (프론트엔드 + 서버/GAS 코드 전체)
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
    if (f.endsWith('.html') || f === 'sw.js' || f === 'worker.js' || f === 'Code.gs' || f === 'apps_script.js') {
      scanFiles.push(path.join(rootDir, f));
    }
  }
  const walkCode = dir => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walkCode(full);
      else if (/\.(?:js|mjs|ts|tsx|gs)$/.test(entry.name)) scanFiles.push(full);
    }
  };
  for (const dir of ['src/app', 'js', 'worker', 'gas']) {
    walkCode(path.join(rootDir, dir));
  }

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
    fail('secrets', `민감 키 의심 패턴 발견: ${hits.join(', ')}`);
  } else {
    pass('secrets', '시크릿 하드코딩 없음');
  }
} catch (err) {
  fail('secrets', err.message);
}

if (errors > 0) {
  console.error(`\n[doctor] 총 ${errors}건의 문제가 발견되었습니다.`);
  process.exit(1);
}
console.log('[doctor] 모든 정적 점검 통과');
