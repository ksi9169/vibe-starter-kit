#!/usr/bin/env node
// 번들(app.js / styles.css) ↔ 분할 원본(src/app/*.js / src/styles/*.css) 양방향 줄 번호 역추적기
// 사용법:
//   npm run locate -- 120                                       # app.js:120 → src/app 원본
//   npm run locate -- app.js:120:15                             # 브라우저 스택 형식 지원
//   npm run locate -- "https://host/app.js?v=0.1.0:120:15"      # URL+쿼리+열번호 지원
//   npm run locate -- css 80                                    # styles.css:80 → src/styles 원본
//   npm run locate -- 000-header.js:10                          # 원본 → app.js 줄 번호 역계산
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const TARGETS = {
  app: { dir: 'src/app', out: 'app.js', pattern: /^\d{3}-[a-z0-9-]+\.js$/ },
  css: { dir: 'src/styles', out: 'styles.css', pattern: /^\d{3}-[a-z0-9-]+\.css$/ }
};

/**
 * 브라우저 스택·URL·파일명:줄[:열] 형식을 파싱한다.
 */
export function parseLocation(input) {
  const s = String(input || '').trim().replace(/^\(/, '').replace(/\)$/, '');
  const m = s.match(/^(.*?)(?:\?[^:\s]*)?:(\d+)(?::\d+)?$/);
  if (!m) return null;
  const rawFile = m[1].trim();
  const base = rawFile.replace(/\\/g, '/').split('/').pop();
  return { rawFile, base, line: Number(m[2]) };
}

function buildLineMap(kind) {
  const t = TARGETS[kind];
  const fullDir = path.join(rootDir, t.dir);
  const fullOut = path.join(rootDir, t.out);
  const outContent = fs.existsSync(fullOut)
    ? fs.readFileSync(fullOut, 'utf8').replace(/\r\n/g, '\n')
    : '';
  const hasBanner = outContent.startsWith('/* AUTO-GENERATED');
  const bannerLines = hasBanner ? 1 : 0;

  const files = fs.existsSync(fullDir)
    ? fs.readdirSync(fullDir).filter(f => t.pattern.test(f)).sort()
    : [];

  let cursor = 1 + bannerLines;
  const entries = [];
  let stale = false;
  const outMtime = fs.existsSync(fullOut) ? fs.statSync(fullOut).mtimeMs : 0;

  for (const f of files) {
    const absPath = path.join(fullDir, f);
    if (outMtime && fs.statSync(absPath).mtimeMs > outMtime + 500) stale = true;
    const content = fs.readFileSync(absPath, 'utf8').replace(/\r\n/g, '\n');
    const lines = content.split('\n');
    const lineCount = content.endsWith('\n') ? lines.length - 1 : lines.length;
    const startLine = cursor;
    const endLine = cursor + lineCount - 1;
    entries.push({
      file: f,
      relPath: `${t.dir}/${f}`,
      absPath,
      startLine,
      endLine,
      lineCount,
      lines
    });
    cursor = endLine + 1;
  }
  return { kind, out: t.out, bannerLines, totalLines: cursor - 1, entries, stale };
}

function printContext(entry, localLine) {
  const from = Math.max(1, localLine - 3);
  const to = Math.min(entry.lineCount, localLine + 3);
  for (let ln = from; ln <= to; ln++) {
    const mark = ln === localLine ? '>' : ' ';
    const num = String(ln).padStart(5, ' ');
    console.log(` ${mark} ${num} | ${entry.lines[ln - 1] ?? ''}`);
  }
}

function printUsage() {
  console.log('사용법:');
  console.log('  npm run locate -- <줄번호>                         (app.js → src/app 원본)');
  console.log('  npm run locate -- app.js:<줄번호>[:<열번호>]       (브라우저 스택 형식 지원)');
  console.log('  npm run locate -- css <줄번호>                     (styles.css → src/styles 원본)');
  console.log('  npm run locate -- <조각파일명>:<줄번호>            (원본 → 번들 역계산)');
}

function main() {
  const args = process.argv.slice(2).filter(Boolean);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    printUsage();
    process.exit(0);
  }

  let kind = 'app';
  let query = args[0];
  if (query === 'css' || query === 'styles' || query === 'styles.css') {
    kind = 'css';
    query = args[1] || '';
  } else if (query === 'app' || query === 'js' || query === 'app.js') {
    kind = 'app';
    query = args[1] || '';
  }

  const parsed = parseLocation(query);
  if (parsed) {
    const { rawFile, base, line: lineNum } = parsed;
    if (base === 'app.js' || base === 'styles.css') {
      kind = base === 'styles.css' ? 'css' : 'app';
      query = String(lineNum);
    } else {
      kind = base.endsWith('.css') ? 'css' : 'app';
      const map = buildLineMap(kind);
      const entry = map.entries.find(e => e.file === base || e.relPath === rawFile);
      if (!entry) {
        console.error(`[locate] 조각 파일을 찾을 수 없습니다: ${rawFile}`);
        process.exit(1);
      }
      if (lineNum < 1 || lineNum > entry.lineCount) {
        console.error(`[locate] 줄 번호 범위 초과: ${entry.relPath} (1~${entry.lineCount})`);
        process.exit(1);
      }
      if (map.stale) {
        console.warn(`[locate] 주의: ${map.out}가 src/보다 낡았습니다. 줄 번호가 어긋날 수 있으니 npm run build를 실행하세요.`);
      }
      const bundleLine = entry.startLine + lineNum - 1;
      console.log(`${entry.relPath}:${lineNum}  →  ${map.out}:${bundleLine}`);
      printContext(entry, lineNum);
      process.exit(0);
    }
  }

  const targetLine = Number(query);
  if (!Number.isInteger(targetLine) || targetLine < 1) {
    console.error(`[locate] 올바른 줄 번호를 입력해 주세요: ${query}`);
    printUsage();
    process.exit(1);
  }

  const map = buildLineMap(kind);
  if (map.stale) {
    console.warn(`[locate] 주의: ${map.out}가 src/보다 낡았습니다. 줄 번호가 어긋날 수 있으니 npm run build를 실행하세요.`);
  }
  if (map.bannerLines && targetLine === 1) {
    console.log(`${map.out}:1  →  자동 생성 배너 (scripts/build-bundles.mjs)`);
    process.exit(0);
  }

  const found = map.entries.find(e => targetLine >= e.startLine && targetLine <= e.endLine);
  if (!found) {
    console.error(`[locate] ${map.out}:${targetLine} 범위 초과 (전체 ${map.totalLines}줄)`);
    process.exit(1);
  }

  const localLine = targetLine - found.startLine + 1;
  console.log(`${map.out}:${targetLine}  →  ${found.relPath}:${localLine}  (조각 범위 ${found.startLine}~${found.endLine})`);
  printContext(found, localLine);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
