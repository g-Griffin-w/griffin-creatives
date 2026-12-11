#!/usr/bin/env node
// Tests step 1 of the brain end to end with a fake payment from the practice client.
// Real HTTP request and real Stripe-style signature; fake database and fake email. Nothing is sent or charged.
//   node scripts/test-client-brain.js           run the tests
//   node scripts/test-client-brain.js --preview=<file.html>   also write every welcome email to a page for review
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const brain = require('../lib/client-brain');
const { makeHandler } = require('../handlers/stripe-webhook');

const SECRET = 'whsec_test_only';
const OWNER = 'owner@griffin.example';
const PRACTICE = 'plink_1Ui6jVRPexrMSOIgCbwpk4PA';
const FOUNDATION = 'plink_1Ui6q9RPexrMSOIgU3GuK6O2';

function world(overrides = {}) {
  const w = { orders: new Map(), mail: [], approved: false, failClientMail: false, ...overrides };
  w.deps = () => ({
    ownerEmail: OWNER,
    welcomeApproved: w.approved,
    findNiche: async () => 'dental_independent',
    saveOrder: async (row) => { if (w.orders.has(row.stripe_session_id)) return { created: false }; w.orders.set(row.stripe_session_id, { ...row }); return { created: true }; },
    markWelcome: async (id, s) => { w.orders.get(id).welcome_status = s; },
    send: async (m) => { if (w.failClientMail && m.to !== OWNER) throw new Error('mail down'); w.mail.push(m); },
  });
  return w;
}
const session = (over = {}) => ({
  id: 'cs_test_whitfield_1', payment_link: PRACTICE, payment_status: 'paid', livemode: true, amount_total: 39700,
  customer_details: { email: 'dana@whitfielddental.example', name: 'Dana Whitfield', phone: '+15035550142' },
  collected_information: { business_name: 'Whitfield Family Dentistry', individual_name: 'Dana Whitfield' }, ...over,
});
const event = (obj, type = 'checkout.session.completed') => ({ id: 'evt_test_1', type, data: { object: obj } });

function post(w, body, { secret = SECRET, at = Math.floor(Date.now() / 1000), tamper = false } = {}) {
  return new Promise((resolve) => {
    const handler = makeHandler(w.deps, () => SECRET);
    const server = http.createServer((req, res) => {
      res.status = (c) => { res.statusCode = c; return res; };
      res.json = (o) => { res.end(JSON.stringify(o)); return res; };
      handler(req, res);
    });
    server.listen(0, '127.0.0.1', () => {
      const raw = JSON.stringify(body);
      const sig = crypto.createHmac('sha256', secret).update(`${at}.${raw}`).digest('hex');
      const req = http.request({ host: '127.0.0.1', port: server.address().port, method: 'POST', headers: { 'stripe-signature': `t=${at},v1=${sig}`, 'content-type': 'application/json' } }, (res) => {
        let d = ''; res.on('data', (c) => (d += c)); res.on('end', () => { server.close(); resolve({ status: res.statusCode, body: JSON.parse(d) }); });
      });
      req.end(tamper ? raw.replace('39700', '1') : raw);
    });
  });
}

