// 작성일: 2026-12-08 03:00 (KST)
'use client';

import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export default function LogoutButton() {
  const router = useRouter();

  async function onClick() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.refresh();
  }

  return (
    <button data-testid="logout" type="button" onClick={onClick}>
      로그아웃
    </button>
  );
}
