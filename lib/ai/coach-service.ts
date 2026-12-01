import { supabase, supabaseAdmin } from '@/lib/supabase';
import { AiCoachAnalysis, IAICoachProvider } from './provider';
import { OpenAIProvider } from './openai';
import { GeminiProvider } from './gemini';
import { AI_COACH_SYSTEM_PROMPT } from './prompts';
import { getVerifiedRating } from '@/lib/ratings';

// Analiz 24 saat Supabase'de (ai_coach_cache) saklanır. Eskiden önbellek sunucu belleğindeydi;
// Vercel'de her istek ayrı çalışabildiği için işe yaramıyordu. Kalıcı önbellek maliyeti düşürür,
// mobil uygulama da aynı sonucu kullanır. Bellekteki Map yalnızca aynı anda gelen istekleri birleştirir.
const CACHE_TTL_MS = 1000 * 60 * 60 * 24;
const inFlight = new Map<string, Promise<AiCoachAnalysis>>();

/** Yeterli veri yoksa AI çağrılmaz (maliyet + dürüstlük): en az 2 mağaza ve 2 fiyat geçmişi kaydı. */
export class InsufficientDataError extends Error {
  constructor() {
    super('Bu ürün için yeterli veri yok: en az 2 mağaza fiyatı ve fiyat geçmişi gerekiyor.');
  }
}

// Sağlayıcı: GEMINI_API_KEY varsa Gemini, yoksa OpenAI (AI_PROVIDER=openai|gemini ile zorlanabilir).
function pickProvider(): IAICoachProvider {
  const forced = process.env.AI_PROVIDER;
  if (forced === 'openai') return new OpenAIProvider();
  if (forced === 'gemini' || process.env.GEMINI_API_KEY) return new GeminiProvider();
  return new OpenAIProvider();
}

export class AiCoachService {
  private provider: IAICoachProvider = pickProvider();

  async getProductAnalysis(productId: string): Promise<AiCoachAnalysis> {
    const cached = await this.readCache(productId);
    if (cached) return cached;

    let promise = inFlight.get(productId);
    if (!promise) {
      promise = this._generateAnalysis(productId).finally(() => inFlight.delete(productId));
      inFlight.set(productId, promise);
    }
    return promise;
  }

  private async readCache(productId: string): Promise<AiCoachAnalysis | null> {
    const { data } = await supabaseAdmin
      .from('ai_coach_cache')
      .select('analysis, created_at')
      .eq('product_id', productId)
      .maybeSingle();
    if (!data || Date.now() - new Date(data.created_at).getTime() > CACHE_TTL_MS) return null;
    return data.analysis as AiCoachAnalysis;
  }

  private async _generateAnalysis(productId: string): Promise<AiCoachAnalysis> {
    const contextData = await this.gatherProductContext(productId);
    const vendorCount = new Set(contextData.currentPrices.map((p: { vendor?: string }) => p.vendor).filter(Boolean)).size;
    if (vendorCount < 2 || contextData.priceHistory.length < 2) throw new InsufficientDataError();

    const analysis = await this.provider.generateAnalysis(AI_COACH_SYSTEM_PROMPT, JSON.stringify(contextData));

    const { error } = await supabaseAdmin
      .from('ai_coach_cache')
      .upsert({ product_id: productId, analysis, created_at: new Date().toISOString() });
    if (error) console.error('[AiCoach] Önbelleğe yazılamadı:', error.message);
    return analysis;
  }

  /**
   * Supabase'den ürünle ilgili tüm özellikleri, fiyatları, geçmişi ve benzer ürünleri toplar.
   */
  private async gatherProductContext(productId: string) {
    // rating_source olmadan getVerifiedRating hiçbir puanı kabul etmez: AI'a kaynağı belli puan gider.
    const REST = 'brands (name), categories (id, name), product_prices (price, vendor_id, in_stock, last_updated_at, updated_at, vendors(name)), price_history (price, vendor_id, date:recorded_at)';
    const select = (cols: string) =>
      supabase.from('products').select(cols).eq('id', productId).neq('product_prices.product_url', '').single<any>(); // Mağaza linki olmayan fiyat gösterilmez (uydurma veri; bkz. 20261202030000_archive_mock_prices.sql)
    let { data: product, error } = await select('id, title, rating, reviews_count, rating_source, ' + REST);
    if (error?.code === '42703') {
      // rating_source kolonu henüz yoksa (migration çalıştırılmadıysa) koç yine çalışsın; puan gösterilmez.
      ({ data: product, error } = await select('id, title, rating, reviews_count, ' + REST));
    }

    if (error || !product) {
      throw new Error('Product not found for AI analysis');
    }

    // Aynı kategorideki benzer/rakip ürünleri çek (Fiyatı benzer olanlar)
    let competitors: { title: string; currentMinPrice: number | null }[] = [];
    if (product.categories) {
      const catId = Array.isArray(product.categories) ? product.categories[0].id : (product.categories as any).id;
      
      const { data: similarProducts } = await supabase
        .from('products')
        .select('title, product_prices(price)')
        .eq('category_id', catId)
        .neq('product_prices.product_url', '')
        .neq('id', productId)
        .is('canonical_id', null)
        .limit(5);

      competitors = (similarProducts || []).map(sp => {
        const prices = (sp.product_prices || []).map((p: any) => p.price);
        const minPrice = prices.length > 0 ? Math.min(...prices) : null;
        return { title: sp.title, currentMinPrice: minPrice };
      });
    }

    // Fiyatları düzelt
    // Fiyatın kaç gün önce güncellendiği AI'a verilir: veri hattı durduğunda eski fiyatla "şimdi al" denmesin.
    const now = Date.now();
    const currentPrices = (product.product_prices || []).map((p: any) => ({
      vendor: p.vendors?.name,
      price: p.price,
      inStock: p.in_stock !== false,
      daysSinceUpdate: Math.floor((now - new Date(p.last_updated_at || p.updated_at || 0).getTime()) / 86400000)
    }));
    
    // Fiyat geçmişi (Sadece son 90 gün gibi sıralayabiliriz)
    // Yalnızca linkli fiyatı olan mağazaların geçmişi (uydurma fiyatların geçmişi AI'a gitmez)
    const linkedVendorIds = new Set((product.product_prices || []).map((p: any) => p.vendor_id));
    const priceHistory = (product.price_history || [])
      .filter((h: any) => linkedVendorIds.has(h.vendor_id))
      .sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 30); // Son 30 hareket

    const verifiedRating = getVerifiedRating(product);

    return {
      productTitle: product.title,
      brand: Array.isArray(product.brands) ? product.brands[0]?.name : (product.brands as any)?.name,
      category: Array.isArray(product.categories) ? product.categories[0]?.name : (product.categories as any)?.name,
      // Kaynağı doğrulanmamış puan AI'a verilmez; aksi hâlde AI uydurma puanı kullanıcıya tekrarlar
      rating: verifiedRating?.rating ?? null,
      reviewsCount: verifiedRating?.reviewsCount ?? null,
      currentPrices: currentPrices,
      priceHistory: priceHistory,
      competitors: competitors
    };
  }
}
