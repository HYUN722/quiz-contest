// 작성일: 2026-12-08 03:00 (KST)
// 수정일: 2026-12-08 04:25 (KST) — setAll 매개변수에 타입을 적음 (빌드 오류)
// 서버용 Supabase 클라이언트. 로그인 세션을 쿠키에서 읽는다.
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

/** @supabase/ssr 이 넘겨주는 쿠키 묶음 */
type CookieToSet = { name: string; value: string; options?: any };

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Server Component 에서는 쿠키를 쓸 수 없다. 미들웨어가 갱신하므로 무시한다.
          }
        },
      },
    },
  );
}
