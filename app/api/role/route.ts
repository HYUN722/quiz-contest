// 작성일: 2026-12-08 03:00 (KST)
// 역할을 처음 한 번만 정한다. 공고 2.1절
import { getSessionUser } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { blocked, ok } from '@/lib/result';

export async function POST(request: Request) {
  // 1) 로그인했는가
  const user = await getSessionUser();
  if (!user) return blocked('로그인이 필요합니다', 401);

  const body = await request.json().catch(() => null);
  const displayName = String(body?.display_name ?? '').trim();
  const role = String(body?.role ?? '');

  // 2) 입력 검증
  if (role !== 'setter' && role !== 'player') return blocked('역할이 올바르지 않습니다');
  if (displayName.length < 1 || displayName.length > 40) return blocked('표시 이름이 올바르지 않습니다');

  const admin = createAdminClient();

  // 3) 이미 역할이 있으면 바꿀 수 없다 (공고 2.1절, 2.3절 5번)
  const { data: existing } = await admin
    .from('qz_profiles')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();
  if (existing) return blocked('역할은 바꿀 수 없습니다');

  const { error } = await admin
    .from('qz_profiles')
    .insert({ user_id: user.id, display_name: displayName, role });

  if (error) {
    // 까닭은 서버 로그에만 남긴다. 응답에 DB 사정을 그대로 내보내지 않는다.
    console.error('[qz] /api/role insert 실패:', error.message, error.details ?? '', error.hint ?? '');
    // 동시에 두 번 눌러 중복 생성이 시도된 경우도 여기로 온다
    return blocked('역할을 저장하지 못했습니다');
  }

  return ok('완료');
}
