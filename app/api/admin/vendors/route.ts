import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { userIsAdmin } from '@/lib/admin';
import { loadVendorItems, type VendorRow } from '@/lib/feeds/sync-vendor';
import { normalizeShopifyUrl } from '@/lib/feeds/feed-formats';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// middleware.ts ile aynı kural: /api yolları middleware'den geçmediği için burada tekrar kontrol edilir.
async function isAdmin(): Promise<boolean> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return userIsAdmin(supabase, user);
}

const STATUSES = ['approved', 'suspended', 'pending'] as const;

/**
 * Admin mağaza durumunu değiştirir (Onayla / Askıya Al). RLS sonrası tarayıcıdan vendors.status
 * güncellenemiyor (yalnızca service role yazabilir), bu yüzden işlem sunucudan yapılır.
 */
export async function PATCH(request: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const id = Number(body.id);
  const status = String(body.status ?? '');
  if (!Number.isInteger(id) || !(STATUSES as readonly string[]).includes(status)) {
    return NextResponse.json({ error: 'Geçersiz mağaza ya da durum.' }, { status: 400 });
  }
  const { data, error } = await supabaseAdmin.from('vendors').update({ status }).eq('id', id).select('id, status').maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'Mağaza bulunamadı.' }, { status: 404 });
  return NextResponse.json({ vendor: data });
}

/** Admin "Mağaza ekle": ad + (XML linki | Shopify adresi). Kaynak önce okunup doğrulanır, mağaza onaylı açılır. */
export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const name = String(body.name ?? '').trim().slice(0, 100);
  const sourceType = body.sourceType === 'shopify' ? 'shopify' : 'xml';
  const rawUrl = String(body.url ?? '').trim();
  if (!name || !rawUrl) return NextResponse.json({ error: 'Mağaza adı ve adres zorunludur.' }, { status: 400 });

  let url: string;
  try {
    url = sourceType === 'shopify' ? normalizeShopifyUrl(rawUrl) : new URL(rawUrl).toString();
    if (!/^https?:/.test(url)) throw new Error();
  } catch {
    return NextResponse.json({ error: 'Geçerli bir adres girin (https://...).' }, { status: 400 });
  }

  // Kaynağı bir kez oku: biçim tanınmıyorsa ya da ürün yoksa mağazayı açma.
  const probe: VendorRow = {
    id: 0, name, source_type: sourceType, sync_offset: 0,
    xml_feed_url: sourceType === 'xml' ? url : null,
    store_url: sourceType === 'shopify' ? url : null,
  };
  let format: string | null, count: number;
  try {
    const r = await loadVendorItems(probe, Date.now() + 45_000);
    format = r.format;
    count = r.items.length;
  } catch (e: any) {
    return NextResponse.json({ error: `Kaynak okunamadı: ${e?.message || e}` }, { status: 422 });
  }
  if (count === 0) return NextResponse.json({ error: 'Kaynakta ürün bulunamadı.' }, { status: 422 });

  const { data, error } = await supabaseAdmin
    .from('vendors')
    .insert({
      name,
      status: 'approved',
      source_type: sourceType,
      xml_feed_url: probe.xml_feed_url,
      store_url: probe.store_url,
    })
    .select('id, name, status, source_type, xml_feed_url, store_url')
    .single();
  if (error) return NextResponse.json({ error: `Mağaza eklenemedi: ${error.message}` }, { status: 500 });

  return NextResponse.json({ vendor: data, format, productCount: count });
}
