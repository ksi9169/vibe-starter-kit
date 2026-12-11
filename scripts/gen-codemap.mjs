#!/usr/bin/env node
// 경량 코드 위치 지도(docs/CODEMAP.md) 자동 생성기 (외부 의존성 0개)
// 사용법: npm run codemap (npm run build 시 자동 실행)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanFunctions, extractRoleComment } from './lib/scan.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outPath = path.join(rootDir, 'docs', 'CODEMAP.md');

function listFiles(dirRel, ext) {
  const full = path.join(rootDir, dirRel);
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full)
    .filter(f => !f.startsWith('.') && f.endsWith(ext))
    .sort()
    .map(f => `${dirRel}/${f}`);
}

const sections = [];
const jsFiles = [...listFiles('src/app', '.js')];
for (const extra of ['worker.js', 'sw.js']) {
  if (fs.existsSync(path.join(rootDir, extra))) jsFiles.push(extra);
}

if (jsFiles.length) {
  const rows = jsFiles.map(rel => {
    const code = fs.readFileSync(path.join(rootDir, rel), 'utf8').replace(/\r\n/g, '\n');
    const lines = code.endsWith('\n') ? code.split('\n').length - 1 : code.split('\n').length;
    const role = extractRoleComment(code) || '-';
    const fns = scanFunctions(code).map(f => f.name);
    const fnSummary = fns.length
      ? fns.slice(0, 8).map(n => `\`${n}\``).join(', ') + (fns.length > 8 ? ` 외 ${fns.length - 8}개` : '')
      : '-';
    return `| \`${rel}\` | ${lines}L | ${role} | ${fnSummary} |`;
  });
  sections.push(
    '## JavaScript 모듈\n\n| 파일 | 줄 수 | 역할 | 주요 함수 |\n|---|---:|---|---|\n' + rows.join('\n')
  );
}

const cssFiles = listFiles('src/styles', '.css');
if (cssFiles.length) {
  const rows = cssFiles.map(rel => {
    const code = fs.readFileSync(path.join(rootDir, rel), 'utf8').replace(/\r\n/g, '\n');
    const lines = code.endsWith('\n') ? code.split('\n').length - 1 : code.split('\n').length;
    const role = extractRoleComment(code) || '-';
    return `| \`${rel}\` | ${lines}L | ${role} |`;
  });
  sections.push(
    '## CSS 모듈 (캐스케이드 순서)\n\n| 파일 | 줄 수 | 역할 |\n|---|---:|---|\n' + rows.join('\n')
  );
}

const md = [
  '# 코드 위치 지도 (CODEMAP)',
  '',
  '> `npm run codemap`으로 자동 생성됩니다. 상세 함수 줄 번호는 `npm run find -- <키워드>`로 조회하세요.',
  '',
  ...sections,
  ''
].join('\n');

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, md);
console.log(`[codemap] ${path.relative(rootDir, outPath)} 갱신 완료 (JS ${jsFiles.length}개, CSS ${cssFiles.length}개)`);
