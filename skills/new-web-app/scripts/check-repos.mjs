#!/usr/bin/env node
// GitHub 참고 저장소 실존·별 수·최근 커밋·라이선스·의존성 검증기 (외부 의존성 0개)
// 사용법: node check-repos.mjs <owner/repo> [...] [--json] [--deps <package.json 경로>]
import { pathToFileURL } from 'node:url';

const STALE_DAYS = 365;
const MIN_STARS = 50;
const COPYLEFT_RE = /^(?:A?GPL|LGPL)\b/i;
const TRACKED_DEPS = [
  'react',
  'vite',
  'tailwindcss',
  'hono',
  '@cloudflare/vite-plugin',
  'wrangler',
  'react-router-dom',
  'react-router',
  '@tanstack/react-router',
];

export function classifyRepo(repoData, now = new Date()) {
  if (!repoData || repoData.httpStatus === 404 || !repoData.full_name) {
    return {
      status: 'NOT_FOUND',
      flags: ['NOT_FOUND'],
      note: '존재하지 않거나 비공개 저장소',
    };
  }

  const flags = [];
  if (repoData.archived) flags.push('ARCHIVED');

  const pushedAt = repoData.pushed_at ? new Date(repoData.pushed_at) : null;
  if (pushedAt && !Number.isNaN(pushedAt.getTime())) {
    const ageDays = (now.getTime() - pushedAt.getTime()) / (1000 * 60 * 60 * 24);
    if (ageDays > STALE_DAYS) flags.push('STALE');
  }

  const stars = Number(repoData.stargazers_count ?? 0);
  if (stars < MIN_STARS) flags.push('LOW_SIGNAL');

  const spdx = repoData.license?.spdx_id || null;
  if (!spdx || spdx === 'NOASSERTION') {
    flags.push('NO_LICENSE');
  } else if (COPYLEFT_RE.test(spdx)) {
    flags.push('COPYLEFT');
  }

  let status = 'OK';
  let note = '참고 가능';
  if (flags.includes('ARCHIVED')) {
    status = 'ARCHIVED';
    note = '보관됨 (제외 권장)';
  } else if (flags.includes('COPYLEFT')) {
    status = 'COPYLEFT';
    note = '보기만 (코드 복사 금지)';
  } else if (flags.includes('LOW_SIGNAL')) {
    status = 'LOW_SIGNAL';
    note = '별 50개 미만 (검증 부족)';
  } else if (flags.includes('STALE') || flags.includes('NO_LICENSE')) {
    status = 'CAUTION';
    const parts = [];
    if (flags.includes('STALE')) parts.push('12개월 이상 미갱신');
    if (flags.includes('NO_LICENSE')) parts.push('라이선스 미확인(보기만)');
    note = parts.join(', ');
  }

  return { status, flags, note };
}

export function extractTrackedDeps(pkgJson) {
  if (!pkgJson || typeof pkgJson !== 'object') return {};
  const merged = {
    ...(pkgJson.peerDependencies || {}),
    ...(pkgJson.devDependencies || {}),
    ...(pkgJson.dependencies || {}),
  };
  const picked = {};
  for (const key of TRACKED_DEPS) {
    if (merged[key]) picked[key] = merged[key];
  }
  return picked;
}

export function formatMarkdownTable(results) {
  const header = [
    '| 저장소 | 별 | 마지막 커밋 | 라이선스 | 판정 | 비고 |',
    '|---|---:|---|---|---|---|',
  ];
  const rows = results.map((r) => {
    const stars = r.stars === null || r.stars === undefined ? '-' : String(r.stars);
    const pushed = r.pushedAt || '-';
    const license = r.license || '없음';
    const extraFlags = r.flags.filter((f) => f !== r.status);
    const flagStr = extraFlags.length ? `${r.status} (${extraFlags.join(', ')})` : r.status;
    return `| \`${r.repo}\` | ${stars} | ${pushed} | ${license} | ${flagStr} | ${r.note} |`;
  });
  return [...header, ...rows].join('\n');
}

function buildHeaders() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'vibe-starter-kit-check-repos',
  };
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function fetchJson(url, headers) {
  const res = await fetch(url, { headers });
  const remaining = res.headers.get('x-ratelimit-remaining');
  if (res.status === 404) return { httpStatus: 404, remaining };
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`GitHub API ${res.status} (${url}): ${body.slice(0, 120)}`);
  }
  const data = await res.json();
  return { httpStatus: res.status, data, remaining };
}

function parseCliArgs(argv) {
  const repos = [];
  let asJson = false;
  let depsPath = null;
  let help = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') help = true;
    else if (a === '--json') asJson = true;
    else if (a === '--deps') {
      depsPath = argv[i + 1] || 'package.json';
      i++;
    } else if (a.startsWith('--deps=')) {
      depsPath = a.slice('--deps='.length) || 'package.json';
    } else if (!a.startsWith('--')) {
      const cleaned = a
        .replace(/^https?:\/\/github\.com\//i, '')
        .replace(/\.git$/i, '')
        .replace(/\/+$/, '');
      repos.push(cleaned);
    }
  }
  return { repos, asJson, depsPath, help };
}

async function main() {
  const { repos, asJson, depsPath, help } = parseCliArgs(process.argv.slice(2));
  if (help || repos.length === 0) {
    console.log('사용법: node check-repos.mjs <owner/repo> [...] [--json] [--deps <package.json 경로>]');
    console.log('환경변수 GITHUB_TOKEN 또는 GH_TOKEN이 있으면 시간당 5,000회 한도로 조회합니다.');
    process.exit(help ? 0 : 1);
  }

  const headers = buildHeaders();
  const now = new Date();
  const results = [];
  let lastRemaining = null;

  for (const repo of repos) {
    try {
      const resp = await fetchJson(`https://api.github.com/repos/${repo}`, headers);
      lastRemaining = resp.remaining ?? lastRemaining;
      const data = resp.httpStatus === 404 ? { httpStatus: 404 } : resp.data;
      const verdict = classifyRepo(data, now);
      const item = {
        repo: data.full_name || repo,
        stars: data.full_name ? data.stargazers_count : null,
        pushedAt: data.pushed_at ? data.pushed_at.slice(0, 10) : null,
        archived: Boolean(data.archived),
        license: data.license?.spdx_id || null,
        language: data.language || null,
        ...verdict,
      };
      if (depsPath && data.full_name) {
        try {
          const pkgResp = await fetchJson(
            `https://api.github.com/repos/${data.full_name}/contents/${depsPath}`,
            headers
          );
          if (pkgResp.data?.content) {
            const decoded = Buffer.from(pkgResp.data.content, 'base64').toString('utf8');
            item.deps = extractTrackedDeps(JSON.parse(decoded));
          }
        } catch {
          item.deps = null;
        }
      }
      results.push(item);
    } catch (err) {
      results.push({
        repo,
        stars: null,
        pushedAt: null,
        archived: false,
        license: null,
        language: null,
        status: 'ERROR',
        flags: ['ERROR'],
        note: err instanceof Error ? err.message : String(err),
      });
    }
  }

  if (asJson) {
    console.log(JSON.stringify({ checkedAt: now.toISOString(), rateRemaining: lastRemaining, results }, null, 2));
  } else {
    console.log(formatMarkdownTable(results));
    if (depsPath) {
      for (const r of results) {
        if (r.deps && Object.keys(r.deps).length > 0) {
          console.log(`\n[deps] ${r.repo}: ${JSON.stringify(r.deps)}`);
        }
      }
    }
    if (lastRemaining !== null) {
      console.error(`\n[check-repos] GitHub API 남은 한도: ${lastRemaining}`);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
