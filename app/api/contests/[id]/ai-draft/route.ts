// 작성일: 2026-12-08 03:50 (KST)
// AI 문항 초안 만들기. 공고 2.5절 1번·2번
//
// 실패하면 result 에 「실패」를 보여 주고 손으로 넣는 칸을 안내한다 (강의 6장의 실패 처리).
// AI 가 만든 초안도 approved=false 로 저장되어 똑같이 승인 검증을 거친다.
import { getMe } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { blocked, failed, ok } from '@/lib/result';
import { makeDraft } from '@/lib/openrouter';

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const { user, profile } = await getMe();
  if (!user) return blocked('로그인이 필요합니다', 401);
  if (!profile) return blocked('역할을 먼저 고르세요');
  if (profile.role !== 'setter') return blocked('출제자만 초안을 만들 수 있습니다');

  const admin = createAdminClient();
  const { data: contest } = await admin
    .from('qz_contests')
    .select('id, setter_id, starts_at, source_text')
    .eq('id', id)
    .maybeSingle();
  if (!contest) return blocked('대회를 찾지 못했습니다', 404);
  if (contest.setter_id !== user.id) return blocked('자기 대회에만 초안을 만들 수 있습니다');
  if (Date.now() >= new Date(contest.starts_at).getTime()) {
    return blocked('대회가 시작되어 문항을 넣을 수 없습니다');
  }

  const source = (contest.source_text ?? '').trim();
  if (!source) {
    return failed('대회의 자료가 비어 있습니다. 자료를 먼저 저장하거나, 아래 문항 넣기 칸으로 직접 등록하세요');
  }

  let draft;
  try {
    draft = await makeDraft(source);
  } catch (e) {
    // 호출 실패·시간 초과·JSON 파싱 실패 — 어느 경우든 여기로 온다
    console.error('[qz] AI 초안 실패:', e instanceof Error ? e.message : e);
    return failed('AI 초안을 만들지 못했습니다. 아래 문항 넣기 칸으로 직접 등록하세요');
  }

  const { error } = await admin.from('qz_questions').insert({
    contest_id: id,
    body: draft.body,
    choices: draft.choices,
    correct_choice: draft.correct_choice,
    approved: false, // AI 가 만든 것도 초안으로 시작한다 (공고 2.2절 2번)
    criterion: draft.criterion || null,
    evidence: draft.evidence || null,
    evidence_source: draft.evidence_source || null,
    origin: 'ai',
  });

  if (error) {
    console.error('[qz] AI 초안 저장 실패:', error.message, error.details ?? '');
    return failed('초안을 저장하지 못했습니다. 아래 문항 넣기 칸으로 직접 등록하세요');
  }

  return ok('초안 1개를 만들었습니다');
}
