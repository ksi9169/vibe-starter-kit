#!/usr/bin/env node
// 경량 코드 위치 지도(docs/CODEMAP.md) 자동 생성기 (Vite/React/TS + Worker)
// 사용법: npm.cmd run codemap
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanFunctions, extractRoleComment } from './lib/scan.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outPath = path.join(rootDir, 'docs', 'CODEMAP.md');
const CODE_EXT_RE = /\.(?:tsx?|jsx?|mjs)$/;

function walkCode(dirRel, out = []) {
  const full = path.join(rootDir, dirRel);
  if (!fs.existsSync(full)) return out;
  for (const entry of fs.readdirSync(full, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const rel = `${dirRel}/${entry.name}`;
    if (entry.isDirectory()) walkCode(rel, out);
    else if (CODE_EXT_RE.test(entry.name)) out.push(rel);
  }
  return out;
}

function buildTable(title, files) {
  if (!files.length) return '';
  const rows = files.map(rel => {
    const code = fs.readFileSync(path.join(rootDir, rel), 'utf8').replace(/\r\n/g, '\n');
    const lines = code.endsWith('\n') ? code.split('\n').length - 1 : code.split('\n').length;
    const role = extractRoleComment(code) || '-';
    const fns = scanFunctions(code).map(f => f.name);
    const fnSummary = fns.length
      ? fns.slice(0, 6).map(n => `\`${n}\``).join(', ') + (fns.length > 6 ? ` 외 ${fns.length - 6}개` : '')
      : '-';
    return `| \`${rel}\` | ${lines}L | ${role} | ${fnSummary} |`;
  });
  return `## ${title}\n\n| 파일 | 줄 수 | 역할 | 주요 함수·컴포넌트 |\n|---|---:|---|---|\n${rows.join('\n')}`;
}

const frontendFiles = walkCode('src');
if (fs.existsSync(path.join(rootDir, 'public/sw.js'))) frontendFiles.push('public/sw.js');
const workerFiles = walkCode('worker');

const sections = [
  buildTable('프론트엔드 (src/ · public/sw.js)', frontendFiles),
  buildTable('백엔드 (worker/)', workerFiles)
].filter(Boolean);

const md = [
  '# 코드 위치 지도 (CODEMAP)',
  '',
  '> `npm run codemap`으로 자동 생성됩니다. 상세 위치는 `npm run find -- <키워드>`로 조회하세요.',
  '',
  ...sections,
  ''
].join('\n');

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, md);
console.log(`[codemap] ${path.relative(rootDir, outPath)} 갱신 완료 (프론트 ${frontendFiles.length}개, 워커 ${workerFiles.length}개)`);
