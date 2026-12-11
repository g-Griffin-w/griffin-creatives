#!/usr/bin/env node
// Tests the conversation part of missed-call text-back with fake texting, email, database and a fake AI.
//   node scripts/test-textback-assistant.js
const tb = require('../lib/textback');
const brain = require('../lib/textback-ai');
const { makeHandler } = require('../handlers/textback');

let failed = 0;
const check = (ok, what, extra) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}`); if (!ok) { failed++; if (extra !== undefined) console.log('      ', JSON.stringify(extra)); } };
console.error = () => {}; // simulated failures are expected

const CLIENT = { id: 'c1', business_name: 'Maple Street Insurance', twilio_number: '+15035550100', notify_email: 'owner@test.example', timezone: 'America/Los_Angeles', active: true, hash_salt: 'salt', report_key: 'a'.repeat(32), ai_enabled: true, business_info: 'Auto and home insurance in Salem. Open Mon-Fri 9 to 5. Phone (503) 555-0199. Website maplestreet.example.com. Notary service is $10.' };
const CALLER = '+15415552345';
const turnOf = (over) => ({ reply: 'Happy to help. What is your name?', caller_name: '', wants: '', best_time: '', ready: false, handoff: false, urgent: false, ...over });

function world(over = {}) {
  const w = { texts: [], mail: [], events: [], messages: [], optouts: new Set(), asked: [], next: turnOf(), aiFails: false, client: { ...CLIENT, ...over } };
  const now = new Date('2026-12-10T20:00:00Z');
  w.deps = {
    now: () => now,
    findClient: async (n) => (n === w.client.twilio_number ? w.client : null),
    claim: async (row) => { if (w.events.some((e) => e.sid === row.sid)) return false; w.events.push({ ...row, received_at: now.toISOString() }); return true; },
    finish: async (sid, patch) => Object.assign(w.events.find((e) => e.sid === sid), patch),
    isOptedOut: async (c, h) => w.optouts.has(h),
    optOut: async (c, h) => w.optouts.add(h),
    optIn: async (c, h) => w.optouts.delete(h),
    textedSince: async () => false,
    sms: async (m) => w.texts.push(m),
    email: async (m) => w.mail.push(m),
    history: async () => w.messages.map((m) => ({ ...m })),
    remember: async (c, h, direction, body) => w.messages.push({ direction, body }),
    leadSince: async () => w.events.some((e) => e.action === 'lead'),
    ai: async (client, history) => { w.asked.push(history); if (w.aiFails) throw new Error('timeout'); return w.next; },
  };
  return w;
}
let n = 0;
const text = (w, body) => tb.handleReply({ from: CALLER, to: CLIENT.twilio_number, body, sid: `SM${++n}` }, w.deps);

(async () => {
  let w = world();
  await tb.handleMissedCall({ from: CALLER, to: CLIENT.twilio_number, sid: 'CA1' }, w.deps);
  check(/automated assistant/.test(w.texts[0].body) && /STOP/.test(w.texts[0].body) && w.messages[0].direction === 'out', 'opening text says it is automated and offers STOP');
  w.mail = [];
  await text(w, 'I need a quote for my truck');
  check(w.texts.length === 2 && w.asked[0].length === 2, 'a reply gets an answer, with the conversation so far', w.asked);
  check(w.mail.length === 1 && /replied/.test(w.mail[0].subject), 'the business hears about their first reply');
  w.next = turnOf({ reply: 'Got it. When is a good time to call?' });
  await text(w, 'Sam');
  check(w.mail.length === 1, 'no email for every step in between');
  w.next = turnOf({ reply: 'Thanks Sam, someone will call after 3.', caller_name: 'Sam', wants: 'quote for a truck', best_time: 'after 3', ready: true });
  await text(w, 'after 3');
  check(w.mail.length === 2 && w.mail[1].subject === 'Call back Sam: quote for a truck' && /Best time to call: after 3/.test(w.mail[1].text) && /Them: after 3/.test(w.mail[1].text), 'a finished lead is emailed with name, need, time and the conversation', w.mail[1]);
  check(w.events.filter((e) => e.action === 'lead').length === 1, 'the lead is counted once');
  w.next = turnOf({ reply: 'No problem, I noted that.', ready: true });
  await text(w, 'actually make it 4');
  check(w.mail.length === 3 && w.events.filter((e) => e.action === 'lead').length === 1, 'later changes still reach the business, without counting twice');

  for (const [bad, why] of [['That policy is about $89 a month.', 'an invented price'], ['You can save 20% with us.', 'an invented discount'], ['Book at www.maple-booking.com', 'an invented link'], ['Call (503) 555-0000 instead.', 'an invented phone number'], ['', 'an empty reply']]) {
    w = world(); w.next = turnOf({ reply: bad });
    await text(w, 'how much?');
    check(w.texts.length === 1 && /will get back to you/.test(w.texts[0].body), `${why} is never sent`, w.texts);
  }
  for (const good of ['The notary service is $10.', 'You can reach us at (503) 555-0199.', 'Our site is maplestreet.example.com.', 'We are open 9 to 5.']) check(brain.problemWith(good, CLIENT) === null, `a real fact is allowed: ${good}`, brain.problemWith(good, CLIENT));
  check(brain.problemWith('Notary is $1.', CLIENT) !== null, 'a price that only partly matches is refused');

  w = world(); w.aiFails = true;
  await text(w, 'hello?');
  check(/will get back to you/.test(w.texts[0].body) && /Call back/.test(w.mail[0].subject), 'if the AI is down, the caller still hears back and the business is told');

  w = world();
  await text(w, 'my dad has chest pain');
  check(!w.asked.length && /911/.test(w.texts[0].body) && /^URGENT/.test(w.mail[0].subject), 'an emergency skips the AI, says call 911, and alerts the business');
  for (const t of ['I need a quote for fire insurance', 'is my windshield covered', 'what time do you close']) check(!brain.isEmergency(t), `not treated as an emergency: ${t}`);

  w = world();
  await text(w, 'STOP');
  await text(w, 'wait, actually');
  check(!w.texts.length && !w.asked.length, 'after STOP the assistant never texts them');

  w = world();
  for (let i = 0; i < tb.MAX_TEXTS; i++) w.messages.push({ direction: 'out', body: 'x' });
  await text(w, 'and another thing');
  check(!w.texts.length && /needs you/.test(w.mail[0].subject), 'it stops after the daily limit and hands over');

  w = world({ ai_enabled: false });
  await text(w, 'This is Pat');
  check(!w.texts.length && !w.asked.length && /Pat/.test(w.mail[0].text), 'switched off for a business: replies are only forwarded');
  w = world({ active: false });
  await text(w, 'This is Pat');
  check(!w.texts.length && !w.asked.length, 'a paused client gets no automatic replies');

  w = world();
  await text(w, 'my SSN is 123-45-6789 and card 4111 1111 1111 1111');
  const everywhere = JSON.stringify([w.asked, w.messages, w.mail]);
  check(!/6789|4111/.test(everywhere) && /number removed/.test(everywhere), 'Social Security and card numbers are removed before anything sees them');
  w = world();
  await text(w, 'call me at 541-555-2345');
  check(/541-555-2345/.test(w.mail[0].text), 'phone numbers are kept');

  // The request sent to Claude.
  let sent;
  const fake = { beta: { messages: { create: async (p) => { sent = p; return { stop_reason: 'end_turn', content: [{ type: 'thinking' }, { type: 'text', text: JSON.stringify(turnOf()) }] }; } } } };
  const out = await brain.nextTurn(CLIENT, [{ direction: 'in', body: 'hi' }], fake);
  check(out.reply && sent.model === brain.MODEL && sent.output_config.format.type === 'json_schema' && sent.fallbacks === 'default' && sent.system.includes(CLIENT.business_info), 'asks Claude with the business facts and a fixed answer shape');
  const refusing = { beta: { messages: { create: async () => ({ stop_reason: 'refusal', content: [] }) } } };
  check(await brain.nextTurn(CLIENT, [{ direction: 'in', body: 'hi' }], refusing).then(() => false, () => true), 'a refusal counts as a failure, so the fallback text goes out');

  w = world();
  const handler = makeHandler(() => w.deps, () => 'secret');
  const params = { From: CALLER, To: CLIENT.twilio_number, TranscriptionStatus: 'completed', TranscriptionText: 'Call me about my claim', RecordingUrl: 'https://api.twilio.com/rec/1' };
  const url = 'https://www.griffincreativelab.com/api/textback-voicemail';
  const res = { status(c) { this.code = c; return this; }, send(b) { this.body = b; return this; }, json() { return this; }, setHeader() {} };
  await handler({ method: 'POST', url: '/api/textback-voicemail', query: { action: 'textback-voicemail' }, headers: { 'x-twilio-signature': tb.twilioSignature('secret', url, params) }, async *[Symbol.asyncIterator]() { yield Buffer.from(new URLSearchParams(params).toString()); } }, res);
  check(res.code === 200 && /Voicemail from/.test(w.mail[0].subject) && /about my claim/.test(w.mail[0].text), 'a voicemail is emailed to the business, typed up');

  console.log(failed ? `\n${failed} FAILED` : '\nAll passed');
  process.exit(failed ? 1 : 0);
})();
