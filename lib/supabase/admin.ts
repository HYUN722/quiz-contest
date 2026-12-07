// 작성일: 2026-12-08 03:00 (KST)
// secret 키를 쓰는 서버 전용 클라이언트.
//
// ⚠️ 이 키는 RLS 를 지나친다. 그러므로 이 클라이언트를 쓰는 곳에서는
//    RLS 가 지켜 주지 않는다. 호출하기 전에 반드시 직접 확인한다.
//      1) 로그인했는가   2) 역할이 맞는가
//      3) 자원의 주인인가 4) 시각이 맞는가
// 'server-only' 를 import 했으므로 클라이언트 컴포넌트에서 쓰면 빌드가 실패한다.
import 'server-only';
import { createClient } from '@supabase/supabase-js';

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error('Supabase 환경 변수가 없습니다 (NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY)');
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
