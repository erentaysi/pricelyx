import { NextResponse } from 'next/server';
import { AiCoachService, InsufficientDataError } from '@/lib/ai/coach-service';
import { isRateLimited } from '@/lib/rate-limit';

export const maxDuration = 60;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;


export async function POST(request: Request) {
  try {
    const { productId } = await request.json();

    if (!productId || typeof productId !== 'string' || !UUID_RE.test(productId)) {
      return NextResponse.json({ error: 'Geçerli bir Product ID gerekli' }, { status: 400 });
    }

    // Her analiz Gemini'ye ücretli istek olabilir: IP başına dakikada 10, günde 100
    if (await isRateLimited('ai-coach:min', request, 10, 60) || await isRateLimited('ai-coach:day', request, 100, 86_400)) {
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
