// 작성일: 2026-12-08 03:00 (KST)
// 공고 2.1절: 역할은 첫 로그인 뒤 화면에서 고르고, 한 번 정하면 바꿀 수 없다.
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function RoleForm({ defaultName }: { defaultName: string }) {
  const [displayName, setDisplayName] = useState(defaultName);
  const [role, setRole] = useState<'setter' | 'player'>('player');
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setResult('');
    const res = await fetch('/api/role', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ display_name: displayName, role }),
    });
    const data = await res.json().catch(() => ({ result: '막힘: 응답을 읽지 못했습니다' }));
    setBusy(false);

    if (res.ok) {
      router.replace('/');
      router.refresh();
      return;
    }
    setResult(String(data.result ?? '막힘'));
  }

  return (
    <div className="card">
      <form onSubmit={onSubmit}>
        <label htmlFor="display-name">표시 이름</label>
        <input
          id="display-name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          maxLength={40}
        />
        <p className="muted" style={{ margin: '4px 0 0' }}>순위표에 이 이름이 보입니다.</p>

        <label>역할</label>
        <div style={{ display: 'flex', gap: 16 }}>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', color: 'inherit' }}>
            <input
              type="radio"
              name="role"
              value="setter"
              checked={role === 'setter'}
              onChange={() => setRole('setter')}
              style={{ width: 'auto' }}
            />
            출제자 — 대회를 열고 문항을 등록합니다
          </label>
        </div>
        <div style={{ display: 'flex', gap: 16 }}>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', color: 'inherit' }}>
            <input
              type="radio"
              name="role"
              value="player"
              checked={role === 'player'}
              onChange={() => setRole('player')}
              style={{ width: 'auto' }}
            />
            응시자 — 대회에 응시합니다
          </label>
        </div>

        <p className="danger" style={{ fontSize: '0.875rem' }}>
          한 번 정한 역할은 바꿀 수 없습니다.
        </p>

        <button type="submit" disabled={busy}>이 역할로 시작</button>
      </form>

      {result && <p data-testid="result" className="danger">{result}</p>}
    </div>
  );
}
