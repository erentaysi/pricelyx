import dns from 'dns';
import { gunzipSync } from 'zlib';
import { promisify } from 'util';
import { XMLParser } from 'fast-xml-parser';

const lookupAsync = promisify(dns.lookup);

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB limit (DoS protection)
const MAX_REDIRECTS = 3; // Max hops to prevent redirect loops

// Internal IP kontrolü (SSRF Protection)
function isInternalIP(ip: string): boolean {
  if (!ip) return false;
  // IPv4 regex kontrolü
  const ipv4Regex = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
  const match = ip.match(ipv4Regex);
  
  if (match) {
    const parts = match.slice(1, 5).map(Number);
    // 10.0.0.0 - 10.255.255.255
    if (parts[0] === 10) return true;
    // 172.16.0.0 - 172.31.255.255
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    // 192.168.0.0 - 192.168.255.255
    if (parts[0] === 192 && parts[1] === 168) return true;
    // 127.0.0.0 - 127.255.255.255 (Localhost)
    if (parts[0] === 127) return true;
    // 169.254.0.0 - 169.254.255.255 (Cloud Meta-Data)
    if (parts[0] === 169 && parts[1] === 254) return true;
    // 0.0.0.0
    if (parts[0] === 0) return true;
  }
  
  // Basit IPv6 Localhost kontrolü
  if (ip === '::1' || ip.toLowerCase().startsWith('fe80:') || ip.toLowerCase().startsWith('fc00:') || ip.toLowerCase().startsWith('fd00:')) {
    return true;
  }
  
  return false;
}

// URL'in güvenli olup olmadığını kontrol et
async function isSafeUrl(targetUrl: string): Promise<boolean> {
  try {
    const parsed = new URL(targetUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    
    // IP çözümleme
    const lookupResult = await lookupAsync(parsed.hostname);
    if (isInternalIP(lookupResult.address)) {
      console.warn(`[SSRF Koruması] İç IP tespit edildi: ${lookupResult.address} -> ${targetUrl}`);
      return false;
    }
    
    return true;
  } catch (error) {
    return false;
  }
}

// "Robot değilim" sayfası 200 koduyla gelir (Reebok, Lumberjack, InStreet, 23 Aralık 2026): içerik değil, ret (403) sayılır; aşılmaz.
const CHALLENGE_RE = /<base href="https:\/\/www\.google\.com\/recaptcha\/challengepage\//i;

// Kendi sunucumuzun IP'sini reddeden ama Supabase'den açılan mağazalar (STORE_READER_HOSTS, virgülle): sayfa
// supabase/functions/sayfa-oku üzerinden okunur. Yanıt kodu aynen gelir, mağaza reddederse okuma yine durur.
function storeRequest(urlStr: string): { url: string; headers: Record<string, string> } {
  const headers: Record<string, string> = { 'User-Agent': 'PiintiBot/1.0 (+https://piinti.com)' };
  const hosts = (process.env.STORE_READER_HOSTS || '').split(',').map((h) => h.trim()).filter(Boolean);
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key || !hosts.includes(new URL(urlStr).host)) return { url: urlStr, headers };
  return { url: `${base}/functions/v1/sayfa-oku?url=${encodeURIComponent(urlStr)}`, headers: { ...headers, authorization: `Bearer ${key}` } };
}

