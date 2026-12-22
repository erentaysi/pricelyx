'use strict';
// Boyner, IKEA ve Beymen sayfaları (22 Aralık 2026): sayfadaki veri doğru ama ad tek başına ürünü ayırt etmiyor.
//  - IKEA: adda ölçü yok ("BESTA dolap ünitesi, venge" beş ayrı boyda), marka alanında seri adı var. Ölçü ve 8 haneli ürün no linkte.
//  - Beymen: adda marka yok ("Haki Keten Gömlek"), barkod hiç yok.
//  - Boyner: adın sonunda beden var, barkod alanına bazen mağaza kodu yazılıyor.
// Bu mağazalarda yalnız ada bakarak başka ürüne bağlanmak yanlış eşleşme üretir: strictMatch (bkz. product-matching.js).
const { jsonLdNodes, validGtin } = require('./jsonld');
const { adaptSportItem, sportStoreOf } = require('./sport-stores');
const { foldTr, cleanBarcode, fingerprint } = require('../matching/product-matching');

const HOSTS = { 'boyner.com.tr': 'boyner', 'ikea.com.tr': 'ikea', 'beymen.com': 'beymen' };

function storeOf(url) {
  try { return HOSTS[new URL(String(url)).hostname.replace(/^www\./, '')] || null; } catch { return null; }
}

/** Sayfanın menü yolu (BreadcrumbList), katlanmış: "cocuk > giyim > t-shirt". Ana sayfa ve ürünün kendisi dahil olabilir. */
function crumbsOf(html) {
  const list = jsonLdNodes(html).find((n) => [].concat(n['@type']).includes('BreadcrumbList'));
  return [].concat((list && list.itemListElement) || [])
    .map((i) => foldTr((i && (i.name || (i.item && i.item.name))) || '').trim()).filter(Boolean);
}

const HOME_TEXTILE = /nevresim|carsaf|\byorgan|battaniye|havlu|kirlent|kisilik pike|yatak ortusu|\byastik/;
const BABY_GEAR = /bebek arabasi|mama sandalyesi|oto koltugu|\bpuset|kundak|biberon|emzik/;

// Boyner'in ana menüsü → [kategori, kesin mi]. Kesin değilse önce ürün adına bakılır.
function boynerCategory(crumbs, title) {
  const t = foldTr(title);
  if (BABY_GEAR.test(t)) return ['bebek-bakim-ekipman', true];
  if (HOME_TEXTILE.test(t)) return ['ev-tekstili', true];
  const path = crumbs.slice(1).join(' > ');
  const top = crumbs[1] || '';
  if (/^elektronik/.test(top)) return ['elektronik', false];
  if (/oyuncak/.test(path)) return ['oyuncak', true];
  if (/^(anne|bebek)/.test(top)) return ['anne-bebek-oyuncak', true];
  if (/^(kozmetik|kisisel bakim|parfum)/.test(top)) return ['saglik-bakim-kozmetik', false];
  if (/^(ev|mobilya)\b/.test(top)) return ['ev-yasam', false];
  if (/^spor/.test(top)) return ['spor-outdoor', true];
  if (/^(hobi|kitap|muzik)/.test(top)) return ['kitap-muzik-hobi', false];
  if (/^(pet|evcil)/.test(top)) return ['petshop', true];
  if (/ayakkabi|canta/.test(path)) return ['ayakkabi-canta', true];
  if (/ > (saat|kol saati)/.test(path)) return ['saat', true];
  if (/\btaki\b|mucevher/.test(path)) return ['taki-mucevher', true]; // "takım" değil
  if (/^kadin/.test(top)) return ['kadin-giyim', true];
  if (/^erkek/.test(top)) return ['erkek-giyim', true];
  if (/^(cocuk|street wear|saat & aksesuar|giyim|aksesuar)/.test(top)) return ['moda-saat-taki', true];
  return [null, false];
}

// Beymen sayfasında menü yolu yok: üründen anlaşılır, anlaşılmazsa mağazanın genel kategorisi (moda) kalır.
function beymenCategory(title) {
  const t = foldTr(title);
  if (BABY_GEAR.test(t)) return ['bebek-bakim-ekipman', true];
  if (HOME_TEXTILE.test(t)) return ['ev-tekstili', true];
  if (/\bparfum|\bed[pt]\b|\b\d+ ?ml\b|sampuan|serum|\bruj\b|fondoten|maskara|\btint\b|goz fari|\ballik\b/.test(t)) return ['saglik-bakim-kozmetik', false];
  if (/oyun seti|oyuncak|pelus/.test(t)) return ['oyuncak', false];
  if (/\bdrone|nd filtre/.test(t)) return ['fotograf-kamera', false];
  if (/sac sekillendirme|sac kurutma/.test(t)) return ['kisisel-bakim', true];
  if (/\b(gazli|elektrikli|ankastre|induksiyonlu) ocak/.test(t)) return ['beyaz-esya', false];
  if (/\b(kase|tabak|tabagi|fincan|fincani|vazo|mumluk|bardak|bardagi|kadeh|sandalye|sandalyesi|sezlong|tepsi|abajur|sehpa|biblo|pecete|paspas|tablo|kavanozu|fanusu|resim|cerceve)\b/.test(t)) return ['ev-yasam', false];
  if (/\b(kedi|kopek)\b/.test(t)) return ['petshop', false];
  if (/ayakkabi|sneaker|\bbot\b|\bcizme|\bcanta|sandalet|terli[kg]|loafer|babet|espadril|stiletto/.test(t)) return ['ayakkabi-canta', true];
  if (/kol saati/.test(t)) return ['saat', true];
  if (/kolye|kupe|bileklik|yuzuk|bilezik/.test(t)) return ['taki-mucevher', true];
  return [null, false];
}

