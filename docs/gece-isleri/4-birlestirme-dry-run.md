# 4. Kopya ürün birleştirme: kuru çalışma (2026-12-01 gece)

`node scripts/dry-run-merge-report.js` yeniden çalıştırıldı. Yalnız SELECT yaptı, veritabanına yazmadı.
merge_plan.sql ÜRETİLDİ ama ÇALIŞTIRILMADI. Dosyalar (git dışı): `dry-run-output/`
(report.md, merges.csv, merge_plan.sql, rollback.sql, targets.csv).

## Sonuç
| | Önce | Sonra |
|---|---|---|
| Fiyatı olan ürün | 6.891 | 5.967 |
| 2+ mağazada | 540 (%7,8) | 910 (%15,3) |
| 3+ mağazada | 216 (%3,1) | 220 (%3,7) |

- Birleşecek ürün: 952 (zaten alt ürün olan 63, model kodu 672, başlık 217).
- Taşınacak fiyat satırı 682. Aynı mağazanın iki fiyatı çakıştığı için silinecek satır 532; plan bunları önce yedekliyor.
- Aynı mağaza iki tarafta da olduğu için birleştirilmeyen eşleşme: 633.

## Dikkat: renk varyantları birleşiyor
952 birleşmenin 238'inde (%25) iki başlıkta farklı renk geçiyor:
model kodu 153, başlık 36, mevcut alt ürün 49. Örnekler:
- "Civil Girls Basic Tayt - Lila" → "... - Pembe"
- "Freebuds SE 2 ... - Mavi" → "Huawei Freebuds Se 2 - Beyaz"
- "Lenovo XT62 ..." → "... XT62 Mor"

Renkler aynı fiyattaysa bu kabul edilebilir: ürün sayfası renkten bağımsız "model" sayfası olur.
Renge göre fiyat farkı önemliyse merge_plan.sql çalıştırılmadan önce eşleştiricide renk kuralı eklenmeli.
Karar senin. Ben eşleştirme kuralına dokunmadım.

## Senin yapacağın
1. `dry-run-output/merges.csv` dosyasında renk satırlarına göz at, renk kuralını sen seç.
2. Uygunsa `dry-run-output/merge_plan.sql` dosyasını Supabase'de çalıştır (yedekli, tek transaction; geri alma: rollback.sql).
3. Birleştirmeden sonra alt ürünlerin slug'ı kalır ve 3. işteki 308 yönlendirmesi devreye girer:
   bir alt ürünün adresini `curl -I` ile açıp 308 ve Location başlığını kontrol et.
