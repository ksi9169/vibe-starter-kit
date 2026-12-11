#!/usr/bin/env node
// TS/TSX/JS 함수·컴포넌트 빠른 위치 탐색기 (외부 의존성 0개)
// 사용법: npm.cmd run find -- <함수명_또는_키워드>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanFunctions } from './lib/scan.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const query = (process.argv[2] || '').trim().toLowerCase();

if (!query || query === '--help' || query === '-h') {
  console.log('사용법: npm run find -- <함수명_또는_키워드>');
  process.exit(0);
}

const CODE_EXT_RE = /\.(?:tsx?|jsx?|mjs)$/;

function walkCode(dirRel, out) {
  const full = path.join(rootDir, dirRel);
  if (!fs.existsSync(full)) return;
  for (const entry of fs.readdirSync(full, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const rel = `${dirRel}/${entry.name}`;
    if (entry.isDirectory()) walkCode(rel, out);
    else if (CODE_EXT_RE.test(entry.name)) out.push(rel);
  }
}

const files = [];
walkCode('src', files);
walkCode('worker', files);
if (fs.existsSync(path.join(rootDir, 'public/sw.js'))) files.push('public/sw.js');

const matches = [];
for (const rel of files) {
  const code = fs.readFileSync(path.join(rootDir, rel), 'utf8');
  const lines = code.split(/\r?\n/);
  const fns = scanFunctions(code);
  for (let i = 0; i < fns.length; i++) {
    const fn = fns[i];
    if (!fn.name.toLowerCase().includes(query)) continue;
    const end = i + 1 < fns.length ? fns[i + 1].line - 1 : lines.length;
    matches.push({ rel, name: fn.name, start: fn.line, end, len: end - fn.line + 1 });
  }
}

if (matches.length === 0) {
  console.log(`"${query}"와 일치하는 함수/컴포넌트가 없습니다.`);
  process.exit(0);
}

for (const m of matches) {
  console.log(`${m.rel}:${m.start}-${m.end} (${m.len}L)  ${m.name}`);
}
