import {
  UtensilsCrossed, Sofa, Shirt, HeartPulse, Footprints, Laptop, PawPrint, Brush, Pill, Headphones,
  Sparkles, Tablet, CookingPot, Baby, Cpu, Dumbbell, type LucideIcon,
} from 'lucide-react';

/**
 * Üst menü ve anasayfa kategori kutuları. Elle seçilmiş liste: ürünü olan ve birden çok mağazada fiyatı olan
 * kategoriler (9 Aralık 2026 sayımı). Ürünü olmayan kategori sayfası 404 verir, buraya eklemeden önce kontrol et.
 */
export type NavCategory = { name: string; short: string; slug: string; icon: LucideIcon };

export const NAV_CATEGORIES: NavCategory[] = [
  { name: 'Ev & Yaşam', short: 'Ev & Yaşam', slug: 'ev-yasam', icon: Sofa },
  { name: 'Mutfak Gereçleri & Züccaciye', short: 'Mutfak', slug: 'mutfak-gerecleri-zuccaciye', icon: UtensilsCrossed },
  { name: 'Spor Giyim & Ekipman', short: 'Spor Giyim', slug: 'spor-giyim-ekipman', icon: Shirt },
  { name: 'Ayakkabı & Çanta', short: 'Ayakkabı & Çanta', slug: 'ayakkabi-canta', icon: Footprints },
  { name: 'Sağlık, Bakım & Kozmetik', short: 'Bakım & Kozmetik', slug: 'saglik-bakim-kozmetik', icon: HeartPulse },
  { name: 'Kozmetik & Makyaj', short: 'Makyaj', slug: 'kozmetik-makyaj', icon: Sparkles },
  { name: 'Bilgisayar & Laptop', short: 'Bilgisayar', slug: 'bilgisayar-laptop', icon: Laptop },
  { name: 'Kulaklık', short: 'Kulaklık', slug: 'kulaklik', icon: Headphones },
  { name: 'Tablet', short: 'Tablet', slug: 'tablet', icon: Tablet },
  { name: 'Süpürge & Temizlik', short: 'Süpürge', slug: 'supurge-temizlik', icon: Brush },
  { name: 'Mutfak Aletleri', short: 'Mutfak Aletleri', slug: 'mutfak-aletleri', icon: CookingPot },
  { name: 'Sağlık Ürünleri', short: 'Sağlık', slug: 'saglik-urunleri', icon: Pill },
  { name: 'Petshop', short: 'Petshop', slug: 'petshop', icon: PawPrint },
  { name: 'Anne, Bebek & Oyuncak', short: 'Anne & Bebek', slug: 'anne-bebek-oyuncak', icon: Baby },
  { name: 'Bilgisayar Donanımı', short: 'Donanım', slug: 'bilgisayar-donanimi', icon: Cpu },
  { name: 'Spor & Outdoor', short: 'Outdoor', slug: 'spor-outdoor', icon: Dumbbell },
];
