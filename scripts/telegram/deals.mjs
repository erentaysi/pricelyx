// Telegram indirim kanalı yerel testi. Anahtarlar bir env dosyasından okunur, ekrana yazılmaz.
//   node scripts/telegram/deals.mjs --env <dosya>             → deneme listesi (göndermez)
//   node scripts/telegram/deals.mjs --env <dosya> --preview   → 14 gün kuralı olmadan liste
//   node scripts/telegram/deals.mjs --env <dosya> --send-one  → tek gerçek mesaj
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const { createClient } = require('@supabase/supabase-js');
const { runDeals } = require(path.join(ROOT, 'lib/telegram/deals.js'));

const args = process.argv.slice(2);
const envFile = args.includes('--env') ? args[args.indexOf('--env') + 1] : path.join(ROOT, '.env.local');
const fileEnv = {};
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/);
    if (m) fileEnv[m[1]] = m[2];
  }
}
const env = (k) => process.env[k] || fileEnv[k] || '';

const supabase = createClient(env('NEXT_PUBLIC_SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
const sendOne = args.includes('--send-one');
const result = await runDeals(supabase, {
  send: sendOne, preview: args.includes('--preview'), max: 1, token: env('TELEGRAM_BOT_TOKEN') || null,
});
console.log(JSON.stringify(result, null, 2));
