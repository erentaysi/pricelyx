const test = require('node:test');
const assert = require('node:assert');
const { readFileSync } = require('node:fs');

// lib/supabase.ts, Next'in okumaları ayrıca (ücretli) önbelleğe yazmasını next.internal ile kapatıyor.
// Next yükseltilip bu bayrak kalkarsa Vercel faturası sessizce yeniden büyür: bu test o zaman kırılır.
test('kurulu Next sürümü next.internal bayrağını tanıyor', () => {
  const src = readFileSync(require.resolve('next/dist/server/lib/patch-fetch.js'), 'utf8');
  assert.match(src, /if \(isInternal\) return originFetch\(input, init\)/);
});

test('genel Supabase istemcisi bayrağı kullanıyor', () => {
  assert.match(readFileSync('lib/supabase.ts', 'utf8'), /next: \{ internal: true \}/);
});
