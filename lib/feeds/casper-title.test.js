const test = require('node:test');
const assert = require('node:assert/strict');
const { casperTitle } = require('./casper-title');
const { fingerprint, compareFingerprints } = require('../matching/product-matching');

const C = 'https://www.casper.com.tr/';
const E650 = 'Excalibur E650 Masaüstü Oyun Bilgisayarı';
const G870 = 'Excalibur G870 Gaming Laptop';

test('donanım ve model kodu linkten eklenir', () => {
  assert.equal(casperTitle(E650, C + 'excalibur-e650-h-250k-dn50x-vre-intel-ultra-5-250kf-32gb-ddr5-ram-udimm-2tb-m2-gen4-2tb-m2-asus-6gb-rtx-3050-freedos-masaustu-oyun-bilgisayari-p-133-1'),
    'Casper Excalibur E650 Intel Core Ultra 5 250KF 32GB RAM 2TB + 2TB SSD 6GB RTX 3050 FreeDOS Masaüstü Oyun Bilgisayarı E65H.250K-DN50X-VRE');
  assert.equal(casperTitle(E650, C + 'excalibur-e650-l-147f-bn70x-0rg-i7-14700f-16gb-ddr5-ram-udimm-2tb-m2-gen4-2tb-m2-12gb-rtx5070-freedos-oyuncu-bilgisayari-p-133-1'),
    'Casper Excalibur E650 Intel Core i7-14700F 16GB RAM 2TB + 2TB SSD 12GB RTX 5070 FreeDOS Masaüstü Oyun Bilgisayarı E65L.147F-BN70X-0RG');
});

test('linkte yazmayan işlemci ve RAM model kodundan okunur', () => {
  assert.equal(casperTitle(G870, C + 'excalibur-g870-240h-ae60x-c-500gb-m2-8gb-rtx-5060-freedos-oyun-bilgisayari-p-137-10185883'),
    'Casper Excalibur G870 Intel Core 7 240H 12GB RAM 500GB SSD 8GB RTX 5060 FreeDOS Gaming Laptop G870.240H-AE60X-C');
  assert.equal(casperTitle('Casper Nirvana S200 Laptop Bilgisayar', C + 'casper-nirvana-s200-255h-ge00r-g-f-500gb-m2-win11-pro-notebook-p-189-10120495'),
    'Casper Nirvana S200 Intel Core Ultra 7 255H 48GB RAM 500GB SSD Windows 11 Pro Laptop Bilgisayar S200.255H-GE00R-G-F');
});

test('başka mağaza, donanımlı ad ve tanınmayan link değişmez', () => {
  const link = C + 'excalibur-g870-240h-ae60x-c-500gb-m2-8gb-rtx-5060-freedos-oyun-bilgisayari-p-137-10185883';
  assert.equal(casperTitle(G870, link.replace('casper.com.tr', 'trendyol.com')), G870);
  assert.equal(casperTitle(G870, null), G870);
  assert.equal(casperTitle(G870, C + 'kampanya'), G870);
  const full = 'Casper Excalibur G870 i7-13620H 16GB 1TB 8GB RTX5060 165Hz 15.6" Freedos G870.1362-BF60X-C';
  assert.equal(casperTitle(full, link), full);
  const mon = 'Excalibur 27’’ 300Hz Curved Gaming Monitör';
  assert.equal(casperTitle(mon, C + 'excalibur-e27fvc-e-27-curved-oyuncu-monitor-e27fvc-e-p-165-9787483'), mon);
  const once = casperTitle(G870, link);
  assert.equal(casperTitle(once, link), once); // iki kez uygulanınca bozulmaz
});

test('farklı model kodlu Casper başka mağazadaki karta bağlanmaz, aynı kodlu bağlanır', () => {
  const fp = (title, url) => fingerprint({ title, brand: 'Casper', url });
  // 24 GB + Windows 11 Pro, Trendyol'daki 32 GB + FreeDOS karta bağlanmıştı
  const url = C + 'excalibur-g870-1362-cq50r-c-i7-13620h-1tb-m2-8gb-rtx-5050-win11-pro-oyuncu-laptop-p-137-10118899';
  const t = casperTitle(G870, url);
  const other = (code, ram) => fp(`Excalibur G870 i7-13620H ${ram}GB 1TB 115W RTX5050 165HZ 15.6" Freedos Gaming Laptop ${code}`);
  assert.equal(compareFingerprints(fp(t, url), other('G870.1362-DF50X-C', 32)).match, false);
  const same = fp(`Casper Excalibur G870 Intel Core i7-13620H 24GB RAM 1TB SSD 8GB RTX 5050 Gaming Laptop G870.1362-CQ50R-C`);
  assert.equal(compareFingerprints(fp(t, url), same).match, true);
});
