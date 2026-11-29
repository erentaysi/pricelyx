import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// Bellek içi rate limiter: serverless instance'lar arasında paylaşılmaz, ani bot denemelerini keser.
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 saat

export async function POST(request: Request) {
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || request.headers.get('x-real-ip') || 'unknown';
    const now = Date.now();
    const entry = rateLimitMap.get(ip);
    if (entry && entry.resetTime > now) {
      if (entry.count >= RATE_LIMIT_MAX) {
        return NextResponse.json({ error: 'Çok fazla başvuru denemesi yaptınız. Lütfen daha sonra tekrar deneyin.' }, { status: 429 });
      }
      entry.count += 1;
    } else {
      rateLimitMap.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
    }

    const { email, password, name, xmlUrl, taxId, inviteCode, acceptedTerms } = await request.json();

    if (!acceptedTerms) {
      return NextResponse.json({ error: 'Kullanım şartları ve KVKK aydınlatma metnini kabul etmelisiniz.' }, { status: 400 });
    }

    const expectedInviteCode = process.env.VENDOR_INVITE_CODE ?? process.env.NEXT_PUBLIC_VENDOR_INVITE_CODE;
    if (!expectedInviteCode || inviteCode !== expectedInviteCode) {
      return NextResponse.json({ error: 'Geçersiz davetiye kodu. Sistem şu an kapalı beta aşamasındadır.' }, { status: 403 });
    }

    if (!email || !password || !name) {
      return NextResponse.json({ error: 'E-posta, şifre ve mağaza adı zorunludur.' }, { status: 400 });
    }

    // 1. Kullanıcıyı oluştur (Admin API ile)
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true // Otomatik onayla (rate limit bypass)
    });

    if (authError) {
      if (authError.message.includes('already exists')) {
        return NextResponse.json({ error: 'Bu e-posta adresiyle zaten bir hesap var. Lütfen giriş yapın.' }, { status: 400 });
      }
      throw new Error(authError.message);
    }

    const userId = authData.user.id;

    // 2. Mağazayı oluştur
    const { data: vendorData, error: vendorError } = await supabaseAdmin
      .from('vendors')
      .insert([
        {
          name,
          xml_feed_url: xmlUrl,
          tax_id: taxId,
          status: 'pending' // Başlangıçta onay bekliyor
        }
      ])
      .select()
      .single();

    if (vendorError) {
      // Temizlik (Kullanıcıyı sil)
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw new Error('Mağaza oluşturulurken hata: ' + vendorError.message);
    }

    // 3. Kullanıcı ile mağazayı bağla
    const { error: vuError } = await supabaseAdmin
      .from('vendor_users')
      .insert([
        {
          vendor_id: vendorData.id,
          auth_id: userId,
          role: 'admin'
        }
      ]);

    if (vuError) {
      // Temizlik
      await supabaseAdmin.auth.admin.deleteUser(userId);
      await supabaseAdmin.from('vendors').delete().eq('id', vendorData.id);
      throw new Error('Kullanıcı mağazaya bağlanırken hata: ' + vuError.message);
    }

    return NextResponse.json({ success: true, vendor: vendorData });
  } catch (error: any) {
    console.error('Vendor Signup API Error:', error);
    return NextResponse.json({ error: error.message || 'Bilinmeyen bir hata oluştu.' }, { status: 500 });
  }
}
