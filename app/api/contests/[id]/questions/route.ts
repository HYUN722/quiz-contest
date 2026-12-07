// 작성일: 2026-12-08 03:20 (KST)
// 문항 저장. 저장하면 초안(approved=false)이 된다. 공고 2.2절 2번, 2.6.4항
import { getMe } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { blocked, ok } from '@/lib/result';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const { user, profile } = await getMe();
  if (!user) return blocked('로그인이 필요합니다', 401);
  if (!profile) return blocked('역할을 먼저 고르세요');
  if (profile.role !== 'setter') return blocked('출제자만 문항을 등록할 수 있습니다');

  const admin = createAdminClient();
  const { data: contest } = await admin
    .from('qz_contests')
    .select('id, setter_id, starts_at')
    .eq('id', id)
    .maybeSingle();
  if (!contest) return blocked('대회를 찾지 못했습니다', 404);
  if (contest.setter_id !== user.id) return blocked('자기 대회에만 문항을 넣을 수 있습니다');
  if (Date.now() >= new Date(contest.starts_at).getTime()) {
    return blocked('대회가 시작되어 문항을 넣을 수 없습니다');
  }

  const body = await request.json().catch(() => null);

  const text = (v: unknown) => String(v ?? '').trim();
  const questionBody = text(body?.body);
  const choices = [1, 2, 3, 4].map((n) => text(body?.[`choice_${n}`]));
  const correctChoice = Number(body?.correct_choice);
  const criterion = text(body?.criterion);
  const evidence = text(body?.evidence);
  const evidenceSource = text(body?.evidence_source);

  // 입력 검증 — 저장 단계에서는 형태만 본다. 승인 조건은 승인할 때 검사한다.
  if (!questionBody) return blocked('본문을 적어 주세요');
  if (choices.some((c) => !c)) return blocked('선택지 4개를 모두 적어 주세요');
  if (!Number.isInteger(correctChoice) || correctChoice < 1 || correctChoice > 4) {
    return blocked('정답은 1~4 중 하나여야 합니다');
  }

  const { error } = await admin.from('qz_questions').insert({
    contest_id: id,
    body: questionBody,
    choices,
    correct_choice: correctChoice,
    approved: false,
    criterion: criterion || null,
    evidence: evidence || null,
    evidence_source: evidenceSource || null,
    origin: 'manual',
  });

  if (error) {
    console.error('[qz] 문항 저장 실패:', error.message, error.details ?? '');
    return blocked('문항을 저장하지 못했습니다');
  }

  return ok('저장');
}
