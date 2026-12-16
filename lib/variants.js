/**
 * Varyant seçici (yol haritası 2.1). Veride varyant alanı yok; seçenekler ürün adından çıkarılır.
 * İki ürün aynı ürünün seçeneğidir ancak: aynı marka + aynı kategori + adları renk ve ölçü
 * (GB, ml, kg...) dışında BİREBİR aynı. Model kodu farklıysa (DST5020 / DST5030) ayrı üründür.
 * Ürünün kendi rengi ya da ölçüsü adında yazmıyorsa seçenek gösterilmez (neyi seçtiğini adlandıramayız).
 * Yalnız rengi farklı ürünlerde fiyat 1,5 kattan fazla ayrıysa seçenek sayılmaz (adında yazmayan boyut/set farkı).
 * 15 Aralık 2026: farklı mağazalar aynı ürünü farklı adlandırır ("Kumtel LX-6331 Fanlı Isıtıcı - Bej" /
 * "Kumtel 2000 W ... Fanlı Isıtıcı Mavi LX-6331"). Adlar tutmasa da aynı model kodu (LX6331) varsa ve ikisi de
 * aksesuar değilse (ya da ikisi de aksesuarsa) aynı ürünün seçeneği sayılır.
 */

const FROM = 'İIıŞşÇçĞğÖöÜüÂâÎîÛûÉéÈèÁáÀà';
const TO = 'iiissccggoouuaaiiuueeeeaaaa';
function fold(s) {
  let out = '';
  for (const ch of String(s || '')) {
    const i = FROM.indexOf(ch);
    out += i >= 0 ? TO[i] : ch;
  }
  return out.toLowerCase();
}

// katlanmış yazım -> görünen ad. "kahve" yok: "Kahve Makinesi" renk değildir.
const COLORS = {
  siyah: 'Siyah', beyaz: 'Beyaz', kirmizi: 'Kırmızı', mavi: 'Mavi', lacivert: 'Lacivert', yesil: 'Yeşil',
  sari: 'Sarı', turuncu: 'Turuncu', mor: 'Mor', pembe: 'Pembe', gri: 'Gri', bej: 'Bej', kahverengi: 'Kahverengi',
  krem: 'Krem', ekru: 'Ekru', haki: 'Haki', bordo: 'Bordo', antrasit: 'Antrasit', fusya: 'Fuşya', lila: 'Lila',
  turkuaz: 'Turkuaz', petrol: 'Petrol', gumus: 'Gümüş', altin: 'Altın', vizon: 'Vizon', taba: 'Taba',
  indigo: 'İndigo', mint: 'Mint', somon: 'Somon', pudra: 'Pudra', hardal: 'Hardal', seffaf: 'Şeffaf',
  // İngilizce adlar Türkçe karşılığına: bir mağaza "Black", öteki "Siyah" yazınca iki ayrı seçenek çıkmasın (16 Aralık 2026).
  black: 'Siyah', white: 'Beyaz', red: 'Kırmızı', blue: 'Mavi', navy: 'Lacivert', green: 'Yeşil', grey: 'Gri',
  gray: 'Gri', pink: 'Pembe', beige: 'Bej', brown: 'Kahverengi', silver: 'Gümüş', gold: 'Altın',
};
const MODS = { acik: 'Açık', koyu: 'Koyu' };
const UNITS = { gb: 'GB', tb: 'TB', ml: 'ml', cl: 'cl', lt: 'L', l: 'L', kg: 'kg', gr: 'g', g: 'g' };
const MEASURE = /(?<![a-z0-9.,])(\d+(?:[.,]\d+)?)\s?(gb|tb|ml|cl|lt|l|kg|gr|g)(?![a-z0-9])/g;

// Genel kısaltmalar model kodu sayılmaz (RTX4050, USB3, DDR5...).
const GENERIC_CODE = /^(rtx|gtx|rx|ddr|lpddr|usb|hdmi|pcie|wifi|ax|be|ac|ip|ipx|cat|sn|core|ryzen|gen|led|fhd|uhd|qhd|wqhd|hz|mah|no|pro|max|plus|mini|series|seri)\d/;
const ACCESSORY = /(?<![a-z])(uyumlu|yedek|filtre|filtresi|torba|torbasi|aparat|aparati|kilif|kilifi|kapak|kordon|kayis|adaptor|sarj aleti|batarya|pil|bataryasi|fircasi|ucu|basligi|hortum|boru|borusu|kablo|kablosu|cam|ekran koruyucu|aksesuar)(?![a-z])/;

