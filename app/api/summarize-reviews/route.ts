import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

// Her anahtar yalnızca kendi sağlayıcısına gider. Eskiden GEMINI_API_KEY OpenRouter'a gönderiliyordu:
// istek hep başarısız oluyor ve Google anahtarı üçüncü bir tarafa sızıyordu.
// Öncelik: OPENROUTER_API_KEY → OpenRouter, yoksa GEMINI_API_KEY → Google Gemini API.
// Varsayılan gemini-3.5-flash-lite (~1 sn); gemini-3.5-flash yoğunlukta 70+ sn sürebiliyor, 2.5-flash bu hesapta 404. Değiştirmek için GEMINI_MODEL.
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

async function summarizeWithOpenRouter(apiKey: string, systemPrompt: string, userText: string): Promise<string | null> {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
      'HTTP-Referer': 'https://www.piinti.com',
      'X-Title': 'Piinti',
    },
    body: JSON.stringify({
      model: 'openrouter/auto',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userText },
      ],
      temperature: 0.7,
      max_tokens: 512,
    }),
  });
  const data = await response.json();
  return data.choices?.[0]?.message?.content || null;
}

async function summarizeWithGemini(apiKey: string, systemPrompt: string, userText: string): Promise<string | null> {
  // Anahtar URL'de değil başlıkta gider (loglara düşmesin).
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: userText }] }],
      generationConfig: { temperature: 0.7, maxOutputTokens: 1024 }, // düşünme payı: 512'de özet yarıda kesiliyordu
    }),
  });
  const data = await response.json();
  if (!response.ok) console.error('[summarize-reviews] Gemini hatası:', response.status, data?.error?.message);
  return data.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join('') || null;
}

export async function POST(req: Request) {
  try {
    const { productId } = await req.json();
    const openRouterKey = process.env.OPENROUTER_API_KEY;
    const geminiKey = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'AIza_PLACEHOLDER_KEY'
      ? process.env.GEMINI_API_KEY
      : null;

    if (!openRouterKey && !geminiKey) {
      return NextResponse.json({ 
        summary: 'İnceleme özetleri servisimiz şu anda yapılandırma aşamasındadır. Kısa süre içinde aktif olacaktır. ✨' 
      });
    }

    // Fetch reviews from Supabase
    const { data: reviews } = await supabase
      .from('product_reviews')
      .select('comment, rating')
      .eq('product_id', productId)
      .limit(10);

    if (!reviews || reviews.length === 0) {
      return NextResponse.json({ 
        summary: 'Henüz bu ürün için kullanıcı incelemesi bulunmamaktadır. İlk değerlendirmeyi siz yapabilirsiniz! 😊' 
      });
    }

    const reviewsText = reviews.map(r => `[Rating: ${r.rating}/5] ${r.comment}`).join('\n');
    
    const systemPrompt = `Sen Piinti platformunun profesyonel analiz motorusun. 
Sana verilen kullanıcı yorumlarını analiz et ve potansiyel alıcılar için 2-3 cümlelik kısa ve net bir özet hazırla.
Özetinde mutlaka "Artılar" ve "Eksiler" şeklinde bir ayrım yapmaya çalış.
Dilin profesyonel ve bilgilendirici olsun. Kullanıcıya hitap ederken "Siz" diye hitap et.`;

    const userText = `İncelemeler:\n${reviewsText}`;
    const result = openRouterKey
      ? await summarizeWithOpenRouter(openRouterKey, systemPrompt, userText)
      : await summarizeWithGemini(geminiKey!, systemPrompt, userText);
    const summary = result || "İnceleme özetleri şu anda hazırlanamıyor. Lütfen daha sonra tekrar deneyiniz.";

    return NextResponse.json({ summary });

  } catch (error) {
    console.error('Summarize Reviews Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
