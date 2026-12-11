// Someone replies "yes" to an after-call email -> they get the payment link for that product, plus what we
// need from them to start. Runs every few minutes (handlers/yes-replies.js).
//
// It only acts when ALL of these are true:
//   - earlier in the same thread WE sent an offer: a price we sell plus 'reply "yes"'
//   - their message is the latest one, is under 48 hours old, and is a short, plain yes
//   - they have not paid already, and this thread has never been answered by this code
// Anything else ("yes but...", a question, a no) is left for Gabriel and the reply watcher.
// AGENT-RULES: automatic email is allowed only from wording Gabriel approved (`approved` below). A product
// that is not approved yet is not sent to anyone but Gabriel.
const { ownText, plainBodyOf, isAutomated, buildRawReply } = require('./guide-autoreply');

const REPLY_TO = 'hello@griffincreativelab.com';
const ADDRESS = 'Griffin Creative Labs · 203 SE 7th St, Sublimity, OR 97385';
const PAY = 'https://buy.stripe.com/';

// price = how it appears in our offer email. named = how someone would ask for it in their reply.
// Gabriel approved automatic sending on Dec 10 2026 for all but Growth and Complete, which include
// missed-call texting (a pilot, not live yet); they still need his OK. Texting on its own has no payment
// link yet. If the wording changes, get approval again.
const PRODUCTS = [
  { key: 'practice_assessment', name: 'Starter Assessment', kind: 'assessment', terms: '$397, one time', pay: 'Pay $397', url: `${PAY}4gMbJ38gD3Y14ocbnRbII0c`, price: /\$397\b/, named: /\bstarter\b/, approved: true },
  { key: 'deep_assessment', name: 'Deep Assessment', kind: 'deep', terms: '$1,497, one time', pay: 'Pay $1,497', url: `${PAY}cNidRb2WjdyBcUI3VpbII0d`, price: /\$1,?497\b/, named: /\bdeep\b/, approved: true },
  { key: 'website_audit', name: 'Website Audit', kind: 'website', terms: '$297, one time', pay: 'Pay $297', url: `${PAY}9B600laoL1PTaMAbnRbII0e`, price: /\$297\b/, named: /\bwebsite (audit|one)\b/, approved: true },
  { key: 'foundation', name: 'Foundation plan', kind: 'monthly', terms: '$497 a month plus a $500 one-time setup, month to month', pay: 'Start Foundation', url: `${PAY}9B66oJ9kH3Y15sgdvZbII0g`, price: /\$497\b/, named: /\bfoundation\b/, approved: true },
  { key: 'growth', name: 'Growth plan', kind: 'monthly', terms: '$997 a month plus a $500 one-time setup, month to month', pay: 'Start Growth', url: `${PAY}3cIbJ39kH8eh8EsgIbbII0h`, price: /\$997\b/, named: /\bgrowth\b/, approved: false },
  { key: 'complete', name: 'Complete plan', kind: 'monthly', terms: '$1,397 a month plus a $750 one-time setup, month to month', pay: 'Start Complete', url: `${PAY}14A7sNdAXcux8EsbnRbII0i`, price: /\$1,?397\b/, named: /\bcomplete (plan|package|one)\b/, approved: false },
  { key: 'rank_build', name: 'Google Rank Build', kind: 'rank', terms: '$447 a month, month to month', pay: 'Start Google Rank Build', url: `${PAY}9B6cN7eF13Y12g4gIbbII0f`, price: /\$447\b/, named: /\brank\b/, approved: true },
  { key: 'textback', name: 'Missed-Call Text-Back', kind: 'textback', terms: '$950 to start, then $497 a month, month to month', pay: 'Start Missed-Call Text-Back', url: null, price: /\$950\b/, named: /\b(texting|text[- ]?back|missed[- ]call)\b/, approved: false },
];

const flat = (t) => String(t || '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ');

