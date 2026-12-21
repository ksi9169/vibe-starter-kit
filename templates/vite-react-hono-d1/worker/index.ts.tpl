// Hono 기반 Cloudflare Worker API 엔트리포인트
import { Hono } from 'hono';
import type { Env, ItemRow } from './types';

const app = new Hono<{ Bindings: Env }>();

function handleDbError(err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  if (/no such table/i.test(message)) {
    return '로컬 D1 마이그레이션이 적용되지 않았습니다. npm run db:migrate:local 을 먼저 실행해 주세요.';
  }
  return '데이터 처리 중 오류가 발생했습니다.';
}

app.get('/api/health', (c) => {
  return c.json({
    ok: true,
    app: '__SLUG__',
    time: new Date().toISOString(),
  });
});

app.get('/api/items', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(
      'SELECT id, title, done, created_at FROM items ORDER BY created_at DESC LIMIT 100'
    ).all<ItemRow>();
    return c.json({ items: results ?? [] });
  } catch (err) {
    return c.json({ error: handleDbError(err) }, 500);
  }
});

app.post('/api/items', async (c) => {
  try {
    const body = await c.req.json<{ title?: string }>().catch((): { title?: string } => ({}));
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) {
      return c.json({ error: '내용을 입력해 주세요.' }, 400);
    }
    if (title.length > 200) {
      return c.json({ error: '200자 이하로 입력해 주세요.' }, 400);
    }
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    await c.env.DB.prepare(
      'INSERT INTO items (id, title, done, created_at) VALUES (?, ?, 0, ?)'
    )
      .bind(id, title, createdAt)
      .run();
    return c.json({ item: { id, title, done: 0, created_at: createdAt } }, 201);
  } catch (err) {
    return c.json({ error: handleDbError(err) }, 500);
  }
});

app.patch('/api/items/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const existing = await c.env.DB.prepare(
      'SELECT id, title, done, created_at FROM items WHERE id = ?'
    )
      .bind(id)
      .first<ItemRow>();
    if (!existing) {
      return c.json({ error: '항목을 찾을 수 없습니다.' }, 404);
    }
    const nextDone = existing.done ? 0 : 1;
    await c.env.DB.prepare('UPDATE items SET done = ? WHERE id = ?')
      .bind(nextDone, id)
      .run();
    return c.json({ item: { ...existing, done: nextDone } });
  } catch (err) {
    return c.json({ error: handleDbError(err) }, 500);
  }
});

app.delete('/api/items/:id', async (c) => {
  try {
    const id = c.req.param('id');
    await c.env.DB.prepare('DELETE FROM items WHERE id = ?').bind(id).run();
    return c.json({ ok: true });
  } catch (err) {
    return c.json({ error: handleDbError(err) }, 500);
  }
});

export default app;
