import { NextResponse } from 'next/server';
import { AlertService } from '@/lib/alerts/alert-service';
import { ResendEmailProvider } from '@/lib/alerts/notification-providers';
import { FeatureFlags } from '@/lib/feature-flags';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Günlük fiyat senkronundan (04:00 TR) sonra çalışır. Özellik kapalıyken ya da e-posta ayarı yokken hiçbir şey yapmaz.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  }
  if (!FeatureFlags.ENABLE_PRICE_ALERTS) {
    return NextResponse.json({ skipped: 'NEXT_PUBLIC_ENABLE_PRICE_ALERTS kapalı' });
  }
  if (!ResendEmailProvider.isConfigured()) {
    return NextResponse.json({ skipped: 'RESEND_API_KEY / ALERT_FROM_EMAIL / ALERT_LINK_SECRET eksik' });
  }
  const result = await new AlertService().evaluateAlerts();
  return NextResponse.json({ success: true, ...result });
}
