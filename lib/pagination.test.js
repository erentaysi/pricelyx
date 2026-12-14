// Çalıştır: npm run test:pagination
const test = require('node:test');
const assert = require('node:assert/strict');
const jiti = require('jiti')(__filename);
const { jumpPages, parsePageParam, pageCount } = jiti('./pagination.ts');

test('her sayfa ilk sayfadan en çok 3 tık uzakta', () => {
  for (const total of [1, 2, 10, 11, 99, 100, 101, 350, 608, 999]) {
    const depth = new Map([[1, 0]]);
    const queue = [1];
    while (queue.length) {
      const p = queue.shift();
      for (const n of jumpPages(p, total)) if (!depth.has(n)) { depth.set(n, depth.get(p) + 1); queue.push(n); }
    }
    assert.equal(depth.size, total);
    assert.ok(Math.max(...depth.values()) <= 3, `toplam ${total}`);
  }
});

test('sınır dışı sayfa üretilmez', () => {
  assert.deepEqual(jumpPages(1, 3), [1, 2, 3]);
  assert.ok(jumpPages(605, 608).every((p) => p >= 1 && p <= 608));
});

test('sayfa numarası yalnız tek biçimde geçerli', () => {
  assert.equal(parsePageParam('2'), 2);
  for (const bad of ['0', '02', '-1', '2.5', 'abc', '', '999999']) assert.equal(parsePageParam(bad), null);
});

test('sayfa sayısı', () => {
  assert.deepEqual([0, 1, 60, 61].map((n) => pageCount(n)), [1, 1, 1, 2]);
});
