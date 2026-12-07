// 작성일: 2026-12-08 03:45 (KST)
// 출제자가 보는 응시 목록. 공고 2.2절 8번, 2.6.1항·2.6.6항
import { notFound, redirect } from 'next/navigation';
import { getMe } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { elapsedSec, formatKst } from '@/lib/time';

export const dynamic = 'force-dynamic';

export default async function AttemptsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await getMe();
  if (!user) redirect('/login');

  const admin = createAdminClient();

  const { data: contest } = await admin
    .from('qz_contests')
    .select('id, title, setter_id')
    .eq('id', id)
    .maybeSingle();
  if (!contest) notFound();

  // 대회를 개최한 출제자만 본다 (공고 2.2절 8번)
  if (contest.setter_id !== user.id) {
    return (
      <>
        <p className="muted"><a href={`/contests/${id}`}>← 대회 화면</a></p>
        <h1>응시 목록</h1>
        <p data-testid="result" className="danger">막힘: 이 대회의 출제자만 볼 수 있습니다</p>
      </>
    );
  }

  const { data: attempts } = await admin
    .from('qz_attempts')
    .select('id, player_id, started_at, submitted_at, score, late, leave_count')
    .eq('contest_id', id)
    .order('started_at', { ascending: true });

  const ids = (attempts ?? []).map((a) => a.player_id as string);
  const { data: profiles } = await admin
    .from('qz_profiles')
    .select('user_id, display_name')
    .in('user_id', ids.length > 0 ? ids : ['00000000-0000-0000-0000-000000000000']);
  const nameOf = new Map((profiles ?? []).map((p) => [p.user_id as string, p.display_name as string]));

  return (
    <>
      <p className="muted"><a href={`/contests/${id}`}>← 대회 화면</a></p>
      <h1>응시 목록 — {contest.title}</h1>

      {(attempts ?? []).length === 0 ? (
        <p className="muted">아직 응시가 없습니다.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>이름</th><th>시작</th><th>제출</th><th>점수</th>
              <th>걸린 시간(초)</th><th>화면 이탈</th>
            </tr>
          </thead>
          <tbody>
            {(attempts ?? []).map((a) => (
              <tr key={a.id as string}>
                <td>{nameOf.get(a.player_id as string) ?? ''}</td>
                <td>{formatKst(a.started_at as string)}</td>
                <td>
                  {a.submitted_at
                    ? `${formatKst(a.submitted_at as string)}${a.late ? ' (지각)' : ''}`
                    : '미제출'}
                </td>
                <td>{a.submitted_at ? (a.score ?? 0) : '-'}</td>
                <td>
                  {a.submitted_at
                    ? elapsedSec(a.started_at as string, a.submitted_at as string)
                    : '-'}
                </td>
                <td data-testid="leave-count">{a.leave_count ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
