#!/usr/bin/env node
/**
 * Günün gönderisinden (social_posts) seslendirmeli, altyazılı dikey video (Reels/TikTok/Shorts) üretir.
 *
 *   node scripts/social/reel.mjs [postId] [--no-render] [--upload] [--skip-existing]
 *
 * postId verilmezse en son gönderi alınır. --upload: videoyu Storage'a (social/reels/<id>.mp4) yükler ve
 * social_posts.video_url'e yazar. --skip-existing: gönderinin videosu zaten varsa hiçbir şey yapmaz. Çıktı: social-video/out/<postId>/ (HyperFrames projesi + reel.mp4).
 * Rakamlar gönderi satırından gelir (reel_slides: carousel'den farklı ürünler), o sabah mağaza sitelerinden alınan fiyatlar.
 * Ses: Gemini TTS (GEMINI_API_KEY). Ses efektleri: social-video/sfx (Pixabay lisansı).
 * Gerekli ortam değişkenleri: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY
 * (yerelde .env.local'dan okunur).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const W = 1080;
const H = 1920;
const FPS = 30;
const VOICE = process.env.REEL_VOICE || 'Kore';
// Ücretsiz planda her ses modelinin günlük istek sınırı ayrı: biri dolunca sıradakine geçilir.
const TTS_MODELS = (process.env.REEL_TTS_MODELS || 'gemini-3.8-flash-tts,gemini-3.1-flash-tts-preview,gemini-2.5-flash-preview-tts,gemini-3.8-flash-lite-tts').split(',');
const TEXT_MODEL = process.env.REEL_TEXT_MODEL || 'gemini-3.5-flash-lite';
const UA = 'PiintiBot/1.0 (+https://piinti.com)';

// ---------- ortam ----------
const envFile = path.join(ROOT, '.env.local');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"|"$/g, '');
  }
}
// GitHub secret'ına yapıştırırken kalan boşluk, satır sonu ya da tırnaklar atılır.
const need = (k) => {
  const v = (process.env[k] || '').trim().replace(/^["']|["']$/g, '').trim();
  if (!v) throw new Error(`${k} tanımlı değil`);
  if (k.endsWith('_URL') && !/^https:\/\/[a-z0-9.-]+$/i.test(v.replace(/\/+$/, ''))) {
    throw new Error(`${k} geçerli bir https adresi değil (uzunluk ${v.length})`);
  }
  return k.endsWith('_URL') ? v.replace(/\/+$/, '') : v;
};

const args = process.argv.slice(2);
const noRender = args.includes('--no-render');
const upload = args.includes('--upload');
const skipExisting = args.includes('--skip-existing');
const postIdArg = args.find((a) => /^[0-9a-f-]{36}$/.test(a));

// ---------- veri ----------
async function loadPost() {
  const url = need('NEXT_PUBLIC_SUPABASE_URL');
  const key = need('SUPABASE_SERVICE_ROLE_KEY');
  const q = postIdArg ? `id=eq.${postIdArg}` : 'order=created_at.desc&limit=1';
  const res = await fetch(`${url}/rest/v1/social_posts?select=id,post_date,kind,title,slides,reel_slides,video_url&${q}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  if (!res.ok) throw new Error(`social_posts okunamadı: ${res.status} ${(await res.text()).slice(0, 200)}`);
  const [post] = await res.json();
  if (!post) throw new Error('gönderi bulunamadı');
  // Reels carousel'den farklı ürünler gösterir (kendi slaytları, türü kapakta); eski gönderilerde carousel slaytları.
  if (post.reel_slides?.length) {
    post.slides = post.reel_slides;
    post.kind = post.reel_slides[0].kind;
  }
  return post;
}

// ---------- Gemini ----------
async function gemini(model, body, tries = 5) {
  for (let i = 0; ; i++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': need('GEMINI_API_KEY'), 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const j = await res.json().catch(() => ({}));
    if (res.ok && j.candidates?.[0]?.content?.parts?.[0]) return j.candidates[0].content.parts[0];
    if (res.status === 429 && /per day|PerDay/i.test(JSON.stringify(j))) throw Object.assign(new Error(`Gemini ${model}: günlük kota doldu`), { daily: true });
    if (i >= tries - 1 || ![429, 500, 503].includes(res.status)) throw new Error(`Gemini ${model}: ${res.status} ${j.error?.message || ''}`);
    await new Promise((r) => setTimeout(r, 4000 * 2 ** i)); // kota: bekle, tekrar dene
  }
}

/** Ürün adlarının sesli okunacak kısa hâli (model kodları, GB/RAM ayrıntıları atılır). */
async function spokenNames(titles) {
  const fallback = titles.map((t) => t.replace(/[…(].*$/, '').split(/\s+/).slice(0, 4).join(' '));
  try {
    const part = await gemini(TEXT_MODEL, {
      contents: [{ parts: [{ text:
        'Aşağıdaki ürün başlıklarının her biri için, bir Türkçe video seslendirmesinde okunacak kısa ad yaz. ' +
        'En fazla 4 kelime; marka + ürün türü + gerekirse tek ayırt edici model adı. Model kodu, renk, GB, watt, ml gibi ayrıntı yok. ' +
        'Başlıkta olmayan bir şey ekleme. Yalnızca JSON dizi döndür, sıra aynı.\n' + JSON.stringify(titles) }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0 },
    });
    const arr = JSON.parse(part.text);
    if (Array.isArray(arr) && arr.length === titles.length && arr.every((s) => typeof s === 'string' && s.trim())) return arr.map((s) => s.trim());
  } catch (e) {
    console.warn('kısa ad üretilemedi, başlık kısaltılıyor:', e.message);
  }
  return fallback;
}

/**
 * Tek sahnenin seslendirmesi → WAV dosyası; süre (sn) döner.
 * Ham ses metin+ses adına göre önbellekte tutulur (social-video/cache): aynı metin için istek tekrarlanmaz.
 */
const CACHE = path.join(ROOT, 'social-video', 'cache');
async function tts(text, file) {
  fs.mkdirSync(CACHE, { recursive: true });
  const key = createHash('sha1').update(`${VOICE}
${text}`).digest('hex').slice(0, 16);
  const cached = path.join(CACHE, `${key}.raw`);
  let buf;
  if (fs.existsSync(cached)) buf = fs.readFileSync(cached);
  else {
    for (const model of TTS_MODELS) {
      try {
        const part = await gemini(model, {
          contents: [{ parts: [{ text }] }],
          generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } } },
        });
        buf = Buffer.from(part.inlineData.data, 'base64');
        if (model !== TTS_MODELS[0]) console.warn(`ses: ${model} kullanıldı`);
        break;
      } catch (e) {
        if (!e.daily) throw e;
        console.warn(e.message);
      }
    }
    if (!buf) throw new Error('Tüm ses modellerinin günlük kotası doldu');
    fs.writeFileSync(cached, buf);
  }
  const tmp = file + '.src';
  fs.writeFileSync(tmp, buf);
  // Ham PCM (audio/L16) gelirse biçimi belirt; WAV gelirse doğrudan oku. Sonda/başta sessizlik kırpılır.
  const isWav = buf.subarray(0, 4).toString() === 'RIFF';
  const inArgs = isWav ? ['-i', tmp] : ['-f', 's16le', '-ar', '24000', '-ac', '1', '-i', tmp];
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...inArgs,
    '-af', 'atempo=1.1,silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16.5:TP=-1.5:LRA=11',
    '-ar', '48000', '-ac', '1', file]);
  fs.unlinkSync(tmp);
  return duration(file);
}

