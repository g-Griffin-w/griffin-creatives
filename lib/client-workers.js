// The workers that start the moment a client pays for an assessment (or a Website Audit).
//
//   runWorkers(order)  ->  all at once:  website check  |  find what we already know  |  Google profile to-do list
//                      ->  then:         draft the report  ->  fact check  ->  email Gabriel the draft
//
// The client receives NOTHING from this. The draft goes only to Gabriel, who reads it, adds the Google profile
// part and their questionnaire answers, and decides what to send (AGENT-RULES: drafts, never auto-sent).
// Outside effects come in through `deps`, so scripts/test-client-workers.js can run it all with fakes.
const { checkSite } = require('./site-check');

const FREE_MAIL = /^(gmail|yahoo|outlook|hotmail|aol|icloud|comcast|msn|live|me|proton|protonmail|att|verizon|sbcglobal)\./i;
const ASSESSMENT_PRODUCTS = new Set(['practice_assessment', 'deep_assessment', 'website_audit']);

// Their website: what we already hold from outreach first, else the domain of their email address.
function websiteFor(order, known) {
  if (known && known.company_website) return { url: known.company_website, from: 'our outreach list' };
  const domain = String(order.customer_email || '').split('@')[1] || '';
  if (domain && !FREE_MAIL.test(domain)) return { url: 'https://' + domain, from: 'their email address' };
  return null;
}

// The Google profile cannot be read reliably by a program without a paid Google API, so it is Gabriel's 5 minutes.
const PROFILE_TODO = [
  'Are the opening hours right (including lunch and holidays)?',
  'How many photos are there, and are any out of date?',
  'Are services listed?',
  'Star rating, number of reviews, and how many of the last 20 have a reply?',
  'When was the last post?',
];

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const band = (s) => (s < 40 ? ['Needs attention', '#b23a2e'] : s < 70 ? ['Getting there', '#a8730a'] : ['In good shape', '#1f7a4d']);

const roughTime = (h) => (h <= 1 ? 'About an hour or less' : `About ${Math.ceil(h)} hours`);

