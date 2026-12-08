/**
 * Fiyat alarmı bildirim sağlayıcıları.
 *
 * Gerçek gönderim: Resend (https://resend.com) HTTP API'si, SDK'sız.
 * Gereken ortam değişkenleri (Vercel):
 *   RESEND_API_KEY        Resend anahtarı
 *   ALERT_FROM_EMAIL      Gönderen, ör. "Piinti <alarm@piinti.com>" (alan adı Resend'de doğrulanmış olmalı: SPF/DKIM)
 *   ALERT_LINK_SECRET     Abonelikten çıkma linkini imzalayan gizli anahtar (uzun rastgele metin)
 * Bunlar yoksa hiçbir şey gönderilmez ve send() false döner: alarm "gönderildi" diye işaretlenmez.
 * (Eski iskelet yalnızca log yazıp true dönüyordu; kullanıcı haber almadan alarm tetiklenmiş sayılıyordu.)
 *
 * Mobil uygulamada aynı alarm push bildirimi olarak gidecek: INotificationProvider arayüzü bu yüzden kanaldan bağımsız.
 */
import { createHmac, timingSafeEqual } from 'crypto';
import { INotificationProvider, AlertNotification } from './types';
import { SITE_URL, routes } from '@/lib/routes';
import { SUPPORT_EMAIL } from '@/lib/contact';

function linkSecret(): string | null {
  return process.env.ALERT_LINK_SECRET || null;
}

/** Abonelikten çıkma linki için imza (alarm kimliğine bağlı, tahmin edilemez). */
export function signAlertId(alertId: string): string | null {
  const secret = linkSecret();
  if (!secret) return null;
  return createHmac('sha256', secret).update(`unsubscribe:${alertId}`).digest('base64url');
}

export function verifyAlertSignature(alertId: string, signature: string): boolean {
  const expected = signAlertId(alertId);
  if (!expected || !signature) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

function trPrice(n: number): string {
  return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(n);
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export function buildAlertEmail(n: AlertNotification): { subject: string; html: string; text: string } | null {
  const sig = signAlertId(n.alertId);
  if (!sig) return null;
  const productUrl = n.productSlug ? `${SITE_URL}${routes.product(n.productSlug)}` : SITE_URL;
  const unsubscribeUrl = `${SITE_URL}/api/alerts/unsubscribe?id=${encodeURIComponent(n.alertId)}&s=${sig}`;
  const title = escapeHtml(n.productTitle);
  const subject = `Fiyat düştü: ${n.productTitle.slice(0, 80)} şimdi ${trPrice(n.currentPrice)} TL`;
  const text = [
    `${n.productTitle} için kurduğunuz fiyat alarmı tetiklendi.`,
    `Hedef fiyatınız: ${trPrice(n.targetPrice)} TL`,
    `Şu anki en düşük fiyat: ${trPrice(n.currentPrice)} TL`,
    `Mağazaları karşılaştırın: ${productUrl}`,
    '',
    `Bu alarmı kapatmak için: ${unsubscribeUrl}`,
  ].join('\n');
  const html = `<!doctype html><html lang="tr"><body style="font-family:Arial,sans-serif;color:#0f172a;max-width:560px;margin:auto;padding:24px">
<h2 style="margin:0 0 12px">Fiyat düştü</h2>
<p style="margin:0 0 16px"><strong>${title}</strong> için kurduğunuz fiyat alarmı tetiklendi.</p>
<table style="border-collapse:collapse;margin:0 0 20px">
<tr><td style="padding:4px 16px 4px 0;color:#64748b">Hedef fiyatınız</td><td style="padding:4px 0"><strong>${trPrice(n.targetPrice)} TL</strong></td></tr>
<tr><td style="padding:4px 16px 4px 0;color:#64748b">Şu anki en düşük fiyat</td><td style="padding:4px 0"><strong style="color:#0d9488">${trPrice(n.currentPrice)} TL</strong></td></tr>
</table>
<p><a href="${productUrl}" style="background:#0f172a;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Mağazaları karşılaştır</a></p>
<p style="font-size:12px;color:#94a3b8;margin-top:32px">Bu e-postayı Piinti'de fiyat alarmı kurduğunuz için aldınız. Fiyatlar mağazalarda değişebilir; satın almadan önce mağaza sayfasını kontrol edin.<br>
<a href="${unsubscribeUrl}" style="color:#94a3b8">Bu alarmı kapat</a></p>
</body></html>`;
  return { subject, html, text };
}

export class ResendEmailProvider implements INotificationProvider {
  static isConfigured(): boolean {
    return Boolean(process.env.RESEND_API_KEY && process.env.ALERT_FROM_EMAIL && linkSecret());
  }

  async send(notification: AlertNotification): Promise<boolean> {
    if (!ResendEmailProvider.isConfigured()) {
      console.warn('[ResendEmailProvider] RESEND_API_KEY / ALERT_FROM_EMAIL / ALERT_LINK_SECRET eksik; e-posta gönderilmedi.');
      return false;
    }
    const mail = buildAlertEmail(notification);
    if (!mail) return false;
    const unsubscribeUrl = mail.text.split('\n').pop()!.replace('Bu alarmı kapatmak için: ', '');
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.ALERT_FROM_EMAIL,
        to: [notification.email],
        // Kullanıcı e-postayı yanıtlarsa destek kutusuna düşsün (gönderen adres yanıt almıyor olabilir).
        reply_to: process.env.ALERT_REPLY_TO || SUPPORT_EMAIL,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>` },
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      console.error('[ResendEmailProvider] Gönderilemedi:', res.status, await res.text().catch(() => ''));
      return false;
    }
    return true;
  }
}

/** Yapılandırma yokken kullanılan sağlayıcı: hiçbir şey göndermez, "gönderildi" de demez. */
export class NoopNotificationProvider implements INotificationProvider {
  async send(notification: AlertNotification): Promise<boolean> {
    console.warn(`[NoopNotificationProvider] Bildirim kanalı yok, gönderilmedi: alarm ${notification.alertId}`);
    return false;
  }
}

/** @deprecated Eski ad; ResendEmailProvider kullanın. Geriye dönük uyumluluk için duruyor. */
export const EmailNotificationProvider = ResendEmailProvider;
