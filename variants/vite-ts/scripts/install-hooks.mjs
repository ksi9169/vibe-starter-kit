#!/usr/bin/env node
// Git pre-commit 훅 활성화 및 실행 권한(+x) 보정
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const hookPath = path.join(rootDir, '.githooks', 'pre-commit');

try {
  execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { cwd: rootDir, stdio: 'inherit' });
} catch {
  console.error('[hooks:install] git config 실패');
  process.exit(1);
}

if (fs.existsSync(hookPath)) {
  try { fs.chmodSync(hookPath, 0o755); } catch {}
  try {
    const tracked = execFileSync('git', ['ls-files', '.githooks/pre-commit'], {
      cwd: rootDir,
      encoding: 'utf8'
    }).trim();
    if (tracked) {
      execFileSync('git', ['update-index', '--chmod=+x', '.githooks/pre-commit'], {
        cwd: rootDir,
        stdio: 'pipe'
      });
    }
  } catch {}
}

console.log('[hooks:install] .githooks/pre-commit 활성화 및 실행 권한 설정 완료');
