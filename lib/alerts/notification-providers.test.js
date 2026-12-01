// Çalıştır: npm run test:alerts
const test = require('node:test');
const assert = require('node:assert/strict');
process.env.ALERT_LINK_SECRET = 'test-secret';
const jiti = require('jiti')(__filename, { alias: { '@': require('path').resolve(__dirname, '../..') } });
const { signAlertId, verifyAlertSignature, buildAlertEmail, ResendEmailProvider, NoopNotificationProvider } = jiti('./notification-providers.ts');

const n = { alertId: 'a1', email: 'x@y.co', productTitle: 'JBL <Tune> 520BT', productSlug: 'jbl-tune', currentPrice: 1499.9, targetPrice: 1600, alertType: 'target_price', priceDrop: 6 };

test('abonelikten çıkma imzası yalnızca kendi alarmında geçer', () => {
  const s = signAlertId('a1');
  assert.ok(verifyAlertSignature('a1', s));
  assert.ok(!verifyAlertSignature('a2', s));
  assert.ok(!verifyAlertSignature('a1', 'yanlis'));
});

test('e-posta: başlık kaçışlanır, ürün ve çıkış linki var', () => {
  const m = buildAlertEmail(n);
  assert.match(m.subject, /1\.499,9 TL/);
  assert.ok(m.html.includes('JBL &lt;Tune&gt; 520BT'));
  assert.ok(m.html.includes('/urunler/jbl-tune'));
  assert.ok(m.html.includes('/api/alerts/unsubscribe?id=a1&amp;s=') || m.html.includes('/api/alerts/unsubscribe?id=a1&s='));
});

test('ayar yokken hiçbir sağlayıcı "gönderildi" demez', async () => {
  delete process.env.RESEND_API_KEY;
  assert.equal(ResendEmailProvider.isConfigured(), false);
  assert.equal(await new ResendEmailProvider().send(n), false);
  assert.equal(await new NoopNotificationProvider().send(n), false);
});
