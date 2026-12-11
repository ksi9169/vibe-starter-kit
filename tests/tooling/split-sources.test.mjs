// 결정론적 분할기(split-sources) 및 확장 doctor·bump·sandbox 회귀 테스트
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { executeSplitPlan, checkBundleAgainstHead, isCleanJsFragment, computeCssLineDepths } from '../../scripts/split-sources.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const kitRoot = path.resolve(__dirname, '../..');

function makeTempDir(prefix = 'vibe-split-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function runNode(cwd, scriptArgs) {
  return spawnSync(process.execPath, scriptArgs, { cwd, encoding: 'utf8' });
}

test('split-sources: 최상위·IIFE·클래스 본문 3가지 경계 통과 및 BOM/CRLF 바이트 동일', () => {
  const cases = [
    {
      name: 'top-level',
      src: '\uFEFF// head\r\nconst A = 1;\r\n// === SEC 2 ===\r\nfunction foo() { return A; }\r\n// === SEC 3 ===\r\nfoo();\r\n'
    },
    {
      name: 'iife',
      src: '(function () {\r\n  const A = 1;\r\n  // === SEC 2 ===\r\n  function foo() { return A; }\r\n  // === SEC 3 ===\r\n  foo();\r\n})();\r\n'
    },
    {
      name: 'class-body',
      src: 'class App {\r\n  constructor() { this.x = 1; }\r\n  // === SEC 2 ===\r\n  run() { return this.x; }\r\n  // === SEC 3 ===\r\n  stop() { return 0; }\r\n}\r\n'
    }
  ];

  for (const c of cases) {
    const tmp = makeTempDir();
    try {
      fs.writeFileSync(path.join(tmp, 'app.js'), c.src);
      const res = executeSplitPlan({
        source: 'app.js',
        outDir: 'src/app',
        parts: [
          { file: '000-head.js' },
          { file: '010-mid.js', marker: c.name === 'top-level' ? '// === SEC 2 ===' : '  // === SEC 2 ===' },
          { file: '990-tail.js', marker: c.name === 'top-level' ? '// === SEC 3 ===' : '  // === SEC 3 ===' }
        ]
      }, { cwd: tmp });
      assert.equal(res.parts, 3, c.name);
      const joined = ['000-head.js', '010-mid.js', '990-tail.js']
        .map(f => fs.readFileSync(path.join(tmp, 'src/app', f), 'utf8'))
        .join('');
      const expected = c.src.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
      assert.equal(joined, expected, `${c.name} 바이트 동일해야 함`);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
});

test('split-sources: 템플릿 문자열 내부 가짜 마커·마커 중복·역순·CSS depth>0 거부', () => {
  const tmp = makeTempDir();
  try {
    // 템플릿 문자열 내부에 가짜 마커
    const badTpl = [
      '(function () {',
      '  const tpl = `',
      '// === FAKE ===',
      '  hello`;',
      '  // === REAL ===',
      '  function ok() { return tpl; }',
      '})();',
      ''
    ].join('\n');
    fs.writeFileSync(path.join(tmp, 'app.js'), badTpl);
    assert.throws(() => executeSplitPlan({
      source: 'app.js',
      outDir: 'src/app',
      parts: [
        { file: '000-head.js' },
        { file: '010-mid.js', marker: '// === FAKE ===' },
        { file: '990-tail.js', marker: '  // === REAL ===' }
      ]
    }, { cwd: tmp }), /경계 컴파일 실패/);

    // CSS 중괄호 내부 자르기 거부
    const css = 'body {\n  /* === INSIDE === */\n  color: red;\n}\n/* === OUTSIDE === */\n.a { color: blue; }\n';
    fs.writeFileSync(path.join(tmp, 'styles.css'), css);
    const depths = computeCssLineDepths(css);
    assert.equal(depths[1], 1);
    assert.equal(depths[4], 0);
    assert.throws(() => executeSplitPlan({
      source: 'styles.css',
      outDir: 'src/styles',
      parts: [
        { file: '000-base.css' },
        { file: '010-bad.css', marker: '  /* === INSIDE === */' }
      ]
    }, { cwd: tmp }), /중괄호 깊이가 1/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('split-sources: --check-bundle이 배너 1줄 제외 후 git HEAD와 바이트 동일 검증', () => {
  const tmp = makeTempDir();
  try {
    fs.cpSync(path.join(kitRoot, 'scripts'), path.join(tmp, 'scripts'), { recursive: true });
    const orig = '(function () {\n  const x = 1;\n  // === PART 2 ===\n  function getX() { return x; }\n})();\n';
    fs.writeFileSync(path.join(tmp, 'app.js'), orig);
    execFileSync('git', ['init', '-q'], { cwd: tmp });
    execFileSync('git', ['config', 'user.email', 't@t'], { cwd: tmp });
    execFileSync('git', ['config', 'user.name', 't'], { cwd: tmp });
    execFileSync('git', ['add', 'app.js'], { cwd: tmp });
    execFileSync('git', ['commit', '-qm', 'orig'], { cwd: tmp });

    executeSplitPlan({
      source: 'app.js',
      outDir: 'src/app',
      parts: [
        { file: '000-head.js' },
        { file: '990-tail.js', marker: '  // === PART 2 ===' }
      ]
    }, { cwd: tmp });
    execFileSync(process.execPath, ['scripts/build-bundles.mjs'], { cwd: tmp });
    const res = checkBundleAgainstHead('app.js', { cwd: tmp });
    assert.equal(res.identical, true);
    assert.equal(isCleanJsFragment('function a() { return 1; }'), true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('doctor & bump-version: 정수 버전(36→37), ?v= 미적용 WARN, assetsignore 누락 FAIL 검증', () => {
  const tmp = makeTempDir();
  try {
    fs.cpSync(path.join(kitRoot, 'scripts'), path.join(tmp, 'scripts'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'package.json'), '{"name":"t","version":"1.0.0"}');
    fs.writeFileSync(path.join(tmp, 'app.js'), 'function hello() { return 1; }\n');
    fs.writeFileSync(path.join(tmp, 'styles.css'), 'body { margin: 0; }\n');
    fs.writeFileSync(path.join(tmp, 'index.html'), '<link rel="stylesheet" href="styles.css?v=34"><script src="app.js?v=36"></script><button onclick="hello()">hi</button>');
    fs.writeFileSync(path.join(tmp, 'wrangler.jsonc'), '{"name":"t","assets":{"directory":"."}}');

    // 1) assetsignore 누락 + 버전 불일치 → FAIL
    const d1 = runNode(tmp, ['scripts/doctor.mjs']);
    assert.notEqual(d1.status, 0);
    assert.match(d1.stderr, /FAIL \(version\)/);
    assert.match(d1.stderr, /FAIL \(assetsignore\)/);

    // 2) 정수 버전 --patch → 37 통일 (크래시 없음)
    const b1 = runNode(tmp, ['scripts/bump-version.mjs', '--patch']);
    assert.equal(b1.status, 0, b1.stderr);
    assert.match(b1.stdout, /36 → 37/);

    // 3) .assetsignore 보강 후 doctor 통과
    fs.writeFileSync(path.join(tmp, '.assetsignore'), 'src\nscripts\ntests\ndocs\npackage.json\n.githooks\n*.md\n');
    const d2 = runNode(tmp, ['scripts/doctor.mjs']);
    assert.equal(d2.status, 0, d2.stderr);
    assert.match(d2.stdout, /OK\s+\(version\) — v37/);
    assert.match(d2.stdout, /OK\s+\(assetsignore\)/);

    // 4) ?v= 미적용 HTML은 FAIL 대신 WARN 통과 + --init으로 부여
    fs.writeFileSync(path.join(tmp, 'index.html'), '<link rel="stylesheet" href="styles.css"><script src="app.js"></script>');
    const d3 = runNode(tmp, ['scripts/doctor.mjs']);
    assert.equal(d3.status, 0, d3.stderr);
    assert.match(d3.stderr, /WARN \(version\)/);

    const initRes = runNode(tmp, ['scripts/bump-version.mjs', '--init']);
    assert.equal(initRes.status, 0, initRes.stderr);
    assert.match(fs.readFileSync(path.join(tmp, 'index.html'), 'utf8'), /app\.js\?v=1\.0\.0/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('app-sandbox: 비-IIFE 전역 함수/클래스 + preload 선행 스크립트 로드 지원', () => {
  const tmp = makeTempDir();
  try {
    fs.cpSync(path.join(kitRoot, 'tests/helpers'), path.join(tmp, 'tests/helpers'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'data.js'), 'const BASE_VAL = 40;\n');
    fs.writeFileSync(path.join(tmp, 'app.js'), 'class Calc { add(n) { return BASE_VAL + n; } }\nfunction greet() { return "hi"; }\n');
    const r = runNode(tmp, [
      '--input-type=module',
      '-e',
      'import { loadAppHooks } from "./tests/helpers/app-sandbox.mjs"; const { hooks } = loadAppHooks(["Calc", "greet"], { preload: ["data.js"] }); console.log(new hooks.Calc().add(2), hooks.greet());'
    ]);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout.trim(), '42 hi');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
