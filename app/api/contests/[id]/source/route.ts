// 작성일: 2026-12-08 03:20 (KST)
// 대회의 자료 저장. 공고 2.5절 4번
import { getMe } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { blocked, ok } from '@/lib/result';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // 1) 로그인했는가
  const { user, profile } = await getMe();
  if (!user) return blocked('로그인이 필요합니다', 401);
  if (!profile) return blocked('역할을 먼저 고르세요');

  // 2) 역할이 맞는가
  if (profile.role !== 'setter') return blocked('출제자만 자료를 저장할 수 있습니다');

  const admin = createAdminClient();
  const { data: contest } = await admin
    .from('qz_contests')
    .select('id, setter_id, starts_at')
    .eq('id', id)
    .maybeSingle();
  if (!contest) return blocked('대회를 찾지 못했습니다', 404);

  // 3) 자기 대회인가 (공고 2.2절 1번)
  if (contest.setter_id !== user.id) return blocked('자기 대회만 고칠 수 있습니다');

  // 4) 시각이 맞는가 — 시작 시각이 지나면 고칠 수 없다 (공고 2.2절 3번)
  if (Date.now() >= new Date(contest.starts_at).getTime()) {
    return blocked('대회가 시작되어 고칠 수 없습니다');
  }

  const body = await request.json().catch(() => null);
  const sourceText = String(body?.source_text ?? '');
  if (sourceText.length > 100_000) return blocked('자료가 너무 깁니다');

  const { error } = await admin
    .from('qz_contests')
    .update({ source_text: sourceText })
    .eq('id', id);

  if (error) {
    console.error('[qz] source 저장 실패:', error.message, error.details ?? '');
    return blocked('자료를 저장하지 못했습니다');
  }

  return ok('저장');
}
