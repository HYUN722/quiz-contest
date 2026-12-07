// 작성일: 2026-12-08 03:40 (KST)
// 응시 화면
import { redirect, notFound } from 'next/navigation';
import AttemptForm, { type ShownQuestion } from '@/components/AttemptForm';
import { getMe } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { ATTEMPT_LIMIT_SEC } from '@/lib/time';

export const dynamic = 'force-dynamic';

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, profile } = await getMe();
  if (!user) redirect('/login');
  if (!profile) redirect('/role');

  const admin = createAdminClient();

  const { data: contest } = await admin
    .from('qz_contests')
    .select('id, title')
    .eq('id', id)
    .maybeSingle();
  if (!contest) notFound();

  const { data: attempt } = await admin
    .from('qz_attempts')
    .select('id, started_at, submitted_at, late, leave_count, question_order, choice_order')
    .eq('contest_id', id)
    .eq('player_id', user.id)
    .maybeSingle();

  // 응시를 시작하지 않았으면 대회 화면으로 돌려보낸다
  if (!attempt) redirect(`/contests/${id}`);

  const order = (attempt.question_order ?? []) as string[];
  const perms = (attempt.choice_order ?? {}) as Record<string, number[]>;

  const { data: rows } = await admin
    .from('qz_questions')
    .select('id, body, choices')
    .in('id', order.length > 0 ? order : ['00000000-0000-0000-0000-000000000000']);

  const byId = new Map((rows ?? []).map((r) => [r.id as string, r]));

  // 저장된 순서대로 늘어놓는다. 새로 고쳐도 순서가 바뀌지 않는다. (공고 2.2절 4번)
  const questions: ShownQuestion[] = order.flatMap((qid) => {
    const row = byId.get(qid);
    if (!row) return [];
    const choices = (row.choices ?? []) as string[];
    const perm = perms[qid] ?? [1, 2, 3, 4];
    return [{
      id: qid,
      body: row.body as string,
      shownChoices: perm.map((original) => choices[original - 1] ?? ''),
    }];
  });

  const submitted = !!attempt.submitted_at;
  const initialResult = submitted ? (attempt.late ? '지각' : '제출') : '';

  return (
    <>
      <p className="muted"><a href={`/contests/${id}`}>← 대회 화면</a></p>
      <h1>{contest.title}</h1>

      <AttemptForm
        attemptId={attempt.id}
        questions={questions}
        startedAtMs={new Date(attempt.started_at).getTime()}
        limitSec={ATTEMPT_LIMIT_SEC}
        initialLeaveCount={attempt.leave_count ?? 0}
        alreadySubmitted={submitted}
        initialResult={initialResult}
      />

      <p className="muted">
        <a data-testid="my-answers-link" href={`/contests/${id}/mine`}>내 답안</a>
      </p>
    </>
  );
}