const duration = (file) =>
  Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim());

// ---------- metin ----------
const lira = (n) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.round(n));
const tl = (n) => `${lira(n)} TL`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** Sesli fiyat: 10.000 ve üstü bin'e yuvarlanır ("163 bin"); ekranda tam fiyat yazar. */
const sayPrice = (n) => (n >= 10000 ? `${lira(Math.round(n / 1000))} bin` : lira(n));
/** Bulunma eki (-da/-de/-ta/-te), kesme işaretiyle: Casper'de, MediaMarkt'ta, Gratis'te. */
function loc(name) {
  const lower = name.toLocaleLowerCase('tr-TR');
  const vowels = lower.match(/[aıoueiöü]/g) || ['a'];
  const front = 'eiöü'.includes(vowels.at(-1));
  const hard = /[fsthşçkp]$/.test(lower);
  return `${name}'${hard ? 't' : 'd'}${front ? 'e' : 'a'}`;
}

/** Her sahne: söylenen metin (TTS) + ekranda altyazı metni. */
function narration(post, names) {
  const cover = post.slides[0];
  const items = post.slides.filter((s) => s.type === 'item');
  const n = items.length;
  const hook = {
    'fiyat-farki': `Aynı ürün, farklı mağaza, farklı fiyat. Bugünün en büyük ${n} farkı.`,
    'fiyat-dususu': `Son günlerde fiyatı en çok düşen ${n} ürün.`,
    rehber: `${cover.headline}: bugünün en uygun ${n} seçeneği.`,
  }[post.kind];
  const scenes = [{ type: 'cover', say: hook, cap: hook, slide: cover }];
  items.forEach((it, i) => {
    const name = names[i];
    let say;
    let cap;
    if (post.kind === 'fiyat-farki') {
      say = `${name}. ${loc(it.store)} ${sayPrice(it.price)}, ${loc(it.refStore)} ${sayPrice(it.refPrice)} lira.`;
      cap = `${name}. ${loc(it.store)} ${sayPrice(it.price)}, ${loc(it.refStore)} ${sayPrice(it.refPrice)} TL.`;
    } else if (post.kind === 'fiyat-dususu') {
      say = `${name}. ${loc(it.store)} ${sayPrice(it.refPrice)} liradan ${sayPrice(it.price)} liraya indi.`;
      cap = `${name}. ${loc(it.store)} ${sayPrice(it.refPrice)} TL'den ${sayPrice(it.price)} TL'ye indi.`;
    } else {
      say = `${name}. En ucuzu ${loc(it.store)}, ${sayPrice(it.price)} lira.`;
      cap = `${name}. En ucuzu ${loc(it.store)}, ${sayPrice(it.price)} TL.`;
    }
    scenes.push({ type: 'item', say, cap, slide: it, name });
  });
  const outro = 'Almadan önce karşılaştır: piinti nokta com.';
  scenes.push({ type: 'outro', say: outro, cap: 'Almadan önce karşılaştır: piinti.com', slide: post.slides.at(-1) });
  return scenes;
}

