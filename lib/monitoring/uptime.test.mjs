// Çalıştır: npm run test:uptime
import test from 'node:test';
import assert from 'node:assert/strict';
import { runUptime, DOWN_PREFIX } from './uptime.ts';

/** Sahte site + sahte Telegram. pages: her yoklama turunda dönecek { status, html }; sabit mesaj sohbette yaşar. */
function world(rounds) {
  const w = { sent: [], pinned: null, probes: 0, waits: 0, failSend: false, clock: Date.parse('2026-12-13T10:00:00Z') };
  w.fetchImpl = async (url, init) => {
    if (url.startsWith('https://api.telegram.org/')) {
      const method = url.split('/').pop();
      const body = JSON.parse(init.body);
      assert.equal(body.chat_id, '42');
      if (method === 'sendMessage') {
        if (w.failSend) return { status: 500, json: async () => ({ ok: false, description: 'kapalı' }) };
        w.sent.push(body.text);
        return ok({ message_id: w.sent.length, text: body.text, date: w.clock / 1000 });
      }
      if (method === 'getChat') return ok({ id: 42, ...(w.pinned ? { pinned_message: w.pinned } : {}) });
      if (method === 'pinChatMessage') { w.pinned = { message_id: body.message_id, text: w.sent[body.message_id - 1], date: w.clock / 1000 }; return ok(true); }
      if (method === 'unpinChatMessage') { w.pinned = null; return ok(true); }
      throw new Error(method);
    }
    const r = rounds[Math.min(Math.floor(w.probes++ / 3), rounds.length - 1)];
    if (r === 'timeout') throw Object.assign(new Error('x'), { name: 'TimeoutError' });
    return { status: r.status ?? 200, text: async () => r.html ?? 'tamam' };
  };
  w.run = (extra = {}) => runUptime({
    siteUrl: 'https://s', token: 't', chatId: '42', fetchImpl: w.fetchImpl, wait: async () => { w.waits++; }, now: () => w.clock, ...extra,
  });
  return w;
}
const ok = (result) => ({ status: 200, json: async () => ({ ok: true, result }) });
const UP = {};
const DB_DOWN = { html: 'Ürünler yüklenemedi' };

test('site sağlamken mesaj gitmez', async () => {
  const w = world([UP]);
  assert.equal((await w.run()).state, 'up');
  assert.deepEqual(w.sent, []);
  assert.equal(w.waits, 0);
});

test('tek seferlik takılma alarm sayılmaz', async () => {
  const w = world([{ status: 504 }, UP]);
  assert.equal((await w.run()).sent, null);
  assert.equal(w.waits, 1);
  assert.deepEqual(w.sent, []);
});

test('çökünce bir kez, düzelince bir kez yazar', async () => {
  const w = world([DB_DOWN, DB_DOWN, DB_DOWN, DB_DOWN, UP, UP]);
  assert.equal((await w.run()).sent, 'down');
  w.clock += 10 * 60_000;
  assert.equal((await w.run()).sent, null); // hâlâ çökük: tekrar yazmaz
  w.clock += 10 * 60_000;
  assert.equal((await w.run()).sent, 'up');
  w.clock += 10 * 60_000;
  assert.equal((await w.run()).sent, null);
  assert.equal(w.sent.length, 2);
  assert.ok(w.sent[0].startsWith(DOWN_PREFIX));
  assert.match(w.sent[0], /veritabanı yavaş/);
  assert.match(w.sent[1], /20 dk/);
});

test('sayfa hiç açılmazsa da alarm gider', async () => {
  const w = world(['timeout']);
  assert.equal((await w.run()).sent, 'down');
  assert.match(w.sent[0], /20 saniyede açılmadı/);
});

test('"geri geldi" gönderilemezse bir sonraki turda yeniden denenir', async () => {
  const w = world([DB_DOWN, DB_DOWN, UP]);
  await w.run();
  w.failSend = true;
  await assert.rejects(w.run(), /Telegram sendMessage/);
  w.failSend = false;
  assert.equal((await w.run()).sent, 'up');
});

test('sahibin kendi sabitlediği mesaj alarm sanılmaz', async () => {
  const w = world([UP]);
  w.pinned = { message_id: 9, text: 'alışveriş listesi', date: 1 };
  assert.equal((await w.run()).sent, null);
  assert.equal(w.pinned.message_id, 9);
});

test('deneme mesajı yalnız istenince gider', async () => {
  const w = world([UP]);
  assert.equal((await w.run({ test: true })).sent, 'test');
  assert.equal(w.sent.length, 1);
});
