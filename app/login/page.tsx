// 작성일: 2026-12-08 03:00 (KST)
// 공고 2.6.1항: 로그인 칸은 첫 화면이나 /login 화면에 둔다. 둘 다 둔다.
import { redirect } from 'next/navigation';
import LoginForm from '@/components/LoginForm';
import { getMe } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const { user, profile } = await getMe();
  if (user && !profile) redirect('/role');
  if (user) redirect('/');

  return (
    <>
      <h1>로그인</h1>
      <LoginForm />
      <p className="muted">
        <a href="/">첫 화면으로</a>
      </p>
    </>
  );
}
