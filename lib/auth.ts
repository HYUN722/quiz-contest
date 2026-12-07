// 작성일: 2026-12-08 03:00 (KST)
// 로그인한 사용자와 프로필을 읽는다.
//
// qz_profiles 는 anon·authenticated 에게 권한을 주지 않았으므로(db/schema.sql 4절)
// 프로필은 서버에서 secret 키로만 읽는다.
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export type Role = 'setter' | 'player';

export type Profile = {
  user_id: string;
  display_name: string;
  role: Role;
};

/** 로그인한 사용자. 없으면 null */
export async function getSessionUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

/** 프로필. 아직 역할을 고르지 않았으면 null */
export async function getProfile(userId: string): Promise<Profile | null> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('qz_profiles')
    .select('user_id, display_name, role')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) {
    // 권한이 없거나 연결이 끊긴 경우를 조용히 넘기지 않는다
    console.error('[qz] qz_profiles 조회 실패:', error.message, error.details ?? '', error.hint ?? '');
  }
  return (data as Profile) ?? null;
}

/** 사용자와 프로필을 함께 */
export async function getMe(): Promise<{ user: { id: string; email?: string } | null; profile: Profile | null }> {
  const user = await getSessionUser();
  if (!user) return { user: null, profile: null };
  const profile = await getProfile(user.id);
  return { user: { id: user.id, email: user.email ?? undefined }, profile };
}