// Email-safe HTML (inline styles only), written for a reader who has never seen a report like this.
function buildReport(order, site, name) {
  const date = new Date(site.checkedAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/Los_Angeles' });
  const [label, color] = band(site.score);
  const fails = site.checks.filter((k) => k.result === 'fail').sort((a, b) => b.weight - a.weight);
  const passes = site.checks.filter((k) => k.result === 'pass');
  const hours = fails.reduce((s, k) => s + k.hours, 0);
  const h2 = (t) => `<h2 style="font-size:19px;margin:26px 0 8px">${t}</h2>`;
  const row = (k, ok) => `<tr><td style="padding:10px 10px 10px 0;vertical-align:top;width:26px;font-weight:bold;color:${ok ? '#1f7a4d' : '#b23a2e'}">${ok ? '✓' : '✗'}</td><td style="padding:10px 0;border-bottom:1px solid #e5e2da"><b>${esc(k.label)}</b><br><span style="color:#58635d;font-size:13px">${esc(k.evidence)}</span></td></tr>`;
  return `<div style="font-family:Arial,Helvetica,sans-serif;color:#1d2622;max-width:640px;line-height:1.55;font-size:15px">
<p style="color:#1f5c4a;font-weight:bold;letter-spacing:1px;margin:0">${esc(order.product_name || 'Assessment').toUpperCase()}</p>
<h1 style="font-size:26px;margin:4px 0">${esc(name)}</h1>
<p style="color:#58635d;margin:0 0 16px">Website review by Griffin Creative Labs · ${date} · ${esc(site.website)}</p>
<table role="presentation" style="border-collapse:collapse"><tr><td style="width:108px"><div style="border:8px solid ${color};border-radius:54px;width:92px;height:92px;line-height:92px;text-align:center;font-size:34px;font-weight:bold">${site.score}</div></td><td style="padding-left:16px"><b style="color:${color};font-size:18px">${label}</b><br>Your website scores ${site.score} out of 100 on the basics people look for.</td></tr></table>
${fails.length ? `${h2('What to fix, in order')}<ol style="padding-left:20px">${fails.map((k) => `<li style="margin-bottom:6px">${esc(k.fix)}</li>`).join('')}</ol><p style="color:#58635d;font-size:13px">${roughTime(hours)} of work in total, as our estimate.</p>` : `${h2('The basics are all there')}<p>None of these checks turned up a problem.</p>`}
${h2('What we checked')}<table role="presentation" style="border-collapse:collapse;width:100%">${fails.map((k) => row(k, false)).join('')}${passes.map((k) => row(k, true)).join('')}</table>
${h2('What this does not cover yet')}<p>This part looks only at your website (${site.pagesRead.length} pages). It says nothing yet about your Google profile, your reviews, your phone calls or your follow-up.</p>
<p style="color:#58635d;font-size:12px">An automated program read your public pages on ${date}; something shown only in an image, a document or behind a login may be missed. This is an assessment, not an audit, and not legal advice. We do not promise any ranking, number of ${order.niche === 'insurance_independent' ? 'clients' : 'patients'} or amount of revenue.</p></div>`;
}

// Worker: nothing goes to Gabriel as a report unless every claim in it has something behind it.
function factCheck(site, html) {
  const problems = [];
  for (const k of site.checks.filter((x) => x.result === 'fail')) {
    if (!k.evidence || !k.url) problems.push(`"${k.label}" has no evidence`);
    if (!html.includes(esc(k.evidence))) problems.push(`"${k.label}" evidence is missing from the report`);
  }
  const possible = site.checks.filter((k) => k.result !== 'skipped').reduce((s, k) => s + k.weight, 0);
  const earned = site.checks.filter((k) => k.result === 'pass').reduce((s, k) => s + k.weight, 0);
  if (Math.round((earned / possible) * 100) !== site.score) problems.push('the score does not match the checks');
  if (/\bguarantee|\bwe promise (you|that)|\bwill (get|bring) you\b/i.test(html.replace(/We do not promise[^<]*/g, ''))) problems.push('the report contains a promise');
  return problems;
}

const setJob = (jobs, key, status, note) => jobs.map((j) => (j.key === key ? { ...j, status, ...(note ? { note } : {}) } : j));

// deps: { ownerEmail, findClient(email) -> {company_website, company_city, company_name}|null,
//         saveWork(sessionId, {jobs, results}), send({to,subject,text,html}), allowLocal? }
async function runWorkers(order, deps) {
  if (!ASSESSMENT_PRODUCTS.has(order.product_key)) return { skipped: 'no workers for this product yet' };
  let jobs = order.jobs || [];
  const started = Date.now();

  // ---- these run at the same time
  const knownP = order.customer_email ? deps.findClient(order.customer_email).catch(() => null) : Promise.resolve(null);
  const siteP = knownP.then(async (known) => {
    const w = websiteFor(order, known);
    if (!w) return { known, site: null, why: 'we do not know their website yet (they used a personal email address)' };
    const site = await checkSite(w.url, { niche: order.niche || 'dental_independent', city: (known && known.company_city) || '', allowLocal: deps.allowLocal });
    return { known, site: { ...site, foundFrom: w.from }, why: site.ok ? null : site.reason };
  });
  const [{ known, site, why }] = await Promise.all([siteP]);
  const name = order.business_name || (known && known.company_name) || order.customer_name || 'your business';

  let report = null, problems = [];
  if (site && site.ok) {
    jobs = setJob(jobs, 'website_check', 'done', `${site.score}/100, ${site.pagesRead.length} pages`);
    report = buildReport(order, site, name);
    problems = factCheck(site, report);
    jobs = setJob(jobs, 'draft_report', 'drafted', 'website part only; add Google profile and their answers');
    jobs = setJob(jobs, 'fact_check', problems.length ? 'failed' : 'done', problems.join('; ') || undefined);
  } else {
    jobs = setJob(jobs, 'website_check', 'needs_you', why);
  }
  jobs = setJob(jobs, 'profile_check', 'needs_you', 'about 5 minutes; list is in the email');

  const results = { website: site, report_html: report, fact_check: problems, ran_at: new Date().toISOString(), seconds: Math.round((Date.now() - started) / 1000) };
  await deps.saveWork(order.stripe_session_id, { jobs, results });

  // ---- tell Gabriel, with the draft
  const looks = site && site.ok ? site.checks.filter((k) => k.look) : [];
  const todo = [
    ...(site && site.ok ? [] : [`Send me their website address: the website check could not run, because ${why}.`]),
    ...(looks.length ? [`Open their website and confirm these ${looks.length}, since a program can miss them: ${looks.map((k) => k.label).join('; ')}.`] : []),
    `Look at their Google profile (5 minutes), because the agent usually cannot see it: ${PROFILE_TODO.join(' ')}`,
    'When the full report shows up in your Gmail drafts, add what you saw, read it, then send it.',
  ];
  const head = `${problems.length ? 'THE FACT CHECK FOUND PROBLEMS: ' + problems.join('; ') + '\n\n' : ''}New assessment: ${name}. ${site && site.ok ? `Website score ${site.score}/100.` : 'No website score yet.'}\n\nThe assessment agent takes it from here. It waits up to 3 days for their questionnaire answers, then writes the full report and leaves it in your Gmail drafts.\n\nYour to-do:\n${todo.map((t, i) => `${i + 1}. ${t}`).join('\n')}\n\nThe client has NOT been sent this. Below is the website part only.`;
  await deps.send({
    to: deps.ownerEmail,
    subject: `${problems.length ? 'CHECK THIS: ' : ''}Website check ${site && site.ok ? `done: ${name} (${site.score}/100)` : `waiting: ${name} (needs their website)`}`,
    text: head,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;background:#faf0d6;border-radius:8px;padding:14px 16px;max-width:640px;white-space:pre-wrap;font-size:14px;line-height:1.5">${esc(head)}</div>${report ? `<hr style="margin:22px 0;border:0;border-top:2px dashed #ccc;max-width:640px">${report}` : ''}`,
  });
  return { ran: true, score: site && site.ok ? site.score : null, problems };
}

module.exports = { runWorkers, buildReport, factCheck, websiteFor, PROFILE_TODO };