// Is this one of our offer emails? Returns the products it quotes a price for.
function offeredIn(body) {
  const t = flat(body);
  if (!/reply (with )?(back )?["']?yes\b/i.test(t)) return [];
  const found = PRODUCTS.filter((p) => p.price.test(t));
  // Texting on its own is also $497 a month, like Foundation. Never mistake a texting offer for Foundation.
  const aboutTexting = /\$950\b|\btext[- ]?back\b|\bmissed[- ]call text/i.test(t);
  return aboutTexting && !/\bfoundation\b/i.test(t) ? found.filter((p) => p.key !== 'foundation') : found;
}

const WORD = '(?:yes|yeah|yea|yep|yup|sure|absolutely|definitely)';
const PHRASE = "(?:let'?s (?:do (?:it|this|that)|go)|i'?m in|we'?re in|count (?:me|us) in|sign (?:me|us) up|sounds good|(?:i|we) would (?:like|love) (?:one|it|that|this)|(?:i'?d|we'?d) (?:like|love) (?:one|it|that|this)|(?:i|we) (?:like|love|want) (?:one|it|that|this)|send (?:it over|it|me the next step|the next step|me the link|the link|me one|one)|go ahead|(?:i'?m |we'?re )?interested)";
const FILLER = "(?:the (?:texting|text back|missed call (?:texting|text back))(?: one)?|ok|okay|please|great|awesome|perfect|thanks|thank you|thx|for me|for us|do|the (?:starter|deep|website|foundation|growth|complete|rank)(?: (?:assessment|audit|plan|build|one))?)";
const ONLY_YES = new RegExp(`^(?:(?:${WORD}|${PHRASE}|${FILLER}) ?)+$`);
const HAS_YES = new RegExp(`\\b(?:${WORD}|${PHRASE})\\b`);

// True only for a short, plain yes.
function isPlainYes(plain) {
  const own = flat(ownText(plain).replace(/\n/g, ' \u0001 ')).split('\u0001').map((l) => l.trim()).filter(Boolean);
  if (own.length > 1 && /^(hi|hey|hello|good (morning|afternoon|evening))\b[a-z\s,.!']{0,30}$/i.test(own[0])) own.shift();
  const whole = own.join(' ');
  if (!whole || whole.includes('?')) return false;
  if (/\b(but|not|no|don't|stop|unsubscribe|later|maybe|first|before|after|question)\b/i.test(whole)) return false;
  const first = own[0].toLowerCase()
    .replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/\b(thanks|thank you|thx)( [a-z']+){1,2}$/, 'thanks'); // "yes thanks Scott"
  return first.split(' ').length <= 12 && ONLY_YES.test(first) && HAS_YES.test(first);
}

// What they named in their reply wins; otherwise the one product our email quoted. Null = let Gabriel decide.
function pickProduct(replyText, offered) {
  const t = flat(ownText(replyText)).toLowerCase();
  const named = PRODUCTS.filter((p) => p.named.test(t));
  if (named.length === 1) return named[0];
  if (named.length > 1) return null;
  return offered.length === 1 ? offered[0] : null;
}

const WORDS = { dental_independent: { them: 'patients', one: 'patient', place: 'practice' }, insurance_independent: { them: 'clients', one: 'client', place: 'agency' } };
const words = (niche) => WORDS[niche] || { them: 'customers', one: 'customer', place: 'business' };

const NOT_A_NAME = /^(the|info|office|team|admin|front|contact|service|services|insurance|dental|dentistry|agency|family|dr|mr|mrs|ms)\.?$/i;
function firstName(leadFirst, fromHeader) {
  const clean = (n) => (/^[A-Za-z][A-Za-z'-]{1,20}$/.test(n || '') && !NOT_A_NAME.test(n) ? n[0].toUpperCase() + n.slice(1) : '');
  const display = String(fromHeader || '').split('<')[0].replace(/"/g, '').trim().split(/\s+/);
  const person = display.length >= 2 && display.length <= 3 && !display.some((w) => /insurance|dental|dentistry|agency|office|smiles|llc|inc|&/i.test(w));
  return clean(String(leadFirst || '').trim().split(/\s+/)[0]) || (person ? clean(display[0]) : '') || 'there';
}

const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function yesEmail(product, { first = 'there', niche } = {}) {
  const w = words(niche);
  const numbered = (list) => list.map((x, i) => `${i + 1}. ${x}`).join('\n');
  const questions = numbered([
    `What do you do, where, and how many people work at your ${w.place}?`,
    `Where do most new ${w.them} come from today? A rough split is fine.`,
    'About how many calls and inquiries come in a month, and who answers them?',
    `What happens when someone reaches out and doesn't book? Who follows up, and when?`,
    `About how much is a new ${w.one} worth to you in the first year?`,
    'What are your busiest and slowest months?',
    `How do you ask past ${w.them} to come back or leave a review?`,
    'What software do you use for scheduling, phones and email?',
    `What frustrates you most about the ${w.place} right now?`,
    'If this found one thing worth fixing, what would you want it to be?',
  ]);
  const manager = `Add ${REPLY_TO} as a Manager on your Google Business Profile (Business Profile settings, then People and access). Never send a password.`;
  let step2, after;
  if (product.kind === 'assessment') {
    step2 = `STEP 2: Reply to this email with short answers to these. It takes about 15 minutes, and rough guesses are fine.\n\n${questions}`;
    after = "Your report will be ready about 3 business days after I have both. I'll send it over with a link to pick a time, and we'll go through it together.";
  } else if (product.kind === 'deep') {
    step2 = `STEP 2: Reply to this email with short answers to these. It takes about 15 minutes, and rough guesses are fine.\n\n${questions}`;
    after = "Right after you pay, you'll get a link to book our interview. Your report will be ready about 7 business days after the interview, and we'll go through it together.";
  } else if (product.kind === 'website') {
    step2 = 'STEP 2: Reply to this email with your website address, and one thing about it that bothers you.';
    after = "You'll get a ranked list of what to fix, with a link to book a short call to go through it.";
  } else if (product.kind === 'rank') {
    step2 = `STEP 2: Send me two things:\n\n${numbered([manager, 'Your main services and the towns you want to be found in.'])}`;
    after = "I'll record where you show up today, so you can see what changes. Nobody can promise a ranking, and I won't.";
  } else {
    step2 = `STEP 2: Send me these five things. Send what you can, when you can.\n\n${numbered([
      manager,
      'About 10 real photos of your office and team.',
      'Your correct opening hours, including lunch and holidays.',
      niche === 'insurance_independent' ? 'The lines of insurance you write, so nothing I post is wrong.' : 'The services you offer, so nothing I post is wrong.',
      `Whether your software can send an email to a group of past ${w.them}.`,
    ])}`;
    after = "Nothing goes out in your name until you've seen it. You can cancel any time.";
  }
  const hi = `Hi ${first},`;
  const intro = 'Awesome, happy to have you on board! Just two steps to get started.';
  const step1 = `STEP 1: Pay here (${product.terms})`;
  const never = `Please never send ${w.one} records, passwords or card numbers. I don't need them.`;
  const sign = 'Thanks,\nGabriel\nGriffin Creative Labs\n(503) 779-8493';
  const text = [hi, intro, `${step1}\n${product.url}`, step2, after, never, sign, `—\n${ADDRESS}`].join('\n\n');
  const p = (t) => `<p style="margin:0 0 14px">${esc(t).replace(/\n/g, '<br>')}</p>`;
  const button = `<p style="margin:0 0 20px"><a href="${product.url}" style="background:#ff4d00;color:#ffffff;text-decoration:none;font-weight:bold;padding:13px 24px;border-radius:4px;display:inline-block;font-size:15px">${esc(product.pay)}</a></p>`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#222222;max-width:560px">${p(hi)}${p(intro)}${p(step1)}${button}${step2.split('\n\n').map(p).join('')}${p(after)}${p(never)}${p(sign)}<p style="margin:18px 0 0;color:#777777;font-size:12px">${esc(ADDRESS)}</p></div>`;
  return { text, html };
}

const headerOf = (msg, name) => ((msg.payload?.headers || []).find((h) => h.name.toLowerCase() === name) || {}).value || '';
const addressOf = (from) => { const m = String(from).match(/<([^>]+)>/); return (m ? m[1] : String(from)).trim().toLowerCase(); };
const bodyOf = (msg) => plainBodyOf(msg.payload) || String(msg.snippet || '').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

// Looks at one thread. Returns null (leave it alone) or what to send.
function readThread(thread, { ourEmail, now = Date.now() }) {
  const msgs = (thread.messages || []).filter((m) => !(m.labelIds || []).includes('DRAFT')).sort((a, b) => Number(a.internalDate) - Number(b.internalDate));
  const last = msgs[msgs.length - 1];
  if (!last || msgs.length < 2) return null;
  const from = headerOf(last, 'from');
  const email = addressOf(from);
  if ((last.labelIds || []).includes('SENT') && email === ourEmail) return null; // we already answered
  if (email === ourEmail || isAutomated(email, last.payload?.headers || [])) return null;
  if (now - Number(last.internalDate || 0) > 48 * 3600 * 1000) return null;
  const ours = msgs.slice(0, -1).filter((m) => addressOf(headerOf(m, 'from')) === ourEmail);
  const offer = ours.reverse().find((m) => offeredIn(bodyOf(m)).length);
  if (!offer) return null;
  const reply = bodyOf(last);
  if (!isPlainYes(reply)) return null;
  const product = pickProduct(reply, offeredIn(bodyOf(offer)));
  if (!product) return null;
  const subject = headerOf(last, 'subject');
  return { threadId: thread.id, messageId: last.id, email, from, product, offerText: bodyOf(offer), subject: /^re:/i.test(subject) ? subject : `Re: ${subject}`, inReplyTo: headerOf(last, 'message-id') };
}

// deps: { ourEmail, fromName, ownerEmail, listThreadIds(), handled(ids) -> Set, getThread(id), hasPaid(email),
//         findLead(email) -> {niche, first_name}|null, claim(row) -> bool, finish(threadId, status), release(threadId), send(raw, threadId) }
async function run(deps, { dryRun = false } = {}) {
  const ids = await deps.listThreadIds();
  const done = ids.length ? await deps.handled(ids) : new Set();
  const out = { checked: 0, sent: 0, waiting_for_gabriel: 0, failed: 0, dry_run: dryRun };
  const tell = (subject, text) => deps.send(buildRawReply({ to: deps.ownerEmail, fromEmail: deps.ourEmail, fromName: deps.fromName, subject, text, html: `<pre style="font-family:Arial,Helvetica,sans-serif;white-space:pre-wrap;font-size:14px">${esc(text)}</pre>` }));
  for (const id of ids) {
    if (done.has(id)) continue;
    out.checked++;
    const hit = readThread(await deps.getThread(id), { ourEmail: deps.ourEmail });
    if (!hit || (await deps.hasPaid(hit.email))) continue;
    const lead = await deps.findLead(hit.email);
    const niche = lead?.niche || (/\binsurance\b/i.test(hit.offerText) ? 'insurance_independent' : /\bdental|dentist/i.test(hit.offerText) ? 'dental_independent' : null);
    const first = firstName(lead?.first_name, hit.from);
    const mail = yesEmail(hit.product, { first, niche });
    if (dryRun) { out[hit.product.approved ? 'sent' : 'waiting_for_gabriel']++; continue; }
    // Claim the thread before sending, so two runs can never send twice.
    if (!(await deps.claim({ thread_id: hit.threadId, message_id: hit.messageId, email: hit.email, product_key: hit.product.key, status: 'sending' }))) continue;
    if (!hit.product.approved) {
      const note = hit.product.url
        ? `They said yes. This email has not been approved for automatic sending yet, so it was NOT sent. Forward or paste it to them:\n\n${mail.text}`
        : 'They said yes, but there is no payment link for this one yet, so nothing was sent to them. Create the link in Stripe, then reply to them.';
      await tell(`${hit.email} said YES to the ${hit.product.name}: send this one yourself`, note);
      await deps.finish(hit.threadId, 'waiting_for_gabriel');
      out.waiting_for_gabriel++;
      continue;
    }
    try {
      await deps.send(buildRawReply({ to: hit.email, fromEmail: deps.ourEmail, fromName: deps.fromName, subject: hit.subject, inReplyTo: hit.inReplyTo, ...mail }), hit.threadId);
    } catch (err) {
      await deps.release(hit.threadId); // try again next run
      out.failed++;
      console.error('yes-reply send failed:', err.message);
      continue;
    }
    await deps.finish(hit.threadId, 'sent');
    out.sent++;
    await tell(`${hit.email} said YES: payment link sent`, `${first === 'there' ? hit.email : `${first} (${hit.email})`} said yes to the ${hit.product.name}. They were just sent the payment link (${hit.product.terms}) and what you need from them.\n\nNothing to do until they pay. You'll get another email when they do.`).catch(() => {});
  }
  return out;
}

module.exports = { PRODUCTS, offeredIn, isPlainYes, pickProduct, firstName, yesEmail, readThread, run };
