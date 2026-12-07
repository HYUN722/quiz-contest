// 작성일: 2026-12-08 03:35 (KST)
// 응시 화면을 벗어난 횟수 기록. 공고 2.2절 8번
// 앱은 이탈을 막지 않고 기록만 한다. 점수에 영향을 주지 않는다.
import { getMe } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { blocked, ok } from '@/lib/result';

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const { user } = await getMe();
  if (!user) return blocked('로그인이 필요합니다', 401);

  const admin = createAdminClient();
  const { data: attempt } = await admin
    .from('qz_attempts')
    .select('id, player_id, submitted_at, leave_count')
    .eq('id', id)
    .maybeSingle();
  if (!attempt) return blocked('응시를 찾지 못했습니다', 404);

  // 자기 응시인가
  if (attempt.player_id !== user.id) return blocked('자기 응시만 기록할 수 있습니다');

  // 제출한 뒤에는 세지 않는다
  if (attempt.submitted_at) return ok('기록 안 함');

  const { error } = await admin
    .from('qz_attempts')
    .update({ leave_count: (attempt.leave_count ?? 0) + 1 })
    .eq('id', id);
  if (error) {
    console.error('[qz] 이탈 기록 실패:', error.message);
    return blocked('기록하지 못했습니다');
  }

  return ok('기록', { leave_count: (attempt.leave_count ?? 0) + 1 });
}
