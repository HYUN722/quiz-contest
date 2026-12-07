// 작성일: 2026-12-08 03:45 (KST)
// 내 답안. 공고 2.3절 2번·3번, 2.6.7항
//
// ⚠️ 정답 공개 시각 전에는 my-answer-row 안에
//    「정답」·「오답」·「맞음」·「틀림」 같은 낱말이나 ✓ 표시를 두지 않는다.
import { redirect, notFound } from 'next/navigation';
import { getMe } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { formatKst, revealAt, elapsedSec } from '@/lib/time';

export const dynamic = 'force-dynamic';

export default async function MinePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, profile } = await getMe();
  if (!user) redirect('/login');
  if (!profile) redirect('/role');

  const admin = createAdminClient();

  const { data: contest } = await admin
    .from('qz_contests')
    .select('id, title, ends_at')
    .eq('id', id)
    .maybeSingle();
  if (!contest) notFound();

  const { data: attempt } = await admin
    .from('qz_attempts')
    .select('id, started_at, submitted_at, score, late, question_order, choice_order')
    .eq('contest_id', id)
    .eq('player_id', user.id)
    .maybeSingle();

  const reveal = revealAt(contest.ends_at);
  const revealed = Date.now() >= reveal.getTime();

  if (!attempt) {
    return (
      <>
        <p className="muted"><a href={`/contests/${id}`}>← 대회 화면</a></p>
        <h1>내 답안</h1>
        <p className="muted">아직 이 대회에 응시하지 않았습니다.</p>
      </>
    );
  }

  const order = (attempt.question_order ?? []) as string[];

  const { data: qs } = await admin
    .from('qz_questions')
    .select('id, body, choices, correct_choice')
    .in('id', order.length > 0 ? order : ['00000000-0000-0000-0000-000000000000']);
  const byId = new Map((qs ?? []).map((q) => [q.id as string, q]));

  const { data: responses } = await admin
    .from('qz_responses')
    .select('question_id, choice')
    .eq('attempt_id', attempt.id);
  const myChoice = new Map((responses ?? []).map((r) => [r.question_id as string, r.choice as number]));

  const submitted = !!attempt.submitted_at;
  const elapsed = submitted ? elapsedSec(attempt.started_at, attempt.submitted_at!) : null;

  return (
    <>
      <p className="muted"><a href={`/contests/${id}`}>← 대회 화면</a></p>
      <h1>내 답안 — {contest.title}</h1>

      <div data-testid="my-answers">
        <div className="card">
          <table>
            <tbody>
              <tr>
                <th>내 점수</th>
                <td><span data-testid="my-score">{submitted ? (attempt.score ?? 0) : '-'}</span></td>
              </tr>
              <tr><th>제출</th><td>{submitted ? (attempt.late ? '지각 제출' : '제한 시간 안에 제출') : '아직 내지 않음'}</td></tr>
              {submitted && <tr><th>걸린 시간</th><td>{elapsed}초</td></tr>}
              <tr><th>정답 공개</th><td>{formatKst(reveal)}</td></tr>
            </tbody>
          </table>
        </div>

        {!revealed && (
          <p className="muted">
            정답 공개 시각이 지나면 문항마다 정답을 함께 볼 수 있습니다.
          </p>
        )}

        {order.map((qid, i) => {
          const q = byId.get(qid);
          if (!q) return null;
          const choices = (q.choices ?? []) as string[];
          const mine = myChoice.get(qid);
          return (
            <div className="card" data-testid="my-answer-row" key={qid}>
              <p style={{ margin: '0 0 8px', fontWeight: 600 }}>{i + 1}. {q.body}</p>
              <p style={{ margin: 0 }}>
                내가 고른 것: <span data-testid="my-choice">{mine ? choices[mine - 1] : '고르지 않음'}</span>
              </p>
              {revealed && (
                <p style={{ margin: '4px 0 0' }}>
                  정답: <span data-testid="correct-choice">{choices[(q.correct_choice as number) - 1]}</span>
                </p>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
