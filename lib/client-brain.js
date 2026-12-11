// The "brain", step 1: what happens the moment a client pays.
//
//   Stripe -> /api/stripe-webhook -> handlePayment()
//     1. check the message really came from Stripe          (handlers/stripe-webhook.js)
//     2. work out what they bought                          PRODUCTS, by Stripe payment link
//     3. save the order once, with its job list             client_orders table (sql/client_orders.sql)
//     4. send the welcome email, but only if the template is approved (WELCOME_APPROVED)
//     5. email Gabriel: who paid, what happens next
//
// All outside effects come in through `deps`, so scripts/test-client-brain.js can run the whole thing with fakes.
// AGENT-RULES: an automatic email to a client is allowed only from a template Gabriel approved. Until
// WELCOME_APPROVED is true, the welcome email is not sent to anyone but Gabriel, inside his alert.
const crypto = require('crypto');

const WELCOME_APPROVED = true; // Gabriel read and approved the welcome emails on Dec 9 2026. If the wording changes, get approval again.

const SITE = 'https://www.griffincreativelab.com';
const CALL = 'https://calendly.com/hello-griffincreativelab/15-minute-phone-call';
const REPLY_TO = 'hello@griffincreativelab.com';
const SHEET = `${SITE}/forms/Client-Order-and-Setup-Sheet.pdf`; // the fillable order and setup sheet (forms/build-order-sheet.py)
const ADDRESS = 'Griffin Creative Labs · 203 SE 7th St, Sublimity, OR 97385';

// Keyed by Stripe payment link id (the links behind the Buy Now buttons on the site).
const PRODUCTS = {
  plink_1Ui6jVRPexrMSOIgCbwpk4PA: { key: 'practice_assessment', name: 'Starter Assessment', kind: 'assessment' },
  plink_1Ui6lBRPexrMSOIg2WBpGHvv: { key: 'deep_assessment', name: 'Deep Assessment', kind: 'deep' },
  plink_1Ui6mWRPexrMSOIgRHG2ex6R: { key: 'website_audit', name: 'Website Audit', kind: 'website' },
  plink_1Ui6q9RPexrMSOIgU3GuK6O2: { key: 'foundation', name: 'Foundation plan', kind: 'monthly' },
  plink_1Ui6s8RPexrMSOIgE5a6Ciuq: { key: 'growth', name: 'Growth plan', kind: 'monthly', hasTextPilot: true },
  plink_1Ui6u7RPexrMSOIgZAhqCn45: { key: 'complete', name: 'Complete plan', kind: 'monthly', hasTextPilot: true },
  plink_1Ui6o2RPexrMSOIgrxjegL3Z: { key: 'rank_build', name: 'Google Rank Build', kind: 'rank' },
};

// The job list the brain writes for each purchase. `who`: agent = a worker we will build (step 2), you = Gabriel.
const job = (key, label, who, waitsFor) => ({ key, label, who, status: 'waiting', ...(waitsFor ? { waits_for: waitsFor } : {}) });
const ASSESSMENT_JOBS = [
  job('website_check', 'Check their website', 'agent'),
  job('profile_check', 'Check their Google profile and reviews', 'agent'),
  job('questionnaire', 'Get their questionnaire answers', 'you'),
  job('draft_report', 'Draft the report', 'agent', 'questionnaire'),
  job('fact_check', 'Check every finding has evidence', 'agent', 'draft_report'),
  job('approve', 'Read and approve the report', 'you', 'fact_check'),
  job('walkthrough', 'Walkthrough call', 'you', 'approve'),
];
const JOBS = {
  assessment: ASSESSMENT_JOBS,
  deep: [...ASSESSMENT_JOBS.slice(0, 3), job('interview', 'Owner interview and their totals', 'you'), job('search_baseline', 'Record where they show up in searches', 'agent'), ...ASSESSMENT_JOBS.slice(3)],
  website: [job('website_check', 'Check their website page by page', 'agent'), job('draft_report', 'Draft the ranked fix list', 'agent', 'website_check'), job('approve', 'Read and approve it', 'you', 'draft_report'), job('walkthrough', 'Short walkthrough call', 'you', 'approve')],
  monthly: [job('access', 'Get the Google profile manager invite, photos and hours', 'you'), job('baseline', 'Record the starting numbers', 'agent', 'access'), job('profile_setup', 'Draft Google profile updates and the first post', 'agent', 'access'), job('review_replies', 'Draft review replies', 'agent', 'access'), job('email_sequence', 'Draft the email sequence', 'agent', 'access'), job('approve', 'Approve the drafts', 'you', 'profile_setup')],
  rank: [job('access', 'Get the Google profile manager invite and their service list', 'you'), job('search_baseline', 'Record where they show up today', 'agent', 'access'), job('rank_plan', 'Draft the first month of ranking work', 'agent', 'search_baseline'), job('approve', 'Approve the plan', 'you', 'rank_plan')],
};
const jobsFor = (product) => JOBS[product.kind].map((j) => ({ ...j }));

