// 작성일: 2026-12-08 03:35 (KST)
// 답안 제출. 공고 2.2절 5번·6번
import { getMe } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { blocked, ok } from '@/lib/result';
import { ATTEMPT_LIMIT_SEC } from '@/lib/time';
import { toOriginalChoice } from '@/lib/shuffle';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const { user } = await getMe();
  if (!user) return blocked('로그인이 필요합니다', 401);

  const admin = createAdminClient();
  const { data: attempt } = await admin
    .from('qz_attempts')
    .select('id, contest_id, player_id, started_at, submitted_at, question_order, choice_order')
    .eq('id', id)
    .maybeSingle();
  if (!attempt) return blocked('응시를 찾지 못했습니다', 404);

  // 자기 응시인가 (공고 2.3절 5번)
  if (attempt.player_id !== user.id) return blocked('자기 응시만 제출할 수 있습니다');

  // 제출한 답안은 고칠 수 없다 (공고 2.2절 4번)
  if (attempt.submitted_at) return blocked('이미 냈음');

  const body = await request.json().catch(() => null);
  const picked = (body?.answers ?? {}) as Record<string, number>;

  // 시각은 서버 시각 기준 (공고 2.2절 5번)
  const now = new Date();
  const startedAt = new Date(attempt.started_at);
  const elapsed = (now.getTime() - startedAt.getTime()) / 1000;
  const late = elapsed > ATTEMPT_LIMIT_SEC;

  // 정답 가져오기
  const { data: questions } = await admin
    .from('qz_questions')
    .select('id, correct_choice')
    .eq('contest_id', attempt.contest_id)
    .eq('approved', true);
  const correctOf = new Map<string, number>(
    (questions ?? []).map((q) => [q.id as string, q.correct_choice as number]),
  );

  const order = (attempt.question_order ?? []) as string[];
  const perms = (attempt.choice_order ?? {}) as Record<string, number[]>;

  const rows: { attempt_id: string; question_id: string; choice: number }[] = [];
  let correctCount = 0;

  for (const qid of order) {
    const shown = Number(picked[qid]);
    if (!Number.isInteger(shown) || shown < 1 || shown > 4) continue; // 안 고른 문항은 건너뛴다
    const original = toOriginalChoice(perms[qid] ?? [], shown);
    if (original === null) continue;
    rows.push({ attempt_id: id, question_id: qid, choice: original });
    if (correctOf.get(qid) === original) correctCount += 1;
  }

  if (rows.length > 0) {
    const { error: respError } = await admin
      .from('qz_responses')
      .upsert(rows, { onConflict: 'attempt_id,question_id' });
    if (respError) {
      console.error('[qz] 답안 저장 실패:', respError.message, respError.details ?? '');
      return blocked('답안을 저장하지 못했습니다');
    }
  }

  // 지각 제출은 0점 (공고 2.2절 5번)
  const score = late ? 0 : correctCount;

  const { error } = await admin
    .from('qz_attempts')
    .update({ submitted_at: now.toISOString(), score, late })
    .eq('id', id)
    .is('submitted_at', null); // 두 번 눌러도 한 번만 들어가게
  if (error) {
    console.error('[qz] 제출 실패:', error.message, error.details ?? '');
    return blocked('제출하지 못했습니다');
  }

  return ok(late ? '지각' : '제출', { score, late });
}
