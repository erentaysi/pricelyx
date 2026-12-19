import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder';

// Client-side / genel kullanım için (RLS'e tabi, anon key)
// next.internal: Next 14, sayfa üretirken yapılan her okumayı ayrıca önbelleğe yazıyordu (ürün sayfası başına 8-9 ücretli
// Vercel "ISR write", üstelik fiyat iki kat geç tazeleniyordu). Sayfanın kendisi zaten önbellekte. 'no-store' kullanılamaz:
// sayfayı her istekte üretilen hale getirir (ana sayfa ve /kampanyalar 19 Aralık 2026'ya kadar öyleydi).
// Bayrak Next 14'e özgü; sürüm yükseltilince lib/supabase-fetch.test.js uyarır.
const uncachedFetch = (input: any, init?: any) => fetch(input, { ...init, next: { internal: true } } as any);

export const supabase = createClient(supabaseUrl, supabaseKey, {
  global: { fetch: uncachedFetch },
});

// Server-only client — SADECE API route'larında ve server action'larda kullan.
// Bu client RLS'i bypass eder, asla client component'e import etme.
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseServiceKey && typeof window === 'undefined') {
  console.error('[supabase] SUPABASE_SERVICE_ROLE_KEY tanımlı değil: supabaseAdmin anon key ile çalışıyor, RLS korumalı yazmalar ve okumalar başarısız olacak.');
}

export const supabaseAdmin = supabaseServiceKey
  ? createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
      // Next.js fetch önbelleği kapalı: servis istemcisi her zaman güncel satırı okumalı
      // (önbellekten gelen eski vendors.sync_offset yüzünden Shopify senkronu hep aynı yerden başlıyordu).
      global: { fetch: uncachedFetch },
    })
  : supabase; // fallback: key tanımlı değilse eski davranışa düş (kırılma olmasın)