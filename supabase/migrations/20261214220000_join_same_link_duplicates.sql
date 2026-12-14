-- Aynı mağaza linki + aynı adla iki kez açılmış kartların birleştirilmesi (14 Aralık 2026, 2.329 kopya → 2.278 asıl kart).
-- Canlıda 300'erli partilerle uygulandı; bu dosya aynı işi tek seferde yapar. Hiçbir satır silinmez.
-- Asıl kart = fiyatı en son güncellenen; asılda olmayan mağaza taşınır, kopyada kalan satırın linki boşaltılır.
-- Yedekler: archive.dup_url_20261214_* ; geri alma: docs/sql/20261214_same_link_duplicates_rollback.sql
do $$ begin
  if to_regclass('archive.dup_url_20261214_pairs') is null then
    raise notice 'Eşleme tablosu yok: bu birleştirme yalnız canlı veriye özeldi, atlandı.';
    return;
  end if;
  update public.product_prices k set price=d.price, original_price=d.original_price, shipping_info=d.shipping_info, product_url=d.product_url,
      in_stock=d.in_stock, affiliate_url=d.affiliate_url, updated_at=d.updated_at, last_updated_at=d.last_updated_at
    from archive.dup_url_20261214_newer w join public.product_prices d on d.id=w.dup_row where k.id=w.keep_row and d.product_url<>'';
  update public.product_prices pp set product_id=mv.keep_id from archive.dup_url_20261214_move mv where pp.id=mv.id and pp.product_id=mv.dup_id;
  update public.price_history h set product_id=mv.keep_id from archive.dup_url_20261214_move mv where h.product_id=mv.dup_id and h.vendor_id=mv.vendor_id;
  update public.product_prices pp set product_url='', affiliate_url=null from archive.dup_url_20261214_pairs m where pp.product_id=m.dup_id and pp.product_url<>'';
  update public.price_alerts a set product_id=m.keep_id from archive.dup_url_20261214_pairs m where a.product_id=m.dup_id;
  update public.products p set canonical_id=m.keep_id from archive.dup_url_20261214_pairs m where p.canonical_id=m.dup_id;
  update public.products p set canonical_id=m.keep_id from archive.dup_url_20261214_pairs m where p.id=m.dup_id and p.canonical_id is null;
end $$;
