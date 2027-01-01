// Sunucudaki /opt/piinti/.env dosyasında eksik olan ayarları tamamlar. Dolu ayara dokunmaz (geçersiz Telegram token'ı hariç), tekrar çalıştırılabilir.
// Vercel "Secret" türündeki ayarları geri vermez; onlar burada sorulur ve yazarken ekranda görünmez.
// Çalıştırma (proje klasöründe, terminalde): node deploy/sunucu/ayar-gonder.mjs
import { execSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { parseEnv } from 'node:util';

const GECICI = '.vercel/.env.sunucu'; // .vercel git dışında; iş bitince silinir
const SUNUCU = 'root@169.58.222.45';

const ssh = (komut, input) => {
  const r = spawnSync('ssh', ['-i', join(homedir(), '.ssh', 'piinti_sunucu'), '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', SUNUCU, komut], { input, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`Sunucu komutu başarısız: ${(r.stderr || r.error?.message || '').trim()}`);
  return r.stdout;
};

const sor = (soru, gizli) => new Promise((resolve) => {
  if (gizli) process.stdout.write(soru);
  const output = gizli ? new Writable({ write: (_p, _e, bitti) => bitti() }) : process.stdout;
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  rl.on('SIGINT', () => process.exit(130));
  // Görünür soruyu readline yazmalı; önceden yazılırsa satırı siler.
  rl.question(gizli ? '' : soru, (cevap) => { rl.close(); if (gizli) process.stdout.write('\n'); resolve(cevap.trim()); });
});

const telegram = async (token, yontem) => {
  const r = await fetch(`https://api.telegram.org/bot${token}/${yontem}`, { signal: AbortSignal.timeout(15000) }).catch(() => null);
  return r ? r.json() : { ok: false };
};

async function main() {
  if (!process.stdin.isTTY) throw new Error('Bu komut terminalde çalıştırılmalı.');
  const mevcut = parseEnv(ssh('cat /opt/piinti/.env'));
  const eksik = (ad) => !mevcut[ad];
  const ekle = {};

  const vercelden = ['NEXT_PUBLIC_ENABLE_PRICE_ALERTS', 'INGEST_SECRET_KEY'].filter(eksik);
  if (vercelden.length) {
    try {
      execSync(`npx --yes vercel env pull ${GECICI} --environment=production --yes`, { stdio: 'ignore', timeout: 90000 });
      const v = parseEnv(readFileSync(GECICI, 'utf8'));
      for (const ad of vercelden) if (v[ad]) ekle[ad] = v[ad];
    } catch {
      console.log("Vercel'den okunamadı, bu ayarlar atlandı.");
    } finally {
      rmSync(GECICI, { force: true });
    }
  }

  if (eksik('ALERT_LINK_SECRET')) ekle.ALERT_LINK_SECRET = randomBytes(32).toString('hex');
  if (eksik('ALERT_FROM_EMAIL')) ekle.ALERT_FROM_EMAIL = 'Piinti <alarm@piinti.com>';

  let token = mevcut.TELEGRAM_BOT_TOKEN;
  if (token && (await telegram(token, 'getMe')).error_code === 401) {
    console.log('\nSunucudaki Telegram token\'ı artık geçersiz, yenisi gerekiyor.');
    token = null;
  }
  if (!token) {
    const girilen = await sor('\n1) Telegram bot token (yapıştır, Enter; görünmez): ', true);
    const bot = girilen && /^\d+:[\w-]+$/.test(girilen) ? await telegram(girilen, 'getMe') : { ok: false };
    if (bot.ok) {
      console.log(`   Tamam: @${bot.result.username}`);
      token = ekle.TELEGRAM_BOT_TOKEN = girilen;
    } else console.log('   Geçerli değil, atlandı.');
  }
  if (token && eksik('TELEGRAM_OWNER_CHAT_ID')) {
    await sor("\n2) Telegram'da bu bota kendi hesabından bir mesaj yaz, sonra Enter'a bas: ");
    const u = await telegram(token, 'getUpdates');
    const sohbet = u.ok && u.result.map((x) => x.message?.chat).filter((c) => c?.type === 'private').at(-1);
    const onay = sohbet && await sor(`   Mesaj şu hesaptan: ${sohbet.first_name || ''} ${sohbet.username ? '@' + sohbet.username : ''}. Bu sen misin? (e/h): `);
    if (onay && /^e/i.test(onay)) ekle.TELEGRAM_OWNER_CHAT_ID = String(sohbet.id);
    else console.log('   Sohbet numarası alınamadı, atlandı.');
  }
  if (eksik('RESEND_API_KEY')) {
    const girilen = await sor('\n3) Resend anahtarı (re_ ile başlar, görünmez): ', true);
    if (/^re_\w+$/.test(girilen)) { ekle.RESEND_API_KEY = girilen; console.log('   Alındı.'); } else console.log('   Geçerli değil, atlandı.');
  }

  const adlar = Object.keys(ekle);
  if (adlar.some((a) => /['\r\n]/.test(ekle[a]))) throw new Error('Bir değerde tırnak veya satır sonu var; hiçbir şey yazılmadı.');
  if (adlar.length) {
    // Tek tırnak: docker compose değerin içindeki $ işaretini yorumlamasın.
    // Yenilenen ayarın eski satırı silinir (adlar yalnız A-Z ve _ içerir).
    ssh(`cd /opt/piinti && cp -p .env .env.yedek && sed -i -E '/^(${adlar.join('|')})=/d' .env && cat >> .env`, `\n${adlar.map((a) => `${a}='${ekle[a]}'`).join('\n')}\n`);
  }
  if (ekle.TELEGRAM_BOT_TOKEN && /^e/i.test(await sor("\nCanlı sitedeki (Vercel) token da yenilensin mi? (e/h): "))) {
    try {
      execSync('npx --yes vercel env update TELEGRAM_BOT_TOKEN --environment production --yes', { input: ekle.TELEGRAM_BOT_TOKEN, stdio: ['pipe', 'ignore', 'ignore'], timeout: 90000 });
      console.log('   Vercel güncellendi (sonraki yayında geçerli olur).');
    } catch {
      console.log('   Vercel güncellenemedi; panelden elle değiştir.');
    }
  }
  const beklenen = ['NEXT_PUBLIC_ENABLE_PRICE_ALERTS', 'INGEST_SECRET_KEY', 'ALERT_LINK_SECRET', 'ALERT_FROM_EMAIL', 'TELEGRAM_BOT_TOKEN', 'TELEGRAM_OWNER_CHAT_ID', 'RESEND_API_KEY'];
  console.log(`\nEklendi: ${adlar.join(', ') || '-'}`);
  console.log(`Hâlâ eksik: ${beklenen.filter((a) => eksik(a) && !ekle[a]).join(', ') || 'yok'}`);
}

main().catch((e) => { console.error(`\nHATA: ${e.message}`); process.exitCode = 1; });
