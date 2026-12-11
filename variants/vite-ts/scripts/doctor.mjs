#!/usr/bin/env node
// Vite/React/TS 프로젝트용 1초 정적 점검기 (외부 의존성 0개)
// 사용법: npm.cmd run doctor (.githooks/pre-commit에서 자동 실행)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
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
    if (missingRefs.length) {
      fail('html:refs', `index.html에서 존재하지 않는 로컬 파일 참조: ${missingRefs.join(', ')}`);
    } else {
      pass('html', 'index.html 로컬 참조 파일 모두 존재');
    }
  } catch (err) {
    fail('html', err.message);
  }
}

// 4. 시크릿 하드코딩 스캔 (프론트엔드 index.html·src/**·public/** + 서버 worker/**·functions/**)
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
  for (const dir of ['src', 'public', 'worker', 'functions']) {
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
