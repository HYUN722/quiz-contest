// 작성일: 2026-12-08 03:35 (KST)
// 공고 2.2절 7번 — 응시자마다 문항 순서와 선택지 순서를 섞는다.
//
// 섞은 결과는 qz_attempts 에 저장한다. 화면에서 매번 섞으면
// 새로 고칠 때마다 순서가 바뀌어 공고 2.2절 4번(같은 응시 이어 풀기)을 어긴다.

/** 배열을 섞은 새 배열을 돌려준다 (Fisher-Yates) */
export function shuffled<T>(items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * 선택지를 보여 줄 순서. [3,1,4,2] 는
 * 화면 1번 자리에 원래 3번 선택지를 둔다는 뜻이다.
 */
export function choicePermutation(): number[] {
  return shuffled([1, 2, 3, 4]);
}

/**
 * 화면에서 고른 자리 번호(1~4)를 섞기 전 원래 번호로 되돌린다.
 * qz_responses.choice 에는 원래 번호를 저장해야 한다 (공고 2.7.3항).
 */
export function toOriginalChoice(perm: number[], shownPosition: number): number | null {
  if (!Array.isArray(perm) || perm.length !== 4) return null;
  if (!Number.isInteger(shownPosition) || shownPosition < 1 || shownPosition > 4) return null;
  const original = perm[shownPosition - 1];
  return Number.isInteger(original) && original >= 1 && original <= 4 ? original : null;
}
