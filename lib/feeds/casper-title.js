'use strict';
// Casper'ın sitesi her donanım seçeneğini ayrı sayfada satıyor ama hepsine aynı adı veriyor ("Excalibur E650 Masaüstü
// Oyun Bilgisayarı": 9.894 sayfa). Donanım yalnız linkte yazar; ad oradan tamamlanır. Model kodu da eklenir:
// başka mağazadaki farklı kodlu Casper ile karışmasın.

// Linkte işlemci/RAM yazmayan modeller: model kodundan (13 Aralık 2026'da Casper sayfalarından doğrulandı).
const CPU_BY_CODE = {
  '210h': 'Intel Core 5 210H', '230h': 'Intel Core 7 230H', '240h': 'Intel Core 7 240H', '270h': 'Intel Core 9 270H',
  '255h': 'Intel Core Ultra 7 255H', '356h': 'Intel Core Ultra 7 356H',
  '225f': 'Intel Core Ultra 5 225F', '250k': 'Intel Core Ultra 5 250KF', '265f': 'Intel Core Ultra 7 265F', '141f': 'Intel Core i3-14100F',
};
const RAM_BY_CODE = { 8: 8, a: 12, b: 16, c: 24, d: 32, e: 64, g: 48 };

const GENERIC_RE = /^(?:Casper\s+)?((?:Excalibur|Nirvana(?:\s+AIO)?|NevoPro)\s+([A-Z]\d{2,3}))\s+(\D+)$/i;

function cpuName(link, cpuCode) {
  let m = link.match(/-i([3579])-(\d{4,5}[a-z]*)(?=-|$)/);
  if (m) return `Intel Core i${m[1]}-${m[2].toUpperCase()}`;
  m = link.match(/-intel-(ultra-)?([3579])-(\d{3}[a-z]*)(?=-|$)/);
  if (m) return `Intel Core ${m[1] ? 'Ultra ' : ''}${m[2]} ${m[3].toUpperCase()}`;
  m = link.match(/-intel-(n\d{3})(?=-|$)/);
  if (m) return `Intel ${m[1].toUpperCase()}`;
  return CPU_BY_CODE[cpuCode] || null;
}

/**
 * Genel Casper adını linkteki donanımla tamamlar. Casper linki değilse, adda zaten donanım yazıyorsa ya da
 * link tanınmıyorsa ad olduğu gibi döner.
 */
function casperTitle(title, url) {
  let link;
  try {
    const u = new URL(String(url));
    if (!/(^|\.)casper\.com\.tr$/i.test(u.hostname)) return title;
    link = u.pathname.toLowerCase().split('/').filter(Boolean).pop() || '';
  } catch { return title; }
  link = link.replace(/-p-\d+-\d+$/, '');
  const t = String(title || '').replace(/\s+/g, ' ').trim().match(GENERIC_RE);
  if (!t) return title;
  const model = t[2].toLowerCase();

  // <model>[-seri harfi]-<işlemci kodu>-<donanım kodu>-<kasa kodu>
  const c = link.match(new RegExp(`-${model}(?:-([a-z0-9]))?-([a-z0-9]{4})-([a-z0-9]{4,5})((?:-[a-z](?![a-z0-9]))+|-[a-z0-9]{3}(?=-))`));
  if (!c) return title;
  const [, series, cpuCode, conf, tail] = c;

  const specs = [];
  const cpu = cpuName(link, cpuCode);
  if (cpu) specs.push(cpu);
  const ram = (link.match(/-(\d{1,3})gb-(?:(?:lp)?ddr\d-)?ram(?=-|$)/) || [])[1] || (conf.length === 5 ? RAM_BY_CODE[conf[0]] : null);
  if (ram) specs.push(`${ram}GB RAM`);
  const disks = [...link.matchAll(/-(\d+)(gb|tb)-m2(?=-|$)/g)].map((m) => `${m[1]}${m[2].toUpperCase()}`);
  if (disks.length) specs.push(`${disks.join(' + ')} SSD`);
  const gpu = link.match(/-(\d{1,2})gb-(rtx|gtx)-?(\d{4})(?:-?(ti|super))?(?=-|$)/);
  if (gpu) specs.push(`${gpu[1]}GB ${gpu[2].toUpperCase()} ${gpu[3]}${gpu[4] ? (gpu[4] === 'ti' ? ' Ti' : ' Super') : ''}`);
  const os = link.match(/-(freedos|win11-home|win11-pro)(?=-|$)/);
  if (os) specs.push({ freedos: 'FreeDOS', 'win11-home': 'Windows 11 Home', 'win11-pro': 'Windows 11 Pro' }[os[1]]);
  if (specs.length < 3) return title; // link beklenen biçimde değil: yarım ad yazılmaz

  // Kodun mağazadaki yazımı: E65H.225F-8N50A-0FE (E650 masaüstü), S200.1342-GD00A-G-F (dizüstü). Diğer kasalarda yazım farklı: eklenmez.
  let code = null;
  if (model === 'e650' && series) code = `e65${series}.${cpuCode}-${conf}${tail}`;
  else if (!series && /^[cgsxz]\d{3}$/.test(model)) code = `${model}.${cpuCode}-${conf}${tail}`;

  return ['Casper', t[1], ...specs, t[3].trim(), code && code.toUpperCase()].filter(Boolean).join(' ');
}

module.exports = { casperTitle };