/** Addaki model kodu, katlanmış ve noktalamasız ("LX-6331" -> "lx6331"); yoksa ''. */
function modelCode(title) {
  const t = fold(title);
  // Ek dahil: Nike "FV9952-101" ile "FV9952-106" farklı renk, Asus "FX607VU-RL144" ile "-RL142" farklı model.
  const re = /(?<![a-z0-9])([a-z]{1,5}-?\d{3,6}[a-z0-9]{0,8}(?:[-/][a-z0-9]{1,8})?)(?![a-z0-9])/g;
  let m;
  while ((m = re.exec(t))) {
    const c = m[1].replace(/[-/]/g, '');
    if (c.length >= 5 && !GENERIC_CODE.test(c) && !MEASURE_CODE.test(c)) return c;
  }
  return '';
}
const MEASURE_CODE = /^(gb|tb|ml|cl|lt|kg|gr|w|v|cm|mm)\d/;

/** { key, label, colors, measures }: key = renk ve ölçü çıkarılmış ad, label = "Lacivert / Yeşil · 1,5 kg". */
function variantOf(title) {
  let t = fold(title);
  const measures = [];
  t = t.replace(MEASURE, (_, n, u) => {
    measures.push(`${n.replace('.', ',')} ${UNITS[u]}`);
    return ' ';
  });
  const toks = t.split(/[^a-z0-9]+/).filter(Boolean);
  const colors = [];
  const rest = [];
  for (let i = 0; i < toks.length; i++) {
    const w = toks[i];
    // Ad markayla başlar: ilk kelimedeki renk markanın parçasıdır ("Black Shark", "Red Bull"), renk değil.
    if (i === 0) { rest.push(w); continue; }
    if (MODS[w] && COLORS[toks[i + 1]]) { colors.push(`${MODS[w]} ${COLORS[toks[i + 1]].toLocaleLowerCase('tr')}`); i++; continue; }
    if (w === 'cok' && toks[i + 1] === 'renkli') { colors.push('Çok renkli'); i++; continue; }
    if (COLORS[w]) { colors.push(COLORS[w]); continue; }
    rest.push(w);
  }
  const label = [Array.from(new Set(colors)).join(' / '), Array.from(new Set(measures)).join(' · ')].filter(Boolean).join(' · ');
  return { key: rest.join(' '), label, colors, measures, code: modelCode(title), accessory: ACCESSORY.test(fold(title)) };
}

/** Ana ürünü bulmak için aranacak 3 kelime: anahtardaki en uzun (en ayırt edici) kelimeler. */
function searchWords(key) {
  return Array.from(new Set(key.split(' ').filter((w) => w.length >= 3)))
    .sort((a, b) => b.length - a.length)
    .slice(0, 3);
}

/**
 * Adaylardan seçenek listesi: aynı anahtar, farklı etiket. Aynı etiketten birden çok ürün varsa
 * en ucuz olan, eşitse daha çok mağazada olan kalır. Seçenek yoksa boş dizi.
 * candidates: { id, slug, title, best_price, store_count }[] (mevcut ürün dahil olabilir)
 */
function buildVariantOptions(current, candidates, max = 12) {
  const me = variantOf(current.title);
  if (!me.label || !me.key) return [];
  const byLabel = new Map();
  byLabel.set(me.label, { ...current, label: me.label, current: true });
  for (const c of candidates || []) {
    if (!c || c.id === current.id || !c.slug || c.best_price == null) continue;
    const v = variantOf(c.title);
    const sameName = v.key === me.key;
    const sameCode = !!me.code && v.code === me.code && v.accessory === me.accessory;
    if ((!sameName && !sameCode) || !v.label || v.label === me.label) continue;
    // Yalnız renk farklıysa fiyat da yakın olmalı: 90 TL'lik mavi ile 660 TL'lik yeşil aynı ürünün rengi
    // değil, büyük olasılıkla adında yazmayan başka boyut ya da set. Ölçü farklıysa (1,5 kg / 15 kg) fark serbest.
    const sameMeasure = v.measures.join('|') === me.measures.join('|');
    const a = Number(c.best_price), b = Number(current.best_price);
    if (sameMeasure && a > 0 && b > 0 && Math.max(a, b) / Math.min(a, b) > 1.5) continue;
    // Aynı renkten birden çok kart: o rengin en ucuz fiyatı gösterilir, eşitse daha çok mağazalı olan.
    const prev = byLabel.get(v.label);
    const better = !prev || (!prev.current && (Number(c.best_price) < Number(prev.best_price)
      || (Number(c.best_price) === Number(prev.best_price) && (c.store_count || 0) > (prev.store_count || 0))));
    if (better) byLabel.set(v.label, { ...c, label: v.label, current: false });
  }
  if (byLabel.size < 2) return [];
  return Array.from(byLabel.values())
    .sort((a, b) => a.label.localeCompare(b.label, 'tr', { numeric: true }))
    .slice(0, max);
}

module.exports = { variantOf, searchWords, buildVariantOptions, modelCode };
