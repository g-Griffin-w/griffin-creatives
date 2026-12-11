// Cold outreach for the Front Door Check campaign (independent dental practices
// and independent insurance agencies). Used by api/send-outreach.js (email 1)
// and api/send-followups.js (day 4 and day 8). Fixed copy, no AI, no claims about
// the recipient's site. Drafts and rules: audit-os/front-door-check-outreach.md.
//
// A lead belongs to this campaign when outreach_leads.niche is one of the keys
// of NICHES. Leads are queued by scripts/queue-fdc-prospects.js.

const SITE = 'https://www.griffincreativelab.com';
const NICHES = {
  dental_independent: {
    who: 'practice',
    desk: 'front desk',
    kind: 'independent dental practices',
    check: `${SITE}/front-door-check-dentists.html`,
    assess: `${SITE}/dentists.html#assessment`,
    example: `${SITE}/examples/practice-assessment.html`,
    customer: 'patient',
    desc: 'twenty yes or no questions about how new patients find, reach and book with a practice. You get a score out of 100 and a short list of what to fix first. It works from your own phone, and it never asks for patient information.',
  },
  insurance_independent: {
    who: 'agency',
    desk: 'front door',
    kind: 'independent insurance agencies',
    check: `${SITE}/front-door-check-insurance-agencies.html`,
    assess: `${SITE}/insurance-agencies.html#assessment`,
    example: `${SITE}/examples/insurance-assessment.html`,
    customer: 'client',
    desc: 'twenty yes or no questions about how new leads find, reach and get a quote from an agency, and how quotes and renewals are followed up. You get a score out of 100 and a short list of what to fix first. It works from your own phone and never asks for client information.',
  },
};

const isFdcLead = (lead) => Boolean(lead && NICHES[lead.niche]);
const STATE_FULL = { OR: 'Oregon', WA: 'Washington', CA: 'California', HI: 'Hawaii' };

