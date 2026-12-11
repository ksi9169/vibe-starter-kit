#!/usr/bin/env node
// 새 프로젝트 이름·표시명·설정 파일 일괄 초기화 스크립트
// 사용법: npm run init -- <영문-프로젝트명> "<표시 이름>" ["<한 줄 설명>"]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const args = process.argv.slice(2).filter(Boolean);
if (args.length < 2 || args.includes('--help') || args.includes('-h')) {
  console.log('사용법: npm run init -- <영문-프로젝트명> "<표시 이름>" ["<한 줄 설명>"]');
  console.log('예시  : npm run init -- daily-note "데일리 노트" "가볍게 기록하는 일일 메모 앱"');
  process.exit(args.length === 0 ? 0 : 1);
}

const slug = args[0].trim().toLowerCase();
const displayName = args[1].trim();
const description = (args[2] || `${displayName} 웹앱`).trim();

if (!/^[a-z0-9][a-z0-9-]{1,48}$/.test(slug)) {
  console.error(`[init] 영문 프로젝트명은 소문자·숫자·하이픈(2~49자)만 허용합니다: ${slug}`);
  process.exit(1);
}

const today = new Date().toISOString().slice(0, 10);

function updateFile(rel, transform) {
  const full = path.join(rootDir, rel);
  if (!fs.existsSync(full)) return;
  const cur = fs.readFileSync(full, 'utf8');
  const next = transform(cur);
  if (next !== cur) {
    fs.writeFileSync(full, next);
    console.log(`[init] 업데이트: ${rel}`);
  }
}

updateFile('package.json', s =>
  s
    .replace(/"name"\s*:\s*"[^"]+"/, `"name": "${slug}"`)
    .replace(/"description"\s*:\s*"[^"]+"/, `"description": "${description.replace(/"/g, '\\"')}"`)
);

updateFile('wrangler.jsonc', s =>
  s.replace(/"name"\s*:\s*"[^"]+"/, `"name": "${slug}"`)
);

updateFile('manifest.json', s =>
  s
    .replace(/"name"\s*:\s*"[^"]+"/, `"name": "${displayName.replace(/"/g, '\\"')}"`)
    .replace(/"short_name"\s*:\s*"[^"]+"/, `"short_name": "${displayName.replace(/"/g, '\\"')}"`)
);

updateFile('index.html', s =>
  s
    .replace(/<title>[^<]*<\/title>/, `<title>${displayName}</title>`)
    .replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${description.replace(/"/g, '&quot;')}"`)
    .replace(/<meta property="og:title" content="[^"]*"/, `<meta property="og:title" content="${displayName.replace(/"/g, '&quot;')}"`)
    .replace(/<meta property="og:description" content="[^"]*"/, `<meta property="og:description" content="${description.replace(/"/g, '&quot;')}"`)
    .replace(/<meta name="twitter:title" content="[^"]*"/, `<meta name="twitter:title" content="${displayName.replace(/"/g, '&quot;')}"`)
    .replace(/<meta name="twitter:description" content="[^"]*"/, `<meta name="twitter:description" content="${description.replace(/"/g, '&quot;')}"`)
);

updateFile('src/app/000-header.js', s =>
  s.replace(/const APP_NAME = '[^']*';/, `const APP_NAME = '${displayName.replace(/'/g, "\\'")}';`)
);

updateFile('GEMINI.md', s =>
  s
    .replace(/<표시 이름>/g, displayName)
    .replace(/<project>/g, slug)
    .replace(/YYYY-MM-DD/g, today)
    .replace(/— 한 줄 설명/, `— ${description}`)
);

updateFile('docs/CHANGELOG.md', s =>
  s.replace(/YYYY-MM-DD/g, today)
);

updateFile('sw.js', s =>
  s.replace(/const\s+CACHE_NAME\s*=\s*(['"`])[A-Za-z0-9_.-]+-v(\d+)\1/, `const CACHE_NAME = $1${slug}-v$2$1`)
);

console.log(`[init] 완료: ${displayName} (${slug})`);
console.log('다음 단계: npm.cmd run build && npm.cmd test');
