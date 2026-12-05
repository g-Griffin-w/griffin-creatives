#!/usr/bin/env node
// Builds one printable agreement page per sellable item from lib/contracts.js:
//   node scripts/build-contracts.js
// Output: contracts/<file>.html and contracts/index.html. The pages are
// noindex, not in the sitemap, and meant to be sent as a link or saved as PDF
// (the Save as PDF button prints the page; fields print as typed).
const fs = require('fs');
const path = require('path');
const { VERSION, VERSION_DATE, SERVICES, terms } = require('../lib/contracts');

const OUT = path.join(__dirname, '..', 'contracts');
fs.mkdirSync(OUT, { recursive: true });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const CSS = `
*,*::before,*::after{box-sizing:border-box}
:root{--ink:#1a1a1a;--muted:#5b5b5b;--line:#d9d6cf;--bg:#f6f4ef;--card:#ffffff;--accent:#d94300;--accent-ink:#ffffff}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--ink:#ece8df;--muted:#a8a49b;--line:#34322e;--bg:#121110;--card:#1a1917;--accent:#ff6a2b;--accent-ink:#121110}}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
.wrap{max-width:780px;margin:0 auto;padding:28px 16px 64px}
.bar{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:18px;font-size:14px;color:var(--muted)}
.bar a{color:var(--muted)}
button.print{background:var(--accent);color:var(--accent-ink);border:0;border-radius:6px;padding:10px 16px;font:600 14px inherit;cursor:pointer}
.doc{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:36px 40px}
@media (max-width:600px){.doc{padding:22px 18px}}
.brand{font-weight:700;letter-spacing:.06em;font-size:13px;text-transform:uppercase;color:var(--accent)}
h1{font-size:28px;line-height:1.2;margin:6px 0 4px}
.sub{color:var(--muted);margin:0 0 14px}
.pill{display:inline-block;border:1px solid var(--accent);color:var(--accent);border-radius:99px;padding:2px 12px;font-size:13px;font-weight:600}
h2{font-size:15px;text-transform:uppercase;letter-spacing:.07em;margin:32px 0 10px;padding-top:18px;border-top:1px solid var(--line)}
h3{font-size:16px;margin:18px 0 4px}
p{margin:0 0 10px}
ul{margin:6px 0 10px;padding-left:22px}li{margin-bottom:6px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px 20px}
@media (max-width:600px){.grid{grid-template-columns:1fr}}
label{display:block;font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}
input{width:100%;font:inherit;color:var(--ink);background:transparent;border:0;border-bottom:1px solid var(--ink);padding:4px 0;border-radius:0}
input:focus{outline:2px solid var(--accent);outline-offset:2px}
.fees{width:100%;border-collapse:collapse;margin:6px 0 4px}
.fees td{padding:8px 0;border-bottom:1px solid var(--line);vertical-align:top}.fees td:first-child{color:var(--muted);width:34%}
.note{background:var(--bg);border-left:3px solid var(--accent);padding:10px 14px;margin:12px 0;font-size:15px}
.terms li{margin-bottom:12px}.terms li b{display:block}
.sig{display:grid;grid-template-columns:1fr 1fr;gap:24px 28px;margin-top:14px}
@media (max-width:600px){.sig{grid-template-columns:1fr}}
.small{font-size:13px;color:var(--muted)}
.idx a{color:var(--accent)}
@media print{
 body{background:#fff;color:#000;font-size:11.5pt}.bar,button.print{display:none}
 .wrap{padding:0;max-width:none}.doc{border:0;padding:0;background:#fff}
 :root:not([data-theme="light"]){--ink:#000;--muted:#444;--line:#bbb;--bg:#f2f2f2;--card:#fff;--accent:#b53600}
 h2{break-after:avoid}.sig,.fees,.note{break-inside:avoid}
}`;

