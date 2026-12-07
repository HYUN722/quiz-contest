// 작성일: 2026-12-08 03:40 (KST)
// 응시 화면. 공고 2.6.6항 + 2026-12-04 보완
//   · 문항 전체를 한 화면에 보여 준다 (「다음」 단추로 나누지 않는다)
//   · 선택지는 그 문항의 attempt-question 요소 안에 둔다
//   · 제한 시간이 지나도 화면을 잠그지 않는다 (지각 제출을 받아야 한다)
'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

export type ShownQuestion = {
  id: string;
  body: string;
  /** 화면에 보여 줄 순서대로 늘어놓은 선택지 글 4개 */
  shownChoices: string[];
};

type Props = {
  attemptId: string;
  questions: ShownQuestion[];
  startedAtMs: number;
  limitSec: number;
  initialLeaveCount: number;
  alreadySubmitted: boolean;
  initialResult: string;
};

export default function AttemptForm({
  attemptId,
  questions,
  startedAtMs,
  limitSec,
  initialLeaveCount,
  alreadySubmitted,
  initialResult,
}: Props) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState(initialResult);
  const [busy, setBusy] = useState(false);
  const [leaveCount, setLeaveCount] = useState(initialLeaveCount);
  const [left, setLeft] = useState(() => Math.max(0, limitSec - Math.floor((Date.now() - startedAtMs) / 1000)));
  const submittedRef = useRef(alreadySubmitted);

  // 남은 시간 표시. 0 이 되어도 화면을 잠그지 않는다.
  useEffect(() => {
    const t = setInterval(() => {
      setLeft(Math.max(0, limitSec - Math.floor((Date.now() - startedAtMs) / 1000)));
    }, 1000);
    return () => clearInterval(t);
  }, [startedAtMs, limitSec]);

  // 응시 화면을 벗어난 횟수를 기록한다. 막지 않고 세기만 한다. (공고 2.2절 8번)
  useEffect(() => {
    if (submittedRef.current) return;
    function onHidden() {
      if (document.hidden && !submittedRef.current) {
        fetch(`/api/attempts/${attemptId}/leave`, { method: 'POST' })
          .then((r) => r.json())
          .then((d) => {
            if (typeof d?.leave_count === 'number') setLeaveCount(d.leave_count);
          })
          .catch(() => {});
      }
    }
    document.addEventListener('visibilitychange', onHidden);
    return () => document.removeEventListener('visibilitychange', onHidden);
  }, [attemptId]);

  async function submit() {
    setBusy(true);
    const res = await fetch(`/api/attempts/${attemptId}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers }),
    });
    const data = await res.json().catch(() => ({ result: '막힘: 응답을 읽지 못했습니다' }));
    setBusy(false);
    setResult(String(data.result ?? ''));
    if (res.ok) {
      submittedRef.current = true;
      router.refresh();
    }
  }

  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');

  return (
    <>
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
        <span>남은 시간 <strong>{mm}:{ss}</strong></span>
        <span className="muted">
          응시 화면을 {leaveCount}번 벗어났습니다. 이 횟수는 출제자에게 보입니다.
        </span>
      </div>

      {questions.map((q, qi) => (
        <div className="card" data-testid="attempt-question" key={q.id}>
          <p style={{ margin: '0 0 10px', fontWeight: 600 }}>
            {qi + 1}. {q.body}
          </p>
          {q.shownChoices.map((text, i) => {
            const pos = i + 1;
            const checked = answers[q.id] === pos;
            return (
              <label
                key={pos}
                style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'inherit', margin: '4px 0' }}
              >
                <input
                  data-testid="answer-choice"
                  type="radio"
                  name={`q-${q.id}`}
                  value={pos}
                  checked={checked}
                  onChange={() => setAnswers((a) => ({ ...a, [q.id]: pos }))}
                  style={{ width: 'auto' }}
                />
                {text}
              </label>
            );
          })}
        </div>
      ))}

      <button data-testid="submit-answers" type="button" onClick={submit} disabled={busy}>
        답안 제출
      </button>

      {result && (
        <p data-testid="result" className={result.startsWith('막힘') ? 'danger' : ''}>
          {result}
        </p>
      )}
    </>
  );
}
