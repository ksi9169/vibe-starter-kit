// scripts/new-app.mjs 생성기 회귀 테스트 (유형 A/B, 자리표시 잔류, 오류 가드)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const kitRoot = path.resolve(__dirname, '../..');
const newAppScript = path.join(kitRoot, 'scripts', 'new-app.mjs');

function runNode(cwd, args) {
  return spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
}

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

test('new-app --type b: 템플릿 생성, 자리표시 0건, 필수 파일 및 doctor 통과', () => {
  const tmpParent = fs.mkdtempSync(path.join(os.tmpdir(), 'nwa-type-b-'));
  try {
    const dry = runNode(kitRoot, [
      newAppScript, '--type', 'b', '--slug', 'daily-note',
      '--name', '데일리 노트', '--desc', '일일 메모 앱', '--dest', tmpParent, '--dry-run',
    ]);
    assert.equal(dry.status, 0, dry.stderr);
    assert.match(dry.stdout, /DRY-RUN/);
    assert.equal(fs.existsSync(path.join(tmpParent, 'daily-note')), false, 'dry-run은 폴더를 만들지 않아야 함');

    const res = runNode(kitRoot, [
      newAppScript, '--type', 'b', '--slug', 'daily-note',
      '--name', '데일리 노트', '--desc', '일일 메모 앱', '--dest', tmpParent,
    ]);
    assert.equal(res.status, 0, res.stderr);

    const outDir = path.join(tmpParent, 'daily-note');
    const required = [
      'package.json',
      'vite.config.ts',
      'wrangler.jsonc',
      'tsconfig.json',
      'tsconfig.app.json',
      'tsconfig.worker.json',
      'index.html',
      'migrations/0001_init.sql',
      'worker/index.ts',
      'worker/types.ts',
      'src/main.tsx',
      'src/App.tsx',
      'src/index.css',
      'src/lib/api.ts',
      'src/lib/modalNav.ts',
      'src/lib/uxUtils.ts',
      'src/lib/useModalEffects.ts',
      'public/_headers',
      'scripts/doctor.mjs',
      'scripts/gen-codemap.mjs',
      '.githooks/pre-commit',
      'GEMINI.md',
      'docs/CHANGELOG.md',
      'docs/REFERENCES.md',
      'docs/CODEMAP.md',
    ];
    for (const rel of required) {
      assert.equal(fs.existsSync(path.join(outDir, rel)), true, `필수 파일 누락: ${rel}`);
    }

    const allFiles = walkFiles(outDir);
    const tplFiles = allFiles.filter((f) => f.endsWith('.tpl'));
    assert.deepEqual(tplFiles, [], '.tpl 파일이 남아 있으면 안 됨');

    const placeholderRe = /__(?:SLUG|NAME|DESC|DATE|D1_ID)__/;
    for (const fp of allFiles) {
      const content = fs.readFileSync(fp, 'utf8');
      assert.equal(placeholderRe.test(content), false, `자리표시 잔류: ${path.relative(outDir, fp)}`);
    }

    const pkg = JSON.parse(fs.readFileSync(path.join(outDir, 'package.json'), 'utf8'));
    assert.equal(pkg.name, 'daily-note');
    assert.equal(pkg.description, '일일 메모 앱');

    const indexCss = fs.readFileSync(path.join(outDir, 'src/index.css'), 'utf8');
    assert.match(indexCss, /overflow-x:\s*clip;/);
    assert.equal(fs.existsSync(path.join(outDir, 'modules')), false, '1차 스캐폴딩에 modules/ 미복사');

    const doc = runNode(outDir, ['scripts/doctor.mjs']);
    assert.equal(doc.status, 0, doc.stdout + doc.stderr);
  } finally {
    fs.rmSync(tmpParent, { recursive: true, force: true });
  }
});

test('new-app --type a: 바닐라 앱 생성 후 doctor 및 테스트 통과', () => {
  const tmpParent = fs.mkdtempSync(path.join(os.tmpdir(), 'nwa-type-a-'));
  try {
    const res = runNode(kitRoot, [
      newAppScript, '--type', 'a', '--slug', 'quick-calc',
      '--name', '간편 계산기', '--desc', '빠른 계산 도구', '--dest', tmpParent,
    ]);
    assert.equal(res.status, 0, res.stderr);

    const outDir = path.join(tmpParent, 'quick-calc');
    assert.equal(fs.existsSync(path.join(outDir, 'scripts/new-app.mjs')), false, '생성된 앱에 new-app.mjs 미포함');
    assert.equal(fs.existsSync(path.join(outDir, 'docs/REFERENCES.md')), true, 'REFERENCES.md 포함');

    const pkg = JSON.parse(fs.readFileSync(path.join(outDir, 'package.json'), 'utf8'));
    assert.equal(pkg.name, 'quick-calc');
    assert.equal('new' in pkg.scripts, false);

    const doc = runNode(outDir, ['scripts/doctor.mjs']);
    assert.equal(doc.status, 0, doc.stdout + doc.stderr);
  } finally {
    fs.rmSync(tmpParent, { recursive: true, force: true });
  }
});

test('new-app 가드: 비어 있지 않은 폴더, 잘못된 slug, 키트 내부 생성 차단', () => {
  const tmpParent = fs.mkdtempSync(path.join(os.tmpdir(), 'nwa-guard-'));
  try {
    const existing = path.join(tmpParent, 'busy-app');
    fs.mkdirSync(existing, { recursive: true });
    fs.writeFileSync(path.join(existing, 'keep.txt'), 'do not overwrite');

    const rBusy = runNode(kitRoot, [
      newAppScript, '--type', 'b', '--slug', 'busy-app', '--name', '중복 앱', '--dest', tmpParent,
    ]);
    assert.notEqual(rBusy.status, 0);
    assert.match(rBusy.stderr, /비어 있지 않습니다/);

    const rBadSlug = runNode(kitRoot, [
      newAppScript, '--type', 'b', '--slug', 'Bad_Slug!', '--name', '잘못된 이름', '--dest', tmpParent,
    ]);
    assert.notEqual(rBadSlug.status, 0);
    assert.match(rBadSlug.stderr, /--slug/);

    const rInsideKit = runNode(kitRoot, [
      newAppScript, '--type', 'b', '--slug', 'nested-app', '--name', '중첩 앱', '--dest', kitRoot,
    ]);
    assert.notEqual(rInsideKit.status, 0);
    assert.match(rInsideKit.stderr, /스타터 키트 폴더 내부/);
  } finally {
    fs.rmSync(tmpParent, { recursive: true, force: true });
  }
});