function page(title, body, desc) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex, nofollow">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<style>${CSS}</style>
</head>
<body>
${body}
</body>
</html>
`;
}

function agreement(svc) {
  const monthly = svc.kind === 'monthly';
  const field = (l, id, type) => `<div><label for="${id}">${esc(l)}</label><input id="${id}" type="${type || 'text'}" autocomplete="off"></div>`;
  const clauses = terms(svc);
  const accept = `You accept this agreement in any one of these ways: (a) type your name and the date below; (b) reply "I agree" by email from the email address shown above; or (c) pay the first invoice or checkout after receiving this agreement. Acceptance by any of these is a binding signature.`;
  const body = `<div class="wrap">
<div class="bar"><span>Griffin Creative Labs · griffincreativelab.com</span><button class="print" type="button" onclick="window.print()">Print / Save as PDF</button></div>
<article class="doc">
<div class="brand">Griffin Creative Labs</div>
<h1>Service Agreement: ${esc(svc.name)}</h1>
<p class="sub">${esc(svc.tagline)}</p>
<span class="pill">${monthly ? 'Month to month. Cancel any time.' : 'One time. No ongoing commitment.'}</span>

<h2>Part A. The order</h2>
<div class="grid">
${field('Business name', 'f-biz')}
${field('Contact name', 'f-name')}
${field('Email', 'f-email', 'email')}
${field('Phone', 'f-phone', 'tel')}
${field('Business address', 'f-addr')}
${field('Start date', 'f-start')}
</div>
<h3>${esc(svc.name)}</h3>
<table class="fees">
<tr><td>${monthly ? 'Monthly fee' : 'Fee'}</td><td><b>${esc(svc.fee)}</b></td></tr>
${monthly ? `<tr><td>Setup fee</td><td>${esc(svc.setup)}</td></tr>` : ''}
${monthly ? '<tr><td>Term</td><td>Month to month. Renews monthly until cancelled. Cancel any time by email.</td></tr>' : '<tr><td>Term</td><td>Ends when the work is delivered.</td></tr>'}
</table>
<p><b>What is included</b></p>
<ul>${svc.included.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
${svc.note ? `<div class="note">${esc(svc.note)}</div>` : ''}

<h2>Part B. Terms</h2>
<ol class="terms">
${clauses.map((cl) => `<li><b>${esc(cl.h)}</b>${cl.p.map((p) => `<p>${esc(p)}</p>`).join('')}</li>`).join('\n')}
</ol>

<h2>Part C. Acceptance</h2>
<p>${esc(accept)}</p>
<div class="sig">
${field('Your name (typed)', 'f-sig-name')}
${field('Date', 'f-sig-date')}
${field('Your title (owner, partner, manager)', 'f-sig-title')}
<div><label>For Griffin Creative Labs</label><input type="text" value="Gabriel Wigginton" readonly></div>
</div>
<p class="small" style="margin-top:22px">Griffin Creative Labs · 203 SE 7th St, Sublimity, OR 97385 · hello@griffincreativelab.com · Agreement version ${VERSION}, ${esc(VERSION_DATE)}</p>
</article>
</div>`;
  return page(`${svc.name} Service Agreement | Griffin Creative Labs`, body, `Service agreement for the ${svc.name} from Griffin Creative Labs.`);
}

const list = Object.values(SERVICES);
for (const svc of list) fs.writeFileSync(path.join(OUT, svc.file + '.html'), agreement(svc));

const row = (s) => `<li><a href="${s.file}.html">${esc(s.name)}</a> <span class="small">${esc(s.fee)}${s.kind === 'monthly' ? ', month to month' : ''}</span></li>`;
const idx = `<div class="wrap idx"><div class="bar"><span>Griffin Creative Labs · internal</span></div>
<article class="doc"><div class="brand">Griffin Creative Labs</div><h1>Service agreements</h1>
<p class="sub">One agreement per thing we sell. Send the link, or open it and Save as PDF. Version ${VERSION}, ${esc(VERSION_DATE)}.</p>
<h2>Monthly (month to month)</h2><ul>${list.filter((s) => s.kind === 'monthly').map(row).join('')}</ul>
<h2>One time</h2><ul>${list.filter((s) => s.kind === 'once').map(row).join('')}</ul></article></div>`;
fs.writeFileSync(path.join(OUT, 'index.html'), page('Service agreements | Griffin Creative Labs', idx, 'Service agreements.'));
console.log('built', list.length, 'agreements + index in', OUT);
