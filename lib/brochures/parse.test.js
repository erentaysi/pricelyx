// Çalıştır: npm run test:brochures
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseBim, parseSok, parsePeriod } = require('./parse');
const now = new Date('2026-12-22T09:00:00Z');
const iso = (p) => p && [p.start, p.end].map((x) => x && new Date(x).toISOString().slice(0, 10));

test('tarih biçimleri', () => {
  assert.deepEqual(iso(parsePeriod('22 Aralık Salı', now)), ['2026-12-22', null]);
  assert.deepEqual(iso(parsePeriod('01-31 Aralık', now)), ['2026-12-01', '2026-12-31']);
  assert.deepEqual(iso(parsePeriod('29 Kasım-28 Aralık', now)), ['2026-11-29', '2026-12-28']);
  assert.deepEqual(iso(parsePeriod('16 Aralık 2026 - 5 Ocak 2027', now)), ['2026-12-16', '2027-01-05']);
  assert.deepEqual(iso(parsePeriod('26 Aralık-8 Ocak', now)), ['2026-12-26', '2027-01-08']);
  assert.deepEqual(iso(parsePeriod('2 Ocak Cumartesi', now)), ['2027-01-02', null]);
  assert.deepEqual(iso(parsePeriod('26 Aralık-8 Ocak', new Date('2027-01-05T09:00:00Z'))), ['2026-12-26', '2027-01-08']);
  assert.equal(parsePeriod('Yakında', now), null);
});

const cell = (k, t) => `<td class="link"><a href="/Categories/680/afisler.aspx?top=1&Bim_AfisKey=${k}">${t}</a></td>`;
const bim = `<div class="subMenu afis" style="x"><table class="table"><tr><th class="title">Aktüel</th><th class="title">İndirim</th></tr>
<tr>${cell(1, '15 Aralık Salı')}${cell(2, '01-31 Aralık')}</tr><tr>${cell(3, '22 Aralık Salı')}<td></td></tr><tr>${cell(4, '25 Aralık Cuma')}${cell(5, '1-20 Aralık')}</tr></table></div>`;

test('BİM: tür sütun başlığından, geçmiş afişler çıkar, gelecek işaretlenir', () => {
  assert.deepEqual(parseBim(bim, now).map((b) => [b.title, b.date, b.upcoming]), [
    ['Aktüel', '22 Aralık Salı', false], ['İndirim', '01-31 Aralık', false], ['Aktüel', '25 Aralık Cuma', true]]);
  assert.equal(parseBim(bim, now)[0].url, 'https://www.bim.com.tr/Categories/680/afisler.aspx?top=1&Bim_AfisKey=3');
  assert.equal(parseBim(bim, new Date('2026-12-21T21:30:00Z')).length, 3); // Türkiye'de gün 22 Aralık oldu
});

test('ŞOK: PDF kartları; tanınmayan sayfa boş döner', () => {
  const s = '<a href="/uploads/pdf/a.pdf" class="bc-aktual-card"><h3 class="aktual-card-title x">Haftanın<br/>Fırsatları</h3><div class="aktual-card-date y">16 Aralık 2026 - 5 Ocak 2027</div></a>';
  assert.deepEqual(parseSok(s, now), [{ title: 'Haftanın Fırsatları', date: '16 Aralık 2026 - 5 Ocak 2027', url: 'https://kurumsal.sokmarket.com.tr/uploads/pdf/a.pdf', upcoming: false }]);
  assert.deepEqual(parseSok(s, new Date('2027-01-07T09:00:00Z')), []);
  assert.deepEqual(parseBim('<html></html>', now), []);
});
