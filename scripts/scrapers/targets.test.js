// Çalıştır: npm run test:scrapers  (scraper'ları ÇALIŞTIRMAZ, yalnızca hedef seçimi/eşleşme mantığını test eder)
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseTargetsCsv, isModelCodeQuery, pickMatchingResult } = require('./targets');

test('targets.csv okunur', () => {
  const rows = parseTargetsCsv('﻿product_id,current_stores,search_query\nabc,"Trendyol + Hepsiburada","jbl 525bt"\n');
  assert.deepEqual(rows, [{ productId: 'abc', stores: ['Trendyol', 'Hepsiburada'], query: 'jbl 525bt' }]);
});

test('yalnızca model kodlu sorgular', () => {
  assert.equal(isModelCodeQuery('jbl 525bt'), true);
  assert.equal(isModelCodeQuery('samsung vc07r302mvp'), true);
  assert.equal(isModelCodeQuery('Kablosuz Kulaklık Bluetooth Mikrofonlu'), false);
});

test('arama sonucu yalnızca hedefle eşleşirse seçilir', () => {
  const target = { title: 'JBL Tune 525BT Kablosuz Kulaküstü Kulaklık Siyah', brand: 'JBL' };
  const results = [
    { title: 'JBL Tune 720BT Kablosuz Kulaklık Siyah', brand: 'JBL' },
    { title: 'JBL Tune 525BT Bluetooth Kulaküstü Kulaklık Siyah', brand: 'JBL' },
  ];
  const best = pickMatchingResult(target, results);
  assert.ok(best);
  assert.match(best.result.title, /525BT/);
  assert.equal(pickMatchingResult(target, [results[0]]), null);
});
