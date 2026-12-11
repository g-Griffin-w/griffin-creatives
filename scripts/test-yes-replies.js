// node scripts/test-yes-replies.js   (fakes only: nothing is sent or saved)
const y = require('../lib/yes-replies');

let failed = 0;
const check = (name, ok, extra) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`); if (!ok) { failed++; if (extra !== undefined) console.log('      ', JSON.stringify(extra)); } };
const US = 'hello@griffincreativelab.com';
// The email Gabriel really sends after a call (wording from Dec 10).
const OFFER = `Hi ,\n\nGreat talking with you! Here's the example you asked for. It's the\nscorecard for a insurance office:\n\nIt's $397, one time. You answer 10 quick questions, it's ready in about 3\nbusiness days, and we go through it together on a 30-minute call.\n\nIf you'd like one, just reply "yes" and I'll send you the next step.\n\nThanks,\nGabriel`;
const quoted = (t) => `${t}\n\nOn Thu, Dec 10, 2026 at 4:00 PM Griffincreative <${US}> wrote:\n> ${OFFER.split('\n').join('\n> ')}`;
const msg = (id, from, body, { sent = false, at = Date.now(), headers = [] } = {}) => ({
  id, internalDate: String(at), labelIds: sent ? ['SENT'] : ['INBOX'],
  payload: { mimeType: 'text/plain', body: { data: Buffer.from(body).toString('base64') }, headers: [{ name: 'From', value: from }, { name: 'Subject', value: 'insurance agency templete' }, { name: 'Message-ID', value: `<${id}@x>` }, ...headers] },
});
const thread = (reply, { offer = OFFER, from = 'Scott Hanson <scott@agency.example>', extra = [], replyOpts = {} } = {}) => ({
  id: 't1', messages: [msg('a', `Griffincreative <${US}>`, offer, { sent: true, at: Date.now() - 3600e3 }), msg('b', from, quoted(reply), replyOpts), ...extra],
});

for (const t of ['yes', 'Yes!', 'Yes please', 'YES', 'Yeah, let\'s do it.', 'Sure, send it over', 'Yes I would like one', 'Yes, I’d like one. Thanks, Scott', 'Hi Gabriel,\n\nYes please send me the next step.\n\nScott Hanson\n503-555-0100', 'Sounds good', 'I\'m in', 'yes the deep one']) check(`counts as yes: ${JSON.stringify(t)}`, y.isPlainYes(quoted(t)));
for (const t of ['No thanks', 'Not right now', 'Yes but not until January', 'Yes. How much is it?', 'How do I pay?', 'ok', 'Thanks', 'stop', 'Can you call me?', 'Yes, we already have someone doing this', 'I\'m not interested', 'Maybe later', 'Great talking with you too']) check(`left for Gabriel: ${JSON.stringify(t)}`, !y.isPlainYes(quoted(t)));

const read = (t) => y.readThread(t, { ourEmail: US });
check('a yes to the call email gets the Starter Assessment', read(thread('Yes'))?.product.key === 'practice_assessment', read(thread('Yes')));
check('naming another product picks that one', read(thread('yes the deep one'))?.product.key === 'deep_assessment');
check('an offer for another price picks that product', read(thread('yes', { offer: 'It\'s $297, one time. Just reply "yes".' }))?.product.key === 'website_audit');
check('$1,497 is not mistaken for $497', y.offeredIn('It is $1,497. Reply yes').map((p) => p.key).join() === 'deep_assessment');
check('two prices in the email and none named: left for Gabriel', read(thread('yes', { offer: '$397 or $1,497. Reply "yes".' })) === null);
check('a thread without our offer is ignored', read(thread('yes', { offer: 'Free 10-minute check. Want it?' })) === null);
check('already answered: ignored', read(thread('yes', { extra: [msg('c', `Griffincreative <${US}>`, 'here you go', { sent: true, at: Date.now() + 1000 })] })) === null);
check('an old reply is ignored', read(thread('yes', { replyOpts: { at: Date.now() - 72 * 3600e3 } })) === null);
check('an out-of-office is ignored', read(thread('yes', { replyOpts: { headers: [{ name: 'Auto-Submitted', value: 'auto-replied' }] } })) === null);

for (const p of y.PRODUCTS.filter((x) => x.url)) {
  const m = y.yesEmail(p, { first: 'Scott', niche: 'insurance_independent' });
  check(`${p.name}: email has its own link, a button, no blanks, no booking link`, m.text.includes(p.url) && m.html.includes(`href="${p.url}"`) && !/undefined|null|\[|PASTE/.test(m.text) && !/calendly/.test(m.text + m.html));
}
check('everything sends by itself except Growth, Complete and texting', y.PRODUCTS.filter((p) => !p.approved).map((p) => p.key).join() === 'growth,complete,textback');
const TEXTING = 'The missed-call text assistant is $799 to start, then $299 a month. Just reply "yes".';
check('a texting offer is only ever read as texting', y.offeredIn(TEXTING).map((p) => p.key).join() === 'textback', y.offeredIn(TEXTING).map((p) => p.key));
check('the $297 Website Audit is not mistaken for texting', y.offeredIn('It is $297. Reply yes').map((p) => p.key).join() === 'website_audit');
check('a Foundation offer still works', y.offeredIn('The Foundation plan is $497 a month. Reply yes').map((p) => p.key).join() === 'foundation');
check('"yes the texting one" picks texting', read(thread('yes the texting one', { offer: TEXTING }))?.product.key === 'textback');
check('a business name is not used as a first name', y.firstName(null, 'Protectors Insurance <info@x.com>') === 'there' && y.firstName(null, 'Scott Hanson <s@x.com>') === 'Scott');

function world(t, { paid = false, failSend = false } = {}) {
  const rows = new Map(); const mail = [];
  return {
    rows, mail,
    deps: {
      ourEmail: US, fromName: 'Griffin', ownerEmail: US,
      listThreadIds: async () => ['t1'], handled: async () => new Set(rows.keys()), getThread: async () => t, hasPaid: async () => paid, findLead: async () => null,
      claim: async (r) => (rows.has(r.thread_id) ? false : (rows.set(r.thread_id, r), true)),
      finish: async (id, status) => { rows.get(id).status = status; }, release: async (id) => rows.delete(id),
      send: async (raw, threadId) => { if (failSend && threadId) throw new Error('down'); mail.push({ raw: Buffer.from(raw, 'base64url').toString(), threadId }); },
    },
  };
}

(async () => {
  let w = world(thread('Yes'));
  let r = await y.run(w.deps);
  check('sends once, in the same thread, and tells Gabriel', r.sent === 1 && w.mail.length === 2 && w.mail[0].threadId === 't1' && /To: scott@agency\.example/.test(w.mail[0].raw) && /To: hello@/.test(w.mail[1].raw), r);
  r = await y.run(w.deps);
  check('the next run does not send again', r.sent === 0 && w.mail.length === 2, r);
  w = world(thread('Yes'), { paid: true });
  check('someone who already paid gets nothing', (await y.run(w.deps)).sent === 0 && w.mail.length === 0);
  w = world(thread('yes', { offer: 'It is $997 a month. Just reply "yes".' }));
  r = await y.run(w.deps);
  check('an unapproved product goes to Gabriel only', r.waiting_for_gabriel === 1 && w.mail.length === 1 && /To: hello@/.test(w.mail[0].raw), r);
  w = world(thread('yes', { offer: TEXTING }));
  r = await y.run(w.deps);
  check('a yes to texting sends the customer nothing and says there is no link yet', r.waiting_for_gabriel === 1 && w.mail.length === 1 && /To: hello@/.test(w.mail[0].raw), r);
  w = world(thread('Yes'), { failSend: true });
  r = await y.run(w.deps);
  check('a failed send is tried again later', r.failed === 1 && w.rows.size === 0, r);
  w = world(thread('Yes'));
  r = await y.run(w.deps, { dryRun: true });
  check('a practice run sends and saves nothing', r.sent === 1 && w.mail.length === 0 && w.rows.size === 0, r);
  console.log(failed ? `\n${failed} test(s) FAILED` : '\nAll tests passed. Nothing was sent or saved.');
  process.exit(failed ? 1 : 0);
})();
