// Worker: read a client's public website and report what is there and what is missing.
// Public pages only, honors robots.txt, identifies itself. No logins, no forms submitted, no contact with the business.
// AGENT-RULES: every result carries evidence and the page it came from; nothing here is "Verified". A result marked
// `look: true` means "a person should open the page and confirm", because a program can miss things a person sees.
const E = require('../scripts/enrich-emails-from-sites.js');

const MAX_PAGES = 16;
const strip = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&amp;|&#\d+;/g, ' ').replace(/\s+/g, ' ');
const hrefsOf = (html) => [...html.matchAll(/href\s*=\s*["']([^"'#]+)["']/gi)].map((m) => m[1]);
// Pages most likely to hold what we look for are read first.
const WANTED = /insur|financ|payment|new-?patient|patient|emergen|quote|claim|contact|about|service|faq|first-?visit|team|auto|home|business/i;

// A customer-supplied address must never make our server read a private or local machine.
function isPrivateHost(host) {
  const h = host.toLowerCase();
  return h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || !h.includes('.') || /^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.includes(':');
}

async function crawl(start) {
  const home = await E.get(start.href, 12000);
  if (!home) return null;
  const base = new URL(home.url);
  const seen = new Set([base.href.replace(/\/$/, '')]);
  const links = [];
  const collect = (page) => {
    for (const h of hrefsOf(page.html)) {
      let u;
      try { u = new URL(h, page.url); } catch { continue; }
      u.hash = '';
      const key = u.href.replace(/\/$/, '');
      if (u.hostname !== base.hostname || !/^https?:$/.test(u.protocol) || seen.has(key) || /\.(pdf|jpe?g|png|gif|webp|svg|zip|css|js|ico|xml|mp4)(\?|$)/i.test(u.pathname)) continue;
      seen.add(key);
      links.push(u.href);
    }
  };
  collect(home);
  const pages = [home];
  const started = Date.now();
  while (links.length && pages.length < MAX_PAGES && Date.now() - started < 45000) {
    links.sort((a, b) => Number(WANTED.test(b)) - Number(WANTED.test(a)));
    const batch = links.splice(0, Math.min(4, MAX_PAGES - pages.length));
    const got = await Promise.all(batch.map((u) => E.get(u, 8000)));
    for (const p of got) if (p) { pages.push(p); collect(p); }
    await E.sleep(250);
  }
  return { home, pages };
}

