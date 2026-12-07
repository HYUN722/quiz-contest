// 작성일: 2026-12-08 03:25 (KST)
// 수정일: 2026-12-08 03:50 (KST) — 응시자용 응시 시작 칸 추가
// 대회 화면. 공고 2.6.1항
import { notFound } from 'next/navigation';
import LogoutButton from '@/components/LogoutButton';
import SetterPanel, { type Draft } from '@/components/SetterPanel';
import AttemptStarter from '@/components/AttemptStarter';
import { getMe } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { formatKst, revealAt } from '@/lib/time';

export const dynamic = 'force-dynamic';

export default async function ContestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, profile } = await getMe();

  const admin = createAdminClient();

  const { data: contest, error: contestError } = await admin
    .from('qz_contests')
    .select('id, setter_id, title, starts_at, ends_at, source_text')
    .eq('id', id)
    .maybeSingle();

  if (contestError) {
    console.error('[qz] 대회 조회 실패:', contestError.message, contestError.details ?? '');
  }
  if (!contest) notFound();

  const isOwner = !!user && user.id === contest.setter_id;
  const now = Date.now();
  const started = now >= new Date(contest.starts_at).getTime();
  const ended = now > new Date(contest.ends_at).getTime();

  // 출제자 본인에게만 문항을 내려보낸다. 정답도 여기서만 나간다.
  let drafts: Draft[] = [];
  let approvedList: Draft[] = [];
  let approvedCount = 0;

  if (isOwner) {
    const { data: qs, error: qError } = await admin
      .from('qz_questions')
      .select('id, body, choices, correct_choice, approved, criterion, evidence, evidence_source, origin')
      .eq('contest_id', id)
      .order('created_at', { ascending: true });
    if (qError) console.error('[qz] 문항 조회 실패:', qError.message, qError.details ?? '');
    const rows = (qs ?? []) as (Draft & { approved: boolean })[];
    drafts = rows.filter((q) => !q.approved);
    approvedList = rows.filter((q) => q.approved);
    approvedCount = approvedList.length;
  } else {
    const { count } = await admin
      .from('qz_questions')
      .select('id', { count: 'exact', head: true })
      .eq('contest_id', id)
      .eq('approved', true);
    approvedCount = count ?? 0;
  }

  // 응시자라면 자기 응시가 있는지 본다
  let hasAttempt = false;
  let attemptSubmitted = false;
  if (user && profile?.role === 'player') {
    const { data: attempt } = await admin
      .from('qz_attempts')
      .select('id, submitted_at')
      .eq('contest_id', id)
      .eq('player_id', user.id)
      .maybeSingle();
    hasAttempt = !!attempt;
    attemptSubmitted = !!attempt?.submitted_at;
  }

  return (
    <>
      <p className="muted"><a href="/">← 대회 목록</a></p>

      <div style={{ display: 'flex', alignItems: 'start', justifyContent: 'space-between', gap: 12 }}>
        <h1 style={{ marginBottom: 0 }}>{contest.title}</h1>
        {user && <LogoutButton />}
      </div>

      <div className="card">
        <table>
          <tbody>
            <tr><th>시작 시각</th><td>{formatKst(contest.starts_at)}</td></tr>
            <tr><th>종료 시각</th><td>{formatKst(contest.ends_at)}</td></tr>
            <tr><th>정답 공개</th><td>{formatKst(revealAt(contest.ends_at))}</td></tr>
            <tr><th>상태</th><td>{!started ? '시작 전' : ended ? '끝남' : '진행 중'}</td></tr>
            <tr><th>승인한 문항</th><td>{approvedCount}개</td></tr>
          </tbody>
        </table>
      </div>

      <p>
        <a data-testid="leaderboard-link" href={`/contests/${id}/board`}>순위표</a>
        {profile?.role === 'player' && (
          <>
            {' · '}
            <a data-testid="my-answers-link" href={`/contests/${id}/mine`}>내 답안</a>
          </>
        )}
        {isOwner && (
          <>
            {' · '}
            <a href={`/contests/${id}/attempts`}>응시 목록</a>
          </>
        )}
      </p>

      {isOwner && (
        <>
          {started && (
            <p className="danger">
              대회가 시작되어 문항·정답·시각을 고칠 수 없습니다. (공고 2.2절 3번)
            </p>
          )}
          <SetterPanel
            contestId={id}
            initialSource={contest.source_text ?? ''}
            drafts={drafts}
            approved={approvedList}
            locked={started}
          />
        </>
      )}

      {!isOwner && profile?.role === 'player' && (
        <AttemptStarter contestId={id} hasAttempt={hasAttempt} submitted={attemptSubmitted} />
      )}

      {!user && (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>
            로그인하지 않은 상태입니다. 대회 목록, 대회 화면, 순위표만 볼 수 있습니다.
          </p>
        </div>
      )}
    </>
  );
}
