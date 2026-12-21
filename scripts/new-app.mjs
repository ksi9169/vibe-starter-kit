#!/usr/bin/env node
// 새 웹앱 스캐폴딩 생성기 (유형 A: 바닐라 정적 앱 / 유형 B: React+Vite+Hono+D1)
// 사용법: node scripts/new-app.mjs --type <a|b> --slug <영문명> --name "<표시명>" [--desc "<설명>"] --dest <부모폴더> [--dry-run]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const kitRoot = path.resolve(__dirname, '..');

function printHelp() {
  console.log(`사용법:
  node scripts/new-app.mjs --type <a|b> --slug <영문명> --name "<표시명>" [--desc "<한 줄 설명>"] --dest <부모폴더> [--dry-run]

옵션:
  --type     a (바닐라 무의존 웹앱) 또는 b (React 19 + Vite 8 + Tailwind v4 + Hono + D1)
  --slug     영문 프로젝트명 (소문자·숫자·하이픈, 2~49자)
  --name     화면에 표시할 앱 이름
  --desc     한 줄 설명 (생략 시 "<표시명> 웹앱")
  --dest     새 프로젝트 폴더(<dest>/<slug>)를 생성할 부모 디렉터리
  --dry-run  파일을 생성하지 않고 예정 파일 목록만 출력
  --help     도움말 출력

예시:
  node scripts/new-app.mjs --type b --slug daily-note --name "데일리 노트" --desc "가볍게 기록하는 일일 메모" --dest /tmp/apps`);
}

function parseArgs(argv) {
  const opts = { dryRun: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') {
      opts.help = true;
    } else if (a === '--dry-run') {
      opts.dryRun = true;
    } else if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      if (eq !== -1) {
        opts[a.slice(2, eq)] = a.slice(eq + 1);
      } else {
        const key = a.slice(2);
        const val = argv[i + 1];
        if (val === undefined || val.startsWith('--')) {
          throw new Error(`옵션 --${key} 값이 누락되었습니다.`);
        }
        opts[key] = val;
        i++;
      }
    }
  }
  return opts;
}

function walkFiles(dir, base = dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name === '.DS_Store') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, base, out);
    } else {
      out.push(path.relative(base, full));
    }
  }
  return out;
}