// ---- Is this really from Stripe? (Stripe's documented signature scheme: HMAC-SHA256 of "timestamp.body")
function verifySignature(rawBody, header, secret, nowSec = Math.floor(Date.now() / 1000)) {
  if (!secret || !header) return false;
  const parts = String(header).split(',').map((p) => p.split('='));
  const t = Number((parts.find((p) => p[0] === 't') || [])[1]);
  const sigs = parts.filter((p) => p[0] === 'v1').map((p) => p[1]);
  if (!t || !sigs.length || Math.abs(nowSec - t) > 300) return false;
  const expected = Buffer.from(crypto.createHmac('sha256', secret).update(`${t}.${rawBody}`).digest('hex'));
  return sigs.some((s) => { const got = Buffer.from(String(s)); return got.length === expected.length && crypto.timingSafeEqual(got, expected); });
}

function orderFrom(session) {
  const d = session.customer_details || {};
  const c = session.collected_information || {};
  return {
    stripe_session_id: session.id,
    customer_email: String(d.email || session.customer_email || '').trim().toLowerCase() || null,
    customer_name: c.individual_name || d.individual_name || d.name || null,
    business_name: c.business_name || d.business_name || null,
    phone: d.phone || null,
    amount_total: session.amount_total ?? null,
    livemode: session.livemode === true,
  };
}

const WORDS = { dental_independent: { them: 'patients', place: 'practice' }, insurance_independent: { them: 'clients', place: 'agency' } };
const words = (niche) => WORDS[niche] || { them: 'customers', place: 'business' };

