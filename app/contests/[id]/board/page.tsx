// 작성일: 2026-12-08 03:45 (KST)
// 순위표. 공고 2.3절 4번, 2.6.8항
//   · 제한 시간 안에 제출한 응시만 (지각·미제출 제외)
//   · 순위·이름·점수·걸린 시간만. 이메일은 보이지 않는다
//   · 외부인도 볼 수 있다
//   · rank, score, elapsed 에는 숫자만 쓴다
import { notFound } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase/admin';
import { elapsedSec, formatKst } from '@/lib/time';

export const dynamic = 'force-dynamic';

export default async function BoardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = createAdminClient();

  const { data: contest } = await admin
    .from('qz_contests')
    .select('id, title, starts_at, ends_at')
    .eq('id', id)
    .maybeSingle();
  if (!contest) notFound();

  const { data: attempts, error } = await admin
    .from('qz_attempts')
    .select('id, player_id, started_at, submitted_at, score, late')
    .eq('contest_id', id)
    .not('submitted_at', 'is', null)
    .eq('late', false);
  if (error) console.error('[qz] 순위표 조회 실패:', error.message, error.details ?? '');

  const rows = (attempts ?? []).map((a) => ({
    playerId: a.player_id as string,
    score: (a.score ?? 0) as number,
    elapsed: elapsedSec(a.started_at as string, a.submitted_at as string),
  }));

  // 이름만 가져온다. 이메일은 애초에 이 테이블에 없다.
  const ids = rows.map((r) => r.playerId);
  const { data: profiles } = await admin
    .from('qz_profiles')
    .select('user_id, display_name')
    .in('user_id', ids.length > 0 ? ids : ['00000000-0000-0000-0000-000000000000']);
  const nameOf = new Map((profiles ?? []).map((p) => [p.user_id as string, p.display_name as string]));

  // 점수 내림차순, 걸린 시간 오름차순 (공고 2.2절 6번)
  rows.sort((a, b) => (b.score - a.score) || (a.elapsed - b.elapsed));

  // 점수와 걸린 시간이 모두 같으면 같은 순위, 다음은 인원만큼 건너뛴다 (공고 2.3절 4번)
  let prevKey = '';
  let prevRank = 0;
  const ranked = rows.map((r, i) => {
    const key = `${r.score}/${r.elapsed}`;
    if (key !== prevKey) {
      prevRank = i + 1;
      prevKey = key;
    }
    return { ...r, rank: prevRank };
  });

  return (
    <>
      <p className="muted"><a href={`/contests/${id}`}>← 대회 화면</a></p>
      <h1>순위표 — {contest.title}</h1>
      <p className="muted">
        {formatKst(contest.starts_at)} ~ {formatKst(contest.ends_at)} · 제한 시간 안에 낸 응시만 나옵니다.
      </p>

      {ranked.length === 0 ? (
        <p className="muted">아직 순위표에 올릴 응시가 없습니다.</p>
      ) : (
        <table>
          <thead>
            <tr><th>순위</th><th>이름</th><th>점수</th><th>걸린 시간(초)</th></tr>
          </thead>
          <tbody>
            {ranked.map((r) => (
              <tr data-testid="leaderboard-row" key={r.playerId}>
                <td data-testid="rank">{r.rank}</td>
                <td data-testid="name">{nameOf.get(r.playerId) ?? ''}</td>
                <td data-testid="score">{r.score}</td>
                <td data-testid="elapsed">{r.elapsed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
