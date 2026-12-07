// 작성일: 2026-12-08 03:00 (KST)
// 브라우저용 Supabase 클라이언트. publishable(anon) 키만 쓴다.
import { createBrowserClient } from '@supabase/ssr';

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
