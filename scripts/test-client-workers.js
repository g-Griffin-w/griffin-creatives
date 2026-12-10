#!/usr/bin/env node
// Tests step 2 (the workers) with a fake order. Runs small fake websites on this computer; fake database and email.
//   node scripts/test-client-workers.js
//   node scripts/test-client-workers.js --preview=<file.html>   also runs practice/site-before (if present) and saves the email Gabriel would get
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { runWorkers } = require('../lib/client-workers');
const { checkSite } = require('../lib/site-check');
const brain = require('../lib/client-brain');
const { makeHandler } = require('../handlers/stripe-webhook');

const page = (title, body, head = '') => `<!doctype html><html><head><title>${title}</title>${head}</head><body>${body}</body></html>`;
const GOOD_HEAD = '<meta name="viewport" content="width=device-width"><meta name="description" content="Family dentist in Marlow Falls, welcoming new patients today.">';
const SITES = {
  bad: { '/': page('Welcome', 'Call us (503) 555-0142 <a href="/about.html">About</a>'), '/about.html': page('About', 'We care.') },
  // insurance is two clicks deep: the old 4-page checker would have called it missing
  deep: {
    '/': page('Dentist in Marlow Falls', '<a href="tel:+15035550142">Call</a> <a href="/team.html">Team</a> <a href="/blog.html">Blog</a> <a href="/x1.html">x</a> <a href="/x2.html">x</a> <a href="/x3.html">x</a>', GOOD_HEAD),
    '/team.html': page('Team', '<a href="/visit.html">Your visit</a>'), '/blog.html': page('Blog', 'news'), '/x1.html': page('a', 'a'), '/x2.html': page('b', 'b'), '/x3.html': page('c', 'c'),
    '/visit.html': page('Visit', 'New patients welcome. We take most insurance. Emergency visits same day.'),
  },
};
function serve(files) {
  return new Promise((resolve) => {
    const s = http.createServer((q, r) => { const body = files[q.url.split('?')[0]]; if (!body) { r.statusCode = 404; return r.end('no'); } r.setHeader('content-type', 'text/html'); r.end(body); });
    s.listen(0, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() }));
  });
}
function serveDir(dir) {
  const files = {};
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.html')) files['/' + f] = fs.readFileSync(path.join(dir, f), 'utf8');
  files['/'] = files['/index.html'];
  return serve(files);
}

const OWNER = 'owner@griffin.example';
function world(known, allowLocal = true) {
  const w = { mail: [], saved: null };
  w.deps = { ownerEmail: OWNER, allowLocal, findClient: async () => known, saveWork: async (id, work) => { w.saved = work; }, send: async (m) => w.mail.push(m) };
  return w;
}
const order = (over = {}) => ({ stripe_session_id: 'cs_test_w', product_key: 'practice_assessment', product_name: 'Practice Assessment', customer_email: 'dana@whitfielddental.example', business_name: 'Whitfield Family Dentistry', niche: 'dental_independent', jobs: brain.jobsFor(brain.PRODUCTS.plink_1Ui6jVRPexrMSOIgCbwpk4PA), ...over });
const job = (w, key) => (w.saved.jobs.find((j) => j.key === key) || {});

