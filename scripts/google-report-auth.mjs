// One-time, read-only Google consent for the Search Console / Analytics report.
// Reads the downloaded OAuth client JSON, opens the consent page, and stores the credentials in .env.local.
// Never prints a secret. Usage: node scripts/google-report-auth.mjs
import http from 'node:http'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'

const ENV_FILE = path.resolve('.env.local')
const SCOPES = [
  'https://www.googleapis.com/auth/webmasters.readonly',
  'https://www.googleapis.com/auth/analytics.readonly',
]

const dir = path.join(os.homedir(), 'Downloads')
const newest = fs.readdirSync(dir)
  .filter((f) => /^client_secret.*\.json$/.test(f))
  .map((f) => path.join(dir, f))
  .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0]
if (!newest) throw new Error('client_secret*.json not found in Downloads')
const client = JSON.parse(fs.readFileSync(newest, 'utf8')).installed
if (!client) throw new Error('The JSON is not a Desktop app client')

const b64 = (buf) => buf.toString('base64url')
const state = b64(crypto.randomBytes(24))
const verifier = b64(crypto.randomBytes(48))
const challenge = b64(crypto.createHash('sha256').update(verifier).digest())

function saveEnv(values) {
  let text = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, 'utf8') : ''
  for (const [key, value] of Object.entries(values)) {
    const line = `${key}=${value}`
    const re = new RegExp(`^${key}=.*$`, 'm')
    text = re.test(text) ? text.replace(re, () => line) : `${text.replace(/\n*$/, '\n')}${line}\n`
  }
  fs.writeFileSync(ENV_FILE, text)
}

let redirect
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, redirect)
  if (url.pathname !== '/') return res.writeHead(404).end()
  const finish = (message, code) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(`<h2>${message}</h2>`)
    console.log(message)
    server.close()
    setTimeout(() => process.exit(code), 500)
  }
  if (url.searchParams.get('state') !== state) return res.writeHead(400).end()
  if (!url.searchParams.get('code')) return finish('İzin verilmedi.', 1)
  try {
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        code: url.searchParams.get('code'),
        client_id: client.client_id,
        client_secret: client.client_secret,
        redirect_uri: redirect,
        grant_type: 'authorization_code',
        code_verifier: verifier,
      }),
    })
    const token = await r.json()
    if (!token.refresh_token) return finish(`Google izni tamamlanmadı (${token.error || 'refresh token yok'}).`, 1)
    const granted = (token.scope || '').split(' ')
    if (!SCOPES.every((s) => granted.includes(s))) return finish('İki kutu da işaretlenmemiş. Programı yeniden çalıştırın.', 1)
    saveEnv({
      GOOGLE_REPORT_CLIENT_ID: client.client_id,
      GOOGLE_REPORT_CLIENT_SECRET: client.client_secret,
      GOOGLE_REPORT_REFRESH_TOKEN: token.refresh_token,
    })
    finish('İzin kaydedildi. Bu sayfayı kapatabilirsiniz.', 0)
  } catch (e) {
    finish(`Bağlantı hatası: ${e.name}`, 1)
  }
})

server.listen(0, '127.0.0.1', () => {
  redirect = `http://127.0.0.1:${server.address().port}/`
  const auth = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  auth.search = new URLSearchParams({
    client_id: client.client_id,
    redirect_uri: redirect,
    response_type: 'code',
    scope: SCOPES.join(' '),
    access_type: 'offline',
    prompt: 'consent',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  }).toString()
  spawn('rundll32', ['url.dll,FileProtocolHandler', auth.toString()], { detached: true, stdio: 'ignore' }).unref()
  console.log('Tarayıcı açıldı, izin bekleniyor.')
})
setTimeout(() => { console.log('Süre doldu.'); process.exit(1) }, 30 * 60 * 1000).unref()
