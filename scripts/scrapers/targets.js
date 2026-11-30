// scripts/scrapers/targets.js
// Küçük mağaza scraper'ları için hedef listesi: dry-run-merge-report.js'in ürettiği targets.csv
// (1-2 mağazada olan ürünler + o ürünü başka mağazada bulmak için arama sorgusu, model kodu varsa o).
// Arama sonucu yalnızca HEDEF ürünle eşleşirse kabul edilir; böylece genel kelime aramasındaki gibi
// alakasız ürünler açılmaz, fiyat doğrudan hedef ürüne yazılır.
const fs = require('fs');
const path = require('path');
const matching = require('../../lib/matching/product-matching');

const DEFAULT_TARGETS = path.resolve(__dirname, '../../dry-run-output/targets.csv');

/** targets.csv → [{ productId, stores: string[], query }] */
function parseTargetsCsv(text) {
  return text
    .replace(/^﻿/, '')
    .split(/\r?\n/)
    .slice(1)
    .filter((l) => l.trim())
    .map((line) => {
      const i = line.indexOf(',');
      // geri kalan iki alan JSON.stringify ile yazıldı: "a + b","sorgu"
      const [stores, query] = JSON.parse(`[${line.slice(i + 1)}]`);
      return { productId: line.slice(0, i), stores: stores.split(' + ').map((s) => s.trim()), query };
    });
}

/** Sorgu bir model kodu içeriyor mu (harf + rakam birlikte)? Başlık parçası olan yedek sorgular elenir. */
function isModelCodeQuery(query) {
  return String(query)
    .split(/\s+/)
    .some((t) => /[a-z]/i.test(t) && /\d/.test(t) && t.length >= 3);
}

function loadTargets(file = DEFAULT_TARGETS, { storeName, onlyModelCodes = true, limit } = {}) {
  if (!fs.existsSync(file)) {
    throw new Error(`targets.csv bulunamadı: ${file}\nÖnce: node scripts/dry-run-merge-report.js`);
  }
  let rows = parseTargetsCsv(fs.readFileSync(file, 'utf8'));
  if (storeName) rows = rows.filter((r) => !r.stores.some((s) => s.toLowerCase() === storeName.toLowerCase()));
  if (onlyModelCodes) rows = rows.filter((r) => isModelCodeQuery(r.query));
  return limit ? rows.slice(0, limit) : rows;
}

/**
 * Arama sonuçlarından hedef ürünle eşleşen en iyisini seçer (ortak eşleştirme kuralları).
 * @param {{title: string, brand?: string|null, barcode?: string|null}} target
 * @param {Array<{title: string, brand?: string|null, barcode?: string|null}>} results
 */
function pickMatchingResult(target, results) {
  const fpTarget = matching.fingerprint(target);
  let best = null;
  for (const r of results) {
    if (!r || !r.title) continue;
    const res = matching.compareFingerprints(fpTarget, matching.fingerprint(r));
    if (!res.match) continue;
    const rank = (res.method === 'barcode' ? 3 : res.method === 'model_code' ? 2 : 1) + res.score;
    if (!best || rank > best.rank) best = { result: r, method: res.method, score: res.score, rank };
  }
  return best;
}

module.exports = { DEFAULT_TARGETS, parseTargetsCsv, isModelCodeQuery, loadTargets, pickMatchingResult };
