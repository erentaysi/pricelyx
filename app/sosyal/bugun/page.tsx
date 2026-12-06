import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { supabaseAdmin } from '@/lib/supabase';
import { trDate } from '@/lib/social/build';

// Sabit yer imi: her gün en son üretilen gönderinin önizlemesine gönderir (telefondan elle paylaşım için).
export const dynamic = 'force-dynamic';
export const maxDuration = 30;
export const metadata: Metadata = { title: 'Bugünün sosyal gönderisi', robots: { index: false, follow: false } };

export default async function TodaysPost() {
  const { data } = await supabaseAdmin
    .from('social_posts')
    .select('id')
    .lte('post_date', trDate())
    .order('post_date', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) notFound();
  redirect(`/sosyal/${data.id}`);
}
