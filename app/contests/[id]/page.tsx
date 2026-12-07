// 작성일: 2026-12-08 03:10 (KST)
// 대회 화면. 지금은 시각과 링크만 있고, 문항·응시·순위표는 다음 단계에서 넣는다.
import { notFound } from 'next/navigation';
import LogoutButton from '@/components/LogoutButton';
import { getMe } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { formatKst, revealAt } from '@/lib/time';

export const dynamic = 'force-dynamic';

export default async function ContestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, profile } = await getMe();

  const admin = createAdminClient();
  const { data: contest } = await admin
    .from('qz_contests')
    .select('id, setter_id, title, starts_at, ends_at')
    .eq('id', id)
    .maybeSingle();

  if (!contest) notFound();

  const { count: approvedCount } = await admin
    .from('qz_questions')
    .select('id', { count: 'exact', head: true })
    .eq('contest_id', id)
    .eq('approved', true);

  const isOwner = !!user && user.id === contest.setter_id;
  const now = Date.now();
  const started = now >= new Date(contest.starts_at).getTime();
  const ended = now > new Date(contest.ends_at).getTime();

  return (
    <>
      <p className="muted"><a href="/">← 대회 목록</a></p>

      <div style={{ display: 'flex', alignItems: 'start', justifyContent: 'space-between' }}>
        <h1>{contest.title}</h1>
        {user && <LogoutButton />}
      </div>

      <div className="card">
        <table>
          <tbody>
            <tr><th>시작 시각</th><td>{formatKst(contest.starts_at)}</td></tr>
            <tr><th>종료 시각</th><td>{formatKst(contest.ends_at)}</td></tr>
            <tr><th>정답 공개</th><td>{formatKst(revealAt(contest.ends_at))}</td></tr>
            <tr><th>상태</th><td>{!started ? '시작 전' : ended ? '끝남' : '진행 중'}</td></tr>
            <tr><th>승인한 문항</th><td>{approvedCount ?? 0}개</td></tr>
          </tbody>
        </table>
      </div>

      <div className="card">
        <p className="muted" style={{ margin: 0 }}>
          문항 등록, 응시, 내 답안, 순위표는 다음 단계에서 들어갑니다.
          {isOwner && ' (이 대회의 출제자로 보고 있습니다)'}
          {!user && ' 지금은 로그인하지 않은 상태로 보고 있습니다.'}
          {user && profile && !isOwner && profile.role === 'player' && ' 응시자로 보고 있습니다.'}
        </p>
      </div>
    </>
  );
}
