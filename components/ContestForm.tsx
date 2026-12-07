// 작성일: 2026-12-08 03:10 (KST)
// 공고 2.6.3항 대회 개최 표지
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function ContestForm() {
  const [title, setTitle] = useState('');
  const [starts, setStarts] = useState('');
  const [ends, setEnds] = useState('');
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setResult('');

    const res = await fetch('/api/contests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, starts_at: starts, ends_at: ends }),
    });
    const data = await res.json().catch(() => ({ result: '막힘: 응답을 읽지 못했습니다' }));
    setBusy(false);
    setResult(String(data.result ?? ''));

    if (res.ok) {
      setTitle('');
      setStarts('');
      setEnds('');
      router.refresh();
    }
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>대회 개최</h2>
      <form onSubmit={onSubmit}>
        <label htmlFor="contest-title">대회 이름</label>
        <input
          id="contest-title"
          data-testid="contest-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={100}
        />

        <label htmlFor="contest-starts">시작 시각 (한국 시각)</label>
        <input
          id="contest-starts"
          data-testid="contest-starts"
          type="datetime-local"
          value={starts}
          onChange={(e) => setStarts(e.target.value)}
        />

        <label htmlFor="contest-ends">종료 시각 (한국 시각)</label>
        <input
          id="contest-ends"
          data-testid="contest-ends"
          type="datetime-local"
          value={ends}
          onChange={(e) => setEnds(e.target.value)}
        />

        <p className="muted" style={{ margin: '6px 0 12px' }}>
          대회 길이는 6분 이상 24시간 이하여야 합니다.
        </p>

        <button data-testid="contest-save" type="submit" disabled={busy}>
          저장
        </button>
      </form>

      {result && (
        <p data-testid="result" className={result.startsWith('막힘') ? 'danger' : ''}>
          {result}
        </p>
      )}
    </div>
  );
}
