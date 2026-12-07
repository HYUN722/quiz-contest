// 작성일: 2026-12-08 03:10 (KST)
// 대회 개최. 공고 2.2절 1번·3번
import { getMe } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { blocked, ok } from '@/lib/result';
import { parseKst, MIN_CONTEST_MIN, MAX_CONTEST_HOURS } from '@/lib/time';

export async function POST(request: Request) {
  // 1) 로그인했는가
  const { user, profile } = await getMe();
  if (!user) return blocked('로그인이 필요합니다', 401);
  if (!profile) return blocked('역할을 먼저 고르세요');

  // 2) 역할이 맞는가 — 출제자만 대회를 열 수 있다 (공고 2.2절 1번)
  if (profile.role !== 'setter') return blocked('출제자만 대회를 개최할 수 있습니다');

  const body = await request.json().catch(() => null);
  const title = String(body?.title ?? '').trim();

  // 시각 칸은 한국 시각으로 읽는다 (공고 2.6.10항, docs/DESIGN.md 3.1)
  const startsAt = parseKst(body?.starts_at);
  const endsAt = parseKst(body?.ends_at);

  if (title.length < 1 || title.length > 100) return blocked('대회 이름을 적어 주세요');
  if (!startsAt) return blocked('시작 시각이 올바르지 않습니다');
  if (!endsAt) return blocked('종료 시각이 올바르지 않습니다');

  // 3) 대회 길이는 6분 이상 24시간 이하 (공고 2.2절 3번)
  const lengthMs = endsAt.getTime() - startsAt.getTime();
  if (lengthMs < MIN_CONTEST_MIN * 60_000) {
    return blocked(`대회 길이는 ${MIN_CONTEST_MIN}분 이상이어야 합니다`);
  }
  if (lengthMs > MAX_CONTEST_HOURS * 3_600_000) {
    return blocked(`대회 길이는 ${MAX_CONTEST_HOURS}시간 이하여야 합니다`);
  }

  // 시작 시각은 지금 이후의 어느 때로든 정할 수 있어야 한다 (공고 2.2절 3번).
  // 과거 시각을 막으라는 규칙은 없으므로 막지 않는다.

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('qz_contests')
    .insert({
      setter_id: user.id,
      title,
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
    })
    .select('id')
    .single();

  if (error) {
    console.error('[qz] /api/contests insert 실패:', error.message, error.details ?? '', error.hint ?? '');
    return blocked('대회를 저장하지 못했습니다');
  }

  return ok('저장', { id: data.id });
}
