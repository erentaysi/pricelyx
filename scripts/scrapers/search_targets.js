// scripts/scrapers/search_targets.js
// Küçük mağazalarda genel kelime/kategori yerine targets.csv'deki MODEL KODLARIYLA arar.
// Bulunan ürün hedefle eşleşirse fiyatı doğrudan hedef ürüne yazılır; yeni ürün açılmaz.
//
// Kullanım:
//   node scripts/scrapers/search_targets.js --store ebebek [--targets dry-run-output/targets.csv] [--limit 50] [--dry-run]
//   mağazalar: civil, joker, ebebek, toyzz  (kanz: arama adresi henüz belirlenmedi)
// --dry-run: veritabanına yazmaz, yalnızca ne eşleşeceğini yazdırır.
require('dotenv').config({ path: './.env.local', quiet: true });
const { createClient } = require('@supabase/supabase-js');
const { upsertPriceAndHistory, parsePrice } = require('./price_helper');
const { loadTargets, pickMatchingResult, DEFAULT_TARGETS } = require('./targets');

function arg(name, def) {
  const i = process.argv.indexOf(name);
  return i !== -1 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : def;
}
const DRY_RUN = process.argv.includes('--dry-run');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jitter = (min, max) => sleep(min + Math.floor(Math.random() * (max - min)));

// Shopify mağazaları: tahmini arama JSON'u (tarayıcı gerekmez). 429'da mağaza o gün bırakılır.
function shopifySearch(base) {
  return async (query) => {
    const res = await fetch(`${base}/search/suggest.json?q=${encodeURIComponent(query)}&resources[type]=product&resources[limit]=10`, {
      headers: { 'User-Agent': 'PiintiBot/1.0 (+https://piinti.com)' },
    });
    if (res.status === 429) throw Object.assign(new Error('429 rate limit'), { rateLimited: true });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const products = json?.resources?.results?.products || [];
    return products.map((p) => ({
      title: p.title,
      brand: p.vendor || null,
      price: p.price,
      url: p.url ? new URL(p.url.split('?')[0], base).toString() : null,
      image: p.image || null,
      inStock: p.available !== false,
    }));
  };
}

// Tarayıcı gerektiren mağazalar: seçiciler mevcut kategori scraper'larından alındı.
function browserSearch({ searchUrl, origin, extract }) {
  let browser, page;
  const fn = async (query) => {
    if (!page) {
      const puppeteer = require('puppeteer-extra');
      puppeteer.use(require('puppeteer-extra-plugin-stealth')());
      browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'] });
      page = await browser.newPage();
      await page.setViewport({ width: 1366, height: 768 });
    }
    const res = await page.goto(searchUrl(query), { waitUntil: 'networkidle2', timeout: 45000 });
    if (res && res.status() === 429) throw Object.assign(new Error('429 rate limit'), { rateLimited: true });
    const items = await page.evaluate(extract);
    return items.map((it) => ({
      ...it,
      url: it.url && !it.url.startsWith('http') ? origin + it.url : it.url,
      inStock: true,
    }));
  };
  fn.close = async () => browser && browser.close();
  return fn;
}

