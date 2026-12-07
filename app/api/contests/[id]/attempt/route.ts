// 작성일: 2026-12-08 03:35 (KST)
// 응시 시작. 공고 2.2절 3번·4번·7번
import { getMe } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { blocked, ok } from '@/lib/result';
import { MIN_APPROVED, MAX_APPROVED } from '@/lib/time';
import { shuffled, choicePermutation } from '@/lib/shuffle';

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // 1) 로그인했는가
  const { user, profile } = await getMe();
  if (!user) return blocked('로그인이 필요합니다', 401);
  if (!profile) return blocked('역할을 먼저 고르세요');

  // 2) 역할이 맞는가
  if (profile.role !== 'player') return blocked('응시자만 응시할 수 있습니다');

  const admin = createAdminClient();

  const { data: contest } = await admin
    .from('qz_contests')
    .select('id, setter_id, starts_at, ends_at')
    .eq('id', id)
    .maybeSingle();
  if (!contest) return blocked('대회를 찾지 못했습니다', 404);

  // 3) 출제자는 자기가 만든 대회에 응시할 수 없다 (공고 2.1절)
  if (contest.setter_id === user.id) return blocked('자기가 만든 대회에는 응시할 수 없습니다');

  // 4) 시각이 맞는가 — 시작과 종료 사이에만 시작할 수 있다 (공고 2.2절 3번)
  const now = new Date();
  if (now < new Date(contest.starts_at)) return blocked('아직 시작하지 않은 대회입니다');
  if (now > new Date(contest.ends_at)) return blocked('이미 끝난 대회입니다');

  // 5) 한 대회에 한 번만 (공고 2.2절 4번)
  const { data: existing } = await admin
    .from('qz_attempts')
    .select('id')
    .eq('contest_id', id)
    .eq('player_id', user.id)
    .maybeSingle();
  if (existing) return blocked('이미 응시했습니다');

  // 6) 승인한 문항이 5개 이상 20개 이하일 때만 (공고 2.2절 3번)
  const { data: questions } = await admin
    .from('qz_questions')
    .select('id')
    .eq('contest_id', id)
    .eq('approved', true);
  const ids = (questions ?? []).map((q) => q.id as string);
  if (ids.length < MIN_APPROVED || ids.length > MAX_APPROVED) {
    return blocked(`승인한 문항이 ${MIN_APPROVED}개 이상 ${MAX_APPROVED}개 이하일 때만 응시할 수 있습니다`);
  }

  // 섞은 순서를 만들어 저장한다 (공고 2.2절 7번)
  const questionOrder = shuffled(ids);
  const choiceOrder: Record<string, number[]> = {};
  for (const qid of questionOrder) choiceOrder[qid] = choicePermutation();

  const { data: created, error } = await admin
    .from('qz_attempts')
    .insert({
      contest_id: id,
      player_id: user.id,
      started_at: now.toISOString(), // 서버 시각 (공고 2.2절 5번)
      question_order: questionOrder,
      choice_order: choiceOrder,
    })
    .select('id')
    .single();

  if (error) {
    // unique(contest_id, player_id) 제약에 걸린 경우도 여기로 온다
    console.error('[qz] 응시 시작 실패:', error.message, error.details ?? '');
    return blocked('이미 응시했거나 응시를 시작하지 못했습니다');
  }

  return ok('시작', { attempt_id: created.id });
}
