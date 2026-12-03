#!/usr/bin/env node
// Builds guides 2-4 for dental practices and insurance agencies from
// lib/niche-guides.js, reusing the look and the page script (checklist saving,
// copy buttons, open tracking) from guides/review-requests.html.
//   node scripts/build-niche-guides.js
const fs = require('fs');
const path = require('path');
const { NICHE_GUIDES } = require('../lib/niche-guides');

const ROOT = path.join(__dirname, '..');
const tpl = fs.readFileSync(path.join(ROOT, 'guides/review-requests.html'), 'utf8');
const headBase = tpl.slice(0, tpl.indexOf('</head>'));
const scripts = tpl.slice(tpl.indexOf('<script>', tpl.indexOf('</footer>')));

const CAL = 'https://calendly.com/hello-griffincreativelab/15-minute-phone-call';
const STRIPE_PRACTICE = 'https://buy.stripe.com/4gMbJ38gD3Y14ocbnRbII0c';
const CHECK = { dentists: '/front-door-check-dentists.html', insurance: '/front-door-check-insurance-agencies.html' };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function build(nicheKey, g) {
  let tN = 0, inN = 0;
  const renderBlock = (b) => {
    switch (b[0]) {
      case 'p': return `<p>${esc(b[1])}</p>`;
      case 'h3': return `<h3>${esc(b[1])}</h3>`;
      case 'ul': return `<ul>${b[1].map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
      case 'ol': return `<ol>${b[1].map((x) => `<li>${esc(x)}</li>`).join('')}</ol>`;
      case 'tpl': { tN++; return `<div class="tpl"><div class="tpl-h"><span>${esc(b[1])}</span><button type="button" data-copy="t${tN}">Copy</button></div><div class="tpl-b" id="t${tN}">${esc(b[2])}</div></div>`; }
      case 'callout': return `<div class="callout ${b[1]}"><b class="k">${esc(b[2])}</b><b>${esc(b[3])}</b> ${esc(b[4])}</div>`;
      case 'table': {
        const rows = b[2].map((r) => `<tr>${r.map((c) => c === '_' ? `<td><input type="text" data-save="f${++inN}"></td>` : `<td>${esc(c)}</td>`).join('')}</tr>`).join('');
        return `<figure class="vis"><table class="tbl"><thead><tr>${b[1].map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></figure>`;
      }
      default: throw new Error('unknown block ' + b[0]);
    }
  };

  const cKind = g.callout[0];
  const toc = g.steps.map((s, i) => `<li><a href="#s${i + 1}">${esc(s.title)}</a></li>`).join('');
  const steps = g.steps.map((s, i) => `<section class="step" id="s${i + 1}"><div class="step-h"><div class="num">${i + 1}</div><h2>${esc(s.title)}</h2></div>${s.blocks.map(renderBlock).join('\n')}</section>`).join('\n\n');
  const check = `<section class="check"><span class="tag">// Check yourself</span><div class="cnt" style="font-family:'DM Mono',monospace;font-size:13px;color:var(--gray)"></div><div class="bar"><i></i></div>${g.check.map((c) => `<label class="chk"><input type="checkbox"><span>${esc(c)}</span></label>`).join('')}</section>`;
  const cta = `<section class="cta"><span class="tag">// ${esc(g.cta[0])}</span><h2>Let us do it for you, or start with the Practice Assessment.</h2><p>${esc(g.cta[1])}</p><a class="btn" href="${STRIPE_PRACTICE}">Practice Assessment $397</a> <a class="btn ghost" href="${CAL}">Book a Call First</a></section>`;
  const pn = `<div class="pn"><a href="${g.next.prev[0]}">&larr; ${esc(g.next.prev[1])}</a><a href="${g.next.next[0]}">${esc(g.next.next[1])} &rarr;</a></div>`;
  const pills = g.pills.map((p) => `<span class="pill">${esc(p[0])}: <b>${esc(p[1])}</b></span>`).join('');

  const head = headBase
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(g.title)} | Griffin Creative Labs</title>`)
    .replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${esc(g.desc)}"`);

  const body = `</head>
<body data-guide="${g.slug}">
<nav>
  <a href="/index.html" class="logo">GRIFFIN<span>CREATIVE</span></a>
  <a href="${CHECK[nicheKey]}" class="nav-r">Front Door Check</a>
</nav>

<header class="hero wrap"><span class="tag">// Free Guide ${g.num} of 4</span><h1>${g.h1}</h1><p class="lede">${esc(g.lede)}</p><div class="pills">${pills}</div></header>
<main class="wrap">
<div class="why">${g.why.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
<div class="callout ${cKind}"><b class="k">${esc(g.callout[1])}</b><b>${esc(g.callout[2])}</b> ${esc(g.callout[3])}</div>
<div class="toc"><span class="tag">// What you'll do</span><ol>${toc}</ol></div>

${steps}

${check}
${cta}
${pn}
</main>
<footer>Griffin Creative Labs &middot; 203 SE 7th St, Sublimity, OR 97385 &middot; griffincreativelab.com</footer>
${scripts}`;
  return head + body;
}

for (const nicheKey of Object.keys(NICHE_GUIDES)) {
  for (const k of Object.keys(NICHE_GUIDES[nicheKey])) {
    const g = NICHE_GUIDES[nicheKey][k];
    const out = path.join(ROOT, 'guides', g.slug + '.html');
    fs.writeFileSync(out, build(nicheKey, g));
    console.log('wrote guides/' + g.slug + '.html');
  }
}
