import { ImageResponse } from 'next/og';
import { createClient } from '@supabase/supabase-js';
import { internalOrigin } from '@/lib/routes';
import type { Slide, ItemSlide, CoverSlide, OutroSlide, SocialPostRow } from '@/lib/social/build';

/**
 * GET /api/social/{postId}/{n}.png → gönderinin n. slaytı, 1080x1350 PNG (Instagram dikey carousel).
 * Gönderi satırı değişmez: görsel sonsuza kadar önbelleğe alınabilir.
 */
export const runtime = 'edge';

const W = 1080;
const H = 1350;
const ORANGE = '#F26B1D';
const BLUE = '#1565E0';
const INK = '#0F172A';
const MUTED = '#64748B';
const GREEN = '#059669';
const RED = '#DC2626';

// Yazı tipleri (Inter, OFL) sitenin kendi statik dosyalarından okunur: public/fonts/social
const font = (origin: string, file: string) =>
  fetch(`${origin}/fonts/social/${file}`).then((r) => {
    if (!r.ok) throw new Error(`yazı tipi yüklenemedi: ${file} (${r.status})`);
    return r.arrayBuffer();
  });

const tl = (n: number) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: n < 100 ? 2 : 0 }).format(n) + ' TL';

// Satori yalnızca PNG/JPEG/GIF/SVG çizer. WebP/AVIF gelirse (Casper, Gratis vb.) görsel wsrv.nl üzerinden PNG'ye
// çevrilip bir kez daha denenir; o da olmazsa görselsiz devam edilir.
async function imageData(url: string | null, converted = false): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'PiintiBot/1.0 (+https://piinti.com)' }, signal: AbortSignal.timeout(converted ? 9000 : 6000) });
    const type = (res.headers.get('content-type') || '').split(';')[0].trim();
    if (res.ok && !converted && /^image\/(webp|avif)$/.test(type)) {
      return imageData(`https://wsrv.nl/?url=${encodeURIComponent(url)}&output=png&w=600`, true);
    }
    if (!res.ok || !/^image\/(png|jpe?g|gif)$/.test(type)) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.length > 3_000_000) return null;
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, Array.from(buf.subarray(i, i + 0x8000)));
    return `data:${type};base64,${btoa(bin)}`;
  } catch {
    return null;
  }
}

// Logo: public/brand/piinti-logo.png (358x160)
let LOGO = '';
function Brand({ height = 56 }: { height?: number }) {
  return <img src={LOGO} width={Math.round((height * 358) / 160)} height={height} />;
}

function Frame({ children, page, total }: { children: React.ReactNode; page: number; total: number }) {
  return (
    <div style={{ width: W, height: H, display: 'flex', flexDirection: 'column', background: '#FFFFFF', fontFamily: 'Inter', color: INK, padding: '72px 80px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Brand />
        <div style={{ display: 'flex', fontSize: 28, color: MUTED }}>{`${page}/${total}`}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>{children}</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26, color: MUTED }}>
        <span>piinti.com</span>
        <span>Fiyatlar değişebilir</span>
      </div>
    </div>
  );
}

function Cover({ s }: { s: CoverSlide }) {
  const tag = s.kind === 'fiyat-dususu' ? 'FİYAT DÜŞÜŞÜ' : s.kind === 'rehber' ? 'FİYAT REHBERİ' : 'FİYAT FARKI';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', flex: 1 }}>
      <div style={{ display: 'flex', alignSelf: 'flex-start', background: ORANGE, color: '#fff', fontSize: 30, fontWeight: 800, padding: '12px 24px', borderRadius: 999, letterSpacing: 2 }}>{tag}</div>
      <div style={{ display: 'flex', fontSize: 104, fontWeight: 800, lineHeight: 1.02, letterSpacing: -3, marginTop: 40 }}>{s.headline}</div>
      <div style={{ display: 'flex', fontSize: 44, color: MUTED, marginTop: 32, lineHeight: 1.25 }}>{s.sub}</div>
      <div style={{ display: 'flex', fontSize: 34, color: BLUE, fontWeight: 800, marginTop: 56 }}>{`${s.date} · kaydır →`}</div>
    </div>
  );
}

