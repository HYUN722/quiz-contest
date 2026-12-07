// 작성일: 2026-12-08 03:20 (KST)
// 공고 2.5절 3번 — 초안을 승인할 수 있는지 검사한다.
// 손으로 넣은 초안이든 AI 가 만든 초안이든 똑같이 거친다.

/** 공고 2.5절 3번에 적힌 최상급 표현 */
export const SUPERLATIVES = ['가장', '최초', '최고', '제일', '최대', '최소'] as const;

export type QuestionLike = {
  body: string | null;
  choices: string[] | null;
  criterion: string | null;
  evidence: string | null;
  evidence_source: string | null;
};

/** 연속한 공백을 한 칸으로 줄이고 앞뒤 공백을 뗀다 */
export function normalize(s: string | null | undefined): string {
  return (s ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * 승인할 수 있으면 null, 승인할 수 없으면 까닭을 돌려준다.
 * sourceText 는 그 대회의 자료(qz_contests.source_text).
 */
export function checkApprovable(q: QuestionLike, sourceText: string | null): string | null {
  const body = normalize(q.body);
  const choices = (q.choices ?? []).map(normalize);

  if (!body) return '본문이 비어 있습니다';

  // (4) 선택지 4개는 서로 달라야 한다
  if (choices.length !== 4 || choices.some((c) => !c)) {
    return '선택지 4개를 모두 적어야 합니다';
  }
  if (new Set(choices).size !== 4) {
    return '선택지 4개는 서로 달라야 합니다';
  }

  // (1) 최상급 표현이 있으면 판단 기준이 있어야 한다
  const haystack = [body, ...choices].join(' ');
  const hit = SUPERLATIVES.find((w) => haystack.includes(w));
  if (hit && !normalize(q.criterion)) {
    return `최상급 표현(「${hit}」)이 있으면 판단 기준을 적어야 합니다`;
  }

  // (2) 근거 문장이 자료에서 그대로 따온 것이어야 한다
  const evidence = normalize(q.evidence);
  if (!evidence) return '근거 문장을 적어야 합니다';
  const source = normalize(sourceText);
  if (!source) return '대회의 자료가 없습니다';
  if (!source.includes(evidence)) return '근거 문장이 대회의 자료에 없습니다';

  // (3) 근거의 출처를 채워야 한다
  if (!normalize(q.evidence_source)) return '근거의 출처를 적어야 합니다';

  return null;
}