// ---- Welcome emails (one per kind of purchase)
function welcomeEmail(order, product) {
  const w = words(order.niche);
  const first = String(order.customer_name || '').trim().split(/\s+/)[0];
  const hi = first && !/^dr\.?$/i.test(first) ? `Hi ${first},` : 'Hello,';
  const never = `Please never send me ${w.them === 'customers' ? 'customer' : w.them.replace(/s$/, '')} records, passwords or card numbers. I don't need them.`;
  const questions = [
    `What do you do, where, and how many people work at your ${w.place}?`,
    `Where do most new ${w.them} come from today? A rough split is fine.`,
    'About how many calls and inquiries come in a month, and who answers them?',
    `What happens when someone reaches out and doesn't book? Who follows up, and when?`,
    `About how much is a new ${w.them.replace(/s$/, '')} worth to you in the first year?`,
    'What are your busiest and slowest months?',
    `How do you ask past ${w.them} to come back or leave a review?`,
    'What software do you use for scheduling, phones and email?',
    `What frustrates you most about the ${w.place} right now?`,
    'If this found one thing worth fixing, what would you want it to be?',
  ];
  // Gabriel's opening line (Dec 9): used by every welcome email.
  // Dec 11: fastest path is a phone call where Gabriel fills the sheet in with them. No booking link on purpose (assessment walkthroughs only open with the report), so they reply with a time.
  const sheetLine = 'The quickest way: reply with a time that works and I will call you and fill this in together. It takes about 15 minutes. Or use the "Open your setup sheet" button below, fill it in, and send it back.';
  const sheetLineBook = 'The quickest way: book a call with the first button below and we will fill in your setup sheet together. Or use the "Open your setup sheet" button, fill it in, and send it back.';
  const welcomeLine = `Super happy to have you on board with the ${product.name}! Looking forward to helping and working with you.`;
  const q = questions.map((x, i) => `${i + 1}. ${x}`).join('\n');
  const monthlyAsks = [
    `Add ${REPLY_TO} as a Manager on your Google Business Profile (Business Profile settings, then People and access). Never send a password.`,
    'About 10 real photos of your office and team.',
    'Your correct opening hours, including lunch and holidays.',
    order.niche === 'insurance_independent' ? 'The lines of insurance you write, so nothing I post is wrong.' : 'The services and insurance plans you accept, so nothing I post is wrong.',
    `Whether your software can send an email to a group of past ${w.them}.`,
  ].map((x, i) => `${i + 1}. ${x}`).join('\n');

  let subject, body, button, sheet = false;
  if (product.kind === 'assessment' || product.kind === 'deep') {
    const deep = product.kind === 'deep';
    subject = `Your ${product.name}: ten quick questions to get started`;
    body = `${hi}\n\n${welcomeLine}\n\n${deep ? 'To start,' : "If you already sent me your answers, you're all set. If not,"} reply to this email with short answers to these. About 15 minutes, and rough guesses are fine.\n\n${q}\n\n${sheetLine}\n\n${deep ? 'Then pick a time for our interview with the "Book your interview" button below. Bring monthly totals if you have them (calls, new inquiries, bookings). Totals only.\n\n' : ''}Your written report arrives about ${deep ? '7' : '3'} business days after ${deep ? 'the interview and your answers, and then we walk through it together' : "I get your answers. I'll send it with a link to pick a time, and we'll walk through it together"}.\n\n${never}`;
    // Only the Deep Assessment books before the report (it needs the interview). Everyone else gets the
    // walkthrough link inside the finished report.
    button = deep ? { label: 'Book your interview', url: CALL } : null;
    sheet = true;
  } else if (product.kind === 'website') {
    subject = 'Your Website Audit: one quick question';
    body = `${hi}\n\n${welcomeLine}\n\nReply with your website address, and one thing about it that bothers you or that people have mentioned. That is all I need to start. If it is easier, reply with a time and I will call you and fill in your setup sheet together (about 15 minutes), or use the "Open your setup sheet" button below.\n\nYou'll get a ranked list of what to fix, with a link to book a short call to go through it.\n\n${never}`;
    button = null;
    sheet = true;
  } else if (product.kind === 'rank') {
    subject = 'Your Google Rank Build: two things to get started';
    body = `${hi}\n\n${welcomeLine}\n\nTo get started, I just need two things:\n\n1. Add ${REPLY_TO} as a Manager on your Google Business Profile (Business Profile settings, then People and access). Never send a password.\n2. Reply with your main services and the towns you want to be found in.\n\nI'll record where you show up today, so you can see what changes. Nobody can promise a ranking, and I won't.\n\n${sheetLineBook}\n\n${never}`;
    button = { label: 'Book a 15-minute call', url: CALL };
    sheet = true;
  } else {
    subject = `Welcome to your ${product.name}: five things to get started`;
    body = `${hi}\n\n${welcomeLine}\n\nTo get your first month moving, I just need five things. Send what you can, when you can.\n\n${monthlyAsks}\n\n${sheetLineBook}\n\nNothing goes out in your name until you've seen it. Your plan is month to month, and you can cancel any time.\n\n${never}`;
    button = { label: 'Book your kickoff call', url: CALL };
    sheet = true;
  }
  const sign = 'Gabriel\nGriffin Creative Labs';
  const buttons = [button, sheet ? { label: 'Open your setup sheet', url: SHEET } : null].filter(Boolean);
  const text = `${body}\n\n${buttons.map((b) => `${b.label}: ${b.url}\n\n`).join('')}${sign}\n\n—\n${ADDRESS}`;
  return { subject, text, html: toHtml(body, buttons, sign) };
}

const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function toHtml(body, buttons, sign) {
  const para = (t) => `<p style="margin:0 0 14px">${esc(t).replace(/\n/g, '<br>')}</p>`;
  const btn = buttons.map((button) => `<p style="margin:22px 0"><a href="${button.url}" style="background:#ff4d00;color:#ffffff;text-decoration:none;font-weight:bold;padding:13px 24px;border-radius:4px;display:inline-block;font-size:15px">${esc(button.label)}</a></p>`).join('');
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#222222;max-width:560px">${body.split(/\n{2,}/).map(para).join('')}${btn}${para(sign)}<p style="margin:18px 0 0;color:#777777;font-size:12px">${esc(ADDRESS)}</p></div>`;
}

