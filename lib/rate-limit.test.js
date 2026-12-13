// Çalıştır: npm run test:clicks
const test = require('node:test');
const assert = require('node:assert/strict');
process.env.NEXT_PUBLIC_SUPABASE_URL ||= 'http://localhost:54321';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= 'test';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test';
const path = require('node:path');
const jiti = require('jiti')(__filename, { alias: { '@': path.join(__dirname, '..') } });
const { isFromOwnSite } = jiti('./rate-limit.ts');
const req = (headers) => new Request('https://www.piinti.com/api/click', { headers });

test('tıklama yalnız kendi sayfalarımızdan gelirse sayılır', () => {
  assert.equal(isFromOwnSite(req({ 'sec-fetch-site': 'same-origin' })), true);
  assert.equal(isFromOwnSite(req({ referer: 'https://www.piinti.com/urunler/x' })), true);
  assert.equal(isFromOwnSite(req({ referer: 'https://piinti.com/' })), true);
});

test('yönlendirensiz ya da başka siteden gelen istek sayılmaz', () => {
  assert.equal(isFromOwnSite(req({})), false);
  assert.equal(isFromOwnSite(req({ 'sec-fetch-site': 'none' })), false);
  assert.equal(isFromOwnSite(req({ 'sec-fetch-site': 'cross-site', referer: 'https://www.piinti.com/' })), false);
  assert.equal(isFromOwnSite(req({ referer: 'https://sahtepiinti.com/' })), false);
  assert.equal(isFromOwnSite(req({ referer: 'bozuk' })), false);
});