function escapeForFile(rel, value) {
  if (rel.endsWith('.json') || rel.endsWith('.jsonc')) {
    return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  }
  if (rel.endsWith('.html')) {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  if (rel.endsWith('.ts') || rel.endsWith('.tsx')) {
    return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  }
  return value;
}

function renderTemplate(rel, content, vars) {
  return content
    .replace(/__SLUG__/g, vars.slug)
    .replace(/__DATE__/g, vars.date)
    .replace(/__NAME__/g, escapeForFile(rel, vars.name))
    .replace(/__DESC__/g, escapeForFile(rel, vars.desc));
}

function buildPlanTypeA() {
  const entries = [];
  const rootFiles = [
    '.assetsignore',
    '.gitattributes',
    '.gitignore',
    '.rgignore',
    'GEMINI.md',
    '_headers',
    'app.js',
    'apple-touch-icon.png',
    'favicon.svg',
    'icon-192.png',
    'icon-512.png',
    'index.html',
    'manifest.json',
    'og-card.png',
    'package.json',
    'styles.css',
    'wrangler.jsonc',
  ];
  for (const f of rootFiles) {
    const src = path.join(kitRoot, f);
    if (fs.existsSync(src)) entries.push({ src, rel: f, tpl: false });
  }
  for (const dir of ['.githooks', 'src', 'docs']) {
    for (const rel of walkFiles(path.join(kitRoot, dir), kitRoot)) {
      entries.push({ src: path.join(kitRoot, rel), rel, tpl: false });
    }
  }
  for (const rel of walkFiles(path.join(kitRoot, 'scripts'), kitRoot)) {
    if (rel === path.join('scripts', 'new-app.mjs')) continue;
    entries.push({ src: path.join(kitRoot, rel), rel, tpl: false });
  }
  for (const testRel of ['tests/helpers', 'tests/modal-nav.test.mjs', 'tests/smoke.test.mjs', 'tests/utils.test.mjs']) {
    const full = path.join(kitRoot, testRel);
    if (!fs.existsSync(full)) continue;
    if (fs.statSync(full).isDirectory()) {
      for (const rel of walkFiles(full, kitRoot)) {
        entries.push({ src: path.join(kitRoot, rel), rel, tpl: false });
      }
    } else {
      entries.push({ src: full, rel: testRel, tpl: false });
    }
  }
  const refTpl = path.join(kitRoot, 'templates/vite-react-hono-d1/docs/REFERENCES.md.tpl');
  if (fs.existsSync(refTpl)) {
    entries.push({ src: refTpl, rel: path.join('docs', 'REFERENCES.md'), tpl: true });
  }
  return entries;
}

function buildPlanTypeB() {
  const tplDir = path.join(kitRoot, 'templates', 'vite-react-hono-d1');
  const variantDir = path.join(kitRoot, 'variants', 'vite-ts');
  if (!fs.existsSync(tplDir)) {
    throw new Error(`유형 B 템플릿 디렉터리가 없습니다: ${tplDir}`);
  }
  const byRel = new Map();
  for (const rel of walkFiles(variantDir, variantDir)) {
    byRel.set(rel, { src: path.join(variantDir, rel), rel, tpl: false });
  }
  for (const rel of walkFiles(tplDir, tplDir)) {
    const isTpl = rel.endsWith('.tpl');
    const outRel = isTpl ? rel.slice(0, -4) : rel;
    byRel.set(outRel, { src: path.join(tplDir, rel), rel: outRel, tpl: isTpl });
  }
  return [...byRel.values()].sort((a, b) => a.rel.localeCompare(b.rel));
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`[new-app] ${err.message}`);
    printHelp();
    process.exit(1);
  }

  if (opts.help || process.argv.length <= 2) {
    printHelp();
    process.exit(0);
  }

  const type = String(opts.type || '').trim().toLowerCase();
  const slug = String(opts.slug || '').trim().toLowerCase();
  const name = String(opts.name || '').trim();
  const desc = String(opts.desc || `${name} 웹앱`).trim();
  const dest = String(opts.dest || '').trim();

  if (type !== 'a' && type !== 'b') {
    console.error(`[new-app] --type 은 a 또는 b 만 지원합니다: ${type || '(없음)'}`);
    process.exit(1);
  }
  if (!/^[a-z0-9][a-z0-9-]{1,48}$/.test(slug)) {
    console.error(`[new-app] --slug 는 소문자·숫자·하이픈(2~49자)만 허용합니다: ${slug || '(없음)'}`);
    process.exit(1);
  }
  if (!name) {
    console.error('[new-app] --name 을 입력해 주세요.');
    process.exit(1);
  }
  if (!dest) {
    console.error('[new-app] --dest (생성할 부모 폴더 경로)를 입력해 주세요.');
    process.exit(1);
  }

  const targetDir = path.resolve(dest, slug);
  const relToKit = path.relative(kitRoot, targetDir);
  if (relToKit === '' || (!relToKit.startsWith('..') && !path.isAbsolute(relToKit))) {
    console.error(`[new-app] 스타터 키트 폴더 내부에는 새 프로젝트를 생성할 수 없습니다: ${targetDir}`);
    process.exit(1);
  }

  if (fs.existsSync(targetDir)) {
    const existing = fs.readdirSync(targetDir);
    if (existing.length > 0) {
      console.error(`[new-app] 대상 폴더가 이미 존재하고 비어 있지 않습니다: ${targetDir}`);
      process.exit(1);
    }
  }

  const plan = type === 'a' ? buildPlanTypeA() : buildPlanTypeB();
  const vars = {
    slug,
    name,
    desc,
    date: new Date().toISOString().slice(0, 10),
  };

  if (opts.dryRun) {
    console.log(`[new-app] DRY-RUN — 유형 ${type.toUpperCase()} (${name} / ${slug})`);
    console.log(`[new-app] 대상 경로: ${targetDir}`);
    console.log(`[new-app] 예정 파일 ${plan.length}개:`);
    for (const item of plan) {
      console.log(`  - ${item.rel.replace(/\\/g, '/')}${item.tpl ? ' (치환)' : ''}`);
    }
    process.exit(0);
  }

  fs.mkdirSync(targetDir, { recursive: true });
  for (const item of plan) {
    const outPath = path.join(targetDir, item.rel);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    if (item.tpl) {
      const raw = fs.readFileSync(item.src, 'utf8');
      fs.writeFileSync(outPath, renderTemplate(item.rel, raw, vars));
    } else {
      fs.copyFileSync(item.src, outPath);
    }
  }

  if (type === 'a') {
    // 생성된 바닐라 앱 package.json에서 키트 전용 "new" 스크립트 제거
    const pkgPath = path.join(targetDir, 'package.json');
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      if (pkg.scripts && 'new' in pkg.scripts) {
        delete pkg.scripts.new;
        fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
      }
    }
    execFileSync(process.execPath, ['scripts/init-project.mjs', slug, name, desc], {
      cwd: targetDir,
      stdio: 'pipe',
    });
    execFileSync(process.execPath, ['scripts/build-bundles.mjs'], {
      cwd: targetDir,
      stdio: 'pipe',
    });
  } else {
    // Type B도 초기 CODEMAP 생성
    const codemapScript = path.join(targetDir, 'scripts', 'gen-codemap.mjs');
    if (fs.existsSync(codemapScript)) {
      execFileSync(process.execPath, [codemapScript], { cwd: targetDir, stdio: 'pipe' });
    }
  }

  console.log(`[new-app] 생성 완료 (유형 ${type.toUpperCase()}): ${targetDir}`);
  console.log('[new-app] 다음 단계:');
  console.log(`  cd "${targetDir}"`);
  console.log('  git init');
  console.log('  npm run hooks:install');
  if (type === 'b') {
    console.log('  npm install');
    console.log('  npm run db:migrate:local');
    console.log('  npm run build && npm run doctor');
    console.log('  npm run dev');
  } else {
    console.log('  npm run build && npm test');
  }
}

main();
