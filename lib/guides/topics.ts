/**
 * "En ucuz X" fiyat rehberleri (/en-ucuz/[slug]). Rakamlar her zaman canlı veriden gelir (topic_products RPC);
 * burada yalnız konunun tanımı ve fiyattan bağımsız, değişmeyen alışveriş bilgisi durur.
 *
 * queries: her biri bir başlık filtresi; içindeki kalıpların HEPSİ başlıkta olmalı (ILIKE). Birden fazla sorgu
 * sonuçları birleşir ("D Vitamini" ya da "Vitamin D3" gibi farklı yazımlar için).
 * exclude: başlıkta bu kalıplardan biri varsa ürün alınmaz (aksesuar, yedek parça, alakasız eşleşme).
 */
export type GuideTopic = {
  slug: string;
  name: string; // "Kablosuz Kulaklık"
  plural: string; // "kablosuz kulaklıklar"
  queries: string[][];
  exclude: string[];
  intro: string;
  tips: string[];
};

const ACCESSORY = ['%kılıf%', '%yedek%', '%uyumlu%', '%aparat%', '%tutucu%', '%askı%'];

export const GUIDE_TOPICS: GuideTopic[] = [
  {
    slug: 'kablosuz-kulaklik',
    name: 'Kablosuz Kulaklık',
    plural: 'kablosuz kulaklıklar',
    queries: [['%kablosuz%', '%kulakl%'], ['%bluetooth%', '%kulakl%']],
    exclude: [...ACCESSORY, '%stand%', '%adaptör%', '%ped%', '%sünger%', '%kablo %', '%şarj kutusu%'],
    intro: 'Kablosuz kulaklıklar kulak içi (TWS), kulak üstü ve boyun bantlı olarak üç ana türde satılıyor. Aynı model mağazadan mağazaya belirgin fiyat farkıyla satılabildiği için almadan önce karşılaştırmak para kazandırır.',
    tips: [
      'Aktif gürültü engelleme (ANC) toplu taşımada ve ofiste fark yaratır, ama pil süresini kısaltır.',
      'Bluetooth sürümü (5.0 ve üstü) bağlantı kararlılığını etkiler; telefonunuzun desteklediği kodekleri (AAC, LDAC) kontrol edin.',
      'Spor için ter ve suya dayanıklılık sınıfına (IPX4 ve üstü) bakın.',
      'İlan başlığındaki "orijinal" ifadesine değil, satıcının resmi distribütör ya da marka mağazası olup olmadığına bakın.',
    ],
  },
  {
    slug: 'dikey-supurge',
    name: 'Dikey Süpürge',
    plural: 'dikey süpürgeler',
    queries: [['%dikey%', '%süpürge%'], ['%şarjlı%', '%süpürge%']],
    exclude: [...ACCESSORY, '%filtre%', '%fırça%', '%başlık%', '%batarya%', '%hortum%', '%torba%', '%robot%'],
    intro: 'Dikey süpürgeler kablolu ve şarjlı olarak satılıyor; şarjlı modellerde fiyatı en çok pil kapasitesi ve motor gücü belirliyor. Aynı modelin farklı mağazalardaki fiyatı aşağıda yan yana.',
    tips: [
      'Şarjlı modellerde gerçek kullanım süresi en düşük güç kademesinde ölçülür; yüksek kademede süre belirgin kısalır.',
      'Toz haznesi hacmi ve filtrenin yıkanabilir olması uzun vadeli masrafı düşürür.',
      'Islak-kuru modeller sert zeminde işe yarar; halı ağırlıklı evlerde emiş gücü daha önemlidir.',
      'Yedek pil ve filtrenin Türkiye\'de satılıp satılmadığını almadan önce kontrol edin.',
    ],
  },
  {
    slug: 'robot-supurge',
    name: 'Robot Süpürge',
    plural: 'robot süpürgeler',
    queries: [['%robot%', '%süpürge%']],
    exclude: [...ACCESSORY, '%filtre%', '%fırça%', '%mop bezi%', '%paspas%', '%torba%', '%set%'],
    intro: 'Robot süpürgelerde fiyat farkını en çok haritalama teknolojisi (lazer/LiDAR ya da kamera), paspaslama özelliği ve otomatik boşaltma istasyonu belirliyor. Aşağıda modellerin mağazalardaki güncel fiyatları var.',
    tips: [
      'Lazer (LiDAR) haritalama karanlıkta da çalışır ve oda oda temizlik planlamayı kolaylaştırır.',
      'Otomatik boşaltma istasyonu fiyatı artırır ama haftalarca hazne boşaltmadan kullanmayı sağlar.',
      'Halı varsa emiş gücüne (Pa) ve halıda paspası kaldırma özelliğine bakın.',
      'Yedek fırça, filtre ve mop bezlerinin fiyatı yıllık masrafı belirler.',
    ],
  },
  {
    slug: 'protein-tozu',
    name: 'Protein Tozu',
    plural: 'protein tozları',
    queries: [['%protein%', '%tozu%'], ['%whey%'], ['%protein%', '%gr%']],
    exclude: ['%bar%', '%kurabiye%', '%cips%', '%gofret%', '%shaker%', '%krem%', '%şampuan%', '%saç%', '%cilt%'],
    intro: 'Protein tozlarında fiyatı karşılaştırırken paket fiyatına değil, porsiyon başına düşen protein miktarına bakmak gerekir. Aynı ürün takviye mağazalarında farklı fiyatlarla satılıyor; güncel karşılaştırma aşağıda.',
    tips: [
      'Etiketteki "porsiyon başına protein" değerini fiyatla birlikte değerlendirin; büyük paket genellikle gram başına daha ucuzdur.',
      'Whey konsantre daha ucuz, izolat laktoz hassasiyeti olanlar için daha uygundur.',
      'Son kullanma tarihini ve ürünün Tarım ve Orman Bakanlığı onay numarasını kontrol edin.',
    ],
  },
  {
    slug: 'd-vitamini',
    name: 'D Vitamini',
    plural: 'D vitaminleri',
    queries: [['%vitamin d%'], ['%d vitamin%'], ['%d3%', '%vitamin%']],
    exclude: ['%krem%', '%şampuan%', '%maske%'],
    intro: 'D vitamini takviyeleri damla, tablet, kapsül ve sprey olarak satılıyor. Doz ve form ihtiyacı kişiden kişiye değiştiği için kullanmadan önce hekiminize danışın; aşağıda aynı ürünlerin mağazalardaki güncel fiyatları var.',
    tips: [
      'Fiyatı karşılaştırırken kutu fiyatına değil, ünite (IU) ve tablet/damla sayısına göre birim maliyete bakın.',
      'D3 (kolekalsiferol) formu takviyelerde en yaygın olanıdır; K2 ile birlikte satılan ürünler daha pahalıdır.',
      'Takviye edici gıdaların onay numarasını ve son kullanma tarihini kontrol edin.',
    ],
  },
  {
    slug: 'omega-3',
    name: 'Omega 3',
    plural: 'omega 3 takviyeleri',
    queries: [['%omega%3%'], ['%balık yağı%']],
    exclude: ['%krem%', '%şampuan%', '%kedi%', '%köpek%'],
    intro: 'Omega 3 takviyelerinde ürünler arasındaki asıl fark kapsül başına EPA ve DHA miktarı. Aynı ürünün takviye mağazalarındaki güncel fiyatları aşağıda karşılaştırılıyor.',
    tips: [
      'Kutu fiyatını kapsül sayısına ve kapsül başına EPA+DHA miktarına bölerek karşılaştırın.',
      'Ağır metal ve oksidasyon testlerinin (ör. IFOS) yapıldığını belirten ürünler daha güvenilirdir.',
      'Kullanmadan önce, özellikle kan sulandırıcı ilaç kullanıyorsanız, hekiminize danışın.',
    ],
  },
  {
    slug: 'magnezyum',
    name: 'Magnezyum',
    plural: 'magnezyum takviyeleri',
    queries: [['%magnez%']],
    exclude: ['%krem%', '%şampuan%', '%gübre%'],
    intro: 'Magnezyum takviyeleri sitrat, bisglisinat, malat gibi farklı formlarda satılıyor. Form ve doz ihtiyacı için hekiminize danışın; aşağıda aynı ürünlerin mağazalar arasındaki güncel fiyatları var.',
    tips: [
      'Etiketteki "elementel magnezyum" miktarı, tuz formunun toplam ağırlığından daha anlamlıdır.',
      'Kutu fiyatını tablet sayısına bölüp birim maliyeti karşılaştırın.',
      'Takviye edici gıdaların onay numarasını kontrol edin.',
    ],
  },
  {
    slug: 'ruj',
    name: 'Ruj',
    plural: 'rujlar',
    queries: [['%ruj%']],
    exclude: ['%fırça%', '%bruj%'],
    intro: 'Rujlar mat, saten, parlak ve likit olarak satılıyor; aynı ruj Gratis, Rossmann ve markanın kendi sitesinde farklı fiyatlarla bulunabiliyor. Güncel fiyatlar aşağıda.',
    tips: [
      'Aynı serinin farklı renkleri genelde aynı fiyattadır; kampanyalar renk bazında değil seri bazında yapılır.',
      'Likit mat rujlar daha kalıcıdır ama dudağı kurutabilir; nemlendirici içerikli serilere bakın.',
      'Mağaza kampanyalarında (2. ürün indirimi gibi) birim fiyat değişir; sepette son fiyatı kontrol edin.',
    ],
  },
  {
    slug: 'fondoten',
    name: 'Fondöten',
    plural: 'fondötenler',
    queries: [['%fondöten%'], ['%foundation%']],
    exclude: ['%fırça%', '%sünger%', '%blender%'],
    intro: 'Fondötenlerde kapatıcılık, bitiş (mat, saten, parlak) ve ton seçeneği ürünü belirliyor. Aynı fondötenin kozmetik mağazalarındaki güncel fiyatları aşağıda karşılaştırılıyor.',
    tips: [
      'Ton numarası markadan markaya değişir; ilk alımda mağazada denemek ya da tester kullanmak en sağlıklısıdır.',
      'SPF içeren fondötenler güneş kreminin yerini tutmaz.',
      'Hacim (ml) farklı olabilir; fiyatı ml başına karşılaştırın.',
    ],
  },
  {
    slug: 'maskara',
    name: 'Maskara',
    plural: 'maskaralar',
    queries: [['%maskara%'], ['%mascara%']],
    exclude: ['%kaş%', '%fırça%'],
    intro: 'Maskaralar hacim, uzunluk ve kıvrım etkisine göre ayrılıyor; suya dayanıklı (waterproof) modeller ayrıca satılıyor. Aynı ürünün mağazalardaki güncel fiyatları aşağıda.',
    tips: [
      'Suya dayanıklı maskaralar makyaj temizleyici gerektirir; günlük kullanımda normal formül göz için daha rahattır.',
      'Maskaralar açıldıktan sonra yaklaşık 3-6 ay içinde kullanılmalıdır; çok büyük indirimli paketlerde bunu hesaba katın.',
      'Fırça şekli etkiyi belirler: kıvrık fırça kıvrım, yoğun fırça hacim için tasarlanır.',
    ],
  },
  {
    slug: 'nemlendirici',
    name: 'Nemlendirici Krem',
    plural: 'nemlendirici kremler',
    queries: [['%nemlendirici%']],
    exclude: ['%hava%', '%cihaz%', '%ultrasonik%', '%difüzör%', '%oda%', '%buhar%'],
    intro: 'Nemlendiriciler yüz, vücut ve el için farklı formüllerde satılıyor. Aynı ürün kozmetik mağazalarında ve eczane zincirlerinde farklı fiyatlarla bulunabiliyor; güncel karşılaştırma aşağıda.',
    tips: [
      'Yağlı ciltler için jel ya da "non-comedogenic" yazan, kuru ciltler için daha yoğun krem formülleri tercih edilir.',
      'Fiyatı ml başına karşılaştırın; büyük ambalajlar çoğu zaman birim olarak daha ucuzdur.',
      'Gündüz kullanılan nemlendiricide SPF yoksa ayrıca güneş koruyucu gerekir.',
    ],
  },
  {
    slug: 'sampuan',
    name: 'Şampuan',
    plural: 'şampuanlar',
    queries: [['%şampuan%']],
    exclude: ['%köpek%', '%kedi%', '%halı%', '%oto%', '%araba%', '%araç%'],
    intro: 'Şampuanlarda aynı ürünün farklı mağazalardaki fiyatı, kampanyalara göre sık değişiyor. Güncel fiyatlar ve mağaza karşılaştırması aşağıda.',
    tips: [
      'Fiyatı ml başına karşılaştırın; 2\'li paketler ve büyük boylar genelde birim olarak daha ucuzdur.',
      'Kepek, yağlanma ya da boyalı saç gibi ihtiyaçlar için özel formüller vardır; içerik listesine bakın.',
    ],
  },
  {
    slug: 'deodorant',
    name: 'Deodorant',
    plural: 'deodorantlar',
    queries: [['%deodorant%'], ['%roll-on%'], ['%roll on%']],
    exclude: ['%ayakkabı%', '%oda%'],
    intro: 'Deodorantlar sprey, roll-on ve stick olarak satılıyor; aynı ürün market, kozmetik mağazası ve eczane zincirlerinde farklı fiyatlarla bulunuyor. Güncel karşılaştırma aşağıda.',
    tips: [
      'Terlemeyi azaltmak istiyorsanız "antiperspirant", yalnız koku için "deodorant" yazan ürünler uygundur.',
      'Fiyatı ml başına karşılaştırın; sprey ve roll-on hacimleri farklıdır.',
    ],
  },
  {
    slug: 'kosu-ayakkabisi',
    name: 'Koşu Ayakkabısı',
    plural: 'koşu ayakkabıları',
    queries: [['%koşu%', '%ayakkab%']],
    exclude: ['%çorap%', '%bağcık%', '%tabanlık%'],
    intro: 'Koşu ayakkabılarında yastıklama, ağırlık ve zemin türü (asfalt ya da arazi) seçimi belirliyor. Aynı model spor mağazalarında farklı fiyatlarla satılıyor; güncel fiyatlar aşağıda.',
    tips: [
      'Numaralar markaya göre değişir; aynı markanın daha önce kullandığınız modeline göre seçmek iade riskini azaltır.',
      'Asfalt için yastıklamalı, arazi için tırtıklı ve sağlam tabanlı (trail) modeller tercih edilir.',
      'Beden bazında stok değişir: ürün sayfasında kendi numaranızın stokta olduğunu kontrol edin.',
    ],
  },
  {
    slug: 'sneaker',
    name: 'Sneaker',
    plural: 'sneakerlar',
    queries: [['%sneaker%']],
    exclude: ['%çorap%', '%bağcık%', '%temizle%', '%boya%'],
    intro: 'Sneakerlarda aynı model spor ve ayakkabı mağazalarında farklı fiyatlarla, sık sık da sezon indirimiyle satılıyor. Güncel fiyatlar ve mağaza karşılaştırması aşağıda.',
    tips: [
      'İndirimli fiyat çoğu zaman yalnız bazı numaralarda geçerlidir; mağaza sayfasında kendi numaranızı seçip fiyatı kontrol edin.',
      'Aynı modelin farklı renkleri farklı fiyatta olabilir.',
      'Resmi marka mağazası ya da yetkili satıcıdan almak iade ve garanti sürecini kolaylaştırır.',
    ],
  },
];

export const guideBySlug = (slug: string) => GUIDE_TOPICS.find((t) => t.slug === slug) || null;
