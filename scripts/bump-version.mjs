#!/usr/bin/env node
// 릴리스 버전 일괄 조회/동기화 (package.json, 루트 HTML ?v= 전체, 선택적 sw.js, 선택적 android/app/build.gradle)
// 사용법:
//   npm run version:status                        # 현재 버전 정합성 상태 출력
//   npm run version:bump -- --init                # ?v=가 없는 HTML의 styles.css/app.js에 현재 버전 일괄 부여
//   npm run version:bump -- --sync-pkg            # package.json만 현재 HTML 버전에 맞춤 (semver일 때)
//   npm run version:bump -- --patch               # 마지막 버전 번호 +1 (정수 버전 36→37, semver 0.1.0→0.1.1 모두 지원)
//   npm run version:bump -- 1.2.0                 # 지정 버전으로 일괄 갱신
//   npm run version:bump -- 1.2.0 --android       # 안드로이드 versionCode(+1)·versionName 포함 갱신
//   npm run version:bump -- --patch --dry-run     # 실제 파일 수정 없이 미리보기
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const FILES = {
  pkg: path.join(rootDir, 'package.json'),
  sw: path.join(rootDir, 'sw.js'),
  gradle: path.join(rootDir, 'android/app/build.gradle')
};

const SW_CACHE_RE = /const\s+CACHE_NAME\s*=\s*(['"`])([A-Za-z0-9_.-]+-v)(\d+)\1/;
const SW_VER_RE = /const\s+SHELL_VERSION\s*=\s*(['"`])([^'"`]+)\1/;

function readIfExists(filePath) {
  return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
}

function listRootHtmlFiles() {
  return fs.readdirSync(rootDir).filter(f => f.endsWith('.html')).sort();
}

function compareVersions(a, b) {
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function incrementPatchVersion(ver) {
  const s = String(ver || '').trim();
  if (/^\d+$/.test(s)) return String(Number(s) + 1);
  const parts = s.split('.');
  if (parts.length < 2 || parts.some(p => !/^\d+$/.test(p))) {
    throw new Error(`자동 증가할 수 없는 버전 형식입니다: ${ver}`);
  }
  parts[parts.length - 1] = String(Number(parts[parts.length - 1]) + 1);
  return parts.join('.');
}

function detectCurrentVersions() {
  const pkgRaw = readIfExists(FILES.pkg);
  const pkgJson = JSON.parse(pkgRaw);
  const swRaw = readIfExists(FILES.sw);
  const gradleRaw = readIfExists(FILES.gradle);

  const htmlEntries = [];
  const allVersions = [];
  let unversionedCount = 0;

  for (const f of listRootHtmlFiles()) {
    const fp = path.join(rootDir, f);
    const raw = fs.readFileSync(fp, 'utf8');
    const cssMatches = [...raw.matchAll(/href=["'](?:\.\/)?styles\.css(?:\?v=([^"']+))?["']/g)];
    const jsMatches = [...raw.matchAll(/src=["'](?:\.\/)?app\.js(?:\?v=([^"']+))?["']/g)];
    if (!cssMatches.length && !jsMatches.length) continue;

    for (const m of [...cssMatches, ...jsMatches]) {
      if (m[1]) allVersions.push(m[1]);
      else unversionedCount++;
    }
    htmlEntries.push({
      file: f,
      path: fp,
      raw,
      cssVersions: cssMatches.map(m => m[1] || '(없음)'),
      jsVersions: jsMatches.map(m => m[1] || '(없음)')
    });
  }

  const uniqueVersions = [...new Set(allVersions)].sort(compareVersions);
  const highestVersion = uniqueVersions.length ? uniqueVersions[uniqueVersions.length - 1] : '';
  const swMatch = swRaw.match(SW_CACHE_RE);
  const vcMatch = gradleRaw.match(/versionCode\s+(\d+)/);
  const vnMatch = gradleRaw.match(/versionName\s+"([^"]+)"/);

  return {
    pkgRaw,
    pkgVersion: pkgJson.version || '',
    htmlEntries,
    uniqueVersions,
    highestVersion,
    unversionedCount,
    swRaw,
    hasSw: Boolean(swRaw),
    swCachePrefix: swMatch ? swMatch[2] : '',
    swCacheNum: swMatch ? Number(swMatch[3]) : null,
    gradleRaw,
    androidVersionCode: vcMatch ? Number(vcMatch[1]) : null,
    androidVersionName: vnMatch ? vnMatch[1] : ''
  };
}

function printStatus(info) {
  const swLabel = !info.hasSw
    ? '(sw.js 없음)'
    : info.swCacheNum != null
      ? `${info.swCachePrefix}${info.swCacheNum}`
      : '(CACHE_NAME 없음)';
  const andLabel = info.androidVersionCode != null
    ? `versionCode ${info.androidVersionCode} / versionName "${info.androidVersionName}"`
    : '(build.gradle 없음)';

  console.log('=== 릴리스 버전 현황 ===');
  console.log(`  package.json          : ${info.pkgVersion}`);
  for (const h of info.htmlEntries) {
    console.log(`  ${h.file.padEnd(21)} : css=${h.cssVersions.join(',') || '-'} / js=${h.jsVersions.join(',') || '-'}`);
  }
  console.log(`  sw.js CACHE_NAME      : ${swLabel}`);
  console.log(`  android build.gradle  : ${andLabel}`);

  const issues = [];
  if (info.unversionedCount > 0) {
    issues.push(`?v=가 없는 태그 ${info.unversionedCount}건 → npm.cmd run version:bump -- --init 권장`);
  }
  if (info.uniqueVersions.length > 1) {
    issues.push(`HTML 내부 버전 불일치 (${info.uniqueVersions.join(' ≠ ')}) → --patch 로 통일 권장`);
  } else if (info.uniqueVersions.length === 1 && !/^\d+$/.test(info.uniqueVersions[0]) && info.pkgVersion !== info.uniqueVersions[0]) {
    issues.push(`package.json(${info.pkgVersion}) ≠ HTML(${info.uniqueVersions[0]}) → --sync-pkg 권장`);
  }
  if (info.hasSw && info.swCacheNum == null) {
    issues.push("sw.js 에서 const CACHE_NAME = '<prefix>-vNN' 패턴을 찾지 못했습니다.");
  }
  if (issues.length) {
    console.log('\n[주의]');
    issues.forEach(msg => console.log(`  - ${msg}`));
  } else {
    console.log('\n[OK] 웹 버전 정합성이 모두 일치합니다.');
  }
}

const args = process.argv.slice(2);
const info = detectCurrentVersions();

if (args.length === 0 || args.includes('--status') || args.includes('--help')) {
  printStatus(info);
  process.exit(0);
}

const dryRun = args.includes('--dry-run');
const withAndroid = args.includes('--android');
const syncPkgOnly = args.includes('--sync-pkg');
const initQuery = args.includes('--init');
const autoPatch = args.includes('--patch');
const explicitVersion = args.find(a => !a.startsWith('--'));

if (initQuery) {
  const targetVer = explicitVersion || info.highestVersion || info.pkgVersion || '1.0.0';
  for (const h of info.htmlEntries) {
    const nextHtml = h.raw
      .replace(/href=(["'])(\.\/)?styles\.css(?:\?v=[^"']+)?\1/g, `href=$1$2styles.css?v=${targetVer}$1`)
      .replace(/src=(["'])(\.\/)?app\.js(?:\?v=[^"']+)?\1/g, `src=$1$2app.js?v=${targetVer}$1`);
    if (nextHtml !== h.raw) {
      console.log(`${dryRun ? '[dry-run] ' : ''}${h.file}: ?v=${targetVer} 적용`);
      if (!dryRun) fs.writeFileSync(h.path, nextHtml);
    }
  }
  console.log(`[version:bump] --init 완료 (v${targetVer})`);
  process.exit(0);
}

if (syncPkgOnly) {
  const targetVer = info.highestVersion;
  if (!targetVer || /^\d+$/.test(targetVer)) {
    console.log('[version:bump] 정수 버전 또는 버전 미지정 상태에서는 package.json 동기화를 건너뜁니다.');
    process.exit(0);
  }
  if (info.pkgVersion === targetVer) {
    console.log(`[version:bump] package.json은 이미 ${targetVer} 입니다.`);
    process.exit(0);
  }
  const nextPkg = info.pkgRaw.replace(/"version"\s*:\s*"[^"]+"/, `"version": "${targetVer}"`);
  if (dryRun) {
    console.log(`[dry-run] package.json: ${info.pkgVersion} → ${targetVer}`);
  } else {
    fs.writeFileSync(FILES.pkg, nextPkg);
    console.log(`[version:bump] package.json 동기화 완료: ${info.pkgVersion} → ${targetVer}`);
  }
  process.exit(0);
}

const baseVersion = info.highestVersion || info.pkgVersion;
let nextVersion = explicitVersion;
if (autoPatch) {
  nextVersion = incrementPatchVersion(baseVersion);
}
if (!nextVersion || !/^(?:\d+|\d+\.\d+\.\d+(?:\.\d+)?)$/.test(nextVersion)) {
  console.error(`[version:bump] 올바른 버전을 지정해 주세요 (예: 1.0.1, 37, 또는 --patch). 입력: ${nextVersion || '(없음)'}`);
  process.exit(1);
}

const isIntNext = /^\d+$/.test(nextVersion);
const nextPkg = isIntNext
  ? info.pkgRaw
  : info.pkgRaw.replace(/"version"\s*:\s*"[^"]+"/, `"version": "${nextVersion}"`);

const updatedHtmls = info.htmlEntries.map(h => ({
  ...h,
  nextRaw: h.raw
    .replace(/href=(["'])(\.\/)?styles\.css(?:\?v=[^"']+)?\1/g, `href=$1$2styles.css?v=${nextVersion}$1`)
    .replace(/src=(["'])(\.\/)?app\.js(?:\?v=[^"']+)?\1/g, `src=$1$2app.js?v=${nextVersion}$1`)
}));

let nextSw = '';
let nextSwNum = null;
if (info.hasSw) {
  if (info.swCacheNum == null) {
    console.error("[version:bump] sw.js에서 const CACHE_NAME = '<prefix>-vNN' 패턴을 찾지 못했습니다.");
    process.exit(1);
  }
  nextSwNum = info.swCacheNum + 1;
  nextSw = info.swRaw
    .replace(SW_CACHE_RE, `const CACHE_NAME = $1$2${nextSwNum}$1`)
    .replace(SW_VER_RE, `const SHELL_VERSION = $1${nextVersion}$1`);
}

let nextGradle = '';
let nextVc = null;
if (withAndroid) {
  if (info.androidVersionCode == null) {
    console.error('[version:bump] android/app/build.gradle 에서 versionCode를 찾지 못했습니다.');
    process.exit(1);
  }
  nextVc = info.androidVersionCode + 1;
  nextGradle = info.gradleRaw
    .replace(/versionCode\s+\d+/, `versionCode ${nextVc}`)
    .replace(/versionName\s+"[^"]+"/, `versionName "${nextVersion}"`);
}

console.log(`${dryRun ? '[dry-run] ' : ''}릴리스 버전 갱신:`);
if (!isIntNext) console.log(`  package.json          : ${info.pkgVersion} → ${nextVersion}`);
console.log(`  HTML (${updatedHtmls.length}개 파일)       : ${baseVersion} → ${nextVersion}`);
if (info.hasSw) {
  console.log(`  sw.js CACHE_NAME      : ${info.swCachePrefix}${info.swCacheNum} → ${info.swCachePrefix}${nextSwNum}`);
}
if (withAndroid) {
  console.log(`  android build.gradle  : code ${info.androidVersionCode} → ${nextVc}, name "${info.androidVersionName}" → "${nextVersion}"`);
}

if (!dryRun) {
  if (!isIntNext) fs.writeFileSync(FILES.pkg, nextPkg);
  for (const h of updatedHtmls) fs.writeFileSync(h.path, h.nextRaw);
  if (info.hasSw) fs.writeFileSync(FILES.sw, nextSw);
  if (withAndroid) fs.writeFileSync(FILES.gradle, nextGradle);
  console.log('[version:bump] 완료');
}
