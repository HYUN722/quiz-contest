// 작성일: 2026-12-08 03:00 (KST)
// 깃허브 인증 뒤 돌아오는 자리. 공고 2.6.2항: 인증 뒤 이 앱의 배포 주소로 복귀해야 함
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');

  // Vercel 같은 프록시 뒤에서는 request.url 의 host 가 내부 주소일 수 있다
  const forwardedHost = request.headers.get('x-forwarded-host');
  const forwardedProto = request.headers.get('x-forwarded-proto') ?? 'https';
  const origin = forwardedHost ? `${forwardedProto}://${forwardedHost}` : url.origin;

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(error.message)}`);
    }
  }

  return NextResponse.redirect(`${origin}/`);
}
