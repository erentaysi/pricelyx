import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isDue, targetFor, fieldMatches } from './cron-runner.mjs';
import { selfOrigin, internalOrigin } from '../lib/routes.ts';

const { crons } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
const countIn = (schedule, from, days) => {
  let n = 0;
  for (let t = Date.parse(from), end = t + days * 86400_000; t < end; t += 60_000) if (isDue(schedule, new Date(t))) n++;
  return n;
};

test('vercel.json görevleri doğru sayıda çalışır', () => {
  const perWeek = (path) => countIn(crons.find((c) => c.path === path).schedule, '2026-12-21T00:00:00Z', 7);
  assert.equal(perWeek('/api/cron/sync-xml'), 7);
  assert.equal(perWeek('/api/cron/uptime'), 7 * 144);
  assert.equal(perWeek('/api/cron/telegram-deals'), 7 * 24);
  assert.equal(perWeek('/api/cron/blog-weekly'), 1);
  assert.equal(countIn(crons.find((c) => c.path === '/api/cron/refresh-marketplaces').schedule, '2027-01-01T00:00:00Z', 31), 4); // 5, 12, 20, 27
  for (const c of crons) assert.ok(countIn(c.schedule, '2027-01-01T00:00:00Z', 31) > 0, c.path);
});

test('saat UTC: sabah turu 03:00 UTC, haftalık yazı pazartesi', () => {
  assert.equal(isDue('0 3 * * *', new Date('2026-12-22T03:00:30Z')), true);
  assert.equal(isDue('0 3 * * *', new Date('2026-12-22T06:00:00Z')), false);
  assert.equal(isDue('0 5 * * 1', new Date('2026-12-28T05:00:00Z')), true);
  assert.throws(() => fieldMatches('MON', 1));
});

test('mağaza okuması worker sürecine, kalanı siteye gider', () => {
  const o = { web: 'http://web:3000', worker: 'http://worker:3000' };
  assert.equal(targetFor('/api/cron/sync-xml?run=evening', o), 'http://worker:3000/api/cron/sync-xml?run=evening');
  assert.equal(targetFor('/api/cron/blog-weekly', o), 'http://web:3000/api/cron/blog-weekly');
});

test('kendi sunucumuzda yönlendirme alan adına, iç çağrı aynı sürece gider', () => {
  const req = new Request('http://0.0.0.0:3000/git/x');
  assert.equal(selfOrigin(req), 'http://0.0.0.0:3000');
  process.env.SELF_HOSTED = '1';
  try {
    assert.equal(selfOrigin(req), 'https://www.piinti.com');
    assert.equal(internalOrigin(req), 'http://127.0.0.1:3000');
  } finally { delete process.env.SELF_HOSTED; }
  process.env.VERCEL_ENV = 'production';
  try { assert.equal(internalOrigin(req), 'https://www.piinti.com'); } finally { delete process.env.VERCEL_ENV; }
});
