require('dotenv').config({ path: './.env.local' });
const { createClient } = require('@supabase/supabase-js');
const { upsertPriceAndHistory } = require('./price_helper');
const { matchProduct, cleanBarcode } = require('./product_matcher');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

const randomDelay = () => new Promise(r => setTimeout(r, Math.floor(Math.random() * 1500) + 1000));

async function run() {
  console.log("🚀 Civil Scraper (Pilot Test) Başlıyor...");
  
  // 1. Vendor kontrol/ekleme
  let vendorId;
  const { data: vData } = await supabase.from('vendors').select('id').eq('name', 'Civil').single();
  
  if (vData) {
    vendorId = vData.id;
  } else {
    console.log("⚠️ Civil mağazası bulunamadı, ekleniyor...");
    const { data: newV } = await supabase.from('vendors').insert([{
      name: 'Civil', logo: 'https://www.civilim.com/assets/img/civil-logo.svg', color: '#ff7e00'
    }]).select().single();
    vendorId = newV.id;
  }
  console.log(`✅ Vendor ID: ${vendorId}`);

  const CATEGORY_ID = 34; // Anne, Bebek & Oyuncak

  // Civil altyapısı Shopify olduğu için direkt API'den güvenli çekim yapıyoruz
  console.log("🌐 Civil ürünleri API'den çekiliyor (Bot koruması riski %0)...");
  
  const response = await fetch('https://www.civilim.com/products.json?limit=250');
  const data = await response.json();
  const products = data.products || [];

  if (products.length === 0) {
    console.error("❌ Hiç ürün bulunamadı.");
    process.exit(1);
  }
  console.log(`📦 ${products.length} adet ürün bulundu, Supabase'e ekleniyor...`);

  let successCount = 0;
  
  for (const item of products) {
    // Rastgele 1000-2500ms bekle (Talimat: Sabit interval kullanma)
    await randomDelay();

    const title = item.title;
    const brand = item.vendor || 'Civil';
    // Varyantlardan ilk aktif olanın fiyatını al
    const variant = item.variants && item.variants.length > 0 ? item.variants[0] : null;
    const price = variant && variant.price ? parseFloat(variant.price) : null;
    const url = `https://www.civilim.com/products/${item.handle}`;
    const image_url = item.images && item.images.length > 0 ? item.images[0].src : null;

    if (!price || !image_url) {
       console.log(`[ATLANDI] ${title} -> Fiyat veya Görsel eksik.`);
       continue;
    }

    // Civil .js endpoint'inden varyant barkodunu çek
    let barcode = null;
    try {
      const jsRes = await fetch(`https://www.civilim.com/products/${item.handle}.js`);
      if (jsRes.ok) {
        const jsData = await jsRes.json();
        const activeVar = jsData.variants?.find(v => v.barcode && String(v.barcode).trim().length > 0);
        if (activeVar) {
          barcode = cleanBarcode(activeVar.barcode);
        }
      }
    } catch (e) {
      // Endpoint hatası olursa sessizce fallback'e geç
    }

    // Ortak eşleştirme (barkod → marka + model kodu → normalize başlık); eşleşme canonical ANA ürün.
    let pId;
    try {
      const m = await matchProduct(supabase, { title: title, brand: brand || null, barcode: barcode, imageUrl: image_url, categoryId: CATEGORY_ID });
      pId = m.productId;
      if (!m.created) console.log(`🔗 [EŞLEŞTİ:${m.method}] "${title}" -> ${m.productId}`);
    } catch (err) {
      console.log(`[HATA - ÜRÜN] ${title} -> ${err.message}`);
      continue;
    }

    // 2. Fiyat ve History upsert (Helper kullanımı)
    const inStock = variant ? variant.available : true;
    const res = await upsertPriceAndHistory(supabase, pId, vendorId, price, url, inStock);
    
    if (!res.success) {
      console.log(`[HATA - FİYAT] ${title} -> ${res.error}`);
    } else {
      successCount++;
      const action = res.isNew ? '[EKLENDİ]' : '[GÜNCELLENDİ]';
      const hist = res.historyInserted ? ' (+History)' : '';
      console.log(`${action} ${title.substring(0,40)}... -> ${price} TL${hist}`);
    }
  }

  console.log(`\n🎉 İşlem Tamamlandı! Toplam ${successCount} ürün eklendi/güncellendi.`);
  
  // Doğrulama sorgusu
  const { count } = await supabase
    .from('product_prices')
    .select('*', { count: 'exact', head: true })
    .eq('vendor_id', vendorId);

  console.log(`📊 Doğrulama: Supabase'de an itibariyle Civil mağazasına ait ${count} adet fiyat kaydı var.`);
}

run().catch(console.error);