function ownerAlert(order, product, jobs, welcome, welcomeStatus) {
  const dollars = order.amount_total == null ? 'unknown amount' : `$${(order.amount_total / 100).toLocaleString('en-US')}`;
  const who = order.business_name || order.customer_name || order.customer_email || 'someone';
  const status = {
    sent: 'The welcome email was SENT to them.',
    held: 'The welcome email was NOT sent, because you have not approved the template yet. It is copied below: send it yourself today.',
    test: 'This was a TEST payment, so nothing was sent to the customer.',
    failed: 'The welcome email FAILED to send. Send it yourself today. It is copied below.',
    no_email: 'Stripe gave no email address, so no welcome email went out. Call them.',
  }[welcomeStatus];
  const text = `${order.livemode ? '' : '[TEST] '}${who} paid ${dollars} for the ${product.name}.\n\nName: ${order.customer_name || '-'}\nBusiness: ${order.business_name || '-'}\nEmail: ${order.customer_email || '-'}\nPhone: ${order.phone || '-'}\n\n${status}\n${product.hasTextPilot ? '\nNOTE: this plan lists the missed-call text pilot, which is not live yet. Tell them before they expect it.\n' : ''}\nWhat happens next:\n${jobs.map((j, i) => `${i + 1}. [${j.who === 'you' ? 'YOU' : 'agent, not built yet'}] ${j.label}`).join('\n')}\n${welcomeStatus === 'sent' ? '' : `\n----- welcome email -----\nSubject: ${welcome.subject}\n\n${welcome.text}\n`}`;
  return { subject: `${order.livemode ? '' : '[TEST] '}New client: ${who}, ${product.name} (${dollars})`, text, html: `<pre style="font-family:Arial,Helvetica,sans-serif;white-space:pre-wrap;font-size:14px">${esc(text)}</pre>` };
}

// deps: { ownerEmail, welcomeApproved, findNiche(email), saveOrder(row) -> {created}, markWelcome(sessionId, status), send({to,subject,text,html}) }
async function handlePayment(event, deps) {
  if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded') return { ignored: `event ${event.type}` };
  const session = event.data.object;
  if (session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required') return { ignored: 'not paid yet' };
  const order = orderFrom(session);
  const product = PRODUCTS[session.payment_link];
  if (!product) {
    await deps.send({ to: deps.ownerEmail, subject: 'A payment came in that the system does not recognize', text: `Stripe session ${session.id} was paid by ${order.customer_email || 'unknown'} but its payment link (${session.payment_link || 'none'}) is not one of the seven current products. Check it in Stripe.`, html: `<p>Stripe session ${esc(session.id)} was paid by ${esc(order.customer_email || 'unknown')}, but its payment link is not one of the current products. Check it in Stripe.</p>` });
    return { unknown_product: true };
  }
  order.niche = order.customer_email ? await deps.findNiche(order.customer_email) : null;
  const jobs = jobsFor(product);
  const row = { ...order, stripe_event_id: event.id, product_key: product.key, product_name: product.name, jobs, status: 'new' };
  const { created } = await deps.saveOrder(row);
  if (!created) return { duplicate: true }; // Stripe retries; one order, one welcome

  const welcome = welcomeEmail(order, product);
  let welcomeStatus;
  if (!order.customer_email) welcomeStatus = 'no_email';
  else if (!order.livemode) welcomeStatus = 'test';
  else if (!deps.welcomeApproved) welcomeStatus = 'held';
  else {
    try { await deps.send({ to: order.customer_email, ...welcome }); welcomeStatus = 'sent'; }
    catch { welcomeStatus = 'failed'; }
  }
  await deps.markWelcome(order.stripe_session_id, welcomeStatus);
  await deps.send({ to: deps.ownerEmail, ...ownerAlert(order, product, jobs, welcome, welcomeStatus) });
  return { created: true, product: product.key, welcome: welcomeStatus, order: row }; // `order` is for the workers; never sent back to Stripe
}

module.exports = { PRODUCTS, WELCOME_APPROVED, SITE, jobsFor, verifySignature, orderFrom, welcomeEmail, ownerAlert, handlePayment };
