import { NextResponse } from 'next/server';
// RLS sonrası product_prices/price_history'ye yalnız service role yazabilir.
import { supabaseAdmin as supabase } from '@/lib/supabase';
import { parsePrice, upsertPriceAndHistory } from '@/lib/matching/price-writer';
import { matchOrCreateProduct, type BrandRow } from '@/lib/matching/product-matching';
import { fetchSecureXml, parseSecureXml, sanitizeText } from '@/lib/xml-security';

export const dynamic = 'force-dynamic';

// Discord Webhook Bildirim Yardımcısı
async function notifyDiscord(message: string) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) return; // Webhook ayarlanmamışsa sessizce atla
  
  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: `🚨 **Piinti B2B Sistem Uyarısı** 🚨\n${message}`
      })
    });
  } catch (err) {
    console.error('Discord webhook gönderilemedi:', err);
  }
}

export async function GET(request: Request) {
  // Cron güvenliği
  const authHeader = request.headers.get('authorization');
  const secretKey = process.env.CRON_SECRET;
  
  if (!secretKey || authHeader !== `Bearer ${secretKey}`) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  }

  // Sadece approved satıcıları çek
  const { data: vendors, error: vendorError } = await supabase
    .from('vendors')
    .select('id, name, xml_feed_url')
    .eq('status', 'approved')
    .not('xml_feed_url', 'is', null);

  if (vendorError || !vendors) {
    return NextResponse.json({ error: 'Satıcılar çekilemedi.' }, { status: 500 });
  }

  const { data: brandRows } = await supabase.from('brands').select('id, name');
  const brandsCache: BrandRow[] = brandRows || [];
  const results = [];

  for (const vendor of vendors) {
    let itemsProcessed = 0;
    let itemsRejected = 0;
    let syncStatus = 'success';
    let errorMessage = '';

    try {
      console.log(`[SYNC] ${vendor.name} feed indiriliyor...`);
      const xmlString = await fetchSecureXml(vendor.xml_feed_url);
      const parsedData = parseSecureXml(xmlString);

      // XML yapısı satıcıya göre değişebilir, örnek standart bir yapı:
      // <products><product><title>...</title><price>...</price><url>...</url><in_stock>...</in_stock></product></products>
      const products = parsedData?.products?.product;
      const productList = Array.isArray(products) ? products : (products ? [products] : []);

      if (productList.length === 0) {
         throw new Error('Feed içinde ürün bulunamadı veya geçersiz yapı.');
      }

      for (const item of productList) {
        try {
          const rawTitle = sanitizeText(item.title);
          const rawPrice = parsePrice(item.price);
          const rawUrl = sanitizeText(item.url);
          
          // Veri Kalite Kontrolü
          if (!rawTitle || rawPrice === null || !rawUrl) {
            itemsRejected++;
            continue; // Hatalı veriyi atla
          }

          // Stok durumu: boolean olarak çözümle
          let inStock = true;
          if (item.in_stock !== undefined) {
             const stockStr = sanitizeText(item.in_stock.toString()).toLowerCase();
             inStock = !(stockStr === 'false' || stockStr === '0' || stockStr === 'no');
          }

          // 1. Ortak eşleştirme: barkod/EAN → marka + model kodu → normalize başlık; eşleşme canonical ANA ürün.
          const matchRes = await matchOrCreateProduct(supabase, {
            title: rawTitle,
            brand: item.brand ? sanitizeText(String(item.brand)) : null,
            barcode: item.barcode ?? item.ean ?? item.gtin ?? null,
            imageUrl: item.image ? sanitizeText(String(item.image)) : null,
          }, { brandsCache });
          const productId = matchRes.productId;

          if (productId) {
            // Tek yazma noktası: canonical ana ürün + price_history (değişim / 7 gün heartbeat)
            const res = await upsertPriceAndHistory(supabase, productId, vendor.id, rawPrice, rawUrl, inStock, {
              originalPrice: item.original_price ?? item.list_price,
              canonicalResolved: true,
            });
            if (!res.success) {
              itemsRejected++;
              continue;
            }
            itemsProcessed++;
          } else {
            itemsRejected++;
          }
        } catch (itemErr) {
          itemsRejected++;
        }
      }

      if (itemsRejected > 0 && itemsProcessed > 0) {
         syncStatus = 'partial_error';
         errorMessage = `${itemsRejected} adet ürün doğrulama veya eşleşme hatasından dolayı reddedildi.`;
      } else if (itemsProcessed === 0) {
         syncStatus = 'error';
         errorMessage = 'Tüm ürünler reddedildi veya işlenemedi.';
      }

      // Satıcı tablosundaki son senkronizasyon zamanını güncelle
      await supabase.from('vendors').update({ last_synced_at: new Date().toISOString() }).eq('id', vendor.id);

    } catch (error: any) {
      console.error(`[SYNC ERROR] ${vendor.name}:`, error.message);
      syncStatus = 'error';
      errorMessage = error.message;
    }

    // Kritik hatalarda anında bildirim gönder (Monitoring / Alerts)
    if (syncStatus === 'error') {
      await notifyDiscord(`**Mağaza:** ${vendor.name}\n**Hata:** \`${errorMessage}\`\n**Zaman:** \`${new Date().toISOString()}\`\nLütfen ilgili satıcının feed'ini kontrol edin veya hesabı \`suspended\` durumuna çekin.`);
    }

    // Kalıcı log kaydı
    await supabase.from('feed_sync_logs').insert({
      vendor_id: vendor.id,
      status: syncStatus,
      error_details: errorMessage,
      items_processed: itemsProcessed,
      items_rejected: itemsRejected
    });

    results.push({
       vendor: vendor.name,
       status: syncStatus,
       processed: itemsProcessed,
       rejected: itemsRejected
    });
  }

  return NextResponse.json({ success: true, results });
}
