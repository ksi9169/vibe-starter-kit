// 기본 스타터 화면 (핵심 화면으로 교체하세요)
import { useEffect, useState, type FormEvent } from 'react';
import { Routes, Route } from 'react-router-dom';
import { Check, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from './lib/api';

interface Item {
  id: string;
  title: string;
  done: number;
  created_at: string;
}

function HomePage() {
  const [items, setItems] = useState<Item[]>([]);
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadItems() {
    try {
      setError('');
      const data = await apiFetch<{ items: Item[] }>('/api/items');
      setItems(data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : '목록을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadItems();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    try {
      setError('');
      const data = await apiFetch<{ item: Item }>('/api/items', {
        method: 'POST',
        body: JSON.stringify({ title: trimmed }),
      });
      setItems((prev) => [data.item, ...prev]);
      setTitle('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '저장에 실패했습니다.');
    }
  }

  async function handleToggle(id: string) {
    try {
      const data = await apiFetch<{ item: Item }>(`/api/items/${id}`, { method: 'PATCH' });
      setItems((prev) => prev.map((it) => (it.id === id ? data.item : it)));
    } catch (err) {
      setError(err instanceof Error ? err.message : '상태 변경에 실패했습니다.');
    }
  }

  async function handleDelete(id: string) {
    try {
      await apiFetch<{ ok: boolean }>(`/api/items/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((it) => it.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : '삭제에 실패했습니다.');
    }
  }

  return (
    <div className="min-h-dvh bg-slate-50 px-4 py-6">
      <div className="mx-auto max-w-lg space-y-5">
        <header className="space-y-1">
          <h1 className="text-xl font-bold text-slate-900">__NAME__</h1>
          <p className="text-sm text-slate-600">__DESC__</p>
        </header>

        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="새 항목을 입력하세요"
            className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            추가
          </button>
        </form>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white">
          {loading ? (
            <p className="p-5 text-center text-sm text-slate-500">불러오는 중...</p>
          ) : items.length === 0 ? (
            <p className="p-5 text-center text-sm text-slate-500">아직 등록된 항목이 없습니다.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => void handleToggle(item.id)}
                    aria-label="완료 상태 전환"
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                      item.done
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-transparent'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <span
                    className={`min-w-0 flex-1 break-words text-sm ${
                      item.done ? 'text-slate-400 line-through' : 'text-slate-800'
                    }`}
                  >
                    {item.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleDelete(item.id)}
                    aria-label="항목 삭제"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="*" element={<HomePage />} />
    </Routes>
  );
}
