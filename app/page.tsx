// 작성일: 2026-12-08 03:10 (KST)
// 첫 화면. 공고 2.6.1항
//   · 로그인 칸
//   · 대회 목록 — 시작 전·진행 중·끝난 대회를 모두, 쪽 나누기·더 보기·개수 제한 없이 (12/4 보완)
//   · 출제자에게는 대회 개최 칸
import { redirect } from 'next/navigation';
import LoginForm from '@/components/LoginForm';
import LogoutButton from '@/components/LogoutButton';
import ContestForm from '@/components/ContestForm';
import { getMe } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { formatKst } from '@/lib/time';

export const dynamic = 'force-dynamic';

type ContestRow = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
};

function statusOf(now: number, startsAt: string, endsAt: string) {
  const s = new Date(startsAt).getTime();
  const e = new Date(endsAt).getTime();
  if (now < s) return '시작 전';
  if (now <= e) return '진행 중';
  return '끝남';
}

export default async function HomePage() {
  const { user, profile } = await getMe();

  // 로그인은 했는데 역할을 아직 안 골랐으면 역할 화면으로
  if (user && !profile) redirect('/role');

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('qz_contests')
    .select('id, title, starts_at, ends_at')
    .order('starts_at', { ascending: false });

  if (error) {
    // 조회가 실패하면 목록이 비어 있는 것과 화면이 같아진다. 로그로 구분한다.
    console.error('[qz] qz_contests 조회 실패:', error.message, error.details ?? '', error.hint ?? '');
  }

  const contests = (data ?? []) as ContestRow[];
  const now = Date.now();

  return (
    <>
      <h1>퀴즈 대회</h1>
      <p className="muted">출제자가 대회를 열고, 응시자가 제한 시간 안에 문항을 풉니다.</p>

      {user && profile ? (
        <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span>
            <strong>{profile.display_name}</strong>
            <span className="muted"> · {profile.role === 'setter' ? '출제자' : '응시자'}</span>
          </span>
          <LogoutButton />
        </div>
      ) : (
        <LoginForm />
      )}

      {profile?.role === 'setter' && <ContestForm />}

      <h2>대회 목록</h2>
      {contests.length === 0 ? (
        <p className="muted">아직 열린 대회가 없습니다.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>대회</th>
              <th>시작</th>
              <th>종료</th>
              <th>상태</th>
            </tr>
          </thead>
          <tbody>
            {contests.map((c) => (
              <tr key={c.id}>
                <td>
                  <a data-testid="contest-link" href={`/contests/${c.id}`}>
                    {c.title}
                  </a>
                </td>
                <td>{formatKst(c.starts_at)}</td>
                <td>{formatKst(c.ends_at)}</td>
                <td className="muted">{statusOf(now, c.starts_at, c.ends_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
