#!/usr/bin/env node
// Vite/React/TS 프로젝트용 1초 정적 점검기 (외부 의존성 0개)
// 사용법: npm.cmd run doctor (.githooks/pre-commit에서 자동 실행)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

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

// 0. Node 버전 확인
const nodeMajor = Number(process.versions.node.split('.')[0]);
if (Number.isFinite(nodeMajor) && nodeMajor < 22) {
  warn('node', `현재 Node ${process.versions.node} — Node 22+ 권장`);
}

// 1. public/sw.js 구문 검사
const swPath = path.join(rootDir, 'public/sw.js');
if (fs.existsSync(swPath)) {
  try {
    new vm.Script(fs.readFileSync(swPath, 'utf8'), { filename: 'public/sw.js' });
    pass('syntax:sw.js', '구문 정상');
  } catch (err) {
    fail('syntax:sw.js', err.message);
  }
}

// 2. public/_headers 보안 헤더 및 주석 문법 점검
const headersPath = path.join(rootDir, 'public/_headers');
if (fs.existsSync(headersPath)) {
  try {
    const raw = fs.readFileSync(headersPath, 'utf8');
    const badComment = raw.split(/\r?\n/).some(l => /^\s+#/.test(l));
    const missing = ['X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy'].filter(
      h => !new RegExp(`\\b${h}\\s*:`, 'i').test(raw)
    );
    if (badComment) {
      fail('headers', 'public/_headers 경로 블록 내부에 들여쓴 # 주석이 있습니다.');
    } else if (missing.length) {
      fail('headers', `누락된 기본 보안 헤더: ${missing.join(', ')}`);
    } else {
      pass('headers', 'public/_headers 보안 헤더 정상');
    }
  } catch (err) {
    fail('headers', err.message);
  }
}

// 3. index.html 로컬 에셋(public/ 또는 루트) 실존 여부 검증
const htmlPath = path.join(rootDir, 'index.html');
if (fs.existsSync(htmlPath)) {
  try {
    const html = fs.readFileSync(htmlPath, 'utf8');
    const missingRefs = [];
    for (const m of html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)=["']([^"']+)["'][^>]*>/gi)) {
      const raw = m[1].trim();
      if (!raw || /^(?:https?:|data:|mailto:|tel:|#|\/\/)/i.test(raw)) continue;
      const rel = raw.split('?')[0].replace(/^\.\//, '').replace(/^\//, '');
      if (!rel) continue;
      const inRoot = fs.existsSync(path.join(rootDir, rel));
      const inPublic = fs.existsSync(path.join(rootDir, 'public', rel));
      if (!inRoot && !inPublic) missingRefs.push(rel);
    }
    const markupOnly = html
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
    const seenIds = new Set();
    const dupIds = new Set();
    for (const m of markupOnly.matchAll(/\bid=["']([^"']+)["']/g)) {
      const idVal = m[1].trim();
      if (!idVal) continue;
      if (seenIds.has(idVal)) dupIds.add(idVal);
      else seenIds.add(idVal);
    }

    if (missingRefs.length) {
      fail('html:refs', `index.html에서 존재하지 않는 로컬 파일 참조: ${missingRefs.join(', ')}`);
    } else if (dupIds.size) {
      fail('html:duplicate-id', `index.html에 중복 DOM id 발견: ${[...dupIds].join(', ')}`);
    } else {
      pass('html', 'index.html 로컬 참조 파일 및 고유 id 정상');
    }
  } catch (err) {
    fail('html', err.message);
  }
}

// 3-1. CSS sticky 깨짐 예방 경고 (src/index.css html/body overflow-x: hidden)
const indexCssPath = path.join(rootDir, 'src/index.css');
if (fs.existsSync(indexCssPath)) {
  try {
    const css = fs.readFileSync(indexCssPath, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const htmlBodyOverflowRe = /(?:^|[},])\s*(?:html|body)(?:[\s,]+(?:html|body))*\s*\{([^}]*)\}/gi;
    let lastOverflowX = '';
    for (const m of css.matchAll(htmlBodyOverflowRe)) {
      const ov = m[1].match(/\boverflow-x\s*:\s*([a-z-]+)/i);
      if (ov) lastOverflowX = ov[1].toLowerCase();
    }
    if (lastOverflowX === 'hidden') {
      warn('css:sticky', 'src/index.css html/body에 overflow-x: hidden이 적용되어 position: sticky가 깨질 수 있습니다 → overflow-x: clip 권장');
    }
  } catch (_) {}
}

// 3-2. .env 커밋 차단 2단계 가드 (.gitignore 규칙 + git 추적 여부)
try {
  const isExampleEnv = name => /^\.env\.(?:example|sample|template)$/i.test(name);
  const rootEnvFiles = fs.readdirSync(rootDir).filter(f => (f === '.env' || f.startsWith('.env.')) && !isExampleEnv(f));
  const gitignorePath = path.join(rootDir, '.gitignore');
  const gitignoreText = fs.existsSync(gitignorePath) ? fs.readFileSync(gitignorePath, 'utf8') : '';
  const hasEnvIgnore = /^\s*\/?\.env(?:\.\*|\*)?\s*$/m.test(gitignoreText);

  let envOk = true;
  if (rootEnvFiles.length > 0 && !hasEnvIgnore) {
    fail('env', `로컬 ${rootEnvFiles.join(', ')} 파일이 존재하지만 .gitignore에 .env 무시 규칙이 없습니다.`);
    envOk = false;
  }

  if (fs.existsSync(path.join(rootDir, '.git'))) {
    try {
      const tracked = execFileSync('git', ['ls-files', '--', '.env', '.env.*'], {
        cwd: rootDir,
        stdio: ['ignore', 'pipe', 'pipe'],
        encoding: 'utf8'
      })
        .split(/\r?\n/)
        .map(s => s.trim())
        .filter(s => s && !isExampleEnv(path.basename(s)));
      if (tracked.length > 0) {
        fail('env:tracked', `민감 환경 파일이 Git에 이미 추적 중입니다: ${tracked.join(', ')}`);
        envOk = false;
      }
    } catch (_) {
      // git 명령 실행 불가 환경에서는 추적 검사를 건너뜀
    }
  }

  if (envOk && (rootEnvFiles.length > 0 || hasEnvIgnore)) {
    pass('env', '.env 무시 및 미추적 상태 정상');
  }
} catch (err) {
  fail('env', err.message);
}

// 4. 시크릿 하드코딩 스캔 (프론트엔드 index.html·src/**·public/** + 서버 worker/**·functions/**·supabase/functions/**)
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
  if (fs.existsSync(htmlPath)) scanFiles.push(htmlPath);
  const walk = dir => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(?:tsx?|jsx?|mjs|html|json)$/.test(entry.name)) scanFiles.push(full);
    }
  };
  for (const dir of ['src', 'public', 'worker', 'functions', 'supabase/functions']) {
    walk(path.join(rootDir, dir));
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
    pass('secrets', '프론트엔드·워커 시크릿 하드코딩 없음');
  }
} catch (err) {
  fail('secrets', err.message);
}

if (errors > 0) {
  console.error(`\n[doctor] 총 ${errors}건의 문제가 발견되었습니다.`);
  process.exit(1);
}
console.log('[doctor] 모든 정적 점검 통과');