/**
 * Altyazı grupları: 3-5 kelime, cümle sonunda kırılır. Zamanlar söyleyişe göre tahmini:
 * süre harf sayısıyla bölünür, noktalama işaretlerine kısa duraklama payı eklenir.
 */
function captionGroups(text, start, dur) {
  const words = text.split(/\s+/).filter(Boolean);
  const groups = [];
  let cur = [];
  for (const w of words) {
    cur.push(w);
    const end = /[.:!?]$/.test(w);
    if (cur.length >= 5 || (end && cur.length >= 2) || (/,$/.test(w) && cur.length >= 3)) { groups.push(cur); cur = []; }
  }
  if (cur.length) {
    if (cur.length === 1 && groups.length) groups.at(-1).push(...cur); else groups.push(cur);
  }
  const weight = (g) => g.reduce((a, w) => a + w.replace(/[^\p{L}\p{N}]/gu, '').length + 1 + (/[.:!?]$/.test(w) ? 6 : /,$/.test(w) ? 3 : 0), 0);
  const total = groups.reduce((a, g) => a + weight(g), 0);
  let t = start;
  return groups.map((g) => {
    const d = (dur * weight(g)) / total;
    const out = { text: g.join(' '), start: t, end: t + d };
    t += d;
    return out;
  });
}

// ---------- görseller ----------
async function download(url, dir, name) {
  if (!url) return null;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) });
    const type = (res.headers.get('content-type') || '').split(';')[0].trim();
    const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' }[type];
    if (!res.ok || !ext) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 8_000_000) return null;
    const file = `${name}.${ext}`;
    fs.writeFileSync(path.join(dir, file), buf);
    return `assets/${file}`;
  } catch {
    return null;
  }
}

// ---------- kompozisyon ----------
const ORANGE = '#F26B1D';
const BLUE = '#1565E0';
const INK = '#0F172A';
const MUTED = '#64748B';
const GREEN = '#059669';
const RED = '#DC2626';

const FONT_FACES = `
@font-face { font-family: 'PiintiInter'; src: url('assets/fonts/inter-latin-400-normal.woff') format('woff'); font-weight: 400; }
@font-face { font-family: 'PiintiInter'; src: url('assets/fonts/inter-latin-ext-400-normal.woff') format('woff'); font-weight: 400; unicode-range: U+0100-024F, U+1E00-1EFF; }
@font-face { font-family: 'PiintiInter'; src: url('assets/fonts/inter-latin-800-normal.woff') format('woff'); font-weight: 800; }
@font-face { font-family: 'PiintiInter'; src: url('assets/fonts/inter-latin-ext-800-normal.woff') format('woff'); font-weight: 800; unicode-range: U+0100-024F, U+1E00-1EFF; }`;

