// Günün Reels videosunu Instagram'a paylaşır (Instagram API, Instagram ile giriş; graph.instagram.com).
// Akış iki adımlı: video kapsayıcısı oluşturulur, Instagram videoyu işler (birkaç dakika), sonra yayımlanır.
// Saatlik cron (/api/cron/telegram-deals) her turda bir adım ilerletir; durum social_posts satırında tutulur.
const GRAPH = 'https://graph.instagram.com';
const DAY = 86_400_000;

async function ig(method, pathname, params) {
  const url = new URL(GRAPH + pathname);
  const init = { method };
  if (method === 'GET') for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  else init.body = new URLSearchParams(params);
  const res = await fetch(url, init);
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) throw new Error(`Instagram ${pathname.split('/').pop()}: ${json.error?.message || res.status}`);
  return json;
}

/** Anahtarı doğrular; hesap kimliği ve adıyla döner. Anahtar hiçbir yere yazdırılmaz. */
async function whoAmI(token) {
  const me = await ig('GET', '/me', { fields: 'user_id,username,account_type', access_token: token });
  return { igUserId: String(me.user_id || me.id), username: me.username, accountType: me.account_type };
}

/** Uzun süreli anahtar 60 gün geçerli; bitmesine 15 günden az kaldıysa yenilenir. */
async function getAuth(supabase, now = Date.now()) {
  const { data, error } = await supabase.from('instagram_auth').select('*').eq('id', 1).maybeSingle();
  if (error) throw new Error(`instagram_auth: ${error.message}`);
  if (!data) return null;
  if (Date.parse(data.expires_at) - now < 15 * DAY) {
    const r = await ig('GET', '/refresh_access_token', { grant_type: 'ig_refresh_token', access_token: data.access_token });
    const expires_at = new Date(now + (r.expires_in || 60 * 86400) * 1000).toISOString();
    const { error: upErr } = await supabase.from('instagram_auth')
      .update({ access_token: r.access_token, expires_at, updated_at: new Date(now).toISOString() }).eq('id', 1);
    if (upErr) throw new Error(`instagram_auth yenileme kaydı: ${upErr.message}`);
    return { ...data, access_token: r.access_token, expires_at };
  }
  return data;
}

/** Instagram açıklaması: en fazla 2200 karakter; link tıklanmadığı için "profildeki link" yönlendirmesi. */
function igCaption(post) {
  const text = String(post.reel_caption || post.title || '').replace(/piinti\.com\b/, 'piinti.com (link profilde)');
  return text.length > 2200 ? text.slice(0, 2199) + '…' : text;
}

/**
 * Bir adım ilerletir. Dönen: { step, ... }.
 * @param {any} supabase
 */
async function publishDailyReel(supabase, now = new Date()) {
  const auth = await getAuth(supabase, now.getTime());
  if (!auth) return { step: 'bağlı değil' };
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(now);
  const { data: post, error } = await supabase.from('social_posts')
    .select('id, title, video_url, reel_caption, ig_container_id, ig_media_id, ig_error')
    .eq('post_date', today).not('video_url', 'is', null).is('ig_media_id', null).maybeSingle();
  if (error) throw new Error(`social_posts: ${error.message}`);
  if (!post) return { step: 'bugün paylaşılacak video yok' };
  if (post.ig_error) return { step: 'önceki hata', error: post.ig_error };
  const save = async (fields) => {
    const { error: e } = await supabase.from('social_posts').update(fields).eq('id', post.id);
    if (e) throw new Error(`social_posts Instagram durumu: ${e.message}`);
  };

  if (!post.ig_container_id) {
    let c;
    try {
      c = await ig('POST', `/${auth.ig_user_id}/media`, {
        media_type: 'REELS', video_url: post.video_url, caption: igCaption(post), share_to_feed: 'true', access_token: auth.access_token,
      });
    } catch (e) {
      // Saatte bir aynı hatayı bildirmemek için gün işaretlenir; panelden görülür.
      await save({ ig_error: String(e?.message || e).slice(0, 500) });
      throw e;
    }
    await save({ ig_container_id: c.id });
    return { step: 'video yüklendi, Instagram işliyor', container: c.id };
  }

  const s = await ig('GET', `/${post.ig_container_id}`, { fields: 'status_code,status', access_token: auth.access_token });
  if (s.status_code === 'IN_PROGRESS') return { step: 'Instagram hâlâ işliyor' };
  if (s.status_code !== 'FINISHED') {
    // ERROR / EXPIRED: aynı gün bir daha denenmez, admin panelinde ve hata bildiriminde görünür.
    const msg = `kapsayıcı ${s.status_code}: ${s.status || ''}`.trim();
    await save({ ig_error: msg });
    throw new Error(msg);
  }
  const p = await ig('POST', `/${auth.ig_user_id}/media_publish`, { creation_id: post.ig_container_id, access_token: auth.access_token });
  await save({ ig_media_id: p.id });
  return { step: 'paylaşıldı', media: p.id, title: post.title };
}

module.exports = { publishDailyReel, whoAmI, getAuth, igCaption };