let failed = 0;
const check = (name, ok, extra) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === undefined ? '' : '  ' + JSON.stringify(extra).slice(0, 300)}`); if (!ok) failed++; };

(async () => {
  const bad = await serve(SITES.bad), deep = await serve(SITES.deep);

  let w = world({ company_website: bad.url, company_city: 'Marlow Falls' });
  let r = await runWorkers(order(), w.deps);
  check('a paid assessment: the website is checked and a report drafted', r.ran && job(w, 'website_check').status === 'done' && job(w, 'draft_report').status === 'drafted', r);
  check('the report passes the fact check', r.problems.length === 0 && job(w, 'fact_check').status === 'done', r.problems);
  check('only Gabriel gets it, never the client', w.mail.length === 1 && w.mail[0].to === OWNER && /NOT been sent/.test(w.mail[0].text));
  check('his email says what is left for him', /Google profile/.test(w.mail[0].text) && /questionnaire/.test(w.mail[0].text) && job(w, 'profile_check').status === 'needs_you');

  const d = await checkSite(deep.url, { city: 'Marlow Falls', allowLocal: true });
  check('it finds information buried two clicks deep (the old checker missed this)', d.ok && d.score === 100, d.checks && d.checks.filter((k) => k.result !== 'pass'));

  w = world(null);
  r = await runWorkers(order({ customer_email: 'danawhitfield@gmail.com' }), w.deps);
  check('no website known (personal email): it asks Gabriel instead of guessing', r.score === null && job(w, 'website_check').status === 'needs_you' && /needs their website/.test(w.mail[0].subject), r);

  w = world({ company_website: 'http://127.0.0.1:9/', company_city: '' });
  r = await runWorkers(order(), w.deps);
  check('website down: no made-up score', r.score === null && /could not be reached/.test(w.mail[0].text), w.mail[0] && w.mail[0].text.slice(0, 200));

  const blocked = await checkSite(bad.url, {});
  check('it refuses to read a private or local address in real use', blocked.ok === false && /not a public/.test(blocked.reason), blocked);

  w = world(null);
  r = await runWorkers(order({ product_key: 'foundation' }), w.deps);
  check('monthly plans are left alone for now (step 3)', r.skipped && !w.mail.length && !w.saved, r);

  const ins = await checkSite(bad.url, { niche: 'insurance_independent', allowLocal: true });
  check('insurance agencies get agency checks, not dentist ones', ins.checks.some((k) => k.id === 'quote') && !ins.checks.some((k) => k.id === 'newpatient'));

  // the whole path: signed Stripe message -> order saved -> welcome -> workers
  const SECRET = 'whsec_test_only';
  w = world({ company_website: bad.url, company_city: 'Marlow Falls' });
  const handler = makeHandler(() => ({ ...w.deps, welcomeApproved: true, findNiche: async () => 'dental_independent', saveOrder: async () => ({ created: true }), markWelcome: async () => {} }), () => SECRET);
  const api = http.createServer((req, res) => { res.status = (c) => { res.statusCode = c; return res; }; res.json = (o) => res.end(JSON.stringify(o)); handler(req, res); });
  await new Promise((ok) => api.listen(0, '127.0.0.1', ok));
  const body = JSON.stringify({ id: 'evt_w', type: 'checkout.session.completed', data: { object: { id: 'cs_w', payment_link: 'plink_1Ui6jVRPexrMSOIgCbwpk4PA', payment_status: 'paid', livemode: true, amount_total: 39700, customer_details: { email: 'dana@whitfielddental.example', name: 'Dana Whitfield' }, collected_information: { business_name: 'Whitfield Family Dentistry' } } } });
  const t = Math.floor(Date.now() / 1000);
  const res = await fetch(`http://127.0.0.1:${api.address().port}/`, { method: 'POST', body, headers: { 'stripe-signature': `t=${t},v1=${crypto.createHmac('sha256', SECRET).update(`${t}.${body}`).digest('hex')}` } });
  const out = await res.json();
  api.close();
  check('payment to draft in one go: welcome to client, alert and draft report to Gabriel', res.status === 200 && out.workers && out.workers.ran && w.mail.filter((m) => m.to !== OWNER).length === 1 && w.mail.filter((m) => m.to === OWNER).length === 2, out);
  check('client details are never sent back to Stripe', !('order' in out));
  bad.close(); deep.close();

  const preview = (process.argv.find((a) => a.startsWith('--preview=')) || '').slice(10);
  const dir = path.join(__dirname, '..', 'practice', 'site-before');
  if (preview && fs.existsSync(dir)) {
    const s = await serveDir(dir);
    const p = world({ company_website: s.url, company_city: 'Marlow Falls' });
    const started = Date.now();
    const pr = await runWorkers(order(), p.deps);
    s.close();
    fs.writeFileSync(preview, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Draft report email</title><body style="background:#fff;margin:0;padding:20px"><div style="max-width:660px;margin:0 auto"><p style="font:13px Arial;color:#666;border-bottom:1px solid #ddd;padding-bottom:10px"><b>Subject:</b> ${p.mail[0].subject}<br><b>To:</b> you only (practice exercise)</p>${p.mail[0].html.replace(/http:\/\/127\.0\.0\.1:\d+\/?/g, 'whitfielddental.example/')}</div></body>`);
    console.log(`\nDr. Whitfield run: ${pr.score}/100 in ${((Date.now() - started) / 1000).toFixed(1)}s. Preview: ${preview}`);
  }
  console.log(failed ? `\n${failed} test(s) FAILED` : '\nAll tests passed. Nothing was sent or saved.');
  process.exit(failed ? 1 : 0);
})();
