// Read-only check: GA4 visitors for piinti.com. Prints no secret.
import { createRequire } from 'node:module'
createRequire(import.meta.url)('dotenv').config({ path: '.env.local', quiet: true })
const e = process.env
const t = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({
  client_id: e.GOOGLE_REPORT_CLIENT_ID, client_secret: e.GOOGLE_REPORT_CLIENT_SECRET,
  refresh_token: e.GOOGLE_REPORT_REFRESH_TOKEN, grant_type: 'refresh_token' }) })).json()
if (!t.access_token) { console.log('token error:', t.error); process.exit(1) }
const run = async (name, dims, mets, ranges, limit = 12) => {
  const r = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${e.GOOGLE_REPORT_GA_PROPERTY}:runReport`, {
    method: 'POST', headers: { Authorization: `Bearer ${t.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ dateRanges: ranges, dimensions: dims.map((name) => ({ name })), metrics: mets.map((name) => ({ name })), limit,
      ...(dims[0] === 'date' ? { orderBys: [{ dimension: { dimensionName: 'date' } }] } : {}) }) })
  const j = await r.json()
  console.log(`-- ${name} (${mets.join(', ')})`)
  if (!r.ok) return console.log('HTTP', r.status, j.error?.message)
  for (const x of j.rows || []) console.log([...(x.dimensionValues || []), ...x.metricValues].map((v) => v.value).join(' | '))
}
const last = [{ startDate: '28daysAgo', endDate: 'yesterday' }]
const both = [...last, { startDate: '56daysAgo', endDate: '29daysAgo' }]
await run('toplam', [], ['activeUsers', 'sessions', 'screenPageViews', 'engagementRate', 'averageSessionDuration'], both)
await run('gün', ['date'], ['activeUsers', 'sessions', 'engagedSessions'], [{ startDate: '16daysAgo', endDate: 'yesterday' }], 20)
await run('kanal', ['sessionDefaultChannelGroup'], ['sessions', 'engagedSessions'], last)
await run('kaynak', ['sessionSourceMedium'], ['sessions', 'engagedSessions'], last)
await run('ülke', ['country'], ['activeUsers', 'engagedSessions'], last, 8)
await run('olay', ['eventName'], ['eventCount'], last, 20)
await run('sayfa', ['pagePath'], ['screenPageViews', 'activeUsers'], last, 12)
