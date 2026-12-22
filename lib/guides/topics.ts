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
  {
    slug: 'kahve-makinesi',
    name: 'Kahve Makinesi',
    plural: 'kahve makineleri',
    queries: [['%kahve%', '%makine%'], ['%espresso%', '%makine%']],
    exclude: [...ACCESSORY, '%temizle%', '%tablet%', '%filtre kağıdı%', '%kapsül kahve%', '%kireç%', '%su filtresi%', '%oyuncak%', '%çay makine%', '%şeklinde%', '%temizlik%'],
    intro: 'Kahve makineleri Türk kahvesi, filtre kahve ve espresso (manuel ya da tam otomatik) olarak ayrılıyor; fiyatı en çok bu tür belirliyor. Aynı modelin mağazalardaki güncel fiyatları aşağıda.',
    tips: [
      'Önce türe karar verin: Türk kahvesi makinesiyle tam otomatik espresso makinesi aynı ihtiyacı karşılamaz.',
      'Tam otomatik modellerde süt sisteminin kolay temizlenmesi günlük kullanımda fark yaratır.',
      'Model kodunun tamamına bakın; aynı serinin farklı kodları farklı özellik ve renkte olabilir.',
      'Kireç çözücü ve su filtresi gibi düzenli masrafları da hesaba katın.',
    ],
  },
  {
    slug: 'utu',
    name: 'Ütü',
    plural: 'ütüler',
    queries: [['%buhar%', '%ütü%'], ['%ütü%', '%watt%']],
    exclude: [...ACCESSORY, '%masa%', '%örtü%', '%kireç%', '%temizle%', '%oyuncak%', '%öğütücü%', '%şeklinde%'],
    intro: 'Buharlı ütü, buhar kazanlı ütü ve dikey buharlı ütü farklı ihtiyaçlara göre satılıyor. Aynı modelin mağazalardaki güncel fiyatlarını aşağıda karşılaştırabilirsiniz.',
    tips: [
      'Çok çamaşır ütüleniyorsa buhar kazanlı modeller daha uzun süre kesintisiz buhar verir, ama daha çok yer kaplar.',
      'Buhar miktarını (g/dk) ve şok buharı karşılaştırın; yalnız watt değerine bakmayın.',
      'Dikey buharlı ütüler askıda düzeltme içindir, pantolon çizgisi gibi keskin ütü beklemeyin.',
      'Suyunuz kireçliyse kireç temizleme özelliği olan modele bakın.',
    ],
  },
  {
    slug: 'cay-makinesi',
    name: 'Çay Makinesi',
    plural: 'çay makineleri',
    queries: [['%çay%', '%makine%']],
    exclude: [...ACCESSORY, '%oyuncak%', '%kireç%', '%filtre kahve%', '%temizle%', '%temizlik%', '%kapaksız%', '%kapağı%', '%tablet%'],
    intro: 'Çay makinelerinde fiyatı demlik malzemesi (cam, çelik), kapasite ve sıcak tutma özelliği belirliyor. Mağazalardaki güncel fiyatlar aşağıda.',
    tips: [
      'Kapasiteyi evdeki kişi sayısına göre seçin; su haznesi ve demlik hacmi ayrı yazılır.',
      'Cam demlik çayın rengini gösterir, çelik demlik düşmeye daha dayanıklıdır.',
      'Sıcak tutma ve otomatik kapanma özelliğini ürün sayfasından doğrulayın.',
    ],
  },
  {
    slug: 'tost-makinesi',
    name: 'Tost Makinesi',
    plural: 'tost makineleri',
    queries: [['%tost%', '%makine%']],
    exclude: [...ACCESSORY, '%oyuncak%', '%plaka seti%', '%lamba%', '%şeklinde%'],
    intro: 'Tost makineleri dilim kapasitesine, plaka türüne ve ızgara olarak kullanılabilmesine göre ayrılıyor. Aynı modelin mağazalardaki güncel fiyatları aşağıda.',
    tips: [
      'Çıkarılabilir plaka temizliği kolaylaştırır.',
      '180 derece açılan modeller ızgara olarak da kullanılabilir.',
      'Dilim kapasitesi ekmek boyutuna göre değişir; plaka ölçüsüne bakın.',
    ],
  },
  {
    slug: 'blender',
    name: 'Blender',
    plural: 'blenderlar',
    queries: [['%blender%']],
    exclude: [...ACCESSORY, '%oyuncak%'],
    intro: 'Blenderlar el blenderı, sürahili ve kişisel (smoothie) olarak satılıyor. Set içindeki parça sayısı fiyatı belirgin değiştiriyor; güncel mağaza fiyatları aşağıda.',
    tips: [
      'Fiyatı karşılaştırırken setteki parçaların (doğrayıcı, çırpıcı) aynı olduğundan emin olun.',
      'Sıcak çorba için paslanmaz çelik ayaklı el blenderı tercih edin.',
      'Buz kırma gerekiyorsa bunun ürün açıklamasında açıkça yazmasına bakın.',
    ],
  },
  {
    slug: 'airfryer',
    name: 'Airfryer',
    plural: 'airfryer modelleri',
    queries: [['%airfryer%'], ['%fritöz%']],
    exclude: [...ACCESSORY, '%kağıt%', '%kağıd%', '%silikon%', '%oyuncak%', '%kalıp%', '%tepsi%', '%tencere%', '%mikrodalga%'],
    intro: 'Airfryer (yağsız fritöz) modellerinde fiyatı hazne hacmi ve tek ya da çift hazneli olması belirliyor. Aynı modelin mağazalardaki güncel fiyatları aşağıda.',
    tips: [
      'Hacmi (litre) kişi sayısına göre seçin; sepetin taban alanı da en az hacim kadar önemlidir.',
      'Çift hazneli modeller iki yemeği aynı anda pişirir ama tezgâhta daha çok yer ister.',
      'Sepetin bulaşık makinesinde yıkanıp yıkanmadığını kontrol edin.',
    ],
  },
  {
    slug: 'oyuncu-laptop',
    name: 'Oyuncu Laptopu',
    plural: 'oyuncu laptopları',
    queries: [['%laptop%', '%rtx%'], ['%notebook%', '%rtx%'], ['%taşınabilir%', '%rtx%']],
    exclude: [...ACCESSORY, '%çanta%', '%adaptör%', '%soğutucu%'],
    intro: 'Oyuncu laptoplarında fiyatı en çok ekran kartı, işlemci ve bellek belirliyor. Aynı serinin çok sayıda alt modeli olduğu için model kodunu eşleştirerek karşılaştırmak gerekir; güncel mağaza fiyatları aşağıda.',
    tips: [
      'Fiyatı karşılaştırmadan önce model kodunun birebir aynı olduğunu kontrol edin; tek harf farkı bellek ya da disk farkı demek olabilir.',
      'Aynı ekran kartı farklı laptoplarda farklı güç sınırıyla (TGP) çalışır, performans değişir.',
      'FreeDOS modellerde Windows lisansı fiyata dahil değildir.',
      'Belleğin sonradan yükseltilip yükseltilemediğine bakın.',
    ],
  },
  {
    slug: 'klavye',
    name: 'Klavye',
    plural: 'klavyeler',
    queries: [['%klavye%']],
    exclude: [...ACCESSORY, '%tablet%', '%laptop%', '%notebook%', '%sticker%', '%bileklik%', '%dizüstü%', '%oyuncak%'],
    intro: 'Klavyelerde fiyatı mekanik ya da membran olması, bağlantı türü ve düzeni (tam boy, TKL, %75) belirliyor. Mağazalardaki güncel fiyatlar aşağıda.',
    tips: [
      'Türkçe Q dizilimi olup olmadığını ürün sayfasından kontrol edin.',
      'Mekanik klavyede switch türü ses ve basış hissini belirler; aynı model farklı switch ile satılabilir.',
      'Kablosuz modellerde Bluetooth ile 2.4 GHz alıcının ikisinin de olup olmadığına bakın.',
    ],
  },
  {
    slug: 'fotograf-makinesi',
    name: 'Fotoğraf Makinesi',
    plural: 'fotoğraf makineleri',
    queries: [['%fotoğraf%', '%makine%']],
    exclude: [...ACCESSORY, '%çanta%', '%film%', '%batarya%', '%şarj%', '%tripod%', '%lens için%', '%kağıd%', '%oyuncak%', '%şeklinde%', '%stres%'],
    intro: 'Fotoğraf makinelerinde aynı gövde yalnız gövde (body) ya da farklı lens kitleriyle satılıyor; fiyat farkının çoğu buradan gelir. Mağazalardaki güncel fiyatlar aşağıda.',
    tips: [
      'Karşılaştırdığınız iki fiyatın da aynı kit (yalnız gövde ya da aynı lens) olduğundan emin olun.',
      'Distribütör garantisi ile ithalatçı garantisi farklıdır; ürün sayfasında hangisi yazdığına bakın.',
      'Video çekecekseniz çözünürlük, kare hızı ve mikrofon girişini kontrol edin.',
    ],
  },
  {
    slug: 'drone',
    name: 'Drone',
    plural: 'drone modelleri',
    queries: [['%drone%'], ['%dji%', '%lito%'], ['%dji%', '%neo%'], ['%dji%', '%mini%', '%combo%']],
    exclude: [...ACCESSORY, '%caldrone%', '%sneaker%', '%ayakkab%', '%pervane%', '%batarya%', '%pil%', '%şarj%', '%çanta%', '%filtre%', '%oyuncak%', '%iniş%', '%osmo%', '%transceiver%', '%battery%', '%mission%'],
    intro: 'Dronelar tek başına ya da ek batarya ve çantayla (Fly More Combo) satılıyor; paket içeriği fiyatı belirgin değiştiriyor. Mağazalardaki güncel fiyatlar aşağıda.',
    tips: [
      'Fiyatı karşılaştırırken kumanda modelinin ve paket içeriğinin aynı olduğundan emin olun.',
      'Türkiye\'de drone kayıt ve uçuş kuralları ağırlığa göre değişir; uçurmadan önce SHGM kurallarını kontrol edin.',
      'Distribütör garantisi olup olmadığına bakın.',
    ],
  },
  {
    slug: 'aksiyon-kamera',
    name: 'Aksiyon Kamerası',
    plural: 'aksiyon kameraları',
    queries: [['%aksiyon%', '%kamera%'], ['%osmo action%', '%combo%'], ['%osmo 360%', '%combo%'], ['%insta360%', '%combo%']],
    exclude: [...ACCESSORY, '%için%', '%çanta%', '%batarya%', '%şarj%', '%filtre%', '%mount%', '%koruma%', '%selfie%', '%mikrofon%'],
    intro: 'Aksiyon kameralarında aynı model standart ve aksesuarlı (Adventure, Creator Combo) paketlerle satılıyor. Mağazalardaki güncel fiyatlar aşağıda.',
    tips: [
      'Karşılaştırdığınız paketlerin içeriğinin aynı olduğundan emin olun.',
      'Su geçirmezlik derinliği kasasız ve kasalı kullanımda farklıdır.',
      'Hafıza kartı çoğu pakette yoktur; üreticinin önerdiği hız sınıfına bakın.',
    ],
  },
  {
    slug: 'tencere-seti',
    name: 'Tencere Seti',
    plural: 'tencere setleri',
    queries: [['%tencere%', '%set%']],
    exclude: [...ACCESSORY, '%oyuncak%', '%bez%'],
    intro: 'Tencere setlerinde parça sayısı ve malzeme (granit kaplama, çelik, döküm) fiyatı belirliyor. Mağazalardaki güncel fiyatlar aşağıda.',
    tips: [
      'Parça sayısına kapaklar da dahil edilir; tencere adedini ayrıca kontrol edin.',
      'İndüksiyon ocak kullanıyorsanız tabanın uygun olduğunun yazmasına bakın.',
      'Kaplamalı ürünlerde metal kaşık kullanmamak ömrünü uzatır.',
    ],
  },
  {
    slug: 'tava',
    name: 'Tava',
    plural: 'tavalar',
    queries: [['%tava%']],
    exclude: [...ACCESSORY, '%oyuncak%', '%set%', '%tavan%', '%fırça%', '%kapağı%', '%silikon%', '%sapı%'],
    intro: 'Tavalarda çap, malzeme ve kaplama türü fiyatı belirliyor. Aynı ürünün mağazalardaki güncel fiyatları aşağıda.',
    tips: [
      'Çap ağız genişliğidir; taban çapı daha küçüktür, ocağınıza göre seçin.',
      'İndüksiyon uyumluluğunu ürün sayfasından kontrol edin.',
      'Aynı serinin farklı çapları ayrı fiyatlanır, karşılaştırırken santimetreye bakın.',
    ],
  },
  {
    slug: 'termos',
    name: 'Termos',
    plural: 'termoslar',
    queries: [['%termos%']],
    exclude: [...ACCESSORY, '%çanta%', '%fırça%'],
    intro: 'Termoslarda hacim, marka ve kapak türü (pipetli, vidalı) fiyatı belirliyor. Aynı modelin farklı renkleri farklı fiyatta olabiliyor; güncel mağaza fiyatları aşağıda.',
    tips: [
      'Sıcak ve soğuk tutma süreleri ayrı verilir; ihtiyacınız olana bakın.',
      'Pipetli modeller tam sızdırmaz olmayabilir, çantada taşıyacaksanız kontrol edin.',
      'Hacmi aynı olan modelleri karşılaştırın; litre farkı fiyatı değiştirir.',
    ],
  },
  {
    slug: 'krampon',
    name: 'Krampon',
    plural: 'kramponlar',
    queries: [['%krampon%']],
    exclude: [...ACCESSORY, '%çorap%', '%çanta%'],
    intro: 'Kramponlarda zemin türü (FG, AG, MG) ve aynı modelin alt serisi (Club, Academy, Pro) fiyatı belirliyor. Mağazalardaki güncel fiyatlar aşağıda.',
    tips: [
      'Zemin koduna dikkat edin: FG doğal çim, AG suni çim, MG birden çok zemin içindir. Halı saha için TF tabanlı ayakkabıya bakın.',
      'İndirimli fiyat çoğu zaman yalnız bazı numaralarda geçerlidir.',
      'Aynı modelin alt serileri malzeme olarak farklıdır, isimleri tam eşleştirin.',
    ],
  },
  {
    slug: 'sirt-cantasi',
    name: 'Sırt Çantası',
    plural: 'sırt çantaları',
    queries: [['%sırt%', '%çanta%']],
    exclude: [...ACCESSORY, '%yağmurluk%'],
    intro: 'Sırt çantalarında hacim, laptop bölmesi ve marka fiyatı belirliyor. Aynı modelin mağazalardaki güncel fiyatları aşağıda.',
    tips: [
      'Laptop taşıyacaksanız bölmenin inç ölçüsünü kontrol edin.',
      'Hacim litre olarak yazılır; okul ve iş için genelde 20-30 litre yeterlidir.',
      'Aynı modelin farklı renkleri farklı fiyatta olabilir.',
    ],
  },
  {
    slug: 'esofman-alti',
    name: 'Eşofman Altı',
    plural: 'eşofman altları',
    queries: [['%eşofman alt%']],
    exclude: [...ACCESSORY, '%takım%'],
    intro: 'Eşofman altlarında aynı model spor mağazalarında farklı fiyatlarla ve sık sık sezon indirimiyle satılıyor. Güncel fiyatlar aşağıda.',
    tips: [
      'İndirimli fiyat çoğu zaman yalnız bazı bedenlerde geçerlidir; kendi bedeninizi seçip kontrol edin.',
      'Ürün kodu aynıysa renk ve kumaş da aynıdır; mağazaların verdiği isimler değişebilir.',
      'Kalıp (dar, normal, geniş) bilgisine bakın.',
    ],
  },
];

export const guideBySlug = (slug: string) => GUIDE_TOPICS.find((t) => t.slug === slug) || null;
