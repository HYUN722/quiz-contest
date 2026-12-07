// 작성일: 2026-12-08 03:00 (KST)
// 공고 2.6.6항 result 표지의 첫 낱말 규칙.
//   제출 → 「제출」 / 지각 → 「지각」 / 금지 → 「막힘」 / AI 초안 실패 → 「실패」
// 첫 낱말 뒤의 부호와 설명은 채점에서 확인하지 않는다.
import { NextResponse } from 'next/server';

export function blocked(reason: string, status = 403) {
  return NextResponse.json({ result: `막힘: ${reason}` }, { status });
}

export function failed(reason: string, status = 200) {
  return NextResponse.json({ result: `실패: ${reason}` }, { status });
}

export function ok(result: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ result, ...extra });
}
