import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder';

// Client-side / genel kullanım için (RLS'e tabi, anon key)
export const supabase = createClient(supabaseUrl, supabaseKey);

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
      global: { fetch: (input: any, init?: any) => fetch(input, { ...init, cache: 'no-store' }) },
    })
  : supabase; // fallback: key tanımlı değilse eski davranışa düş (kırılma olmasın)