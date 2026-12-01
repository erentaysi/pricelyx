import { AiCoachAnalysis, IAICoachProvider } from './provider';

// Google Gemini API. Anahtar URL'de değil başlıkta gider (loglara düşmesin).
// Varsayılan gemini-3.5-flash-lite: 2026-12-02 ölçümünde ~1 sn; gemini-3.5-flash aynı istekte 70+ sn sürdü (Vercel süresini aşar).
// gemini-2.5-flash bu hesapta 404 veriyor. Değiştirmek için GEMINI_MODEL.
export class GeminiProvider implements IAICoachProvider {
  private apiKey = process.env.GEMINI_API_KEY || '';
  private model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  private timeoutMs = 20000;

  async generateAnalysis(systemPrompt: string, contextData: string): Promise<AiCoachAnalysis> {
    if (!this.apiKey) throw new Error('GEMINI_API_KEY tanımlı değil');

    for (let attempt = 1; ; attempt++) {
      try {
        return await this.request(systemPrompt, contextData);
      } catch (error: any) {
        // 503 (yoğunluk) ve ağ hatalarında 2 kez daha dene
        if (attempt >= 3) throw new Error(`Gemini yanıt vermedi: ${error.message}`);
        await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    }
  }

  private async request(systemPrompt: string, contextData: string): Promise<AiCoachAnalysis> {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: contextData }] }],
        generationConfig: { temperature: 0.1, responseMimeType: 'application/json', maxOutputTokens: 4096 },
      }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(`${res.status} ${data?.error?.message || ''}`);
    const text: string = (data.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || '').join('');
    if (!text) throw new Error('Boş yanıt');
    return JSON.parse(text) as AiCoachAnalysis;
  }
}