/** Ortak sahne çerçevesi: üstte logo (dekor, güvenli alanın üstünde), altta tarih notu. */
function sceneFile(id, dur, inner, css, js, progress = null) {
  return `<template>
  <style>
    ${FONT_FACES}
    #root { position: absolute; inset: 0; background: #FFFFFF; font-family: 'PiintiInter', sans-serif; color: ${INK}; overflow: hidden; }
    #${id}-bg { position: absolute; inset: 0; background: radial-gradient(1200px 900px at 85% 8%, #FFF1E8 0%, rgba(255,241,232,0) 60%), radial-gradient(1000px 800px at 10% 95%, #EAF2FF 0%, rgba(234,242,255,0) 60%); }
    #${id}-logo { position: absolute; left: 120px; top: 150px; height: 84px; }
    #${id}-stage { position: absolute; left: 0; top: 0; width: ${W}px; height: ${H}px; }
    #${id}-deco { position: absolute; left: -120px; top: 1420px; width: 1320px; height: 620px; border-radius: 50%; background: linear-gradient(90deg, rgba(242,107,29,0.10), rgba(21,101,224,0.10)); }
    #${id}-prog { position: absolute; left: 120px; top: 1290px; width: 768px; height: 8px; display: flex; gap: 10px; }
    #${id}-prog i { flex: 1; border-radius: 4px; background: #E2E8F0; }
    #${id}-prog i.on { background: ${ORANGE}; }
    ${css}
  </style>
  <div id="root" data-composition-id="${id}" data-width="${W}" data-height="${H}">
    <div id="${id}-bg"></div>
    <div id="${id}-deco"></div>
    ${progress ? `<div id="${id}-prog">${Array.from({ length: progress.total }, (_, k) => `<i class="${k < progress.n ? 'on' : ''}"></i>`).join('')}</div>` : ''}
    <img id="${id}-logo" src="assets/piinti-logo.png" alt="piinti">
    <div id="${id}-stage">${inner}</div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    ${js}
    window.__timelines["${id}"] = tl;
  </script>
</template>
`;
}

function coverScene(id, dur, s, date) {
  const tag = s.kind === 'fiyat-dususu' ? 'FİYAT DÜŞÜŞÜ' : s.kind === 'rehber' ? 'FİYAT REHBERİ' : 'FİYAT FARKI';
  const words = s.headline.split(' ');
  const inner = `
    <div id="${id}-tag">${esc(tag)}</div>
    <h1 id="${id}-head">${words.map((w, i) => `<span class="${id}-w" id="${id}-w${i}">${esc(w)}</span>`).join(' ')}</h1>
    <div id="${id}-sub">${esc(s.sub)}</div>
    <div id="${id}-date">${esc(date)} fiyatları</div>`;
  const css = `
    #${id}-tag { position: absolute; left: 120px; top: 330px; background: ${ORANGE}; color: #fff; font-weight: 800; font-size: 40px; letter-spacing: 3px; padding: 16px 32px; border-radius: 999px; }
    #${id}-head { position: absolute; left: 120px; top: 440px; width: 768px; margin: 0; font-weight: 800; font-size: 124px; line-height: 1.0; letter-spacing: -4px; }
    .${id}-w { }
    #${id}-sub { position: absolute; left: 120px; top: 900px; width: 660px; font-size: 48px; line-height: 1.2; color: ${MUTED}; }
    #${id}-date { position: absolute; left: 120px; top: 1050px; font-size: 40px; font-weight: 800; color: ${BLUE}; }`;
  // Kare 0 kapak resmidir: başlık ilk karede ekranda; kalanlar hemen ardından gelir.
  const js = `
    tl.fromTo("#${id}-tag", { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.45, ease: "expo.out" }, 0.15);
    tl.fromTo(".${id}-w", { color: "#334155" }, { color: "${INK}", duration: 0.3, ease: "power2.out", stagger: 0.09 }, 0.05);
    tl.fromTo("#${id}-sub", { opacity: 0, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.2, ease: "power4.out" }, 0.55);
    tl.fromTo("#${id}-date", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.4, ease: "expo.out" }, 0.8);
    tl.to("#${id}-stage", { x: -140, opacity: 0, filter: "blur(10px)", duration: 0.22, ease: "power3.in" }, ${(dur - 0.25).toFixed(2)});`;
  return sceneFile(id, dur, inner, css, js);
}

