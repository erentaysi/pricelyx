const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
puppeteer.use(StealthPlugin());
require('dotenv').config({ path: './.env.local' });
const { createClient } = require('@supabase/supabase-js');
const { upsertPriceAndHistory } = require('./price_helper');
const { matchProduct, cleanBarcode } = require('./product_matcher');

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

const randomDelay = () => new Promise(r => setTimeout(r, Math.floor(Math.random() * 1500) + 1000));

async function run() {
  console.log("🚀 Toyzz Shop Scraper (Pilot Test) Başlıyor...");
  
  let vendorId;
  const { data: vData } = await supabase.from('vendors').select('id').eq('name', 'Toyzz Shop').single();
  
  if (vData) {
    vendorId = vData.id;
  } else {
    console.log("⚠️ Toyzz Shop mağazası bulunamadı, ekleniyor...");
    const { data: newV } = await supabase.from('vendors').insert([{
      name: 'Toyzz Shop', logo: 'https://www.toyzzshop.com/assets/images/logo.png', color: '#005b9f'
    }]).select().single();
    vendorId = newV.id;
  }
  console.log(`✅ Vendor ID: ${vendorId}`);

  const CATEGORY_ID = 34; // Anne, Bebek & Oyuncak

  const browser = await puppeteer.launch({ headless: "new" });
  const page = await browser.newPage();
  
  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36');

  const targetUrl = 'https://www.toyzzshop.com/oyuncaklar';
  console.log(`🔗 Kategori sayfasına gidiliyor: ${targetUrl}`);
  
  await page.goto(targetUrl, { waitUntil: 'networkidle2' });
  await randomDelay();

  console.log("🔍 Ürünler taranıyor (Hedef: Maksimum 40 ürün)...");

  const products = await page.evaluate(() => {
    const items = [];
    // Toyzz Shop ürün kartları genelde product-box veya benzeri bir class içerir
    const productNodes = document.querySelectorAll('.product-box, .product-item, div[data-product-id]');
    
    productNodes.forEach((node, index) => {
      if (index >= 40) return;

      const titleEl = node.querySelector('.product-name, h3, .title');
      const imgEl = node.querySelector('img');
      const priceEl = node.querySelector('.price, .current-price, .discounted-price');
      
      if (!titleEl || !priceEl) return;

      const title = titleEl.innerText.trim();
      
      let urlEl = node.querySelector('a');
      let url = urlEl ? urlEl.getAttribute('href') : null;
      if (url && !url.startsWith('http')) url = 'https://www.toyzzshop.com' + url;

      let image_url = imgEl ? (imgEl.getAttribute('data-src') || imgEl.getAttribute('src')) : null;
      if (image_url && !image_url.startsWith('http')) image_url = 'https://www.toyzzshop.com' + image_url;

      let priceText = priceEl.innerText.replace('TL', '').replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, '').trim();
      const price = parseFloat(priceText);

      if (title && price && !isNaN(price) && image_url && url) {
        items.push({ title, image_url, price, brand: 'Toyzz Shop', url });
      }
    });
    
    return items;
  });

  console.log(`📦 Sayfada ${products.length} adet geçerli ürün bulundu.`);
  await browser.close();

  if (products.length === 0) {
    console.error("❌ Hiç ürün bulunamadı. CSS class'ları uyumsuz olabilir.");
    process.exit(1);
  }

  let successCount = 0;
  console.log("💾 Veritabanına kayıt işlemi başlıyor...");
  
  for (const item of products) {
    await randomDelay(); 
    
    // Toyzz Core API üzerinden ürünün barkodunu çek
    let barcode = null;
    try {
      const urlObj = new URL(item.url);
      const slug = urlObj.pathname.replace(/^\/+|\/+$/g, '');
      if (slug) {
        const metaRes = await fetch('https://core.toyzzshop.com/api/sys/meta-data', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'positive-client': 'toyzzshop' },
          body: JSON.stringify({ url: slug })
        });
        if (metaRes.ok) {
          const metaData = await metaRes.json();
          const parts = metaData.payload?.meta_data?.split('::');
          if (parts && parts[0] === 'product' && parts[1] && parts[2]) {
            const viewRes = await fetch(`https://core.toyzzshop.com/api/products/view/${parts[1]}/${parts[2]}`, {
              headers: { 'positive-client': 'toyzzshop' }
            });
            if (viewRes.ok) {
              const viewData = await viewRes.json();
              if (viewData.payload?.product?.barcode) {
                barcode = cleanBarcode(viewData.payload.product.barcode);
              }
            }
          }
        }
      }
    } catch (e) {
      // API hatası olursa devam et
    }

    // Ortak eşleştirme (barkod → marka + model kodu → normalize başlık); eşleşme canonical ANA ürün.
    let productId;
    try {
      const m = await matchProduct(supabase, { title: item.title, brand: item.brand || null, barcode: barcode, imageUrl: item.image_url, categoryId: CATEGORY_ID });
      productId = m.productId;
      if (!m.created) console.log(`🔗 [EŞLEŞTİ:${m.method}] "${item.title}" -> ${m.productId}`);
    } catch (err) {
      console.log(`[HATA - ÜRÜN] ${item.title} -> ${err.message}`);
      continue;
    }

    const res = await upsertPriceAndHistory(supabase, productId, vendorId, item.price, item.url, true);
    if (!res.success) {
      console.log(`[HATA - FİYAT] ${item.title} -> ${res.error}`);
    } else {
      successCount++;
      const action = res.isNew ? '[EKLENDİ]' : '[GÜNCELLENDİ]';
      const hist = res.historyInserted ? ' (+History)' : '';
      console.log(`${action} ${item.title.substring(0, 40)}... -> ${item.price} TL${hist}`);
    }
  }

  console.log(`\n🎉 İşlem Tamamlandı! Toplam ${successCount} ürün eklendi.`);
  const { count } = await supabase.from('product_prices').select('*', { count: 'exact', head: true }).eq('vendor_id', vendorId);
  console.log(`📊 Doğrulama: Supabase'de an itibariyle Toyzz Shop'a ait ${count} adet fiyat var.`);
}

run().catch(console.error);
