#!/usr/bin/env node
// Reads leads-work/outreach/fdc-candidates.json ({host, niche, state, city}) and
// finds a public contact email on each practice's OWN site (honors robots.txt,
// identifies itself, waits between requests). Writes fdc-enriched.json.
const fs = require('fs');
const E = require('./enrich-emails-from-sites.js');
const SHARD = parseInt(process.argv[2] || '0', 10), SHARDS = parseInt(process.argv[3] || '1', 10);
const IN = process.argv[4] || 'leads-work/outreach/fdc-candidates.json';
const TAG = process.argv[5] || '';
const OUT = SHARDS > 1 ? `leads-work/outreach/fdc-enriched${TAG}-${SHARD}.json` : 'leads-work/outreach/fdc-enriched.json';
const VENDOR = /weomedia\.com|arvory\.com|sesamecommunications|dentalqore|officite|smiles?marketing|pbhs|wixpress|godaddy|squarespace|sentry\.io|example\.com|domain\.com|yourname|email\.com$|2x\.png|\.png|\.jpg/i;
const CHAIN_TEXT = /(state farm|allstate|farmers insurance|american family insurance|geico|liberty mutual|nationwide|farm bureau|country financial)\b.{0,40}(agent|agency)|(dental support organization|aspen dental|pacific dental services|western dental|gentle dental|heartland dental|smile brands|brightnow)/i;
(async () => {
  const list = JSON.parse(fs.readFileSync(IN, 'utf8')).filter((_, idx) => idx % SHARDS === SHARD);
  const seen = new Set();
  const out = [];
  let i = 0;
  for (const c of list) {
    i++;
    if (seen.has(c.host)) continue; seen.add(c.host);
    const row = { ...c, email: null, name: null, note: null };
    try {
      const site = E.normalizeSite('https://' + c.host);
      if (!site) { row.note = 'bad site'; out.push(row); continue; }
      if (!(await E.robotsAllows(site.origin))) { row.note = 'robots'; out.push(row); continue; }
      const home = await E.get(site.href, 12000);
      if (!home) { row.note = 'unreachable'; out.push(row); continue; }
      const html = home.html;
      const og = (html.match(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)/i) || [])[1];
      const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
      row.name = (og || title.split(/\s+[|–—-]\s+|:\s+/)[0] || '').replace(/\s+/g, ' ').replace(/&amp;/g, '&').replace(/&#8211;|&#8217;/g, '').trim().slice(0, 70);
      if (CHAIN_TEXT.test(html.replace(/<[^>]+>/g, ' ').slice(0, 60000))) { row.note = 'chain or carrier-branded'; out.push(row); continue; }
      const em = await E.findEmailFor(site);
      if (em && !em.skipped && em.email && !VENDOR.test(em.email)) row.email = em.email.toLowerCase();
      else row.note = em && em.skipped ? String(em.skipped) : 'no public email';
    } catch (e) { row.note = 'error ' + e.message.slice(0, 40); }
    out.push(row);
    if (i % 10 === 0) { console.log(i + '/' + list.length); fs.writeFileSync(OUT, JSON.stringify(out, null, 1)); }
    await E.sleep(250);
  }
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  const ok = out.filter((r) => r.email);
  console.log(`done: ${out.length} sites, ${ok.length} with an email`);
})();
