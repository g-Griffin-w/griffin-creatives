#!/usr/bin/env node
// Builds free-resources.html: one page that lists every free lead magnet for
// dental practices and insurance agencies (the Front Door Check plus three
// guides each). Head, nav and footer are copied from terms.html.
//   node scripts/build-free-resources.js
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const tpl = fs.readFileSync(path.join(ROOT, 'terms.html'), 'utf8');
const SITE = 'https://www.griffincreativelab.com';
const CAL = 'https://calendly.com/hello-griffincreativelab/15-minute-phone-call';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const SETS = [
  {
    who: 'Dental practices',
    check: ['/front-door-check-dentists.html', 'The 10-Minute Front Door Check', 'Twenty yes or no questions about how new patients find, reach and book with your practice. A score out of 100 and a short list of what to fix first. Works from your phone and never asks for patient information.'],
    guides: [
      ['/guides/dental-missed-call-playbook.html', 'The Missed-Call Playbook', 'What to say and when: the after-hours greeting, the missed-call text, the callback window and the Monday catch-up list.'],
      ['/guides/dental-google-profile-and-reviews.html', 'The Google Profile and Reviews Guide', 'Set up your profile step by step, ask for reviews, and reply to reviews without revealing that anyone was a patient.'],
      ['/guides/dental-recall-emails.html', 'The Recall and Reactivation Email Pack', 'Three ready-to-send emails and the timing, using names only and no treatment details.'],
    ],
    assess: '/dentists.html#assessment',
  },
  {
    who: 'Insurance agencies',
    check: ['/front-door-check-insurance-agencies.html', 'The 10-Minute Front Door Check', 'Twenty yes or no questions about how new leads find, reach and get a quote from your agency, and how quotes and renewals are followed up. A score out of 100 and a short list of what to fix first. Never asks for client information.'],
    guides: [
      ['/guides/insurance-missed-call-playbook.html', 'The Missed-Call Playbook', 'Scripts for quote requests and claims-adjacent calls: hand to a person, never advice, and nothing private in a text.'],
      ['/guides/insurance-google-profile-and-reviews.html', 'The Google Profile and Reviews Guide', 'Set up your agency profile, the lines of coverage and licensing wording, and how to ask for and answer reviews.'],
      ['/guides/insurance-renewal-emails.html', 'The Renewal and Quote Follow-Up Email Pack', 'Renewal check-ins and quote follow-ups with the 60/30/10 day timing, ready to paste and send.'],
    ],
    assess: '/insurance-agencies.html#assessment',
  },
];

const css = `
.fr { max-width: 1100px; margin: 0 auto; padding: 140px 24px 90px; }
.fr h1 { font-family: 'Bebas Neue', sans-serif; font-size: clamp(44px, 7vw, 76px); line-height: .95; letter-spacing: .02em; margin-bottom: 14px; }
.fr .lede { font-size: 18px; line-height: 1.7; color: var(--gray); font-weight: 300; max-width: 680px; margin-bottom: 46px; }
.fr .set { margin-bottom: 64px; }
.fr .set h2 { font-family: 'Bebas Neue', sans-serif; font-size: 34px; letter-spacing: .04em; margin-bottom: 18px; }
.fr .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
@media (max-width: 820px) { .fr .grid { grid-template-columns: 1fr; } }
.fr .card { background: var(--card); border: 1px solid var(--border); border-radius: 4px; padding: 24px; display: flex; flex-direction: column; gap: 10px; }
.fr .card.main { border-color: var(--orange); grid-column: 1 / -1; }
.fr .card h3 { font-size: 18px; font-weight: 500; color: var(--white); }
.fr .card p { font-size: 15px; line-height: 1.65; color: var(--gray); font-weight: 300; }
.fr .tagline { font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: .1em; text-transform: uppercase; color: var(--orange); }
.fr .card a.go { margin-top: auto; color: var(--white); font-weight: 500; font-size: 14px; letter-spacing: .04em; text-transform: uppercase; text-decoration: none; }
.fr .card a.go:hover { color: var(--orange); }
.fr .next { margin-top: 18px; font-size: 15px; color: var(--gray); }
.fr .next a { color: var(--white); }
.fr .acts { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 8px; }
`;

const card = (c, label, main) => `<div class="card${main ? ' main' : ''}"><span class="tagline">${esc(label)}</span><h3>${esc(c[1])}</h3><p>${esc(c[2])}</p><a class="go" href="${c[0]}">${main ? 'Take the check' : 'Read the guide'} &rarr;</a></div>`;

const sets = SETS.map((s) => `<section class="set">
<h2>${esc(s.who)}</h2>
<div class="grid">
${card(s.check, 'Start here, 10 minutes', true)}
${s.guides.map((g, i) => card(g, 'Free guide ' + (i + 1) + ' of 3')).join('\n')}
</div>
<p class="next">Want it done for you instead? The <a href="${s.assess}">Practice Assessment is $397</a>, or <a href="${CAL}">book a 15-minute call first</a>.</p>
</section>`).join('\n');

const main = `<main class="fr">
<h1>Free tools for dental practices and insurance agencies</h1>
<p class="lede">A self-check and three guides, free to use. No patient or client information, and nothing to sign up for to read the guides. Each one is a finished thing you can use without us.</p>
${sets}
</main>`;

const title = 'Free Tools for Dental Practices and Insurance Agencies | Griffin Creative Labs';
const desc = 'A free 10-minute Front Door Check and three free guides each for dental practices and insurance agencies: missed calls, Google profile and reviews, and recall or renewal emails.';
let head = tpl.slice(0, tpl.indexOf('<body>'));
head = head
  .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
  .replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${esc(desc)}"`)
  .replace(/<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${SITE}/free-resources.html"`)
  .replace(/<meta property="og:title" content="[^"]*"/, `<meta property="og:title" content="${esc(title)}"`)
  .replace(/<meta property="og:description" content="[^"]*"/, `<meta property="og:description" content="${esc(desc)}"`)
  .replace(/<meta property="og:url" content="[^"]*"/, `<meta property="og:url" content="${SITE}/free-resources.html"`)
  .replace('</head>', `<style>${css}</style>\n</head>`);
const nav = tpl.slice(tpl.indexOf('<nav>'), tpl.indexOf('</nav>') + 6);
const footer = tpl.slice(tpl.indexOf('<footer>'), tpl.indexOf('</footer>') + 9);
const tail = tpl.slice(tpl.indexOf('</footer>') + 9);
fs.writeFileSync(path.join(ROOT, 'free-resources.html'), `${head}<body>\n${nav}\n${main}\n${footer}${tail}`);
console.log('wrote free-resources.html');