function Item({ s, img }: { s: ItemSlide; img: string | null }) {
  const isDrop = s.refStore === undefined && s.pct !== undefined;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 500, background: '#F8FAFC', borderRadius: 40, border: '2px solid #E2E8F0', marginTop: 24 }}>
        {img ? <img src={img} width={440} height={440} style={{ objectFit: 'contain' }} /> : <span style={{ fontSize: 160, color: '#CBD5E1' }}>π</span>}
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-start', marginTop: 36 }}>
        <div style={{ display: 'flex', fontSize: 40, fontWeight: 800, color: '#fff', background: INK, width: 64, height: 64, borderRadius: 999, alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginRight: 24 }}>{String(s.rank)}</div>
        <div style={{ display: 'flex', fontSize: 40, fontWeight: 800, lineHeight: 1.2, maxHeight: 150, overflow: 'hidden' }}>{s.title}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', marginTop: 32, gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span style={{ fontSize: 34, color: MUTED }}>{isDrop ? `${s.store} · şimdi` : `En ucuz · ${s.store}`}</span>
          <span style={{ fontSize: 64, fontWeight: 800, color: GREEN }}>{tl(s.price)}</span>
        </div>
        {s.refPrice !== undefined && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={{ fontSize: 34, color: MUTED }}>{isDrop ? 'Önceki fiyat' : s.refStore ? `En pahalı · ${s.refStore}` : 'En pahalı'}</span>
            <span style={{ fontSize: 44, fontWeight: 800, color: RED, textDecoration: 'line-through' }}>{tl(s.refPrice)}</span>
          </div>
        )}
      </div>
      {s.refPrice !== undefined && (
        <div style={{ display: 'flex', alignSelf: 'flex-start', marginTop: 28, background: isDrop ? '#ECFDF5' : '#FFF7ED', color: isDrop ? GREEN : ORANGE, fontSize: 34, fontWeight: 800, padding: '14px 28px', borderRadius: 999 }}>
          {isDrop ? `%${s.pct} düştü · ${tl(s.refPrice - s.price)} ucuz` : `${tl(s.refPrice - s.price)} fark${s.pct ? ` · %${s.pct}` : ''}`}
        </div>
      )}
    </div>
  );
}

function Outro({ s }: { s: OutroSlide }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', flex: 1, textAlign: 'center' }}>
      <Brand height={150} />
      <div style={{ display: 'flex', fontSize: 64, fontWeight: 800, lineHeight: 1.1, marginTop: 56, letterSpacing: -2, textAlign: 'center' }}>{s.line}</div>
      <div style={{ display: 'flex', fontSize: 40, color: MUTED, marginTop: 32, lineHeight: 1.3, textAlign: 'center' }}>Aynı ürünün tüm mağazalardaki güncel fiyatı tek sayfada.</div>
      <div style={{ display: 'flex', fontSize: 48, fontWeight: 800, color: '#fff', background: BLUE, padding: '24px 56px', borderRadius: 999, marginTop: 56 }}>piinti.com</div>
    </div>
  );
}

export async function GET(req: Request, { params }: { params: { id: string; n: string } }) {
  const n = Number(params.n.replace(/\.png$/, ''));
  if (!/^[0-9a-f-]{36}$/.test(params.id) || !Number.isInteger(n) || n < 1) return new Response('Bulunamadı', { status: 404 });

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
    // Next veri önbelleği kapalı: gönderi yeniden üretilirse eski slaytlar dönmesin (CDN önbelleği ?v= ile ayrışır).
    global: { fetch: (input: any, init?: any) => fetch(input, { ...init, cache: 'no-store' }) },
  });
  const { data: post } = await db.from('social_posts').select('id, slides').eq('id', params.id).maybeSingle<Pick<SocialPostRow, 'id' | 'slides'>>();
  const slide: Slide | undefined = post?.slides?.[n - 1];
  if (!post || !slide) return new Response('Bulunamadı', { status: 404 });

  const origin = internalOrigin(req);
  LOGO = `${origin}/brand/piinti-logo.png`;
  const [r400, e400, r800, e800, img] = await Promise.all([
    font(origin, 'inter-latin-400-normal.woff'), font(origin, 'inter-latin-ext-400-normal.woff'),
    font(origin, 'inter-latin-800-normal.woff'), font(origin, 'inter-latin-ext-800-normal.woff'),
    slide.type === 'item' ? imageData(slide.image) : Promise.resolve(null),
  ]);

  const body = slide.type === 'cover' ? <Cover s={slide} /> : slide.type === 'outro' ? <Outro s={slide} /> : <Item s={slide} img={img} />;
  return new ImageResponse(<Frame page={n} total={post.slides.length}>{body}</Frame>, {
    width: W,
    height: H,
    fonts: [
      { name: 'Inter', data: r400, weight: 400, style: 'normal' },
      { name: 'Inter', data: e400, weight: 400, style: 'normal' },
      { name: 'Inter', data: r800, weight: 800, style: 'normal' },
      { name: 'Inter', data: e800, weight: 800, style: 'normal' },
    ],
    headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=31536000, immutable' },
  });
}
