'use strict';
// Spor ve ayakkabı mağazalarının sayfaları (22 Aralık 2026). Sayfadaki fiyat doğru ama ad tek başına ürünü ayırt etmiyor:
//  - Her bedenin barkodu ayrı: iki mağaza farklı bedenin barkodunu verince aynı ayakkabı farklı ürün sanılıyor.
//    Bu yüzden barkod değil, üreticinin stil-renk kodu kullanılır (Nike HV8182-410, adidas IH9536, Puma 40073107).
//  - İlk beden tükenmişse sayfa "stokta yok" görünür: herhangi bir beden varsa ürün stoktadır.
//  - Kodu bulunamayan ürün yalnız ada bakılarak başka ürüne bağlanmaz (strictMatch).
const { foldTr } = require('../matching/product-matching');

const SPORT_HOSTS = {
  'korayspor.com': 'koray', 'superstep.com.tr': 'superstep', 'intersport.com.tr': 'intersport', 'barcin.com': 'barcin',
  'gozdespor.com': 'gozde', 'nike.com': 'nike', 'skechers.com.tr': 'skechers', 'salomon.com.tr': 'salomon',
  'instreet.com.tr': 'flo', 'lumberjack.com.tr': 'flo', 'reebok.com.tr': 'flo', // FLO grubu: üçünde de aynı 9 haneli ürün no
};
const HOST_BRAND = { 'nike.com': 'Nike', 'skechers.com.tr': 'Skechers', 'salomon.com.tr': 'Salomon', 'lumberjack.com.tr': 'Lumberjack', 'reebok.com.tr': 'Reebok' };
const TITLE_BRANDS = ['adidas', 'Nike', 'Puma', 'Salomon', 'New Balance', 'Under Armour', 'Asics', 'Converse', 'Vans', 'Skechers', 'Reebok',
  'Columbia', 'The North Face', 'Speedo', 'Herschel', 'Hummel', 'Lacoste', 'Timberland', 'Crocs', 'Hoka', 'On Running', 'Merrell'];

const hostOf = (url) => { try { return new URL(String(url)).hostname.replace(/^www\./, ''); } catch { return ''; } };
const sportStoreOf = (url) => SPORT_HOSTS[hostOf(url)] || null;
const plain = (s) => foldTr(s).replace(/[^a-z0-9]/g, '');

/** Mağazanın yazdığı stil kodunu diğer mağazaların yazımına çevirir: "34-400731.07" (Puma) → "40073107", "ID0478.-" → "ID0478". */
function styleCode(raw, brand) {
  let c = String(raw || '').trim().replace(/^34-(?=[A-Z0-9]{6})/i, '').replace(/[.-](?:-|X)?$/i, '').replace(/\./g, '-');
  if (/^puma$/i.test(brand || '')) c = c.replace(/^(\d{6})[-_ ](\d{2})$/, '$1$2');
  if (/^converse$/i.test(brand || '')) c = c.replace(/^([A-Z]?\d+[A-Z])-\d{3}$/i, '$1'); // sondaki sayı mağazanın iç renk no'su
  if (/^skechers$/i.test(brand || '')) c = c.replace(/^(\d{5,6}[A-Z]{0,3})-([A-Z]{2,5})$/i, '$1 $2');
  return c.replace(/\D/g, '').length >= 3 && c.length >= 5 && c.length <= 24 ? c : null;
}

/** Sayfadaki bedenler; yalnız aynı stil kodunun (aynı rengin) bedenleri. */
function sizesOf(nodes, sku) {
  const group = nodes.find((n) => [].concat(n['@type']).includes('ProductGroup') && Array.isArray(n.hasVariant));
  if (!group) return { group: null, sizes: [] };
  const sizes = group.hasVariant.filter((v) => v && v.offers && [].concat(v.offers)[0].availability && (!sku || !v.sku || String(v.sku) === sku)).map((v) => {
    const o = [].concat(v.offers)[0] || {};
    return { price: Number(o.price), inStock: /InStock|LimitedAvailability/i.test(String(o.availability || '')) };
  }).filter((v) => v.price > 0);
  return { group, sizes };
}