// weight = points out of 100 for that kind of business
function rules(niche, city) {
  const common = [
    { id: 'mobile', weight: 20, label: 'Website fits a phone', fix: 'Set the website up to fit a phone screen.', hours: 1, look: true,
      run: ({ home }) => /name\s*=\s*["']viewport["']/i.test(home.html)
        ? { pass: true, evidence: 'The homepage has a mobile display setting.' }
        : { pass: false, evidence: 'No mobile display setting in the homepage code.' } },
    { id: 'tap', weight: 15, label: 'Phone number can be tapped to call', fix: 'Make the phone number a tap-to-call link, with a call button at the top.', hours: 0.25,
      run: ({ pages }) => {
        const withTel = pages.find((p) => /href\s*=\s*["']tel:/i.test(p.html));
        if (withTel) return { pass: true, evidence: 'A tap-to-call link was found.', url: withTel.url };
        const hasNumber = pages.some((p) => /\(?\b[2-9]\d{2}\)?[\s.-]?\d{3}[\s.-]\d{4}\b/.test(strip(p.html)));
        return { pass: false, evidence: hasNumber ? `A phone number appears as plain text; no tap-to-call link on ${pages.length} page(s).` : `No tap-to-call link on ${pages.length} page(s).`, look: !hasNumber };
      } },
    { id: 'title', weight: 15, label: 'Page title says where you are', fix: city ? `Put "${city}" in the page title and main heading.` : 'Put your town in the page title and main heading.', hours: 0.25,
      run: ({ home }) => {
        const title = ((home.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
        if (!city) return { skip: true, evidence: 'We do not know the town yet, so the title was not judged.' };
        return title.toLowerCase().includes(city.toLowerCase()) ? { pass: true, evidence: `Title: "${title.slice(0, 90)}"` } : { pass: false, evidence: `Title: "${title.slice(0, 90)}" does not mention ${city}.` };
      } },
    { id: 'description', weight: 10, label: 'Search results show your own description', fix: 'Write a short description for search results.', hours: 0.25,
      run: ({ home }) => /<meta[^>]+name\s*=\s*["']description["'][^>]*content\s*=\s*["'][^"']{20,}|<meta[^>]+content\s*=\s*["'][^"']{20,}["'][^>]*name\s*=\s*["']description["']/i.test(home.html)
        ? { pass: true, evidence: 'The homepage has a search description.' }
        : { pass: false, evidence: 'No search description in the homepage code.' } },
  ];
  const word = (id, weight, label, re, whatFor, fix, hours) => ({ id, weight, label, fix, hours, look: true,
    run: ({ pages }) => {
      const hit = pages.find((p) => re.test(strip(p.html)));
      return hit ? { pass: true, evidence: `Found ${whatFor}.`, url: hit.url } : { pass: false, evidence: `Did not find ${whatFor} on the ${pages.length} page(s) read.` };
    } });
  if (niche === 'insurance_independent') {
    return [...common,
      word('quote', 15, 'Visitors can ask for a quote', /\bquote/i, 'a way to ask for a quote', 'Add a clear "Get a quote" page and button.', 2),
      word('claims', 10, 'Clients can see how to report a claim', /\bclaim/i, 'claim information', 'Add a short page on how to report a claim.', 1),
      word('lines', 15, 'The kinds of insurance are listed', /\b(auto|home|business|life)\s+insurance/i, 'the kinds of insurance you write', 'List the kinds of insurance you write, one page each.', 3),
    ];
  }
  return [...common,
    word('insurance', 15, 'Insurance information', /insurance/i, 'insurance information', 'Add an insurance page listing only the plans you confirm you accept.', 1.5),
    word('newpatient', 15, 'New-patient information', /new[\s-]+patient/i, 'new-patient information', 'Add a new-patients page: what to bring, the first visit, how to book.', 1),
    word('emergency', 10, 'Emergency or same-day information', /emergenc|same[\s-]day/i, 'emergency or same-day information', 'Add an emergency and same-day section with your number.', 0.5),
  ];
}

async function checkSite(website, { niche = 'dental_independent', city = '', allowLocal = false } = {}) {
  const checkedAt = new Date().toISOString();
  const site = E.normalizeSite(website);
  if (!site) return { ok: false, website, checkedAt, reason: 'no usable website address' };
  if (!allowLocal && isPrivateHost(site.hostname)) return { ok: false, website, checkedAt, reason: 'not a public website address' };
  if (!(await E.robotsAllows(site.origin))) return { ok: false, website: site.href, checkedAt, reason: 'the site asks automated tools not to read it' };
  const got = await crawl(site);
  if (!got) return { ok: false, website: site.href, checkedAt, reason: 'the site could not be reached' };

  const checks = rules(niche, city).map((r) => {
    const x = r.run(got);
    const result = x.skip ? 'skipped' : x.pass ? 'pass' : 'fail';
    return { id: r.id, label: r.label, weight: r.weight, result, evidence: x.evidence, url: x.url || got.home.url, fix: r.fix, hours: r.hours, look: result === 'fail' && Boolean(r.look || x.look) };
  });
  const possible = checks.filter((k) => k.result !== 'skipped').reduce((s, k) => s + k.weight, 0);
  const earned = checks.filter((k) => k.result === 'pass').reduce((s, k) => s + k.weight, 0);
  return { ok: true, website: got.home.url, checkedAt, pagesRead: got.pages.map((p) => p.url), checks, score: possible ? Math.round((earned / possible) * 100) : null };
}

module.exports = { checkSite, isPrivateHost };
