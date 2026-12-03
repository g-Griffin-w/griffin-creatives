#!/usr/bin/env node
// Builds the two public Front Door Check pages from lib/front-door-check.js,
// reusing the nav, footer and styles from index.html.
//   node scripts/build-front-door.js
const fs = require('fs');
const path = require('path');
const { AREAS, NICHES } = require('../lib/front-door-check');
const { NICHE_GUIDES } = require('../lib/niche-guides');

const ROOT = path.join(__dirname, '..');
const home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

const nav = home.match(/<nav>[\s\S]*?<\/nav>/)[0];
const footer = home.match(/<footer>[\s\S]*?<\/footer>/)[0];
let head = home.slice(0, home.indexOf('</head>'));
head = head.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/g, '');

const CAL = 'https://calendly.com/hello-griffincreativelab/15-minute-phone-call';
const STRIPE_PRACTICE = 'https://buy.stripe.com/4gMbJ38gD3Y14ocbnRbII0c';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const CSS = `
<style>
.fdc { max-width: 820px; margin: 0 auto; padding: 130px 24px 90px; }
.fdc h1 { font-family: 'Bebas Neue', sans-serif; font-size: clamp(44px, 7vw, 76px); line-height: .95; letter-spacing: .02em; margin: 10px 0 18px; }
.fdc .lede { font-size: 18px; line-height: 1.7; color: var(--gray); font-weight: 300; max-width: 640px; margin-bottom: 14px; }
.fdc .meta { font-family: 'DM Mono', monospace; font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: var(--gray); margin-bottom: 40px; }
.fdc .area { margin-top: 44px; }
.fdc .area h2 { font-family: 'Bebas Neue', sans-serif; font-size: 34px; letter-spacing: .04em; margin-bottom: 4px; }
.fdc .area .blurb { color: var(--gray); font-weight: 300; margin-bottom: 18px; }
.fdc .q { background: var(--card); border: 1px solid var(--border); padding: 18px 20px; margin-bottom: 10px; }
.fdc .q p { font-size: 15.5px; line-height: 1.6; color: var(--white); margin-bottom: 12px; }
.fdc .opts { display: flex; gap: 10px; flex-wrap: wrap; }
.fdc .opts label { cursor: pointer; }
.fdc .opts input { position: absolute; opacity: 0; pointer-events: none; }
.fdc .opts span { display: inline-block; padding: 9px 18px; border: 1px solid var(--border); font-size: 14px; color: var(--gray); border-radius: 2px; transition: all .15s; }
.fdc .opts input:checked + span.y { background: var(--orange); border-color: var(--orange); color: #fff; }
.fdc .opts input:checked + span.n { background: #1b1b1b; border-color: var(--gray); color: var(--white); }
.fdc .opts input:focus-visible + span { outline: 2px solid var(--white); outline-offset: 2px; }
.fdc .bar { position: sticky; bottom: 0; background: rgba(8,8,8,.95); border-top: 1px solid var(--border); padding: 14px 0; margin-top: 30px; display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.fdc .bar .count { font-family: 'DM Mono', monospace; font-size: 13px; color: var(--gray); }
.fdc button.go { background: var(--orange); color: #fff; border: 0; padding: 14px 26px; font-weight: 500; font-size: 14px; letter-spacing: .05em; text-transform: uppercase; cursor: pointer; border-radius: 2px; font-family: 'DM Sans', sans-serif; }
.fdc button.go:disabled { background: #2a2a2a; color: #777; cursor: not-allowed; }
.fdc .result { display: none; margin-top: 40px; border: 1px solid var(--border); border-left: 3px solid var(--orange); background: var(--card); padding: 32px 28px; }
.fdc .result.show { display: block; }
.fdc .total { font-family: 'Bebas Neue', sans-serif; font-size: 96px; line-height: 1; color: var(--orange); }
.fdc .total small { font-size: 36px; color: var(--gray); }
.fdc .band { font-size: 17px; margin: 6px 0 24px; }
.fdc .area-row { margin-bottom: 14px; }
.fdc .area-row .lab { display: flex; justify-content: space-between; font-size: 14px; margin-bottom: 6px; }
.fdc .area-row .track { height: 8px; background: #222; }
.fdc .area-row .fill { height: 8px; background: var(--orange); width: 0; transition: width .8s ease; }
.fdc .fixes { margin: 26px 0 8px; padding-left: 20px; }
.fdc .fixes li { margin-bottom: 12px; line-height: 1.6; font-size: 15.5px; }
.fdc .fixes li em { font-style: normal; font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: var(--orange); display: block; }
.fdc .email-box { margin-top: 28px; padding-top: 24px; border-top: 1px solid var(--border); }
.fdc .email-box h3 { font-family: 'Bebas Neue', sans-serif; font-size: 28px; letter-spacing: .04em; margin-bottom: 6px; }
.fdc .email-box p { color: var(--gray); font-weight: 300; margin-bottom: 14px; font-size: 15px; }
.fdc .email-box form { display: flex; gap: 10px; flex-wrap: wrap; }
.fdc .email-box input[type=text], .fdc .email-box input[type=email] { flex: 1 1 200px; background: #0e0e0e; border: 1px solid var(--border); color: var(--white); padding: 13px 14px; font-size: 15px; font-family: 'DM Sans', sans-serif; border-radius: 2px; }
.fdc .hp { position: absolute; left: -9999px; }
.fdc .fdc-reply { margin-top: 22px; color: var(--gray); font-weight: 300; }
.fdc .fdc-reply a { color: var(--orange); }
.fdc .msg { margin-top: 12px; font-size: 14px; }
.fdc .next { margin-top: 34px; background: var(--black); border: 1px solid var(--border); padding: 28px; }
.fdc .next h3 { font-family: 'Bebas Neue', sans-serif; font-size: 30px; letter-spacing: .04em; margin-bottom: 8px; }
.fdc .next p { color: var(--gray); font-weight: 300; line-height: 1.7; margin-bottom: 18px; }
.fdc .next .btns { display: flex; gap: 12px; flex-wrap: wrap; }
.fdc .next .btns a { display: inline-block; padding: 14px 24px; font-size: 14px; font-weight: 500; letter-spacing: .05em; text-transform: uppercase; text-decoration: none; border-radius: 2px; }
.fdc .next .buy { background: var(--orange); color: #fff; }
.fdc .next .book { border: 1px solid var(--border); color: var(--white); }
.fdc .guides { margin-top: 30px; }
.fdc .guides h3 { font-family: 'Bebas Neue', sans-serif; font-size: 28px; letter-spacing: .04em; margin-bottom: 8px; }
.fdc .guides ul { margin-left: 20px; }
.fdc .guides li { margin-bottom: 8px; }
.fdc .guides a { color: var(--white); }
.fdc .fine { margin-top: 26px; font-size: 13px; color: var(--gray); line-height: 1.7; font-weight: 300; }
@media (max-width: 600px) { .fdc .total { font-size: 76px; } }
</style>`;

