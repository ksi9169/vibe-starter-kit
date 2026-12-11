import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('번들 파일이 생성되어 있고 자동 생성 배너를 포함한다', () => {
  const appJs = fs.readFileSync(path.join(rootDir, 'app.js'), 'utf8');
  const stylesCss = fs.readFileSync(path.join(rootDir, 'styles.css'), 'utf8');
  assert.match(appJs, /^\/\* AUTO-GENERATED/);
  assert.match(stylesCss, /^\/\* AUTO-GENERATED/);
});
