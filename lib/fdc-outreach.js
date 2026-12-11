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
    gift: `${SITE}/guides/dental-google-profile-and-reviews.html`,
    customer: 'patient',
    reach: 'what happens when they call or ask for an appointment',
    never: 'your patients',
    desc: 'twenty yes or no questions about how new patients find, reach and book with a practice. You get a score out of 100 and a short list of what to fix first. It works from your own phone, and it never asks for patient information.',
  },
  insurance_independent: {
    who: 'agency',
    desk: 'front door',
    kind: 'independent insurance agencies',
    check: `${SITE}/front-door-check-insurance-agencies.html`,
    assess: `${SITE}/insurance-agencies.html#assessment`,
    example: `${SITE}/examples/insurance-assessment.html`,
    gift: `${SITE}/guides/insurance-google-profile-and-reviews.html`,
    customer: 'client',
    reach: 'what happens when they call or fill out a form',
    never: 'your clients or policies',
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

// Email 1 (day 0), v2 (approved by Gabriel Dec 11 2026). Cold outreach sells the assessment only: one question
// about the whole front door, one free scorecard, one example report. No fix pitches, no claims about their site.
// Two subject lines are split by lead id (even = A, odd = B). The subject is saved on each lead, so reply rates
// can be compared later. With no company name on file, everyone gets A.
function subjectVariant(lead) {
  return Number(lead.id) % 2 === 0 ? 'A' : 'B';
}
function buildFdcEmail(lead) {
  const n = niche(lead);
  const co = companyLabel(lead);
  const subject = !co
    ? `What does a new ${n.customer} see when they search for you?`
    : subjectVariant(lead) === 'A'
      ? `What does a new ${n.customer} see when they search ${co}?`
      : `${co}: a quick question about your front door`;
  const body =
    `${greeting(lead)}\n\n` +
    `When was the last time someone checked ${co || 'your ' + n.who} from a new ${n.customer}'s side? Your Google listing, your website on a phone, ${n.reach}, and whether anyone follows up.\n\n` +
    `That path is what I check for ${n.kind} in ${stateWord(lead)}. I turned it into a free 10-minute scorecard: twenty yes or no questions, a score out of 100, and your first fix. It works from your phone and never asks about ${n.never}.\n\n` +
    `${n.check}\n\n` +
    `Want to see a finished one first? Here is an example for a made-up ${n.who}, with a score, what to fix first, and what gaps like these could cost, in dollars.\n\n` +
    `${n.example}\n\n` +
    `Gabriel\nGriffin Creative Labs \u00b7 Sublimity, Oregon`;
  return { subject, body, ctas: [{ url: n.check, label: 'Take the free scorecard' }, { url: n.example, label: 'See the example report' }] };
}

// Follow-ups, in-thread: stage 0 (day 4, a free gift) and stage 1 (day 8, the assessment, once).
function buildFdcFollowup(lead, stage) {
  const n = niche(lead);
  if (stage === 0) {
    return {
      body:
        `${greeting(lead)} in case it is useful even if you skip the free check: a short guide to getting your Google profile and reviews in good shape. About an hour to set up, and it is free.\n\n` +
        `${n.gift}\n\n` +
        `Gabriel\nGriffin Creative Labs \u00b7 griffincreativelab.com`,
      ctas: [{ url: n.gift, label: 'Read the Google profile guide' }],
    };
  }
  return {
    body:
      `${greeting(lead)} last note from me. If you would rather have it done for you: the Starter Assessment is a written review of your ${n.who} from the outside, scored the same way every time, with a ranked 30-day plan. It is $397 and takes about three business days.\n\n` +
      `${n.assess}\n\n` +
      `Thanks for reading.\n\n` +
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
