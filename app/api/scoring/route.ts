import { NextResponse } from 'next/server';
import { ScoringService } from '@/lib/scoring/scoring-service';
import { isRateLimited } from '@/lib/rate-limit';

export const maxDuration = 30;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;


export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const productId = searchParams.get('productId');

    if (!productId || !UUID_RE.test(productId)) {
      return NextResponse.json({ error: 'productId parametresi zorunludur.' }, { status: 400 });
    }

    if (await isRateLimited('scoring', request, 60, 60)) {
      return NextResponse.json({ error: 'Çok fazla istek gönderdiniz. Lütfen biraz bekleyin.' }, { status: 429 });
    }

    const service = new ScoringService();
    const score = await service.scoreProduct(productId);

    return NextResponse.json({ score });

  } catch (error: any) {
    console.error('[Scoring API] Error:', error.message);
    return NextResponse.json({ error: 'Skor hesaplanamadı.' }, { status: 500 });
  }
}
