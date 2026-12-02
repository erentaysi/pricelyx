/**
 * robots.txt: PiintiBot'un okuyabileceği yollar. Kendi adımıza grup yoksa "User-agent: *" kuralları geçerli.
 * Google'ın yorumu: en uzun eşleşen kural kazanır; eşitlikte Allow. "*" joker, sondaki "$" satır sonu.
 */

function parseRobots(text, agent = 'piintibot') {
  const groups = [];
  let cur = null;
  let lastWasAgent = false;
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2].trim();
    if (key === 'user-agent') {
      if (!lastWasAgent || !cur) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(val.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!cur) continue;
    if (key === 'allow' || key === 'disallow') cur.rules.push({ allow: key === 'allow', path: val });
    if (key === 'crawl-delay') cur.crawlDelay = Number(val) || null;
  }
  const own = groups.filter((g) => g.agents.some((a) => a !== '*' && agent.includes(a)));
  const chosen = own.length ? own : groups.filter((g) => g.agents.includes('*'));
  return {
    rules: chosen.flatMap((g) => g.rules).filter((r) => r.path !== '' || !r.allow),
    crawlDelay: chosen.map((g) => g.crawlDelay).find((d) => d) || null,
  };
}

function ruleRegex(path) {
  const anchored = path.endsWith('$');
  const body = (anchored ? path.slice(0, -1) : path)
    .split('*')
    .map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp('^' + body + (anchored ? '$' : ''));
}

/** Bu link okunabilir mi? (yol + sorgu, robots kurallarına göre) */
function isAllowed(robots, url) {
  let target;
  try { const u = new URL(url); target = u.pathname + u.search; } catch { return false; }
  let best = null;
  for (const r of robots.rules) {
    if (r.path === '') continue; // boş Disallow = her şeye izin
    if (!ruleRegex(r.path).test(target)) continue;
    const len = r.path.length;
    if (!best || len > best.len || (len === best.len && r.allow)) best = { len, allow: r.allow };
  }
  return best ? best.allow : true;
}

module.exports = { parseRobots, isAllowed };