function companyLabel(lead) {
  return String(lead.company_name || '')
    .replace(/[®™©]/g, '')
    .replace(/\s+(LLC|L\.L\.C\.|Inc\.?|PC|P\.C\.|PLLC|DDS|DMD)\.?$/i, '')
    .replace(/[,.;\s]+$/, '')
    .trim();
}
function stateWord(lead) {
  const s = String(lead.company_state || '').trim();
  return STATE_FULL[s.toUpperCase()] || (Object.values(STATE_FULL).includes(s) ? s : 'Oregon');
}
// "Hello," unless we are sure of the owner. A lead is marked by putting
// [owner] in notes and filling last_name (dentists get "Dr.").
function greeting(lead) {
  if ((lead.notes || '').includes('[owner]') && lead.last_name) {
    const last = String(lead.last_name).trim();
    if (/^[A-Za-z'’-]{2,}$/.test(last)) return `Hello ${niche(lead).who === 'practice' ? 'Dr. ' : ''}${last},`;
  }
  return 'Hello,';
}
const niche = (lead) => NICHES[lead.niche];

// Email 1 (day 0), v3 (Dec 11 2026). Cold outreach sells ONE thing: the paid $397 Starter Assessment.
// No free offers (there are none right now), no fix pitches, no claims about their site.
// Two subject lines are split by lead id (even = A, odd = B). The subject is saved on each lead, so reply rates
// can be compared later. With no company name on file, everyone gets A.
function subjectVariant(lead) {
  return Number(lead.id) % 2 === 0 ? 'A' : 'B';
}
function buildFdcEmail(lead) {
  const n = niche(lead);
  const co = companyLabel(lead);
  const subject = !co
    ? `A business assessment for your ${n.who}`
    : subjectVariant(lead) === 'A'
      ? `A business assessment for ${co}`
      : `${co}: where are you losing new ${n.customer}s?`;
  const body =
    `${greeting(lead)}\n\n` +
    `I'm Gabriel with Griffin Creative Labs, a business consulting firm in Oregon. We do a business assessment for ${n.kind} that finds the gaps in how you get and keep ${n.customer}s, the kind that can cost you revenue.\n\n` +
    `The Starter Assessment is $397. You answer ten short questions, about 15 minutes. I review your Google listing, your website, and how easy you are to reach. You get a written scorecard and a ranked 30-day plan of what to fix first, and we go over it together in a 30-minute meeting.\n\n` +
    `${n.assess}\n\n` +
    `Want to see what the report looks like first? Here is an example for a made-up ${n.who}.\n\n` +
    `${n.example}\n\n` +
    `Gabriel\nGriffin Creative Labs \u00b7 Sublimity, Oregon`;
  return { subject, body, ctas: [{ url: n.assess, label: 'See the Starter Assessment' }, { url: n.example, label: 'See an example report' }] };
}

// Follow-ups, in-thread: stage 0 (day 4) and stage 1 (day 8, last note). Both sell the assessment, nothing else.
function buildFdcFollowup(lead, stage) {
  const n = niche(lead);
  if (stage === 0) {
    return {
      body:
        `${greeting(lead)} following up on my note. If it helps to see exactly what you would get, here is an example of the Starter Assessment report, with a score, what to fix first, and what gaps like these could cost.\n\n` +
        `${n.example}\n\n` +
        `Questions? Reply here or call me at 503-779-8493.\n\n` +
        `Gabriel\nGriffin Creative Labs \u00b7 griffincreativelab.com`,
      ctas: [{ url: n.example, label: 'See an example report' }],
    };
  }
  return {
    body:
      `${greeting(lead)} last note from me. The Starter Assessment is a written review of your ${n.who} from the outside, scored the same way every time, with a ranked 30-day plan. It is $397 and you have it three business days after your answers.\n\n` +
      `${n.assess}\n\n` +
      `If the timing is wrong, no problem. Thanks for reading.\n\n` +
      `Gabriel\nGriffin Creative Labs \u00b7 griffincreativelab.com`,
    ctas: [{ url: n.assess, label: 'See the Starter Assessment' }],
  };
}

// Footer for these emails. US commercial-email law (CAN-SPAM) requires a valid
// postal address, so one is always included. Default is the business street
// address (Gabriel chose this on Dec 2 2026, same as the other outreach emails);
// set OUTREACH_MAILING_ADDRESS in Vercel to override it (e.g. a PO Box later).
// OUTREACH_ALLOW_NO_ADDRESS=1 would drop it, which is not recommended.
const DEFAULT_ADDRESS = '203 SE 7th St, Sublimity, OR 97385';
function fdcFooter() {
  const addr = process.env.OUTREACH_ALLOW_NO_ADDRESS === '1'
    ? (process.env.OUTREACH_MAILING_ADDRESS || '').trim()
    : (process.env.OUTREACH_MAILING_ADDRESS || '').trim() || DEFAULT_ADDRESS;
  return `\n\n\u2014\nGriffin Creative Labs${addr ? ' \u00b7 ' + addr : ''}\nReply "stop" and I won't email again.`;
}

// Plain text -> minimal HTML: any paragraph that is exactly one CTA url becomes
// an orange button, and the bare site name becomes a link.
function ctasToHtml(body, ctas) {
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const para = (t) => {
    let h = esc(t).replace(/\n/g, '<br>');
    h = h.replace(/griffincreativelab\.com/g, `<a href="${SITE}" style="color:#222222;">griffincreativelab.com</a>`);
    return `<p style="margin:0 0 14px">${h}</p>`;
  };
  const byUrl = new Map(ctas.map((c) => [c.url, c]));
  const html = body.split(/\n{2,}/).map((p) => {
    const c = byUrl.get(p.trim());
    if (c) {
      return `<p style="margin:22px 0"><a href="${esc(c.url)}" style="background:#ff4d00;color:#ffffff;text-decoration:none;font-weight:bold;padding:13px 24px;border-radius:4px;display:inline-block;font-size:15px">${esc(c.label)}</a></p>`;
    }
    return para(p);
  }).join('');
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#222222;max-width:560px">${html}</div>`;
}

module.exports = { NICHES, isFdcLead, subjectVariant, buildFdcEmail, buildFdcFollowup, fdcFooter, ctasToHtml };
