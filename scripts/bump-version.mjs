#!/usr/bin/env node
// 릴리스 버전 일괄 조회/동기화 (package.json, index.html ?v= 2곳, 선택적 sw.js, 선택적 android/app/build.gradle)
// 사용법:
//   npm run version:status                        # 현재 버전 정합성 상태 출력
//   npm run version:bump -- --sync-pkg            # package.json만 현재 index.html 버전에 맞춤
//   npm run version:bump -- --patch               # 마지막 버전 번호 +1 (sw.js가 있으면 캐시도 +1)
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
  html: path.join(rootDir, 'index.html'),
  sw: path.join(rootDir, 'sw.js'),
  gradle: path.join(rootDir, 'android/app/build.gradle')
};

const SW_CACHE_RE = /const\s+CACHE_NAME\s*=\s*(['"`])([A-Za-z0-9_.-]+-v)(\d+)\1/;
const SW_VER_RE = /const\s+SHELL_VERSION\s*=\s*(['"`])([^'"`]+)\1/;

function readIfExists(filePath) {
  return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
}

function detectCurrentVersions() {
  const pkgRaw = readIfExists(FILES.pkg);
  const pkgJson = JSON.parse(pkgRaw);
  const htmlRaw = readIfExists(FILES.html);
  const swRaw = readIfExists(FILES.sw);
  const gradleRaw = readIfExists(FILES.gradle);

  const cssMatches = [...htmlRaw.matchAll(/href=["']styles\.css\?v=([^"']+)["']/g)];
  const jsMatches = [...htmlRaw.matchAll(/src=["']app\.js\?v=([^"']+)["']/g)];
  const swMatch = swRaw.match(SW_CACHE_RE);
  const vcMatch = gradleRaw.match(/versionCode\s+(\d+)/);
  const vnMatch = gradleRaw.match(/versionName\s+"([^"]+)"/);

  return {
    pkgRaw,
    pkgVersion: pkgJson.version || '',
    htmlRaw,
    cssVersions: cssMatches.map(m => m[1]),
    jsVersions: jsMatches.map(m => m[1]),
    swRaw,
    hasSw: Boolean(swRaw),
    swQuote: swMatch ? swMatch[1] : "'",
    swCachePrefix: swMatch ? swMatch[2] : '',
    swCacheNum: swMatch ? Number(swMatch[3]) : null,
    gradleRaw,
    androidVersionCode: vcMatch ? Number(vcMatch[1]) : null,
    androidVersionName: vnMatch ? vnMatch[1] : ''
  };
}

function incrementPatchVersion(ver) {
  const parts = String(ver || '').split('.');
  if (parts.length < 2 || parts.some(p => !/^\d+$/.test(p))) {
    throw new Error(`자동 증가할 수 없는 버전 형식입니다: ${ver}`);
  }
  parts[parts.length - 1] = String(Number(parts[parts.length - 1]) + 1);
  return parts.join('.');
}

function printStatus(info) {
  const cssV = info.cssVersions.length === 1 ? info.cssVersions[0] : `(비정상: ${info.cssVersions.join(', ') || '없음'})`;
  const jsV = info.jsVersions.length === 1 ? info.jsVersions[0] : `(비정상: ${info.jsVersions.join(', ') || '없음'})`;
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
  console.log(`  index.html styles.css : ${cssV}`);
  console.log(`  index.html app.js     : ${jsV}`);
  console.log(`  sw.js CACHE_NAME      : ${swLabel}`);
  console.log(`  android build.gradle  : ${andLabel}`);

  const issues = [];
  if (info.cssVersions.length !== 1 || info.jsVersions.length !== 1) {
    issues.push('index.html 내 styles.css?v= / app.js?v= 태그가 각각 정확히 1개여야 합니다.');
  } else if (info.cssVersions[0] !== info.jsVersions[0]) {
    issues.push(`index.html 내부 버전 불일치 (css=${cssV}, js=${jsV})`);
  } else if (info.pkgVersion !== info.jsVersions[0]) {
    issues.push(`package.json(${info.pkgVersion}) ≠ index.html(${jsV}) → npm run version:bump -- --sync-pkg 권장`);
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
const autoPatch = args.includes('--patch');
const explicitVersion = args.find(a => !a.startsWith('--'));

if (info.cssVersions.length !== 1 || info.jsVersions.length !== 1) {
  console.error('[version:bump] index.html의 styles.css?v= 또는 app.js?v= 태그 매칭 건수가 1개가 아닙니다.');
  process.exit(1);
}

if (syncPkgOnly) {
  const targetVer = info.jsVersions[0];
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

let nextVersion = explicitVersion;
if (autoPatch) {
  nextVersion = incrementPatchVersion(info.jsVersions[0]);
}
if (!nextVersion || !/^\d+\.\d+\.\d+(\.\d+)?$/.test(nextVersion)) {
  console.error(`[version:bump] 올바른 버전을 지정해 주세요 (예: 1.0.1 또는 --patch). 입력: ${nextVersion || '(없음)'}`);
  process.exit(1);
}

const nextPkg = info.pkgRaw.replace(/"version"\s*:\s*"[^"]+"/, `"version": "${nextVersion}"`);
const nextHtml = info.htmlRaw
  .replace(/href=(["'])styles\.css\?v=[^"']+\1/, `href=$1styles.css?v=${nextVersion}$1`)
  .replace(/src=(["'])app\.js\?v=[^"']+\1/, `src=$1app.js?v=${nextVersion}$1`);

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
console.log(`  package.json          : ${info.pkgVersion} → ${nextVersion}`);
console.log(`  index.html (?v= 2곳)  : ${info.jsVersions[0]} → ${nextVersion}`);
if (info.hasSw) {
  console.log(`  sw.js CACHE_NAME      : ${info.swCachePrefix}${info.swCacheNum} → ${info.swCachePrefix}${nextSwNum}`);
}
if (withAndroid) {
  console.log(`  android build.gradle  : code ${info.androidVersionCode} → ${nextVc}, name "${info.androidVersionName}" → "${nextVersion}"`);
}

if (!dryRun) {
  fs.writeFileSync(FILES.pkg, nextPkg);
  fs.writeFileSync(FILES.html, nextHtml);
  if (info.hasSw) fs.writeFileSync(FILES.sw, nextSw);
  if (withAndroid) fs.writeFileSync(FILES.gradle, nextGradle);
  console.log('[version:bump] 완료');
}