/** Linkte yazan ölçüler: "…-120x40x64-cm-…" → ["120x40x64 cm"]. "0-5-lt" gibi parçalı (ondalık ya da aralık) yazımlar belirsizdir, alınmaz. */
function sizesFromUrl(path) {
  return [...path.matchAll(/(\d+-)?((?:\d+x){0,2}\d+)-(cm|mm|gr|ml|lt)(?=-)/g)].filter((m) => !m[1]).map((m) => `${m[2]} ${m[3]}`);
}

/**
 * Boyner, IKEA, Beymen ve spor mağazalarından (sport-stores.js) okunan ürünü siteye uygun hale getirir; başka mağazada ürün aynen döner.
 * null: siteye alınmayacak sayfa (IKEA restoran yemekleri ve gıda, tütün aksesuarları).
 */
function adaptStoreItem(item, html, url) {
  if (item && item.title && sportStoreOf(url)) return adaptSportItem(item, html, url, jsonLdNodes(html));
  const store = item && item.title ? storeOf(url) : null;
  if (!store) return item;
  if (/\b(puro|humidor|cigarloong|tutun|nargile|pipo)\b/.test(foldTr(item.title + ' ' + (item.brand || '')))) return null; // tütün ürünü tanıtılmaz
  const out = { ...item, strictMatch: true };
  const path = new URL(url).pathname;

  if (store === 'ikea') {
    const crumbs = crumbsOf(html).join(' > ');
    if (/yiyecek-icecek/.test(crumbs)) return null; // "IKEA Yiyecek-İçecek" menüsü: restoran yemekleri ve gıda
    const no = (path.match(/-(\d{8})\/?$/) || [])[1];
    if (!no) return null;
    const sizes = sizesFromUrl(path).filter((s) => !foldTr(item.title).includes(s));
    out.title = [/^ikea\b/i.test(item.title) ? '' : 'IKEA', item.title, ...sizes, no].filter(Boolean).join(' ');
    out.brand = 'IKEA';
    out.barcode = null;
    out.categorySlug = /zuccaciye/.test(crumbs) ? 'mutfak-gerecleri-zuccaciye'
      : /aydinlatma/.test(crumbs) ? 'elektrik-aydinlatma'
      : /tekstil/.test(crumbs) ? 'ev-tekstili'
      : /mobilya|dolap|kitaplik|\braf|sandalye|\bmasa|kanepe|koltuk/.test(crumbs) ? 'mobilya-dekorasyon' : 'ev-yasam';
    out.categoryForced = true;
    return out;
  }

  let title = item.title;
  if (store === 'boyner') title = title.replace(/\s+(?:XXS|XS|S|M|L|XL|XXL|XXXL|[2-5]XL|STD)$/, '').trim() || title;
  const brand = item.brand && !/^(diger|markasiz)$/.test(foldTr(item.brand)) ? item.brand : null;
  if (brand && !foldTr(title).includes(foldTr(brand))) title = `${brand} ${title}`;
  const code = String(item.barcode || '').trim();
  out.barcode = code.length >= 12 && validGtin(code) && cleanBarcode(code) ? code : null; // 8 haneliler mağaza içi kod çıkabiliyor
  // Barkodu, model kodu ve hacmi olmayan ad başka mağazanın benzer ürünüyle karışır: mağazanın ürün numarası eklenir.
  const no = (path.match(store === 'boyner' ? /-p-(\d{5,})\/?$/ : /_(\d{5,})\/?$/) || [])[1];
  const fp = fingerprint({ title, brand });
  const codes = [...fp.modelCodes].filter((c) => !/^[\dxp]+(cm|mm|m)?$/.test(c) || /^\d{7,}$/.test(c)); // "50x90cm" kod değildir
  if (no && !out.barcode && !codes.length && !fp.specs.ml.size) title = `${title} ${no}`;
  out.title = title;
  out.brand = brand;
  [out.categorySlug, out.categoryForced] = store === 'boyner' ? boynerCategory(crumbsOf(html), item.title) : beymenCategory(item.title);
  return out;
}

module.exports = { adaptStoreItem, sizesFromUrl, beymenCategory };
