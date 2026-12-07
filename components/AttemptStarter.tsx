// 작성일: 2026-12-08 03:40 (KST)
// 공고 2.6.6항: start-attempt 는 새 응시를 시작하는 단추에만 붙인다.
//              이어 푸는 단추에는 붙이지 않는다.
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Props = {
  contestId: string;
  hasAttempt: boolean;
  submitted: boolean;
};

export default function AttemptStarter({ contestId, hasAttempt, submitted }: Props) {
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function start() {
    setBusy(true);
    setResult('');
    const res = await fetch(`/api/contests/${contestId}/attempt`, { method: 'POST' });
    const data = await res.json().catch(() => ({ result: '막힘: 응답을 읽지 못했습니다' }));
    setBusy(false);
    setResult(String(data.result ?? ''));
    if (res.ok) router.push(`/contests/${contestId}/attempt`);
  }

  return (
    <div className="card">
      {hasAttempt ? (
        <>
          <p style={{ marginTop: 0 }}>
            {submitted ? '이미 답안을 냈습니다.' : '응시를 시작한 적이 있습니다. 이어서 푸세요.'}
          </p>
          {/* 이어 풀기 링크에는 start-attempt 를 붙이지 않는다 */}
          <a href={`/contests/${contestId}/attempt`}>응시 화면으로</a>
        </>
      ) : (
        <button data-testid="start-attempt" type="button" onClick={start} disabled={busy}>
          응시 시작
        </button>
      )}

      {result && (
        <p data-testid="result" className={result.startsWith('막힘') ? 'danger' : ''}>
          {result}
        </p>
      )}
    </div>
  );
}
