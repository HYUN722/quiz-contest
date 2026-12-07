// 작성일: 2026-12-08 03:20 (KST)
// 초안 승인. 공고 2.5절 3번의 네 조건을 서버에서 검사한다.
import { getMe } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { blocked, ok } from '@/lib/result';
import { checkApprovable } from '@/lib/approve';

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const { user, profile } = await getMe();
  if (!user) return blocked('로그인이 필요합니다', 401);
  if (!profile) return blocked('역할을 먼저 고르세요');
  if (profile.role !== 'setter') return blocked('출제자만 승인할 수 있습니다');

  const admin = createAdminClient();

  const { data: question } = await admin
    .from('qz_questions')
    .select('id, contest_id, body, choices, approved, criterion, evidence, evidence_source')
    .eq('id', id)
    .maybeSingle();
  if (!question) return blocked('문항을 찾지 못했습니다', 404);

  const { data: contest } = await admin
    .from('qz_contests')
    .select('id, setter_id, starts_at, source_text')
    .eq('id', question.contest_id)
    .maybeSingle();
  if (!contest) return blocked('대회를 찾지 못했습니다', 404);

  // 소유자 검사
  if (contest.setter_id !== user.id) return blocked('자기 대회의 문항만 승인할 수 있습니다');

  // 시각 검사 — 시작 뒤에는 승인할 수 없다 (공고 2.2절 3번)
  if (Date.now() >= new Date(contest.starts_at).getTime()) {
    return blocked('대회가 시작되어 승인할 수 없습니다');
  }

  if (question.approved) return blocked('이미 승인한 문항입니다');

  // 네 조건 (공고 2.5절 3번)
  const why = checkApprovable(
    {
      body: question.body,
      choices: question.choices,
      criterion: question.criterion,
      evidence: question.evidence,
      evidence_source: question.evidence_source,
    },
    contest.source_text,
  );
  if (why) return blocked(why);

  const { error } = await admin
    .from('qz_questions')
    .update({ approved: true })
    .eq('id', id)
    .eq('approved', false);

  if (error) {
    console.error('[qz] 승인 실패:', error.message, error.details ?? '');
    return blocked('승인하지 못했습니다');
  }

  return ok('승인');
}
