#!/usr/bin/env node
// 결정론적 소스 분할기 (외부 의존성 0개 — 바이트 동일 + 경계 컴파일 검증)
// 사용법:
//   node scripts/split-sources.mjs --suggest app.js [--target 1500]  # 읽기 전용 분할 후보·초안 제안
//   node scripts/split-sources.mjs --plan split-plan.json [--dry-run] # 계획대로 조각 파일 생성 및 검증
//   node scripts/split-sources.mjs --check-bundle app.js              # build 결과(배너 제외) == git HEAD 원본 검증
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const JS_WRAPPERS = [
  s => s,
  s => `(function(){\n${s}\n})`,
  s => `(class __SplitCheck {\n${s}\n})`
];

function stripBomNormalize(raw) {
  return String(raw || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
}

/**
 * JS 조각이 3가지 문맥(최상위 / IIFE 본문 / 클래스 본문) 중 하나로 파싱 가능한지 확인한다.
 * 템플릿 문자열·블록 주석 한가운데에서 자르면 백틱/주석 짝이 맞지 않아 실패한다.
 */
export function isCleanJsFragment(fragment) {
  for (const wrap of JS_WRAPPERS) {
    try {
      new vm.Script(wrap(fragment), { filename: 'fragment.js' });
      return true;
    } catch {}
  }
  return false;
}

/**
 * 각 줄 시작 시점의 CSS 중괄호 깊이를 계산한다 (주석·문자열 내부 무시).
 */
export function computeCssLineDepths(src) {
  const lines = src.split('\n');
  const depths = new Array(lines.length).fill(0);
  let depth = 0;
  let inComment = false;
  let quote = '';
  for (let i = 0; i < lines.length; i++) {
    depths[i] = depth;
    const line = lines[i];
    for (let j = 0; j < line.length; j++) {
      const ch = line[j];
      const next = line[j + 1];
      if (inComment) {
        if (ch === '*' && next === '/') { inComment = false; j++; }
        continue;
      }
      if (quote) {
        if (ch === '\\') { j++; continue; }
        if (ch === quote) quote = '';
        continue;
      }
      if (ch === '/' && next === '*') { inComment = true; j++; continue; }
      if (ch === '"' || ch === "'") { quote = ch; continue; }
      if (ch === '{') depth++;
      else if (ch === '}') depth = Math.max(0, depth - 1);
    }
  }
  return depths;
}

/**
 * JS 파일 각 줄의 대략적인 블록/문자열 바깥 경계 후보를 찾는다.
 */
function findSuggestBoundaries(sourceRel, targetLines) {
  const fullPath = path.join(rootDir, sourceRel);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`파일을 찾을 수 없습니다: ${sourceRel}`);
  }
  const src = stripBomNormalize(fs.readFileSync(fullPath, 'utf8'));
  const lines = src.split('\n');
  const totalLines = src.endsWith('\n') ? lines.length - 1 : lines.length;
  const isCss = sourceRel.endsWith('.css');

  const candidates = [];
  if (isCss) {
    const depths = computeCssLineDepths(src);
    for (let i = 1; i < totalLines; i++) {
      if (depths[i] !== 0) continue;
      if (/^\/\*\s*[=\-#*]{2,}/.test(lines[i])) {
        candidates.push({ lineIndex: i, label: lines[i].trim().slice(0, 60), marker: lines[i] });
      }
    }
  } else {
    const markerRe = /^\s{0,4}(?:\/\/\s*[=\-#*]{3,}|\/\*\s*[=\-#*]{3,})/;
    const declRe = /^\s{0,4}(?:(?:export\s+)?(?:async\s+)?function\s+\w+|(?:const|let|class)\s+\w+)/;
    for (let i = 1; i < totalLines; i++) {
      const line = lines[i];
      if (markerRe.test(line)) {
        candidates.push({ lineIndex: i, priority: 1, label: line.trim().slice(0, 60), marker: line });
      } else if (declRe.test(line)) {
        candidates.push({ lineIndex: i, priority: 2, label: line.trim().slice(0, 60), marker: null });
      }
    }
  }

  // targetLines 간격으로 깨끗한 경계만 선택
  const chosen = [{ lineIndex: 0, label: 'header', marker: null }];
  let lastIdx = 0;

  for (let c = 0; c < candidates.length; c++) {
    const cand = candidates[c];
    if (cand.lineIndex - lastIdx < Math.max(200, Math.floor(targetLines * 0.5))) continue;
    // 앞 조각이 깨끗하게 컴파일(또는 CSS depth 0) 되는지 검증
    const prevChunk = lines.slice(lastIdx, cand.lineIndex).join('\n') + '\n';
    const ok = isCss
      ? true
      : (chosen.length === 1 ? true : isCleanJsFragment(prevChunk));
    if (!ok) continue;

    // 다음 후보와 비교해 marker(priority 1)가 있으면 우선 채택
    if (cand.lineIndex - lastIdx >= targetLines || cand.priority === 1) {
      // JS의 경우 뒤쪽 꼬리 조각도 단독으로 깨지지 않는지 가볍게 확인
      if (!isCss && chosen.length >= 1) {
        const probe = lines.slice(cand.lineIndex, Math.min(totalLines, cand.lineIndex + 80)).join('\n');
        // 템플릿 문자열·블록 주석 내부처럼 보이면 건너뜀
        if (/^\s*\*\/|^\s*`/.test(lines[cand.lineIndex])) continue;
        // 앞 조각이 2번째 이후일 때 컴파일 검사
        if (chosen.length > 1 && !isCleanJsFragment(prevChunk)) continue;
        void probe;
      }
      chosen.push(cand);
      lastIdx = cand.lineIndex;
    }
  }

  const outDir = isCss ? 'src/styles' : 'src/app';
  const ext = isCss ? '.css' : '.js';
  const parts = chosen.map((c, idx) => {
    const num = idx === 0
      ? '000'
      : idx === chosen.length - 1 && !isCss
        ? '990'
        : String(idx * 10).padStart(3, '0');
    const name = idx === 0 ? `${num}-header${ext}` : `${num}-part-${idx}${ext}`;
    const nextStart = idx + 1 < chosen.length ? chosen[idx + 1].lineIndex : totalLines;
    // 마커가 파일 내 정확히 1회만 등장하면 marker 사용, 아니면 1-based line 사용
    let useMarker = null;
    if (c.marker) {
      const hits = lines.filter(l => l === c.marker).length;
      if (hits === 1) useMarker = c.marker;
    }
    return {
      file: name,
      ...(idx === 0 ? {} : useMarker ? { marker: useMarker } : { line: c.lineIndex + 1 }),
      lines: nextStart - c.lineIndex,
      preview: c.label
    };
  });

  return {
    source: sourceRel,
    outDir,
    totalLines,
    parts
  };
}

/**
 * 계획 객체(또는 JSON 파일)대로 소스 파일을 결정론적으로 분할하고 검증한다.
 */
export function executeSplitPlan(plan, { cwd = rootDir, dryRun = false } = {}) {
  const srcPath = path.join(cwd, plan.source);
  if (!fs.existsSync(srcPath)) {
    throw new Error(`[split] 원본 파일을 찾을 수 없습니다: ${plan.source}`);
  }
  const src = stripBomNormalize(fs.readFileSync(srcPath, 'utf8'));
  const lines = src.split('\n');
  const isCss = plan.source.endsWith('.css');
  const cssDepths = isCss ? computeCssLineDepths(src) : null;

  const starts = plan.parts.map((part, idx) => {
    if (idx === 0 && !part.marker && !part.line) return 0;
    if (part.marker != null) {
      const hits = [];
      lines.forEach((l, i) => {
        if (l.startsWith(part.marker)) hits.push(i);
      });
      if (hits.length !== 1) {
        throw new Error(`[split] ${part.file}: 마커 "${part.marker.trim()}" 일치 ${hits.length}건 (정확히 1건이어야 함)`);
      }
      return hits[0];
    }
    if (Number.isInteger(part.line) && part.line >= 1 && part.line <= lines.length) {
      return part.line - 1;
    }
    throw new Error(`[split] ${part.file}: marker 또는 1-based line이 필요합니다.`);
  });

  for (let i = 1; i < starts.length; i++) {
    if (starts[i] <= starts[i - 1]) {
      throw new Error(`[split] 경계 순서 오류: ${plan.parts[i].file} (줄 ${starts[i] + 1} <= 이전 줄 ${starts[i - 1] + 1})`);
    }
  }

  const outDirPath = path.join(cwd, plan.outDir);
  if (!dryRun && fs.existsSync(outDirPath) && fs.readdirSync(outDirPath).filter(f => !f.startsWith('.')).length > 0) {
    throw new Error(`[split] ${plan.outDir} 폴더가 비어 있지 않습니다. 기존 조각을 정리한 뒤 실행하세요.`);
  }

  const chunks = [];
  let reassembled = '';
  for (let i = 0; i < plan.parts.length; i++) {
    const part = plan.parts[i];
    const start = starts[i];
    const end = i + 1 < starts.length ? starts[i + 1] : lines.length;
    let chunk = lines.slice(start, end).join('\n');
    if (i + 1 < starts.length) chunk += '\n';

    // 경계 무결성 검증
    if (isCss && i > 0 && !part.allowMidStatement) {
      if (cssDepths[start] !== 0) {
        throw new Error(`[split] CSS 경계 오류: ${part.file} (줄 ${start + 1})의 중괄호 깊이가 ${cssDepths[start]}입니다 (0이어야 함).`);
      }
    } else if (!isCss && i > 0 && i < plan.parts.length - 1 && !part.allowMidStatement) {
      if (!isCleanJsFragment(chunk)) {
        throw new Error(
          `[split] JS 경계 컴파일 실패: ${part.file} (줄 ${start + 1}~${end}). 템플릿 문자열·주석·구문 중간에서 잘렸습니다. 의도적인 함수 중간 분할이면 allowMidStatement: true를 지정하세요.`
        );
      }
    }

    chunks.push({ file: part.file, lines: end - start, chunk });
    reassembled += chunk;
  }

  if (reassembled !== src) {
    throw new Error('[split] 재조립 결과가 원본(LF 정규화 기준)과 바이트 일치하지 않습니다.');
  }

  if (!dryRun) {
    fs.mkdirSync(outDirPath, { recursive: true });
    for (const c of chunks) {
      fs.writeFileSync(path.join(outDirPath, c.file), c.chunk);
    }
  }

  return { parts: chunks.length, outDir: plan.outDir, chunks };
}

/**
 * 현재 번들(배너 1줄 제외)이 git HEAD의 원본(LF 정규화)과 바이트 동일한지 확인한다.
 */
export function checkBundleAgainstHead(bundleRel, { cwd = rootDir } = {}) {
  const fullPath = path.join(cwd, bundleRel);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`[check-bundle] 번들 파일이 없습니다: ${bundleRel}`);
  }
  let current = stripBomNormalize(fs.readFileSync(fullPath, 'utf8'));
  if (current.startsWith('/* AUTO-GENERATED')) {
    const nl = current.indexOf('\n');
    current = nl >= 0 ? current.slice(nl + 1) : '';
  }
  const headRaw = execFileSync('git', ['show', `HEAD:${bundleRel}`], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024
  });
  const headNorm = stripBomNormalize(headRaw);
  return { identical: current === headNorm, currentLength: current.length, headLength: headNorm.length };
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    console.log('사용법:');
    console.log('  node scripts/split-sources.mjs --suggest <app.js|styles.css> [--target 1500]');
    console.log('  node scripts/split-sources.mjs --plan <split-plan.json> [--dry-run]');
    console.log('  node scripts/split-sources.mjs --check-bundle <app.js|styles.css>');
    process.exit(0);
  }

  if (args.includes('--suggest')) {
    const idx = args.indexOf('--suggest');
    const sourceRel = args[idx + 1] || 'app.js';
    const tIdx = args.indexOf('--target');
    const targetLines = tIdx >= 0 ? Number(args[tIdx + 1]) || 1500 : 1500;
    const plan = findSuggestBoundaries(sourceRel, targetLines);
    console.log(JSON.stringify(plan, null, 2));
    return;
  }

  if (args.includes('--plan')) {
    const idx = args.indexOf('--plan');
    const planFile = args[idx + 1];
    if (!planFile) {
      console.error('[split] --plan 뒤에 계획 JSON 파일 경로를 지정하세요.');
      process.exit(1);
    }
    const dryRun = args.includes('--dry-run');
    const plan = JSON.parse(fs.readFileSync(path.resolve(rootDir, planFile), 'utf8'));
    const res = executeSplitPlan(plan, { cwd: rootDir, dryRun });
    for (const c of res.chunks) {
      console.log(`${dryRun ? '[dry-run] ' : ''}${c.file.padEnd(42)} ${String(c.lines).padStart(6)} lines`);
    }
    console.log(`[split] OK (${res.parts} parts → ${res.outDir}${dryRun ? ', dry-run' : ''})`);
    return;
  }

  if (args.includes('--check-bundle')) {
    const idx = args.indexOf('--check-bundle');
    const bundleRel = args[idx + 1] || 'app.js';
    const res = checkBundleAgainstHead(bundleRel, { cwd: rootDir });
    if (!res.identical) {
      console.error(`[check-bundle] FAIL: ${bundleRel} (배너 제외 ${res.currentLength}B) ≠ HEAD:${bundleRel} (${res.headLength}B)`);
      process.exit(1);
    }
    console.log(`[check-bundle] OK: ${bundleRel} (배너 제외) == git HEAD 원본 (${res.headLength}B 바이트 동일)`);
    return;
  }

  console.error('[split] 알 수 없는 옵션입니다. --help를 참고하세요.');
  process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
