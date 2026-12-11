#!/usr/bin/env node
// A practice phone for the missed-call assistant. Runs on this computer only: nothing is texted, emailed or saved.
// The replies are real (it calls Claude), the business is made up.
//   node --env-file=.env.local scripts/textback-demo.js      then open http://localhost:8103
const http = require('http');
const tb = require('../lib/textback');
const brain = require('../lib/textback-ai');
const Anthropic = require('@anthropic-ai/sdk');

const PORT = Number(process.env.PORT) || 8103;
const CALLER = '+15415552345';
const EXAMPLE = {
  name: 'Maple Street Insurance',
  info: `Independent insurance agency in Salem, Oregon.
We write auto, home, renters and small business insurance. We do not sell health or life insurance.
Office hours: Monday to Friday, 9am to 5pm. Closed weekends.
Address: 100 Maple Street, Salem.
Office phone: (503) 555-0199.
A quote usually takes one 15-minute phone call. Quotes are free.
To report a claim, we help during office hours; after hours, call the number on your insurance card.`,
};

let w;
function reset(name = EXAMPLE.name, info = EXAMPLE.info) {
  const client = { id: 'demo', business_name: name, business_info: info, ai_enabled: true, active: true, twilio_number: '+15035550100', notify_email: 'demo@example.com', timezone: 'America/Los_Angeles', hash_salt: 'demo' };
  const state = { client, texts: [], mail: [], events: [], messages: [], optouts: new Set(), count: 0 };
  state.deps = {
    now: () => new Date(new Date().setUTCHours(20, 0, 0, 0)), // midday, so quiet hours never block the demo
    findClient: async () => client,
    claim: async (row) => { if (state.events.some((e) => e.sid === row.sid)) return false; state.events.push(row); return true; },
    finish: async () => {},
    isOptedOut: async (c, h) => state.optouts.has(h),
    optOut: async (c, h) => state.optouts.add(h),
    optIn: async (c, h) => state.optouts.delete(h),
    textedSince: async () => false,
    sms: async (m) => state.texts.push(m.body),
    email: async (m) => state.mail.push({ subject: m.subject, text: m.text }),
    history: async () => state.messages.map((m) => ({ ...m })),
    remember: async (c, h, direction, body) => state.messages.push({ direction, body }),
    leadSince: async () => state.events.some((e) => e.action === 'lead'),
    ai: (c, history) => brain.nextTurn(c, history, new Anthropic({ timeout: 20000, maxRetries: 1 })),
  };
  w = state;
}
const view = () => ({ name: w.client.business_name, info: w.client.business_info, messages: w.messages, mail: w.mail });