function rawCode(store, item, html, url) {
  if (store === 'flo') return (new URL(url).pathname.match(/-(\d{9})\/?$/) || [])[1];
  if (store === 'superstep') return (html.match(/integration_model_renk\\?":\\?"([^"\\]+)/) || [])[1];
  if (store === 'intersport') return (html.match(/ÜRÜN KODU:\s*<span>\s*([^<]+)/) || [])[1];
  if (store === 'barcin') return (html.match(/Ürün Kodu<\/span>\s*<span[^>]*>\s*([^<]+)/) || [])[1];
  if (store === 'nike') return (html.match(/"offers":\{"@type":"Offer","url":"[^"]+\/([A-Z0-9]+-\d{3})"/) || [])[1];
  return item.id; // Korayspor, Gözde Spor, Salomon, Skechers: sku = stil kodu
}

/** Sayfadan okunan ürünü siteye uygun hale getirir. Stil kodu okunamayan ürün alınmaz (null): başka ürünle karışır. */
function adaptSportItem(item, html, url, nodes) {
  const store = sportStoreOf(url);
  if (!store) return item;
  const out = { ...item, strictMatch: true, barcode: null };
  const { group, sizes } = sizesOf(nodes, item.id);
  if (sizes.length) {
    const open = sizes.filter((s) => s.inStock);
    out.inStock = open.length > 0;
    out.price = String(Math.min(...(open.length ? open : sizes).map((s) => s.price)));
  }

  let title = String((store !== 'nike' && group && group.name) || item.title).replace(/\s+/g, ' ').trim();
  if (store === 'nike') title = title.replace(/\s+-\s+[^-]*(?:\/[^-]*)*$/, ''); // " - Summit White/Phantom"
  let brand = HOST_BRAND[hostOf(url)] || item.brand || (group && group.brand && group.brand.name) || null;
  if (store === 'superstep') { // marka alanında mağazanın adı var; asıl marka kategori alanında, büyük harfle
    const node = nodes.find((n) => [].concat(n['@type']).includes('Product') && n.category);
    const cat = node ? String(node.category).trim() : '';
    const words = title.split(' ').slice(0, cat.split(' ').length).join(' ');
    brand = cat ? (plain(words) === plain(cat) ? words : cat) : null;
  }
  if (!out.image && group) out.image = [].concat(group.image || []).find((x) => typeof x === 'string') || null;
  if (!brand) brand = TITLE_BRANDS.find((b) => foldTr(title).startsWith(foldTr(b) + ' ')) || null;
  // "CLIMASALOMON" marka adı sayılmaz: marka ayrı kelime olarak aranır
  if (brand && !foldTr(title).replace(/[^a-z0-9]+/g, ' ').match(new RegExp(`(^| )${foldTr(brand).replace(/[^a-z0-9]+/g, ' ').trim()}( |$)`))) title = `${brand} ${title}`;

  const code = styleCode(rawCode(store, item, html, url), brand);
  if (!code) return null;
  if (!plain(title).includes(plain(code))) {
    const base = code.split(/[- ]/)[0];
    if (base.length >= 5 && title.toLowerCase().endsWith(' ' + base.toLowerCase())) title = title.slice(0, -base.length - 1);
    title = `${title} ${code}`;
  }
  out.title = title;
  out.brand = brand;
  if (/^funko\b/i.test(title)) { out.categorySlug = 'oyuncak'; out.categoryForced = true; }
  return out;
}

/**
 * Linkteki stil kodu adayları: "…-hv8182-410/" → hv8182, hv8182410; "…-102024675" → 102024675.
 * Sitedeki ürünlerin kodunu taşıyan linkler önce okunur. Spor mağazası değilse boş.
 */
function codesFromUrl(url) {
  if (!sportStoreOf(url)) return [];
  const parts = foldTr(new URL(url).pathname).split(/[^a-z0-9]+/).filter(Boolean);
  const joined = parts.slice(1).map((w, i) => parts[i] + w).filter((w) => /^(?:[a-z]{2}\d{4}\d{3}|\d{5,6}[a-z]{2,6}|\d{8})$/.test(w));
  return [...parts.filter((w) => /\d{3}/.test(w) && w.length >= 6), ...joined];
}

module.exports = { codesFromUrl, adaptSportItem, sportStoreOf, styleCode };
