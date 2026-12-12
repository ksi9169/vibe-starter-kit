// 스타터 키트 스크립트 회귀 테스트 (T1~T9 경계 조건 자동 검증)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const kitRoot = path.resolve(__dirname, '../..');

function makeTempProject() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vibe-kit-test-'));
  for (const rel of ['scripts', '.githooks', 'src', 'package.json', 'index.html', '_headers', '.gitattributes']) {
    const src = path.join(kitRoot, rel);
    if (fs.existsSync(src)) {
      fs.cpSync(src, path.join(tmp, rel), { recursive: true });
    }
  }
  for (const extra of ['favicon.svg', 'manifest.json', 'og-card.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png']) {
    const src = path.join(kitRoot, extra);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(tmp, extra));
  }
  execFileSync(process.execPath, ['scripts/build-bundles.mjs'], { cwd: tmp, stdio: 'pipe' });
  return tmp;
}

function runNode(cwd, scriptArgs) {
  return spawnSync(process.execPath, scriptArgs, { cwd, encoding: 'utf8' });
}

test('T1·T2 locate-line: 브라우저 스택(app.js:N:C) 및 URL+쿼리+괄호 형식 역추적', () => {
  const tmp = makeTempProject();
  try {
    const r1 = runNode(tmp, ['scripts/locate-line.mjs', 'app.js:5:3']);
    assert.equal(r1.status, 0, r1.stderr);
    assert.match(r1.stdout, /src\/app\/000-header\.js:/);

    const r2 = runNode(tmp, ['scripts/locate-line.mjs', '(https://x.h1s.workers.dev/app.js?v=0.1.0:5:12)']);
    assert.equal(r2.status, 0, r2.stderr);
    assert.match(r2.stdout, /src\/app\/000-header\.js:/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T3 doctor: IIFE 내부 비노출 함수 인라인 핸들러는 차단, window 노출 시 통과', () => {
  const tmp = makeTempProject();
  try {
    const headerPath = path.join(tmp, 'src/app/000-header.js');
    fs.appendFileSync(headerPath, '  function internalOnly() { return 1; }\n');
    const htmlPath = path.join(tmp, 'index.html');
    const html = fs.readFileSync(htmlPath, 'utf8');
    fs.writeFileSync(htmlPath, html.replace('<main id="app"></main>', '<main id="app"></main><button onclick="internalOnly()">x</button>'));
    runNode(tmp, ['scripts/build-bundles.mjs']);

    const failRes = runNode(tmp, ['scripts/doctor.mjs']);
    assert.notEqual(failRes.status, 0, 'IIFE 내부 비노출 함수는 실패해야 함');
    assert.match(failRes.stderr, /html:handlers/);

    fs.appendFileSync(headerPath, '  window.internalOnly = internalOnly;\n');
    runNode(tmp, ['scripts/build-bundles.mjs']);
    const passRes = runNode(tmp, ['scripts/doctor.mjs']);
    assert.equal(passRes.status, 0, passRes.stderr);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T4·T5 doctor & bump-version: sw.js 큰따옴표·대문자 접두사 및 누락 에셋 감지', () => {
  const tmp = makeTempProject();
  try {
    fs.writeFileSync(
      path.join(tmp, 'sw.js'),
      'const CACHE_NAME = "MyApp-v3";\nconst SHELL_ASSETS = ["/", "/missing-file.png"];\n'
    );
    const docRes = runNode(tmp, ['scripts/doctor.mjs']);
    assert.notEqual(docRes.status, 0);
    assert.match(docRes.stdout, /OK\s+\(version\) — v\d+\.\d+\.\d+(?:\.\d+)? \/ MyApp-v3/);
    assert.match(docRes.stderr, /FAIL \(assets\).*missing-file\.png/);

    const bumpRes = runNode(tmp, ['scripts/bump-version.mjs', '--patch', '--dry-run']);
    assert.equal(bumpRes.status, 0, bumpRes.stderr);
    assert.match(bumpRes.stdout, /MyApp-v3 → MyApp-v4/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T6 find-fn: 화살표 함수 및 async 화살표 함수 탐색', () => {
  const tmp = makeTempProject();
  try {
    fs.appendFileSync(
      path.join(tmp, 'src/app/000-header.js'),
      '  const renderList = (items) => items.length;\n  const loadData = async () => 1;\n'
    );
    const r1 = runNode(tmp, ['scripts/find-fn.mjs', 'render']);
    assert.equal(r1.status, 0);
    assert.match(r1.stdout, /renderList/);

    const r2 = runNode(tmp, ['scripts/find-fn.mjs', 'loaddata']);
    assert.equal(r2.status, 0);
    assert.match(r2.stdout, /loadData/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T8 doctor 시크릿 스캔: CSS 클래스 sk-... 오탐 방지, 실제 키 형태 차단', () => {
  const tmp = makeTempProject();
  try {
    const modPath = path.join(tmp, 'src/app/050-sample.js');
    fs.writeFileSync(modPath, "  const cls = 'sk-skeleton-loading-placeholder-row';\n");
    runNode(tmp, ['scripts/build-bundles.mjs']);
    const okRes = runNode(tmp, ['scripts/doctor.mjs']);
    assert.equal(okRes.status, 0, okRes.stderr);

    fs.writeFileSync(modPath, "  const leaked = 'sk-proj-AbCdEf1234567890GhIjKlMnOpQrStUvWxYz';\n");
    runNode(tmp, ['scripts/build-bundles.mjs']);
    const badRes = runNode(tmp, ['scripts/doctor.mjs']);
    assert.notEqual(badRes.status, 0);
    assert.match(badRes.stderr, /FAIL \(secrets\)/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T9 pre-commit: 빌드된 app.js를 스테이징 누락하면 커밋 차단', () => {
  const tmp = makeTempProject();
  try {
    const git = args => spawnSync('git', args, { cwd: tmp, encoding: 'utf8' });
    git(['init', '-q']);
    git(['config', 'user.email', 'test@example.com']);
    git(['config', 'user.name', 'Test']);
    runNode(tmp, ['scripts/install-hooks.mjs']);
    git(['add', '-A']);
    const initCommit = git(['commit', '-m', 'init']);
    assert.equal(initCommit.status, 0, initCommit.stderr);

    fs.appendFileSync(path.join(tmp, 'src/app/000-header.js'), '  const addedLine = 1;\n');
    runNode(tmp, ['scripts/build-bundles.mjs']);
    git(['add', 'src/app/000-header.js']);
    const blocked = git(['commit', '-m', 'missing staged bundle']);
    assert.notEqual(blocked.status, 0, '미스테이징 app.js 커밋은 차단되어야 함');
    assert.match(blocked.stdout + blocked.stderr, /스테이징되지 않았습니다/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