async function missedCall() {
  await tb.handleMissedCall({ from: CALLER, to: w.client.twilio_number, sid: 'CA-demo' }, w.deps);
}
async function say(text) {
  const before = w.texts.length;
  await tb.handleReply({ from: CALLER, to: w.client.twilio_number, body: text, sid: `SM${++w.count}` }, w.deps);
  // STOP gets no assistant answer; show the caller's text anyway.
  if (w.texts.length === before && !w.messages.some((m) => m.direction === 'in' && m.body === text)) w.messages.push({ direction: 'in', body: text });
}

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Practice phone: missed-call assistant</title>
<style>
*{box-sizing:border-box}body{margin:0;font-family:-apple-system,Arial,sans-serif;background:#0d0d0d;color:#eee;padding:20px}
h1{font-size:19px;margin:0 0 4px}p{color:#999;margin:0 0 16px;font-size:14px}
.cols{display:grid;grid-template-columns:minmax(280px,400px) 1fr;gap:20px;align-items:start}@media(max-width:720px){.cols{grid-template-columns:1fr}}
.box{background:#181818;border:1px solid #2a2a2a;border-radius:12px;padding:14px}
h2{font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:#ff6a2b;margin:0 0 10px}
#chat{height:420px;overflow-y:auto;display:flex;flex-direction:column;gap:8px}
.m{padding:9px 13px;border-radius:16px;max-width:85%;font-size:14px;line-height:1.45;white-space:pre-wrap}
.out{background:#2c2c2c;align-self:flex-start}.in{background:#ff4d00;color:#fff;align-self:flex-end}
form{display:flex;gap:8px;margin-top:10px}input,textarea{background:#0d0d0d;color:#eee;border:1px solid #333;border-radius:8px;padding:10px;font:inherit;font-size:14px}input{flex:1;min-width:0}
button{background:#ff4d00;color:#fff;border:0;border-radius:8px;padding:10px 14px;font-weight:600;cursor:pointer}button:disabled{opacity:.5}
.mail{border-top:1px solid #2a2a2a;padding:10px 0}.mail b{display:block;margin-bottom:6px}.mail pre{white-space:pre-wrap;font:13px/1.5 inherit;color:#bbb;margin:0}
details{margin-top:16px}summary{cursor:pointer;color:#bbb;font-size:14px}textarea{width:100%;height:150px;margin:8px 0}#name{width:100%;margin-top:8px}
</style></head><body>
<h1>Practice phone</h1><p>You are the caller. Nobody answered, so the assistant texted you. Nothing here is really texted or emailed.</p>
<div class="cols">
<div class="box"><h2>Caller's phone</h2><div id="chat"></div><form id="f"><input id="t" placeholder="Text something back..." autocomplete="off" maxlength="500"><button id="send">Send</button></form></div>
<div><div class="box"><h2>What the business gets by email</h2><div id="mail"></div></div>
<details><summary>Try it as a different business</summary><input id="name" aria-label="Business name"><textarea id="info" aria-label="Business facts"></textarea><button id="reset">Start over with these</button></details></div>
</div>
<script>
const $=id=>document.getElementById(id);
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
function draw(s){$('chat').replaceChildren(...s.messages.map(m=>el('div','m '+m.direction,m.body)));$('chat').scrollTop=1e6;
$('mail').replaceChildren(...s.mail.slice().reverse().map(m=>{const d=el('div','mail');d.append(el('b',null,m.subject),el('pre',null,m.text));return d}));
if(document.activeElement!==$('name'))$('name').value=s.name;if(document.activeElement!==$('info'))$('info').value=s.info}
async function post(path,body){const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{})});draw(await r.json())}
$('f').onsubmit=async e=>{e.preventDefault();const v=$('t').value.trim();if(!v)return;$('t').value='';$('send').disabled=true;$('chat').append(el('div','m in',v),el('div','m out','...'));$('chat').scrollTop=1e6;await post('/say',{text:v});$('send').disabled=false;$('t').focus()};
$('reset').onclick=()=>post('/reset',{name:$('name').value,info:$('info').value});
fetch('/state').then(r=>r.json()).then(draw);
</script></body></html>`;

async function main() {
  reset();
  await missedCall();
  http.createServer(async (req, res) => {
    const json = () => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(view())); };
    // Only this computer's own pages may use it (each message costs a little).
    if (!/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host || '')) { res.statusCode = 403; return res.end(); }
    if (req.method === 'GET' && req.url === '/state') return json();
    if (req.method === 'GET') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); return res.end(PAGE); }
    if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') { res.statusCode = 405; return res.end(); }
    let raw = '';
    for await (const c of req) { raw += c; if (raw.length > 20000) { res.statusCode = 413; return res.end(); } }
    try {
      const body = JSON.parse(raw || '{}');
      if (req.url === '/say' && body.text) await say(String(body.text).slice(0, 500));
      if (req.url === '/reset') { reset(String(body.name || EXAMPLE.name).slice(0, 80), String(body.info || EXAMPLE.info).slice(0, 4000)); await missedCall(); }
    } catch (err) {
      console.error(err.message);
    }
    return json();
  }).listen(PORT, '127.0.0.1', () => console.log(`Practice phone: http://localhost:${PORT}`));
}

if (require.main === module) main();
module.exports = { reset, missedCall, say, view };
