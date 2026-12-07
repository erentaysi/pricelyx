import type { SupabaseClient, User } from '@supabase/supabase-js';

const LEGACY_ADMIN_EMAIL = 'admin@piinti.com';

/** Admin mi: eski sabit hesap ya da public.admins tablosundaki kullanıcı (RLS: kişi yalnız kendi satırını görür). */
export async function userIsAdmin(supabase: SupabaseClient, user: User | null): Promise<boolean> {
  if (!user) return false;
  if (user.email === LEGACY_ADMIN_EMAIL) return true;
  const { data } = await supabase.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
  return Boolean(data);
}