let failed = 0;
const check = (name, ok, extra) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !extra ? '' : '  ' + JSON.stringify(extra)}`); if (!ok) failed++; };
const toClient = (w) => w.mail.filter((m) => m.to !== OWNER);
const toOwner = (w) => w.mail.filter((m) => m.to === OWNER);

(async () => {
  let w = world();
  let r = await post(w, event(session()), { secret: 'whsec_wrong' });
  check('a faked message (wrong secret) is rejected, nothing saved or sent', r.status === 400 && !w.orders.size && !w.mail.length, r);
  r = await post(w, event(session()), { tamper: true });
  check('a changed message is rejected', r.status === 400 && !w.orders.size, r);
  r = await post(w, event(session()), { at: Math.floor(Date.now() / 1000) - 3600 });
  check('an old replayed message is rejected', r.status === 400 && !w.orders.size, r);

  r = await post(w, event(session()));
  const o = w.orders.get('cs_test_whitfield_1');
  check('a real payment is saved with the right product', r.status === 200 && o && o.product_key === 'practice_assessment' && o.business_name === 'Whitfield Family Dentistry', r);
  check('it knows she is a dentist', o && o.niche === 'dental_independent');
  check('it writes the job list', o && o.jobs.length === 7 && o.jobs.every((j) => j.status === 'waiting'));
  check('template not approved yet: nothing goes to the client', toClient(w).length === 0 && o.welcome_status === 'held');
  check('Gabriel is told, with the welcome email copied for him to send', toOwner(w).length === 1 && /NOT sent/.test(toOwner(w)[0].text) && /ten quick questions/.test(toOwner(w)[0].text));

  r = await post(w, event(session()));
  check('Stripe sending the same payment twice does nothing the second time', r.body.duplicate === true && w.orders.size === 1 && w.mail.length === 1, r);

  w = world({ approved: true });
  await post(w, event(session()));
  check('once approved: the client gets exactly one welcome email', toClient(w).length === 1 && toClient(w)[0].to === 'dana@whitfielddental.example');
  check('the welcome email asks about patients and has no booking link (that comes with the report)', !/calendly/.test(toClient(w)[0].html + toClient(w)[0].text) && /patients/.test(toClient(w)[0].text) && !/undefined|null/.test(toClient(w)[0].text));

  w = world({ approved: true });
  await post(w, event(session({ livemode: false })));
  check('a test payment never emails the customer', toClient(w).length === 0 && /\[TEST\]/.test(toOwner(w)[0].subject));

  w = world({ approved: true, failClientMail: true });
  await post(w, event(session()));
  check('if the welcome email fails, Gabriel is told to send it himself', /FAILED/.test(toOwner(w)[0].text));

  w = world();
  r = await post(w, event(session({ payment_link: 'plink_old_ad_plan' })));
  check('an unknown product saves nothing and warns Gabriel', r.body.unknown_product === true && !w.orders.size && toOwner(w).length === 1, r);

  w = world();
  r = await post(w, event(session({ payment_status: 'unpaid' })));
  check('an unpaid checkout is ignored', r.body.ignored === 'not paid yet' && !w.orders.size && !w.mail.length, r);
  r = await post(w, event(session(), 'invoice.payment_succeeded'));
  check('a monthly renewal does not start a new client', /ignored|event/.test(JSON.stringify(r.body)) && !w.orders.size);

  w = world({ approved: true });
  await post(w, event(session({ id: 'cs_f', payment_link: FOUNDATION, amount_total: 99700 })));
  check('a monthly plan asks for the Google manager invite', /Manager on your Google Business Profile/.test(toClient(w)[0].text));
  check('every one of the 7 products builds a welcome email and a job list', Object.values(brain.PRODUCTS).length === 7 && Object.values(brain.PRODUCTS).every((p) => brain.welcomeEmail({ customer_name: 'Sam Lee', niche: null }, p).text.length > 200 && brain.jobsFor(p).length >= 4));

  const preview = (process.argv.find((a) => a.startsWith('--preview=')) || '').slice(10);
  if (preview) {
    const seen = new Set();
    const cards = Object.values(brain.PRODUCTS).filter((p) => !(p.key === 'growth' || p.key === 'complete')).filter((p) => !seen.has(p.key) && seen.add(p.key)).map((p) => {
      const m = brain.welcomeEmail({ customer_name: 'Dana Whitfield', niche: 'dental_independent' }, p);
      const label = p.key === 'foundation' ? 'Monthly plans (Foundation, Growth, Complete)' : p.name;
      return `<h2 style="font:700 16px Arial;margin:26px 0 6px">${label}</h2><div style="background:#fff;border:1px solid #ddd;border-radius:8px;padding:20px"><p style="font:14px Arial;color:#555;margin:0 0 14px"><b>Subject:</b> ${m.subject}</p>${m.html}</div>`;
    });
    fs.writeFileSync(preview, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Welcome emails</title><body style="background:#f1f1ee;margin:0;padding:20px"><div style="max-width:640px;margin:0 auto"><p style="font:14px Arial"><b>Welcome emails, for your approval.</b> One goes out automatically when someone pays. Shown as a dentist would see them; agencies see "clients" and "agency" instead.</p>${cards.join('')}</div></body>`);
    console.log('Preview written: ' + preview);
  }
  console.log(failed ? `\n${failed} test(s) FAILED` : '\nAll tests passed. Nothing was sent, saved or charged.');
  process.exit(failed ? 1 : 0);
})();