const STORES = {
  civil: { vendorName: 'Civil', search: shopifySearch('https://www.civilim.com'), delay: [5000, 8000] },
  joker: { vendorName: 'Joker', search: shopifySearch('https://www.joker.com.tr'), delay: [5000, 8000] },
  ebebek: {
    vendorName: 'e-bebek',
    delay: [3000, 6000],
    search: browserSearch({
      origin: 'https://www.e-bebek.com',
      searchUrl: (q) => `https://www.e-bebek.com/search?text=${encodeURIComponent(q)}`,
      extract: () =>
        Array.from(document.querySelectorAll('cx-product-list-item')).slice(0, 10).map((n) => {
          const a = n.querySelector('.product-item-anchor');
          return {
            title: a ? (a.getAttribute('title') || a.innerText).trim() : null,
            url: a ? a.getAttribute('href') : null,
            price: n.querySelector('.cx-product-price')?.innerText || null,
            brand: n.querySelector('.brand-name')?.innerText?.trim() || null,
          };
        }),
    }),
  },
  toyzz: {
    vendorName: 'Toyzz Shop',
    delay: [3000, 6000],
    search: browserSearch({
      origin: 'https://www.toyzzshop.com',
      searchUrl: (q) => `https://www.toyzzshop.com/arama?q=${encodeURIComponent(q)}`,
      extract: () =>
        Array.from(document.querySelectorAll('a'))
          .filter((a) => a.querySelector('div[class*="_product_container"]'))
          .slice(0, 10)
          .map((a) => ({
            title: a.querySelector('span.line-clamp-2')?.innerText?.trim() || null,
            url: a.getAttribute('href'),
            price: Array.from(a.querySelectorAll('p, span')).map((e) => e.innerText).find((t) => t && t.includes('TL')) || null,
            brand: null,
          })),
    }),
  },
  // kanz: arama adresi bulunamadı (/arama ve /search 404). Belirlenince buraya eklenir.
};

async function run() {
  const storeKey = arg('--store');
  const store = STORES[storeKey];
  if (!store) {
    console.error(`--store gerekli: ${Object.keys(STORES).join(', ')}`);
    process.exit(1);
  }

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  const { data: vendor } = await supabase.from('vendors').select('id, name').eq('name', store.vendorName).maybeSingle();
  if (!vendor) {
    console.error(`"${store.vendorName}" mağazası vendors tablosunda yok; önce admin panelinden ekleyin.`);
    process.exit(1);
  }

  const limit = Number(arg('--limit', 0)) || undefined;
  const targets = loadTargets(arg('--targets', DEFAULT_TARGETS), { storeName: store.vendorName, limit });
  console.log(`🎯 ${store.vendorName}: ${targets.length} hedef (model koduyla)${DRY_RUN ? ' [DRY-RUN]' : ''}`);

  // Hedef ürünlerin başlık/marka/barkod bilgisi (eşleşmeyi doğrulamak için)
  const info = new Map();
  for (let i = 0; i < targets.length; i += 200) {
    const ids = targets.slice(i, i + 200).map((t) => t.productId);
    const { data } = await supabase.from('products').select('id, title, barcode, brands(name)').in('id', ids);
    for (const p of data || []) info.set(p.id, { title: p.title, barcode: p.barcode, brand: p.brands?.name || null });
  }

  let searched = 0, found = 0, written = 0;
  try {
    for (const t of targets) {
      const target = info.get(t.productId);
      if (!target) continue;
      let results;
      try {
        results = await store.search(t.query);
      } catch (e) {
        if (e.rateLimited) {
          console.warn('⛔ 429: mağaza bugün için bırakıldı.');
          break;
        }
        console.warn(`[ARAMA HATASI] "${t.query}": ${e.message}`);
        results = [];
      }
      searched++;

      const best = pickMatchingResult(target, results);
      const price = best ? parsePrice(best.result.price) : null;
      if (best && price && best.result.url) {
        found++;
        console.log(`🔗 [${best.method}] "${t.query}" → ${best.result.title.slice(0, 60)} = ${price} TL`);
        if (!DRY_RUN) {
          const res = await upsertPriceAndHistory(supabase, t.productId, vendor.id, price, best.result.url, best.result.inStock);
          if (res.success) written++;
          else console.warn(`[FİYAT HATASI] ${res.error}`);
        }
      }
      await jitter(...store.delay);
    }
  } finally {
    if (store.search.close) await store.search.close();
  }
  console.log(`\n✅ Aranan ${searched}, eşleşen ${found}, yazılan ${written}${DRY_RUN ? ' (dry-run, yazılmadı)' : ''}.`);
}

if (require.main === module) run().catch((e) => { console.error(e); process.exit(1); });

module.exports = { STORES };
