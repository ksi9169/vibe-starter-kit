// skills/new-web-app/scripts/check-repos.mjs 판정 로직 단위 테스트 (네트워크 미사용)
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyRepo,
  extractTrackedDeps,
  formatMarkdownTable,
} from '../../skills/new-web-app/scripts/check-repos.mjs';

const NOW = new Date('2026-12-21T00:00:00Z');

test('classifyRepo: 정상 활발한 MIT 저장소는 OK', () => {
  const v = classifyRepo(
    {
      full_name: 'satnaing/shadcn-admin',
      stargazers_count: 17410,
      pushed_at: '2026-12-17T00:00:00Z',
      archived: false,
      license: { spdx_id: 'MIT' },
    },
    NOW
  );
  assert.equal(v.status, 'OK');
  assert.deepEqual(v.flags, []);
});

test('classifyRepo: 404 / 누락 데이터는 NOT_FOUND', () => {
  const v = classifyRepo({ httpStatus: 404 }, NOW);
  assert.equal(v.status, 'NOT_FOUND');
  assert.deepEqual(v.flags, ['NOT_FOUND']);
});

test('classifyRepo: 보관 저장소는 ARCHIVED', () => {
  const v = classifyRepo(
    {
      full_name: 'org/old-repo',
      stargazers_count: 1000,
      pushed_at: '2026-10-01T00:00:00Z',
      archived: true,
      license: { spdx_id: 'MIT' },
    },
    NOW
  );
  assert.equal(v.status, 'ARCHIVED');
  assert.ok(v.flags.includes('ARCHIVED'));
});

test('classifyRepo: AGPL 라이선스는 COPYLEFT (보기만)', () => {
  const v = classifyRepo(
    {
      full_name: 'getfider/fider',
      stargazers_count: 4691,
      pushed_at: '2026-12-18T00:00:00Z',
      archived: false,
      license: { spdx_id: 'AGPL-3.0' },
    },
    NOW
  );
  assert.equal(v.status, 'COPYLEFT');
  assert.ok(v.flags.includes('COPYLEFT'));
  assert.match(v.note, /보기만/);
});

test('classifyRepo: 별 50 미만은 LOW_SIGNAL', () => {
  const v = classifyRepo(
    {
      full_name: 'someone/tiny-repo',
      stargazers_count: 7,
      pushed_at: '2026-12-01T00:00:00Z',
      archived: false,
      license: { spdx_id: 'MIT' },
    },
    NOW
  );
  assert.equal(v.status, 'LOW_SIGNAL');
  assert.ok(v.flags.includes('LOW_SIGNAL'));
});

test('classifyRepo: 12개월 초과 미갱신 및 라이선스 없음은 CAUTION + STALE/NO_LICENSE', () => {
  const v = classifyRepo(
    {
      full_name: 'org/stale-repo',
      stargazers_count: 500,
      pushed_at: '2025-01-01T00:00:00Z',
      archived: false,
      license: null,
    },
    NOW
  );
  assert.equal(v.status, 'CAUTION');
  assert.ok(v.flags.includes('STALE'));
  assert.ok(v.flags.includes('NO_LICENSE'));
});

test('extractTrackedDeps & formatMarkdownTable: 핵심 의존성 추출 및 마크다운 표 포맷', () => {
  const deps = extractTrackedDeps({
    dependencies: { react: '^19.3.1', hono: '^5.0.4', lodash: '^4.0.0' },
    devDependencies: { vite: '^8.4.5', tailwindcss: '^4.3.5' },
  });
  assert.deepEqual(deps, {
    react: '^19.3.1',
    vite: '^8.4.5',
    tailwindcss: '^4.3.5',
    hono: '^5.0.4',
  });

  const md = formatMarkdownTable([
    { repo: 'a/b', stars: 100, pushedAt: '2026-12-20', license: 'MIT', status: 'OK', flags: [], note: '참고 가능' },
  ]);
  assert.match(md, /\| `a\/b` \| 100 \| 2026-12-20 \| MIT \| OK \| 참고 가능 \|/);
});
