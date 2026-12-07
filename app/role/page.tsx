// 작성일: 2026-12-08 03:00 (KST)
import { redirect } from 'next/navigation';
import RoleForm from '@/components/RoleForm';
import { getMe } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function RolePage() {
  const { user, profile } = await getMe();
  if (!user) redirect('/login');
  if (profile) redirect('/');

  const defaultName = (user.email ?? '').split('@')[0] || '사용자';

  return (
    <>
      <h1>역할 고르기</h1>
      <p className="muted">처음 한 번만 고릅니다.</p>
      <RoleForm defaultName={defaultName} />
    </>
  );
}