function page(n) {
  const data = n.questions.map((q, i) => ({ i, a: q.a, q: q.q, fix: q.fix }));
  const areasHtml = AREAS.map((a) => {
    const qs = data.filter((d) => d.a === a.key);
    return `<section class="area"><h2>${esc(a.name)}</h2><p class="blurb">${esc(a.blurb)}</p>` +
      qs.map((d) => `<div class="q"><p>${d.i + 1}. ${esc(d.q)}</p><div class="opts">` +
        `<label><input type="radio" name="q${d.i}" value="1" required><span class="y">Yes</span></label>` +
        `<label><input type="radio" name="q${d.i}" value="0"><span class="n">No or not sure</span></label></div></div>`).join('') +
      `</section>`;
  }).join('\n');

  const guidesHtml = Object.values(NICHE_GUIDES[Object.keys(NICHES).find((k) => NICHES[k] === n)]).map((g) => `<li><a href="/guides/${g.slug}.html">${esc(g.title.replace(/^The /, ''))}</a></li>`).join('');
  const title = `${n.title} | Griffin Creative Labs`;
  const desc = `A free, 10-minute self-check for ${n.who}: 20 yes/no questions on how you are found, answered, followed up with and booked. Get a score and a fix-first list.`;
  const url = `https://www.griffincreativelab.com/${n.file}`;
  let h = head
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${esc(desc)}"`)
    .replace(/<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${url}"`)
    .replace(/<meta property="og:title" content="[^"]*"/, `<meta property="og:title" content="${esc(n.title)}"`)
    .replace(/<meta property="og:description" content="[^"]*"/, `<meta property="og:description" content="${esc(desc)}"`)
    .replace(/<meta property="og:url" content="[^"]*"/, `<meta property="og:url" content="${url}"`);

  const script = `
<script>
(function () {
  var NICHE = ${JSON.stringify(Object.keys(NICHES).find((k) => NICHES[k] === n))};
  var Q = ${JSON.stringify(data)};
  var AREAS = ${JSON.stringify(AREAS)};
  var form = document.getElementById('fdc-form');
  var go = document.getElementById('fdc-go');
  var count = document.getElementById('fdc-count');
  var result = document.getElementById('fdc-result');
  function answers() {
    return Q.map(function (q) { var el = form.querySelector('input[name=q' + q.i + ']:checked'); return el ? Number(el.value) : null; });
  }
  function update() {
    var a = answers(), done = a.filter(function (v) { return v !== null; }).length;
    count.textContent = done + ' of ' + Q.length + ' answered';
    go.disabled = done < Q.length;
  }
  form.addEventListener('change', update);
  update();
  var lastAnswers = null;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var a = answers(); if (a.indexOf(null) !== -1) return;
    lastAnswers = a;
    var total = 0, rows = '', miss = [];
    AREAS.forEach(function (ar) {
      var idx = Q.filter(function (q) { return q.a === ar.key; });
      var pts = idx.filter(function (q) { return a[q.i] === 1; }).length * 5, max = idx.length * 5;
      total += pts;
      miss.push({ ar: ar, pts: pts, misses: idx.filter(function (q) { return a[q.i] === 0; }) });
      rows += '<div class="area-row"><div class="lab"><span>' + ar.name + '</span><span>' + pts + ' / ' + max + '</span></div><div class="track"><div class="fill" data-w="' + Math.round(pts / max * 100) + '"></div></div></div>';
    });
    miss.sort(function (x, y) { return x.pts - y.pts; });
    var fixes = [];
    miss.forEach(function (m) { m.misses.forEach(function (q) { fixes.push({ area: m.ar.name, fix: q.fix }); }); });
    var band = total < 40 ? 'Several leaks: this is where the quickest wins are.' : total < 70 ? 'A solid base with real gaps worth closing.' : 'A strong front door. The details are what is left.';
    document.getElementById('fdc-total').innerHTML = total + ' <small>/ 100</small>';
    document.getElementById('fdc-band').textContent = band;
    document.getElementById('fdc-areas').innerHTML = rows;
    var top = fixes.slice(0, 5);
    document.getElementById('fdc-fixes').innerHTML = top.length ? top.map(function (f) { return '<li><em>' + f.area + '</em>' + f.fix + '</li>'; }).join('') : '<li>You answered yes to everything. Nothing to fix from this list.</li>';
    document.getElementById('fdc-fixhead').style.display = top.length ? 'block' : 'none';
    var lines = ['My Front Door Check score: ' + total + ' / 100'];
    AREAS.forEach(function (ar) { var m = miss.filter(function (x) { return x.ar.key === ar.key; })[0]; lines.push(ar.name + ': ' + m.pts + ' / ' + (Q.filter(function (q) { return q.a === ar.key; }).length * 5)); });
    document.getElementById('fdc-mail').href = 'mailto:hello@griffincreativelab.com?subject=' + encodeURIComponent('My Front Door Check result') + '&body=' + encodeURIComponent(lines.join('\\n') + '\\n\\nWhat I am most unsure about:\\n');
    result.classList.add('show');
    setTimeout(function () { Array.prototype.forEach.call(document.querySelectorAll('.fill'), function (f) { f.style.width = f.getAttribute('data-w') + '%'; }); }, 50);
    result.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  var ef = document.getElementById('fdc-email');
  ef.addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = document.getElementById('fdc-msg'), btn = ef.querySelector('button');
    if (!lastAnswers) return;
    btn.disabled = true; msg.textContent = 'Sending...';
    fetch('/api/send-starter-kit-drip', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: ef.name.value, email: ef.email.value, website: ef.website.value, niche: NICHE, answers: lastAnswers }) })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (d) { if (d && d.ok) { msg.textContent = d.already ? 'You are already on our list, so we have not sent another email. Your score is above.' : 'Sent. Check your inbox (and spam) in a minute or two.'; } else { btn.disabled = false; msg.textContent = (d && d.error) || 'Something went wrong. Please try again.'; } })
      .catch(function () { btn.disabled = false; msg.textContent = 'Something went wrong. Please try again.'; });
  });
})();
</script>`;

  const body = `</head>
<body>
${nav}
<main class="fdc">
  <span class="sec-tag">// Free self-check</span>
  <h1>THE 10-MINUTE<br>FRONT DOOR CHECK</h1>
  <p class="lede">Twenty yes or no questions about how people find, reach and book with your ${n.whoShort}. Do it on your phone, ideally standing at the front desk. You get a score out of 100 and a list of what to fix first.</p>
  <p class="meta">Free · 10 minutes · Nothing is saved unless you ask us to email it to you</p>
  <form id="fdc-form" novalidate>
${areasHtml}
    <div class="bar"><span class="count" id="fdc-count">0 of ${n.questions.length} answered</span><button class="go" id="fdc-go" type="submit" disabled>Show my score</button></div>
  </form>

  <section class="result" id="fdc-result" aria-live="polite">
    <div class="total" id="fdc-total"></div>
    <div class="band" id="fdc-band"></div>
    <div id="fdc-areas"></div>
    <h3 id="fdc-fixhead" style="font-family:'Bebas Neue',sans-serif;font-size:30px;letter-spacing:.04em;margin-top:26px;">FIX THESE FIRST</h3>
    <ol class="fixes" id="fdc-fixes"></ol>
    <p class="fdc-reply">Want a second opinion? <a id="fdc-mail" href="mailto:hello@griffincreativelab.com">Email us your score</a> and I will tell you what I would fix first.</p>
    <div class="email-box">
      <h3>EMAIL ME THIS</h3>
      <p>We will email your score and the full list of fixes, so you can hand it to your team. One email, not a mailing list.</p>
      <form id="fdc-email" novalidate>
        <input type="text" name="name" placeholder="Your name" autocomplete="name" required>
        <input type="email" name="email" placeholder="Your email" autocomplete="email" required>
        <input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <button class="go" type="submit">Email it to me</button>
      </form>
      <div class="msg" id="fdc-msg"></div>
    </div>
    <div class="guides"><h3>THREE FREE GUIDES TO FIX THE GAPS</h3><ul>${guidesHtml}</ul></div>
    <div class="next">
      <h3>WANT IT DONE PROPERLY?</h3>
      <p>This is a self-check. Our Practice Assessment does it for you: we review your ${n.whoShort} from the outside, score it the same way every time, and hand you a ranked 30-day roadmap. $397, delivered in about 3 business days.</p>
      <div class="btns"><a class="buy" href="${STRIPE_PRACTICE}" target="_blank" rel="noopener">Buy Now &rarr;</a><a class="book" href="${CAL}" target="_blank" rel="noopener">Book a Call First &rarr;</a></div>
    </div>
  </section>

  <p class="fine">This check is a quick self-review, not a certified audit, and it is not legal, medical, tax or insurance advice. The score is for your own use. It does not ask for, and we do not want, any ${n.patient} records or personal information about your ${n.patient}s.</p>
</main>
${footer}
${script}
</body>
</html>
`;
  return h + CSS + '\n' + body;
}

for (const key of Object.keys(NICHES)) {
  const n = NICHES[key];
  fs.writeFileSync(path.join(ROOT, n.file), page(n));
  console.log('wrote', n.file);
}
