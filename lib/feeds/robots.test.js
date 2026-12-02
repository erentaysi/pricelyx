const test = require('node:test');
const assert = require('node:assert/strict');
const { parseRobots, isAllowed } = require('./robots');

const txt = `User-agent: AhrefsBot
Crawl-delay: 10
Disallow: /

User-agent: *
Disallow: /arama/*
Disallow: /*?srt=*
Disallow: /checkout
Allow: /checkout/public
Disallow: /*.pdf$
Disallow:
`;

test('genel kurallar uygulanır, başka botun grubu karışmaz', () => {
  const r = parseRobots(txt);
  assert.equal(isAllowed(r, 'https://a.com/urun-x.html'), true);
  assert.equal(isAllowed(r, 'https://a.com/arama/telefon'), false);
  assert.equal(isAllowed(r, 'https://a.com/laptop?srt=1'), false);
  assert.equal(isAllowed(r, 'https://a.com/checkout/odeme'), false);
  assert.equal(isAllowed(r, 'https://a.com/checkout/public/x'), true); // daha uzun Allow kazanır
  assert.equal(isAllowed(r, 'https://a.com/k.pdf'), false);
  assert.equal(isAllowed(r, 'https://a.com/k.pdf?x=1'), true);
  assert.equal(r.crawlDelay, null);
});

test('kendi adımıza grup varsa o geçerli', () => {
  const r = parseRobots('User-agent: *\nDisallow:\n\nUser-agent: PiintiBot\nDisallow: /');
  assert.equal(isAllowed(r, 'https://a.com/x'), false);
});

test('ardışık User-agent satırları aynı grup', () => {
  const r = parseRobots('User-agent: GPTBot\nUser-agent: *\nDisallow: /p/');
  assert.equal(isAllowed(r, 'https://a.com/p/1'), false);
});
