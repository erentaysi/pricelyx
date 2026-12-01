import { NextResponse } from 'next/server';
import { AiCoachService, InsufficientDataError } from '@/lib/ai/coach-service';

export const maxDuration = 60;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ─── Rate Limiting (In-Memory) ───
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(key);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + 60000 }); // 1 Dakika
    return false;
  }
  entry.count++;
  return entry.count > 10; // IP/Sess bazında dakikada maks 10 OpenAI isteği
}

function getIp(request: Request) {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) return forwardedFor.split(',')[0].trim();
  return 'unknown-ip';
}

export async function POST(request: Request) {
  try {
    const { productId } = await request.json();

    if (!productId || typeof productId !== 'string' || !UUID_RE.test(productId)) {
      return NextResponse.json({ error: 'Geçerli bir Product ID gerekli' }, { status: 400 });
    }

    const ip = getIp(request);
    if (isRateLimited(ip)) {
      return NextResponse.json({ error: 'Çok fazla istek gönderdiniz. Lütfen biraz bekleyin.' }, { status: 429 });
    }

    const service = new AiCoachService();
    const analysis = await service.getProductAnalysis(productId);

    return NextResponse.json({ analysis });
  } catch (error: any) {
    if (error instanceof InsufficientDataError) {
      return NextResponse.json({ error: error.message }, { status: 422 });
    }
    console.error('[AiCoachRoute] Error:', error);
    // İç hata ayrıntısı (sağlayıcı mesajı vb.) kullanıcıya gösterilmez
    return NextResponse.json({ error: 'AI Coach şu an analiz üretemedi. Lütfen daha sonra tekrar deneyin.' }, { status: 500 });
  }
}
