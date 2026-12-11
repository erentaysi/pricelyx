/**
 * Teknik özellikler (yol haritası 1.4). Yalnız kaynaktan okunur, tahmin yapılmaz:
 *  - mağazanın ürün sayfasındaki schema.org Product verisi (additionalProperty, color, material, weight...)
 *  - mağaza feed'indeki öznitelikler (g:color, g:material, g:size, g:product_detail, g:mpn)
 *  - ürün adında açıkça yazan değerler (2400 W, 256 GB, 8 GB RAM, 55 inç, 500 ml, RTX 4060)
 * Kaynağı olmayan özellik boş kalır. Aksesuar başlıklarından (kılıf, filtre...) ad kaynaklı özellik çıkarılmaz:
 * "iPhone 15 kılıfı 6.1 inç" kılıfın değil telefonun ekranıdır.
 */

const MAX_KEYS = 25;

function clean(v) {
  if (v == null) return null;
  if (typeof v === 'object') v = v.name || v['@value'] || v.value || null;
  if (v == null) return null;
  const s = String(v).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return s && s.length <= 120 ? s : null;
}

function label(name) {
  const s = clean(name);
  if (!s || s.length > 40) return null;
  return s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1);
}

function put(out, key, value) {
  const k = label(key);
  const v = clean(value);
  if (!k || !v || Object.keys(out).length >= MAX_KEYS) return;
  if (!(k in out)) out[k] = v;
}

/** schema.org Product düğümünden özellikler. */
function specsFromJsonLd(product) {
  const out = {};
  if (!product || typeof product !== 'object') return out;
  for (const p of [].concat(product.additionalProperty || [])) {
    if (p && typeof p === 'object') {
      const unit = clean(p.unitText);
      const val = clean(p.value);
      put(out, p.name, val && unit && !val.endsWith(unit) ? `${val} ${unit}` : val);
    }
  }
  put(out, 'Renk', product.color);
  put(out, 'Malzeme', product.material);
  put(out, 'Beden', product.size);
  if (product.weight) {
    const w = product.weight;
    const val = typeof w === 'object' ? [clean(w.value), clean(w.unitText || w.unitCode)].filter(Boolean).join(' ') : clean(w);
    put(out, 'Ağırlık', val);
  }
  put(out, 'Model', product.model && typeof product.model === 'object' ? product.model.name : product.model);
  put(out, 'Model kodu', product.mpn);
  return out;
}

/** Google Shopping biçimli feed ürününden özellikler (ayrıştırılmış XML düğümü). */
function specsFromFeed(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  const t = (k) => {
    const v = raw[k];
    if (v == null) return null;
    if (typeof v === 'object' && !Array.isArray(v)) return v['#text'] ?? null;
    return Array.isArray(v) ? v[0] : v;
  };
  put(out, 'Renk', t('g:color'));
  put(out, 'Malzeme', t('g:material'));
  put(out, 'Beden', t('g:size'));
  put(out, 'Desen', t('g:pattern'));
  put(out, 'Model kodu', t('g:mpn'));
  for (const d of [].concat(raw['g:product_detail'] || [])) {
    if (d && typeof d === 'object') put(out, d['g:attribute_name'], d['g:attribute_value']);
  }
  return out;
}

const fold = (s) => String(s || '')
  .replace(/[İI]/g, 'i').replace(/ı/g, 'i').toLowerCase()
  .replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ö/g, 'o').replace(/ü/g, 'u');

const num = (s) => s.replace(',', '.');
const trNum = (s) => s.replace('.', ',');

/** Ürün adında açıkça yazan teknik değerler. Belirsiz olan (hangi GB'nin RAM olduğu belli değilse) alınmaz. */
function specsFromTitle(title, { accessory = false } = {}) {
  const out = {};
  if (!title || accessory) return out;
  const t = ` ${fold(title)} `;

  const watts = [...t.matchAll(/[^a-z0-9.,](\d{2,5})\s*(?:w|watt)(?![a-z0-9])/g)].map((m) => m[1]);
  if (new Set(watts).size === 1) out['Güç'] = `${watts[0]} W`;

  const ram = [...t.matchAll(/[^a-z0-9.,](\d{1,3})\s*gb\s*(?:ram|ddr\d|lpddr\d|bellek)/g)].map((m) => m[1]);
  if (new Set(ram).size === 1) out['RAM'] = `${ram[0]} GB`;

  const storage = new Set();
  for (const m of t.matchAll(/[^a-z0-9.,](\d{1,4})\s*(gb|tb)(?![a-z0-9])(?!\s*(?:ram|ddr|lpddr|bellek))/g)) {
    const n = Number(m[1]);
    if (m[2] === 'tb' && n >= 1 && n <= 20) storage.add(`${n} TB`);
    else if (m[2] === 'gb' && [32, 64, 128, 256, 512].includes(n) && !(ram.length && ram.includes(m[1]))) storage.add(`${n} GB`);
  }
  if (storage.size === 1) out['Depolama'] = [...storage][0];

  const inch = [...t.matchAll(/[^a-z0-9.,](\d{1,3}(?:[.,]\d)?)\s*(?:inc|inch|"|″|'')(?![a-z0-9])/g)].map((m) => num(m[1]));
  if (new Set(inch).size === 1 && Number(inch[0]) >= 1 && Number(inch[0]) <= 120) out['Ekran boyutu'] = `${trNum(inch[0])} inç`;

  const ml = [...t.matchAll(/[^a-z0-9.,](\d{1,4})\s*ml(?![a-z0-9])/g)].map((m) => m[1]);
  const lt = [...t.matchAll(/[^a-z0-9.,](\d{1,3}(?:[.,]\d{1,2})?)\s*(?:lt|litre|l)(?![a-z0-9])/g)].map((m) => num(m[1]));
  if (new Set(ml).size === 1 && !lt.length) out['Hacim'] = `${ml[0]} ml`;
  else if (new Set(lt).size === 1 && !ml.length && Number(lt[0]) > 0 && Number(lt[0]) <= 1000) out['Hacim'] = `${trNum(lt[0])} L`;

  const gpu = [...t.matchAll(/[^a-z0-9](rtx|gtx|rx)\s*-?\s*(\d{4})(?:\s*(ti|super|xt))?(?![0-9])/g)]
    .map((m) => `${m[1].toUpperCase()} ${m[2]}${m[3] ? ` ${m[3] === 'ti' ? 'Ti' : m[3].toUpperCase()}` : ''}`);
  if (new Set(gpu).size === 1) out['Ekran kartı'] = gpu[0];

  return out;
}

/** Kayıtlı özellikler önce gelir; ad kaynaklı değerler yalnız eksik başlıkları doldurur. */
function mergeSpecs(stored, fromTitle) {
  const out = {};
  if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
    for (const [k, v] of Object.entries(stored)) put(out, k, v);
  }
  const lower = new Set(Object.keys(out).map((k) => fold(k)));
  for (const [k, v] of Object.entries(fromTitle || {})) if (!lower.has(fold(k))) put(out, k, v);
  return out;
}

module.exports = { specsFromJsonLd, specsFromFeed, specsFromTitle, mergeSpecs };
