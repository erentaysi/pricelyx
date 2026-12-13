// Çalıştır: npm run test:report
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGoogleReport, reportWeeks } from './google-report.ts';

const ENV = { clientId: 'i', clientSecret: 's', refreshToken: 'r', gaProperty: '1' };
const WED = Date.parse('2026-12-16T06:15:00Z');
const res = (json, status = 200) => ({ ok: status < 400, status, json: async () => json });

test('çarşamba: bir önceki pazartesi-pazar haftası', () => {
  assert.deepEqual(reportWeeks(WED), { last: { start: '2026-12-07', end: '2026-12-13' }, prev: { start: '2026-11-30', end: '2026-12-06' } });
});

test('verisi tamamlanmamış hafta alınmaz', () => {
  assert.equal(reportWeeks(Date.parse('2026-12-15T06:00:00Z')).last.end, '2026-12-06'); // salı: pazar yalnız 2 gün önce
});

function google({ search = {}, empty = false } = {}) {
  return async (url, init) => {
    if (url.includes('oauth2')) return res({ access_token: 'a' });
    const b = JSON.parse(init.body);
    if (url.includes('analyticsdata')) {
      assert.equal(b.dimensionFilter.filter.stringFilter.value, 'TR');
      const last = b.dateRanges[0].startDate === '2026-12-07';
      return res(empty ? {} : { rows: [['Organic Search', last ? 100 : 60], ['AI Assistant', last ? 20 : 20]].map(([k, v]) => ({ dimensionValues: [{ value: k }], metricValues: [{ value: String(v) }] })) });
    }
    if (empty) return res({});
    if (b.dimensions[0] === 'query') return res({ rows: search.queries || [] });
    return res({ rows: [b.startDate === '2026-12-07' ? { clicks: 120, impressions: 5000, position: 15.04 } : { clicks: 80, impressions: 6250, position: 19.2 }] });
  };
}

test('rapor metni: değişimler ve listeler', async () => {
  const q = (key, clicks, impressions, position) => ({ keys: [key], clicks, impressions, position });
  const text = await buildGoogleReport(ENV, WED, google({ search: { queries: [
    q('ps5 pro', 1, 590, 12.6), q('benri', 4, 47, 6.6), q('uzak', 0, 900, 45), q('az görünen', 0, 3, 9),
  ] } }));
  assert.match(text, /7 Aralık - 13 Aralık/);
  assert.match(text, /tıklama: 120 \(▲ %50\), günde 17,1/);
  assert.match(text, /görünme: 5\.000 \(▼ %20\)/);
  assert.match(text, /sıra: 15,0 \(önceki 19,2/);
  assert.match(text, /ziyaret: 120 \(▲ %50\)/);
  assert.match(text, /asistanlardan: 20 \(aynı\)/);
  const [, near] = text.split('Öne itilebilecek aramalar:');
  assert.match(near, /ps5 pro: 12,6\. sıra/);
  assert.doesNotMatch(near, /benri|uzak|az görünen/);
});

test('veri boşsa da rapor çıkar', async () => {
  const text = await buildGoogleReport(ENV, WED, google({ empty: true }));
  assert.match(text, /tıklama: 0, günde 0,0/);
  assert.doesNotMatch(text, /NaN|Infinity|undefined/);
});

test('önceki hafta çok küçükse yüzde yazılmaz', async () => {
  const base = google();
  const text = await buildGoogleReport(ENV, WED, async (url, init) => {
    if (url.includes('analyticsdata') && JSON.parse(init.body).dateRanges[0].startDate !== '2026-12-07') {
      return res({ rows: [{ dimensionValues: [{ value: 'Direct' }], metricValues: [{ value: '2' }] }] });
    }
    return base(url, init);
  });
  assert.match(text, /ziyaret: 120\n/);
});

test('Google izni düşerse sebebi hatada yazar', async () => {
  await assert.rejects(
    buildGoogleReport(ENV, WED, async () => res({ error: 'invalid_grant', error_description: 'Token has been expired or revoked.' }, 400)),
    /Google izni 400: Token has been expired/,
  );
});