// Güvenli XML Fetch İşlemi (SSRF, Redirect ve DoS korumalı)
export async function fetchSecureXml(urlStr: string, redirectCount = 0, maxBytes = MAX_FILE_SIZE): Promise<string> {
  if (redirectCount > MAX_REDIRECTS) {
    throw new Error('Too many redirects');
  }

  const isSafe = await isSafeUrl(urlStr);
  if (!isSafe) {
    throw new Error('SSRF Koruması: Güvenli olmayan hedef URL veya IP adresine erişim engellendi.');
  }

  // Yönlendirmeleri manuel kontrol et ki her adımda IP testi yapılabilsin
  const target = storeRequest(urlStr);
  const response = await fetch(target.url, { redirect: 'manual', signal: AbortSignal.timeout(60_000), headers: target.headers });

  // Yönlendirme (301, 302, 303, 307, 308) yakalama
  if (response.status >= 300 && response.status < 400) {
    const location = response.headers.get('location');
    if (!location) throw new Error('Redirect hedefi (Location) bulunamadı.');
    
    const nextUrl = new URL(location, urlStr).toString();
    return fetchSecureXml(nextUrl, redirectCount + 1, maxBytes);
  }

  if (!response.ok) {
    // 429'da çağıran Retry-After kadar bekleyip yeniden deneyebilsin
    const retryAfter = Number(response.headers.get('retry-after')) || null;
    throw Object.assign(new Error(`HTTP Hatası: ${response.status} ${response.statusText}`), { status: response.status, retryAfter });
  }

  // Dosya Boyutu Koruması (Streaming limit)
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Response body okunamadı.');

  let receivedLength = 0;
  const chunks: Uint8Array[] = [];

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    
    if (value) {
      receivedLength += value.length;
      if (receivedLength > maxBytes) {
        throw new Error(`Dosya boyutu sınırı aşıldı (Maksimum ${Math.round(maxBytes / 1048576)}MB)`);
      }
      chunks.push(value);
    }
  }

  const chunksAll = new Uint8Array(receivedLength);
  let position = 0;
  for (const chunk of chunks) {
    chunksAll.set(chunk, position);
    position += chunk.length;
  }

  // Sıkıştırılmış dosya (sitemap.xml.gz): açılır; açılmış boyut da sınırlı (zip bombasına karşı)
  if (chunksAll[0] === 0x1f && chunksAll[1] === 0x8b) {
    return new TextDecoder('utf-8').decode(gunzipSync(chunksAll, { maxOutputLength: 5 * MAX_FILE_SIZE }));
  }
  const text = new TextDecoder('utf-8').decode(chunksAll);
  if (CHALLENGE_RE.test(text.slice(0, 2000))) {
    throw Object.assign(new Error('HTTP Hatası: 403 (robot doğrulama sayfası)'), { status: 403, retryAfter: null });
  }
  return text;
}

/**
 * Büyük feed'ler için: aynı SSRF ve yönlendirme denetimiyle bağlantıyı açar, gövdeyi akış olarak döndürür
 * (boyutu okuyucu sınırlar; gzip'li yanıtı fetch kendisi açar).
 */
export async function openSecureStream(urlStr: string, timeoutMs: number, redirectCount = 0): Promise<ReadableStream<Uint8Array>> {
  if (redirectCount > MAX_REDIRECTS) throw new Error('Too many redirects');
  if (!(await isSafeUrl(urlStr))) {
    throw new Error('SSRF Koruması: Güvenli olmayan hedef URL veya IP adresine erişim engellendi.');
  }
  const response = await fetch(urlStr, {
    redirect: 'manual',
    signal: AbortSignal.timeout(Math.max(5_000, timeoutMs)),
    headers: { 'User-Agent': 'PiintiBot/1.0 (+https://piinti.com)' },
  });
  if (response.status >= 300 && response.status < 400) {
    const location = response.headers.get('location');
    if (!location) throw new Error('Redirect hedefi (Location) bulunamadı.');
    return openSecureStream(new URL(location, urlStr).toString(), timeoutMs, redirectCount + 1);
  }
  if (!response.ok) throw Object.assign(new Error(`HTTP Hatası: ${response.status} ${response.statusText}`), { status: response.status });
  if (!response.body) throw new Error('Response body okunamadı.');
  return response.body;
}

// Güvenli XML Parse İşlemi (XXE Koruması)
export function parseSecureXml(xmlContent: string): any {
  // fast-xml-parser doğası gereği XXE entity resolution yapmaz
  // Bu yüzden xml2js'ye kıyasla daha güvenlidir
  const parser = new XMLParser({
    ignoreAttributes: false,
    parseAttributeValue: true,
    trimValues: true,
  });
  
  try {
    return parser.parse(xmlContent);
  } catch (error) {
    throw new Error('Geçersiz XML formatı');
  }
}

// Feed metnini düz metne çevirir: tüm HTML etiketleri atılır, temel entity'ler çözülür, < > kalmaz.
// Eskiden isomorphic-dompurify (jsdom) kullanıyordu; jsdom Vercel'de modül yüklenirken çöküp
// bu dosyayı içe aktaran rotaları (cron, admin mağaza ekleme) 500'e düşürüyordu.
// Çıktı yalnızca düz metin olarak saklanır ve React tarafından kaçışlanarak gösterilir.
const ENTITIES: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'" };

export function sanitizeText(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return '';
  return String(input)
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(nbsp|amp|lt|gt|quot|apos|#39);/gi, (_, e: string) => ENTITIES[e.toLowerCase()])
    .replace(/&#(\d+);/g, (_, n: string) => (Number(n) <= 0x10ffff ? String.fromCodePoint(Number(n)) : ''))
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Aynı SSRF/boyut korumasıyla JSON gibi XML dışı yanıtlar için de kullanılır (Shopify /products.json).
export const fetchSecureText = fetchSecureXml;