/** beats: sahne içi zamanlar (sn) — fiyat satırları ve rozet sesle birlikte gelir. */
function itemScene(id, dur, s, img, kind, total, beats, name) {
  const isDrop = kind === 'fiyat-dususu';
  const hasRef = s.refPrice != null;
  const diff = hasRef ? Math.round(s.refPrice - s.price) : 0;
  const badge = !hasRef ? '' : isDrop ? `%${s.pct} düştü` : `%${s.pct} fark`;
  const inner = `
    <div id="${id}-card">${img ? `<img id="${id}-img" src="${img}" alt="">` : `<div id="${id}-noimg">π</div>`}</div>
    <div id="${id}-rank">${s.rank}<span>/${total}</span></div>
    <div id="${id}-title" style="font-size: ${name.length > 30 ? 44 : 52}px">${esc(name)}</div>
    <div id="${id}-row1" class="${id}-row"><div class="${id}-lbl">${esc(isDrop ? `${s.store} · şimdi` : `En ucuz · ${s.store}`)}</div><div id="${id}-p1">${esc(tl(s.price))}</div></div>
    ${hasRef ? `<div id="${id}-row2" class="${id}-row"><div class="${id}-lbl">${esc(isDrop ? `${s.store} · önceki fiyat` : `En pahalı · ${s.refStore}`)}</div><div id="${id}-p2">${esc(tl(s.refPrice))}</div></div>` : ''}
    ${hasRef ? `<div id="${id}-badge"><span id="${id}-diff">${esc(tl(diff))}</span>&nbsp;${isDrop ? 'ucuz' : 'fark'} · ${esc(badge.split(' ')[0])}</div>` : ''}`;
  const css = `
    #${id}-card { position: absolute; left: 120px; top: 300px; width: 768px; height: 420px; background: #F8FAFC; border: 3px solid #E2E8F0; border-radius: 48px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
    #${id}-img { width: 700px; height: 360px; object-fit: contain; }
    #${id}-noimg { font-size: 200px; color: #CBD5E1; }
    #${id}-rank { position: absolute; left: 150px; top: 330px; background: ${INK}; color: #fff; font-weight: 800; font-size: 44px; padding: 10px 26px; border-radius: 999px; }
    #${id}-rank span { font-size: 28px; color: #94A3B8; font-weight: 400; }
    #${id}-title { position: absolute; left: 120px; top: 738px; width: 660px; font-weight: 800; line-height: 1.1; letter-spacing: -1px; }
    .${id}-row { position: absolute; left: 120px; width: 660px; }
    #${id}-row1 { top: 880px; }
    #${id}-row2 { top: 1000px; }
    .${id}-lbl { font-size: 30px; color: ${MUTED}; }
    #${id}-p1 { font-size: 68px; font-weight: 800; line-height: 1.05; color: ${GREEN}; }
    #${id}-p2 { font-size: 46px; font-weight: 800; line-height: 1.1; color: ${RED}; text-decoration: line-through; }
    #${id}-badge { position: absolute; right: ${W - 888 + 24}px; top: 324px; background: ${isDrop ? '#ECFDF5' : '#FFF7ED'}; color: ${isDrop ? GREEN : '#C2410C'}; font-weight: 800; font-size: 40px; padding: 14px 30px; border-radius: 999px; }`;
  const js = `
    tl.fromTo("#${id}-stage", { x: 160, filter: "blur(12px)" }, { x: 0, filter: "blur(0px)", duration: 0.4, ease: "expo.out" }, 0);
    tl.fromTo("#${id}-card", { scale: 0.94 }, { scale: 1, duration: 0.6, ease: "expo.out" }, 0);
    tl.fromTo("#${id}-rank", { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(1.6)" }, 0.2);
    tl.fromTo("#${id}-title", { opacity: 0, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.2, ease: "power4.out" }, 0.3);
    tl.fromTo("#${id}-row1", { opacity: 0, x: 40 }, { opacity: 1, x: 0, duration: 0.45, ease: "expo.out" }, ${beats.row1.toFixed(2)});
    ${hasRef ? `tl.fromTo("#${id}-row2", { opacity: 0, x: 40 }, { opacity: 1, x: 0, duration: 0.45, ease: "expo.out" }, ${beats.row2.toFixed(2)});
    tl.fromTo("#${id}-badge", { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(1.7)" }, ${beats.badge.toFixed(2)});
    const c = { v: 0 };
    tl.fromTo(c, { v: 0 }, { v: ${diff}, duration: 0.6, ease: "power2.out", onUpdate: () => {
      document.querySelector("#${id}-diff").textContent = new Intl.NumberFormat("tr-TR").format(Math.round(c.v)) + " TL";
    } }, ${beats.badge.toFixed(2)});` : ''}
    tl.to("#${id}-stage", { x: -160, opacity: 0, filter: "blur(12px)", duration: 0.22, ease: "power3.in" }, ${(dur - 0.25).toFixed(2)});`;
  return sceneFile(id, dur, inner, css, js, { n: s.rank, total });
}

function outroScene(id, dur, s, date) {
  const inner = `
    <img id="${id}-big" src="assets/piinti-logo.png" alt="piinti">
    <div id="${id}-line">${esc(s.line)}</div>
    <div id="${id}-sub">Aynı ürünün tüm mağazalardaki güncel fiyatı tek sayfada.</div>
    <div id="${id}-cta">piinti.com</div>
    <div id="${id}-note">Fiyatlar ${esc(date)} tarihinde mağaza sitelerinden alındı; değişebilir.</div>`;
  const css = `
    #${id}-logo { display: none; }
    #${id}-big { position: absolute; left: 279px; top: 330px; width: 450px; }
    #${id}-line { position: absolute; left: 120px; top: 590px; width: 768px; text-align: center; font-weight: 800; font-size: 72px; line-height: 1.08; letter-spacing: -2px; }
    #${id}-sub { position: absolute; left: 120px; top: 800px; width: 660px; text-align: center; font-size: 38px; line-height: 1.3; color: ${MUTED}; }
    #${id}-cta { position: absolute; left: 150px; top: 920px; width: 600px; text-align: center; background: ${BLUE}; color: #fff; font-weight: 800; font-size: 60px; padding: 26px 0; border-radius: 999px; }
    #${id}-note { position: absolute; left: 120px; top: 1060px; width: 660px; text-align: center; font-size: 30px; color: ${MUTED}; }`;
  const js = `
    tl.fromTo("#${id}-big", { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.6, ease: "expo.out" }, 0.05);
    tl.fromTo("#${id}-line", { opacity: 0, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.2, ease: "power4.out" }, 0.35);
    tl.fromTo("#${id}-sub", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.5, ease: "expo.out" }, 0.9);
    tl.fromTo("#${id}-cta", { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.45, ease: "back.out(1.6)" }, 1.4);
    tl.fromTo("#${id}-note", { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "power2.out" }, 1.8);`;
  return sceneFile(id, dur, inner, css, js);
}

function captionsScene(groups, total) {
  const html = groups.map((g, i) => `<div class="cap" id="cap-${i}"><span>${esc(g.text)}</span></div>`).join('\n    ');
  const js = groups.map((g, i) => {
    const a = g.start.toFixed(3);
    const b = Math.max(g.start + 0.2, g.end - 0.1).toFixed(3);
    return `tl.fromTo("#cap-${i}", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.14, ease: "power3.out" }, ${a});
    tl.to("#cap-${i}", { opacity: 0, duration: 0.1, ease: "power2.in" }, ${b});
    tl.set("#cap-${i}", { opacity: 0, visibility: "hidden" }, ${(Number(b) + 0.1).toFixed(3)});`;
  }).join('\n    ');
  return `<template>
  <style>
    ${FONT_FACES}
    #root { position: absolute; inset: 0; pointer-events: none; }
    .cap { position: absolute; left: 120px; width: 660px; top: 1120px; height: 128px; display: flex; align-items: flex-end; justify-content: center; opacity: 0; overflow: visible; }
    .cap span { max-width: 660px; text-align: center; font-family: 'PiintiInter', sans-serif; font-weight: 800; font-size: 40px; line-height: 1.15; color: #fff; background: rgba(15, 23, 42, 0.86); padding: 10px 24px; border-radius: 18px; box-decoration-break: clone; -webkit-box-decoration-break: clone; }
  </style>
  <div id="root" data-composition-id="captions" data-width="${W}" data-height="${H}">
    ${html}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    ${js}
    tl.set({}, {}, ${total.toFixed(3)});
    window.__timelines["captions"] = tl;
  </script>
</template>
`;
}

// ---------- ana akış ----------
async function main() {
  const post = await loadPost();
  if (skipExisting && post.video_url) {
    console.log(`video zaten var: ${post.video_url}`);
    return;
  }
  const outDir = path.join(ROOT, 'social-video', 'out', post.id);
  const assets = path.join(outDir, 'assets');
  fs.rmSync(path.join(outDir, 'compositions'), { recursive: true, force: true });
  fs.mkdirSync(path.join(assets, 'fonts'), { recursive: true });
  fs.mkdirSync(path.join(outDir, 'compositions'), { recursive: true });

  for (const f of ['inter-latin-400-normal.woff', 'inter-latin-ext-400-normal.woff', 'inter-latin-800-normal.woff', 'inter-latin-ext-800-normal.woff']) {
    fs.copyFileSync(path.join(ROOT, 'public/fonts/social', f), path.join(assets, 'fonts', f));
  }
  fs.copyFileSync(path.join(ROOT, 'public/brand/piinti-logo.png'), path.join(assets, 'piinti-logo.png'));
  for (const f of ['whoosh.mp3', 'whoosh-short.mp3', 'pop.mp3']) fs.copyFileSync(path.join(ROOT, 'social-video/sfx', f), path.join(assets, f));

  const items = post.slides.filter((s) => s.type === 'item');
  const names = await spokenNames(items.map((s) => s.title));
  const scenes = narration(post, names);
  const date = post.slides[0].date;

  // Ses: sahne sahne (süreler sahneleri belirler). Kota için sırayla.
  let t = 0;
  for (const [i, sc] of scenes.entries()) {
    sc.id = sc.type === 'cover' ? 'hook' : sc.type === 'outro' ? 'outro' : `item${i}`;
    sc.audio = `assets/vo-${sc.id}.wav`;
    sc.voDur = await tts(sc.say, path.join(outDir, sc.audio));
    const lead = sc.type === 'cover' ? 0.15 : 0.35; // sahne girişinden sonra konuşma başlar
    const tail = sc.type === 'outro' ? 1.6 : 0.45;
    sc.voStart = lead;
    sc.dur = Math.max(sc.type === 'item' ? 3.0 : 2.4, lead + sc.voDur + tail);
    sc.start = t;
    // fiyat satırları sesle birlikte: ad okunurken ilk fiyat, ardından ikinci fiyat ve rozet
    sc.beats = { row1: lead + sc.voDur * 0.34, row2: lead + sc.voDur * 0.58, badge: Math.min(sc.dur - 2.0, lead + sc.voDur * 0.72) };
    t += sc.dur;
    console.log(`${sc.id}: ${sc.voDur.toFixed(2)} sn ses, sahne ${sc.dur.toFixed(2)} sn — ${sc.say}`);
  }
  const total = Number(t.toFixed(3));

  // Görseller
  for (const sc of scenes.filter((s) => s.type === 'item')) sc.img = await download(sc.slide.image, assets, sc.id);

  // Sahne dosyaları
  for (const sc of scenes) {
    const file = sc.type === 'cover' ? coverScene(sc.id, sc.dur, sc.slide, date)
      : sc.type === 'outro' ? outroScene(sc.id, sc.dur, sc.slide, date)
      : itemScene(sc.id, sc.dur, sc.slide, sc.img, post.kind, items.length, sc.beats, sc.name);
    fs.writeFileSync(path.join(outDir, 'compositions', `${sc.id}.html`), file);
  }
  const groups = scenes.flatMap((sc) => captionGroups(sc.cap, sc.start + sc.voStart, sc.voDur));
  fs.writeFileSync(path.join(outDir, 'compositions', 'captions.html'), captionsScene(groups, total));

  // Kök: sahneler arka arkaya, üstte altyazı, ses ve efektler kendi şeritlerinde
  const hosts = scenes.map((sc, i) => `      <div id="${sc.id}" data-composition-id="${sc.id}" data-composition-src="compositions/${sc.id}.html" data-start="${sc.start.toFixed(3)}" data-duration="${sc.dur.toFixed(3)}" data-track-index="1" data-track-kind="graphics" data-width="${W}" data-height="${H}" style="z-index: ${i + 1}"></div>`).join('\n');
  const voices = scenes.map((sc) => `      <audio id="vo-${sc.id}" class="clip" src="${sc.audio}" data-start="${(sc.start + sc.voStart).toFixed(3)}" data-duration="${sc.voDur.toFixed(3)}" data-track-index="3" data-volume="1"></audio>`).join('\n');
  const sfx = [];
  scenes.slice(1).forEach((sc, i) => sfx.push(`      <audio id="sfx-cut${i}" class="clip" src="assets/${i % 2 ? 'whoosh.mp3' : 'whoosh-short.mp3'}" data-start="${Math.max(0, sc.start - 0.2).toFixed(3)}" data-duration="0.57" data-track-index="4" data-volume="0.3"></audio>`));
  scenes.filter((sc) => sc.type === 'item' && sc.slide.refPrice != null).forEach((sc, i) =>
    sfx.push(`      <audio id="sfx-pop${i}" class="clip" src="assets/pop.mp3" data-start="${(sc.start + sc.beats.badge + 0.03).toFixed(3)}" data-duration="0.72" data-track-index="5" data-volume="0.35"></audio>`));

  const index = `<!DOCTYPE html>
<html lang="tr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <title>${esc(post.title)}</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>html, body { margin: 0; background: #FFFFFF; }</style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${total}" data-width="${W}" data-height="${H}" data-fps="${FPS}">
${hosts}
      <div id="captions" data-composition-id="captions" data-composition-src="compositions/captions.html" data-start="0" data-duration="${total}" data-track-index="2" data-track-kind="captions" data-width="${W}" data-height="${H}" style="z-index: 50"></div>
${voices}
${sfx.join('\n')}
    </div>
    <script>
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`;
  fs.writeFileSync(path.join(outDir, 'index.html'), index);
  fs.writeFileSync(path.join(outDir, 'hyperframes.json'), JSON.stringify({ $schema: 'https://hyperframes.heygen.com/schema/hyperframes.json', paths: { blocks: 'compositions', assets: 'assets' }, authoringSkill: 'hyperframes' }, null, 2));
  fs.writeFileSync(path.join(outDir, 'reel.json'), JSON.stringify({ postId: post.id, kind: post.kind, total, voice: VOICE, scenes: scenes.map(({ id, say, start, dur }) => ({ id, say, start, dur })) }, null, 2));
  console.log(`proje hazır: ${outDir} (${total.toFixed(1)} sn)`);

  if (!noRender) {
    const cli = process.env.HYPERFRAMES_CLI; // yerelde skill başlatıcısı; CI'da npx hyperframes
    const cmd = cli ? ['node', [cli, 'render', outDir, '-o', path.join(outDir, 'reel.mp4'), '--quality', 'delivery', '--skill=hyperframes']]
      : ['npx', ['--yes', `hyperframes@${process.env.HYPERFRAMES_VERSION || 'latest'}`, 'render', outDir, '-o', path.join(outDir, 'reel.mp4'), '--quality', 'delivery']];
    execFileSync(cmd[0], cmd[1], { stdio: 'inherit', shell: process.platform === 'win32' && !cli });
    console.log(`video: ${path.join(outDir, 'reel.mp4')}`);
  }
  if (upload && !noRender) await uploadVideo(post.id, path.join(outDir, 'reel.mp4'));
}

/** Videoyu Storage'a yükler (herkese açık "social" kovası) ve adresini gönderiye yazar. */
async function uploadVideo(postId, file) {
  const url = need('NEXT_PUBLIC_SUPABASE_URL');
  const key = need('SUPABASE_SERVICE_ROLE_KEY');
  const objectPath = `reels/${postId}.mp4`;
  const res = await fetch(`${url}/storage/v1/object/social/${objectPath}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'content-type': 'video/mp4', 'x-upsert': 'true', 'cache-control': 'max-age=31536000' },
    body: fs.readFileSync(file),
  });
  if (!res.ok) throw new Error(`video yüklenemedi: ${res.status} ${await res.text()}`);
  const publicUrl = `${url}/storage/v1/object/public/social/${objectPath}`;
  const upd = await fetch(`${url}/rest/v1/social_posts?id=eq.${postId}`, {
    method: 'PATCH',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'content-type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ video_url: publicUrl }),
  });
  if (!upd.ok) throw new Error(`video_url yazılamadı: ${upd.status} ${await upd.text()}`);
  console.log(`yüklendi: ${publicUrl}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
