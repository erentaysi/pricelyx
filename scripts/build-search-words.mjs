// Arama yazım düzeltmesi için kelime sözlüğü (lib/search-words.json): ürün adlarındaki kelimeler ve kaç üründe geçtikleri.
// Yalnız harften oluşan, 3-20 harfli, en az 3 üründe geçen kelimeler. Türkçe karakterler lib/search.ts foldTr ile katlanır.
// Yalnız okur. Yeni markalar eklendikçe ayda bir yeniden çalıştırılabilir:  node scripts/build-search-words.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
require('dotenv').config({ path: '.env.local', quiet: true });
const { createClient } = require('@supabase/supabase-js');

const e = process.env;
const sb = createClient(e.NEXT_PUBLIC_SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY);
const FROM = 'İIıŞşÇçĞğÖöÜüÂâÎîÛûÉéÈèÁáÀà';
const TO = 'iiissccggoouuaaiiuueeeeaaaa';
const fold = (s) => [...String(s || '')].map((c) => { const i = FROM.indexOf(c); return i >= 0 ? TO[i] : c; }).join('').toLowerCase();

const counts = new Map();
let n = 0;
for (let o = 0; ; o += 1000) {
  const { data, error } = await sb.from('products').select('title').is('canonical_id', null).not('slug', 'is', null)
    .order('id').range(o, o + 999);
  if (error) throw new Error(error.message);
  for (const { title } of data) {
    n++;
    for (const w of new Set(fold(title).replace(/[^a-z0-9]+/g, ' ').trim().split(' '))) {
      if (/^[a-z]{3,20}$/.test(w)) counts.set(w, (counts.get(w) || 0) + 1);
    }
  }
  if (data.length < 1000) break;
}
const words = Object.fromEntries([...counts].filter(([, c]) => c >= 3).sort((a, b) => b[1] - a[1]));

// Marka adları (tek kelimelik): kısa kelimeler ("bosh", "apel") yalnız markaya düzeltilir, "reno" -> "renk" olmasın.
const brandNames = new Set();
for (let o = 0; ; o += 1000) {
  const { data, error } = await sb.from('brands').select('name').order('id').range(o, o + 999);
  if (error) throw new Error(error.message);
  for (const { name } of data) {
    const b = fold(name).replace(/[^a-z0-9]+/g, '');
    if (/^[a-z]{3,20}$/.test(b) && (words[b] || 0) >= 10) brandNames.add(b);
  }
  if (data.length < 1000) break;
}
for (const extra of ['iphone', 'ipad', 'macbook', 'airpods', 'galaxy', 'playstation', 'xbox', 'redmi']) if (words[extra]) brandNames.add(extra);
writeFileSync('lib/search-words.json', JSON.stringify({ words, brands: [...brandNames].sort() }));
console.log(`${n} ürün adı, ${Object.keys(words).length} kelime, ${brandNames.size} marka -> lib/search-words.json`);
