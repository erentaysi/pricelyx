// Read-only check: Search Console totals for piinti.com. Prints no secret.
import { createRequire } from 'node:module'
createRequire(import.meta.url)('dotenv').config({ path: '.env.local', quiet: true })
const e = process.env
const t = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({
  client_id: e.GOOGLE_REPORT_CLIENT_ID, client_secret: e.GOOGLE_REPORT_CLIENT_SECRET,
  refresh_token: e.GOOGLE_REPORT_REFRESH_TOKEN, grant_type: 'refresh_token' }) })).json()
if (!t.access_token) { console.log('token error:', t.error); process.exit(1) }
const call = async (url, body) => {
  const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${t.access_token}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })
  const j = await r.json()
  if (!r.ok) console.log('HTTP', r.status, j.error?.message)
  return j
}
const base = 'https://www.googleapis.com/webmasters/v3/sites'
const sites = ((await call(base)).siteEntry || []).filter((s) => s.siteUrl.includes('piinti'))
console.log(sites)
const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10)
for (const s of sites) {
  const u = `${base}/${encodeURIComponent(s.siteUrl)}`
  const q = (startDate, endDate, dimensions, rowLimit = 12) => call(`${u}/searchAnalytics/query`, { startDate, endDate, dimensions, rowLimit })
  const show = (r) => (r.rows || []).map((x) => `${(x.keys || ['toplam']).join(' ')} | tık ${x.clicks} | gös ${x.impressions} | TO ${(x.ctr * 100).toFixed(1)}% | sıra ${x.position.toFixed(1)}`).join('\n')
  console.log('==', s.siteUrl, '\nson 28 gün:', show(await q(day(30), day(3))), '\nönceki 28:', show(await q(day(58), day(31))))
  for (const d of ['date', 'query', 'page', 'device']) console.log(`-- ${d}\n` + show(await q(d === 'date' ? day(16) : day(30), day(2), [d], d === 'date' ? 20 : 15)))
  const sm = await call(`${u}/sitemaps`)
  console.log('-- sitemaps'); for (const m of sm.sitemap || []) console.log(m.path, 'okundu', m.lastDownloaded, 'hata', m.errors, 'uyarı', m.warnings, JSON.stringify(m.contents?.map((c) => [c.type, c.submitted])))
}
