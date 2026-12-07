// 작성일: 2026-12-08 03:00 (KST)

/** 응시 제한 시간 (공고 2.2절 5번) */
export const ATTEMPT_LIMIT_SEC = 300;

/** 대회 길이 제한 (공고 2.2절 3번) */
export const MIN_CONTEST_MIN = 6;
export const MAX_CONTEST_HOURS = 24;

/** 승인 문항 수 제한 (공고 2.2절 3번) */
export const MIN_APPROVED = 5;
export const MAX_APPROVED = 20;

/**
 * 시각 칸에 들어온 값을 한국 시각으로 읽는다. (공고 2.6.10항)
 *
 * 채점 프로그램이 넣는 값은 두 가지다.
 *   datetime-local 칸: "2026-12-15T09:00"          시간대 없음
 *   글 칸:             "2026-12-15T09:00:00+09:00"  시간대 있음
 *
 * Vercel 서버는 UTC로 돌기 때문에, 시간대가 없는 값을 그냥 new Date() 에 넣으면
 * UTC로 읽혀 9시간이 어긋난다. 그래서 시간대가 없으면 +09:00 을 붙여 해석한다.
 */
export function parseKst(input: string | null | undefined): Date | null {
  const s = (input ?? '').trim();
  if (!s) return null;

  // 이미 시간대가 붙어 있으면 그대로 해석한다
  if (/(Z|[+-]\d{2}:?\d{2})$/.test(s)) {
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;

  const [, y, mo, d, h, mi, se] = m;
  const dt = new Date(`${y}-${mo}-${d}T${h}:${mi}:${se ?? '00'}+09:00`);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

/** 한국 시각 "YYYY-MM-DD HH:mm" 으로 보여 준다 */
export function formatKst(value: Date | string | null | undefined): string {
  if (!value) return '';
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return '';
  const p = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return `${g('year')}-${g('month')}-${g('day')} ${g('hour')}:${g('minute')}`;
}

/** datetime-local 칸의 기본값용 "YYYY-MM-DDTHH:mm" (한국 시각) */
export function toKstInputValue(date: Date): string {
  return formatKst(date).replace(' ', 'T');
}

/** 정답 공개 시각 = 종료 시각 + 제한 시간 (공고 2.3절 1번) */
export function revealAt(endsAt: Date | string): Date {
  const d = typeof endsAt === 'string' ? new Date(endsAt) : endsAt;
  return new Date(d.getTime() + ATTEMPT_LIMIT_SEC * 1000);
}

/** 걸린 시간(초). 소수점 아래는 버림 (공고 2.2절 6번) */
export function elapsedSec(startedAt: Date | string, submittedAt: Date | string): number {
  const a = typeof startedAt === 'string' ? new Date(startedAt) : startedAt;
  const b = typeof submittedAt === 'string' ? new Date(submittedAt) : submittedAt;
  return Math.floor((b.getTime() - a.getTime()) / 1000);
}
