export interface PricePoint {
  price: number;
  date: string;
  recorded_at?: string;
}

export function analyzePriceTrend(history: (Omit<PricePoint, "date"> & { date?: string })[], currentPrice: number) {
  const MIN_POINTS = 10;
  const MIN_SPAN_DAYS = 30;
  // Son kayıt bundan eskiyse fiyat bayattır: "dip seviyede / hemen al" gibi bir hüküm verilmez.
  const MAX_STALE_DAYS = 7;

  // Zaman aralığını hesapla (en eski ve en yeni kayıt arasındaki gün farkı)
  let daysSpan = 0;
  if (history && history.length > 0) {
    const timestamps = history
      .map(h => {
        const rawDate = h.date || h.recorded_at;
        return rawDate ? new Date(rawDate).getTime() : NaN;
      })
      .filter(t => !isNaN(t));

    if (timestamps.length >= 2) {
      const minTime = Math.min(...timestamps);
      const maxTime = Math.max(...timestamps);
      daysSpan = Math.floor((maxTime - minTime) / (1000 * 60 * 60 * 24));
    }
  }

  const lastTime = Math.max(...(history || []).map(h => new Date(h.date || h.recorded_at || '').getTime()).filter(t => !isNaN(t)), 0);
  const isStale = !(currentPrice > 0) || Date.now() - lastTime > MAX_STALE_DAYS * 86400000;
  if (isStale) {
    return {
      trend: 'insufficient_data',
      title: 'Güncel Fiyat Yok',
      message: 'Son 7 günde güncellenmiş fiyat olmadığı için fiyat değerlendirmesi yapılmadı.',
      dropProbability: 0,
      color: 'slate',
      actionText: 'Takibe Al'
    };
  }

  if (!history || history.length < MIN_POINTS || daysSpan < MIN_SPAN_DAYS) {
    return { 
      trend: 'insufficient_data', 
      title: 'Yeterli Veri Yok', 
      message: `Sağlıklı bir fiyat tahmini için en az ${MIN_POINTS} fiyat noktası ve ${MIN_SPAN_DAYS} günlük geçmiş gereklidir.`, 
      dropProbability: 0,
      color: 'slate',
      actionText: 'Takibe Al'
    };
  }

  // Fiyatları çek ve sırala (Matematiksel analiz için)
  const prices = history.map(h => h.price).sort((a, b) => a - b);
  
  // İstatistikler
  const minPrice = prices[0];
  const maxPrice = prices[prices.length - 1];
  
  // Medyan (Ortancayı bul) - Aşırı uçları (spike) engeller
  const mid = Math.floor(prices.length / 2);
  const medianPrice = prices.length % 2 !== 0 ? prices[mid] : (prices[mid - 1] + prices[mid]) / 2;
  
  // Standart Sapma Hesaplama (Volatilite)
  const mean = prices.reduce((acc, val) => acc + val, 0) / prices.length;
  const variance = prices.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / prices.length;
  const stdDev = Math.sqrt(variance);

  // Fiyatın zirveden ne kadar uzakta olduğu (Düşme Olasılığı)
  // Eğer fiyat maks fiyata yakınsa, düşme olasılığı yüksektir. 
  // Eğer fiyat min fiyata yakınsa, düşme olasılığı düşüktür.
  let dropProbability = 0;
  if (maxPrice > minPrice) {
    // Fiyatın zirveye olan yakınlığı % olarak (0 = dip, 100 = zirve)
    const positionPercent = ((currentPrice - minPrice) / (maxPrice - minPrice)) * 100;
    
    // Eğer fiyat zirvedeyse düşme olasılığı yüksektir.
    // Basit bir sigmoid veya lineer ters orantı kullanıyoruz.
    dropProbability = Math.round(positionPercent * 0.85); // Zirvedeyse %85 ihtimalle düşer
  }

  // 1. Durum: Fiyat Dipte (Tarihi Düşük)
  if (currentPrice <= minPrice * 1.02) { // %2 opsiyon payı
    return { 
      trend: 'best', 
      title: 'Fiyat Dip Seviyede!', 
      message: 'Fiyat, kayıtlı geçmişin en düşük seviyesinde.', 
      dropProbability: 5, // Düşme ihtimali %5
      color: 'emerald',
      actionText: 'Hemen Al'
    };
  }

  // 2. Durum: Fiyat Zirvede veya Zirveye Yakın (Bekle)
  if (currentPrice > medianPrice + (stdDev * 0.5)) {
    return { 
      trend: 'bad', 
      title: 'Fiyat Şu An Zirvelerde', 
      message: 'Fiyat, geçmiş kayıtların ortalamasının belirgin şekilde üzerinde.', 
      dropProbability: dropProbability,
      color: 'rose',
      actionText: 'Alarm Kur ve Bekle'
    };
  }

  // 3. Durum: Fiyat Ortalama / Stabil (İndirim Yakın Olabilir)
  if (currentPrice < medianPrice) {
    return { 
      trend: 'good', 
      title: 'Fiyat Uygun Seviyede', 
      message: 'Fiyat şu an genel ortalamanın altında. Satın almak için mantıklı bir dönemdesiniz.', 
      dropProbability: 35,
      color: 'indigo',
      actionText: 'Satın Alınabilir'
    };
  }

  // Varsayılan: Stabil
  return { 
    trend: 'neutral', 
    title: 'Fiyat Stabil', 
    message: 'Fiyat uzun süredir yatay seyrediyor. Acil değilse fiyat alarmı kurarak indirimi bekleyebilirsiniz.', 
    dropProbability: 50,
    color: 'slate',
    actionText: 'Takibe Al'
  };
}
