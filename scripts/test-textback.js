#!/usr/bin/env node
// Tests missed-call text-back with a fake database, fake texting and fake email. Nothing is sent.
//   node scripts/test-textback.js
const tb = require('../lib/textback');
const { makeHandler } = require('../handlers/textback');

let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}`); if (!ok) failed++; };

const CLIENT = { id: 'c1', business_name: 'Test Insurance', twilio_number: '+15035550100', notify_email: 'owner@test.example', timezone: 'America/Los_Angeles', active: true, hash_salt: 'salt', report_key: 'a'.repeat(32) };
const NOON = new Date('2026-12-10T20:00:00Z'); // 12:00 Pacific
const NIGHT = new Date('2026-12-11T06:30:00Z'); // 10:30 pm Pacific
const CALLER = '+15415552345';

function world(over = {}) {
  const w = { texts: [], mail: [], events: [], optouts: new Set(), now: NOON, smsFails: false, client: { ...CLIENT, ...over } };
  w.deps = {
    now: () => w.now,
    findClient: async (n) => (n === w.client.twilio_number ? w.client : null),
    claim: async (row) => { if (w.events.some((e) => e.sid === row.sid)) return false; w.events.push({ ...row, received_at: w.now.toISOString() }); return true; },
    finish: async (sid, patch) => Object.assign(w.events.find((e) => e.sid === sid), patch),
    isOptedOut: async (c, h) => w.optouts.has(h),
    optOut: async (c, h) => w.optouts.add(h),
    optIn: async (c, h) => w.optouts.delete(h),
    textedSince: async (c, h, since) => w.events.some((e) => e.caller_hash === h && e.action === 'sent' && new Date(e.received_at) >= since),
    sms: async (m) => { if (w.smsFails) throw new Error('carrier said no'); w.texts.push(m); },
    email: async (m) => w.mail.push(m),
    reportData: async (k) => (k === w.client.report_key ? { client: w.client, events: w.events } : null),
  };
  return w;
}
const call = (w, sid, from = CALLER) => tb.handleMissedCall({ from, to: CLIENT.twilio_number, sid }, w.deps);
const reply = (w, sid, body) => tb.handleReply({ from: CALLER, to: CLIENT.twilio_number, body, sid }, w.deps);

function fakeRes() {
  const r = { code: 0, body: '', headers: {} };
  r.status = (c) => { r.code = c; return r; };
  r.json = (b) => { r.body = JSON.stringify(b); return r; };
  r.send = (b) => { r.body = b; return r; };
  r.setHeader = (k, v) => { r.headers[k] = v; };
  return r;
}
async function post(handler, route, params, signWith) {
  const url = `https://www.griffincreativelab.com/api/${route}`;
  const raw = new URLSearchParams(params).toString();
  const req = { method: 'POST', url: `/api/${route}`, query: { action: route }, headers: { 'x-twilio-signature': tb.twilioSignature(signWith, url, params) }, async *[Symbol.asyncIterator]() { yield Buffer.from(raw); } };
  const res = fakeRes();
  await handler(req, res);
  return res;
}

(async () => {
  let w = world();
  check((await call(w, 'CA1')).action === 'sent' && w.texts.length === 1, 'missed call sends one text');
  check(w.texts[0].to === CALLER && /automated message from Test Insurance/.test(w.texts[0].body) && /STOP/.test(w.texts[0].body), 'text says it is automated, names the business, offers STOP');
  check(w.mail.length === 1 && w.mail[0].to === 'owner@test.example' && /\(541\) 555-2345/.test(w.mail[0].subject), 'business is emailed the number to call back');
  check(!JSON.stringify(w.events).includes('5415552345'), 'the phone number is never stored, only a hash');
  check((await call(w, 'CA1')).reason === 'duplicate' && w.texts.length === 1, 'same call delivered twice texts once');
  check((await call(w, 'CA2')).reason === 'already_texted' && w.texts.length === 1, 'second call within 24 hours gets no second text');
  w.now = new Date(NOON.getTime() + 25 * 3600e3);
  check((await call(w, 'CA3')).action === 'sent', 'a day later they can be texted again');

  w = world(); w.now = NIGHT;
  check((await call(w, 'CA4')).reason === 'quiet_hours' && !w.texts.length && w.mail.length === 1, 'no texts at night, business still told');

  w = world();
  check((await call(w, 'CA5', 'anonymous')).reason === 'no_caller_id' && !w.texts.length, 'blocked caller ID gets no text');
  check((await call(w, 'CA6', '+18005551234')).reason === 'no_caller_id', 'toll-free callers get no text');

  w = world();
  await reply(w, 'SM1', 'STOP');
  check((await call(w, 'CA7')).reason === 'opted_out' && !w.texts.length, 'after STOP they are never texted');
  await reply(w, 'SM2', 'start');
  check((await call(w, 'CA8')).action === 'sent', 'START turns texting back on');

  w = world();
  await reply(w, 'SM3', 'This is Pat, call me at 3');
  check(w.mail.length === 1 && /Pat/.test(w.mail[0].text) && !w.texts.length, 'a reply is emailed to the business and not auto-answered');

  w = world(); w.smsFails = true;
  check((await call(w, 'CA9')).action === 'failed' && /did not go through/.test(w.mail[0].text), 'if the text fails the business is told');

  w = world({ active: false });
  check((await call(w, 'CA10')).reason === 'no_client' && !w.texts.length, 'a paused (not paying) client sends nothing');

  // Through the web handler, signed the way Twilio signs.
  w = world();
  const handler = makeHandler(() => w.deps, () => 'secret');
  const params = { From: CALLER, To: CLIENT.twilio_number, CallSid: 'CA11' };
  let res = await post(handler, 'textback-voice', params, 'secret');
  check(res.code === 200 && /<Say>.*text message/.test(res.body) && w.texts.length === 1, 'signed call: caller hears the message and gets the text');
  res = await post(handler, 'textback-voice', { ...params, CallSid: 'CA12' }, 'wrong');
  check(res.code === 403 && w.texts.length === 1, 'a fake request is refused');
  res = await post(handler, 'textback-sms', { From: CALLER, To: CLIENT.twilio_number, Body: 'Stop.', MessageSid: 'SM4' }, 'secret');
  check(res.code === 200 && w.optouts.size === 1, 'signed STOP text is honored');
  res = await post(makeHandler(() => w.deps, () => undefined), 'textback-voice', params, 'secret');
  check(res.code === 503, 'does nothing until Twilio is set up');
  res = fakeRes();
  await handler({ method: 'GET', url: '/api/textback-report', query: { action: 'textback-report', key: CLIENT.report_key }, headers: {} }, res);
  check(res.code === 200 && /Test Insurance/.test(res.body) && /Missed calls/.test(res.body), 'client report page loads with their key');
  res = fakeRes();
  await handler({ method: 'GET', url: '/api/textback-report', query: { action: 'textback-report', key: 'b'.repeat(32) }, headers: {} }, res);
  check(res.code === 404, 'wrong report key shows nothing');

  console.log(failed ? `\n${failed} FAILED` : '\nAll passed');
  process.exit(failed ? 1 : 0);
})();
