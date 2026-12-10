// Missed-call text-back (spec: audit-os/TEXT-ASSISTANT-V1-SPEC.md).
// A business forwards its unanswered calls to a Twilio number. Each call that arrives there was missed, so we
// send the caller ONE short automated text, tell the business by email, and count it for the monthly report.
// Replies are emailed to the business. STOP is honored for good. Phone numbers are stored only as hashes.
//
// All database, texting and email work is passed in as `deps`, so scripts/test-textback.js can run it fake.
const crypto = require('crypto');

const STOP_WORDS = new Set(['stop', 'stopall', 'unsubscribe', 'cancel', 'end', 'quit', 'revoke', 'optout', 'opt out', 'stop all']);
const START_WORDS = new Set(['start', 'unstop', 'yes start']);
const QUIET_FROM = 21; // 9 pm
const QUIET_TO = 8; // 8 am
const DAY = 24 * 60 * 60 * 1000;

const defaultMessage = (name) => `This is an automated message from ${name}. Sorry we missed your call. Reply with your name and the best time to reach you and a person will call back. Reply STOP to opt out.`;

// Only real US/Canada mobile-style numbers can be texted. Blocked and anonymous callers cannot.
const textable = (n) => /^\+1[2-9]\d{2}[2-9]\d{6}$/.test(n || '') && !/^\+1(800|833|844|855|866|877|888)/.test(n);
const pretty = (n) => (textable(n) ? `(${n.slice(2, 5)}) ${n.slice(5, 8)}-${n.slice(8)}` : n || 'a blocked number');
const hashOf = (client, number) => crypto.createHmac('sha256', client.hash_salt).update(number).digest('hex');
const hourIn = (date, timeZone) => Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(date));
const isQuiet = (date, timeZone) => { const h = hourIn(date, timeZone); return h >= QUIET_FROM || h < QUIET_TO; };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const REASONS = {
  opted_out: 'They asked us to stop texting them, so no text was sent.',
  already_texted: 'We already texted them in the last 24 hours, so no second text was sent.',
  quiet_hours: 'It was between 9 pm and 8 am, so no text was sent.',
  no_caller_id: 'Their number was blocked or cannot receive texts.',
};

async function tell(deps, client, subject, lines) {
  try {
    await deps.email({ to: client.notify_email, subject, text: lines.join('\n\n'), html: lines.map((l) => `<p>${esc(l)}</p>`).join('') });
  } catch (err) {
    console.error('textback: could not email the business:', err.message);
  }
}

async function handleMissedCall({ from, to, sid }, deps) {
  const client = await deps.findClient(to);
  if (!client || !client.active) return { action: 'ignored', reason: 'no_client' };
  const hash = textable(from) ? hashOf(client, from) : null;
  // Twilio may deliver the same call twice. The first one claims it.
  if (!(await deps.claim({ client_id: client.id, sid, caller_hash: hash, action: 'received' }))) return { action: 'ignored', reason: 'duplicate' };

  const now = deps.now();
  let reason = null;
  if (!hash) reason = 'no_caller_id';
  else if (await deps.isOptedOut(client.id, hash)) reason = 'opted_out';
  else if (await deps.textedSince(client.id, hash, new Date(now - DAY))) reason = 'already_texted';
  else if (isQuiet(now, client.timezone)) reason = 'quiet_hours';

  let action = 'skipped';
  if (!reason) {
    try {
      await deps.sms({ from: client.twilio_number, to: from, body: client.message || defaultMessage(client.business_name) });
      action = 'sent';
    } catch (err) {
      action = 'failed';
      reason = String(err.message).slice(0, 200);
    }
  }
  await deps.finish(sid, { action, reason });

  const who = pretty(from);
  const what = action === 'sent' ? 'We sent them a text so they know you will call back.'
    : action === 'failed' ? 'We tried to text them but it did not go through.'
      : REASONS[reason];
  await tell(deps, client, `Missed call from ${who}`, [`You missed a call from ${who}.`, what, hash ? 'Call them back when you can.' : '']);
  return { action, reason };
}

async function handleReply({ from, to, body, sid }, deps) {
  const client = await deps.findClient(to);
  if (!client || !textable(from)) return { action: 'ignored' };
  const hash = hashOf(client, from);
  const word = String(body || '').trim().toLowerCase().replace(/[.!]+$/, '');
  const action = STOP_WORDS.has(word) ? 'stop' : START_WORDS.has(word) ? 'start' : 'reply';
  // Opt-outs are saved before the duplicate check, so a retry can never lose one.
  if (action === 'stop') await deps.optOut(client.id, hash);
  if (action === 'start') await deps.optIn(client.id, hash);
  if (!(await deps.claim({ client_id: client.id, sid, caller_hash: hash, action }))) return { action: 'ignored', reason: 'duplicate' };
  if (action === 'reply') {
    await tell(deps, client, `Text back from ${pretty(from)}`, [`${pretty(from)} replied:`, String(body || '(no words, maybe a picture)').slice(0, 1000), 'Please call or text them back from your own phone.']);
  }
  return { action };
}

// The monthly numbers a client sees. `events` are rows with received_at and action.
function monthlyCounts(events, timeZone, now) {
  const key = (d) => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', timeZone }).format(d);
  const thisKey = key(now);
  const [y, m] = thisKey.split('-').map(Number);
  const lastKey = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
  const count = (k) => {
    const rows = events.filter((e) => key(new Date(e.received_at)) === k);
    const n = (...a) => rows.filter((e) => a.includes(e.action)).length;
    return { missed: n('received', 'sent', 'skipped', 'failed'), texted: n('sent'), replies: n('reply'), stops: n('stop') };
  };
  return { thisMonth: count(thisKey), lastMonth: count(lastKey) };
}

function reportPage(client, counts) {
  const rows = [['Missed calls', 'missed'], ['Callers we texted', 'texted'], ['Texts back from callers', 'replies'], ['Asked us to stop', 'stops']];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Missed-call report</title>
<style>body{font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px 16px;color:#222}h1{font-size:22px;margin:0 0 4px}p{color:#666;margin:0 0 20px}table{width:100%;border-collapse:collapse}th,td{padding:12px 8px;border-bottom:1px solid #e5e5e5;text-align:right}th:first-child,td:first-child{text-align:left}td b{font-size:22px;color:#ff4d00}</style></head><body>
<h1>${esc(client.business_name)}</h1><p>Missed-call text-back, by Griffin Creative Labs</p>
<table><thead><tr><th></th><th>This month</th><th>Last month</th></tr></thead><tbody>
${rows.map(([label, k]) => `<tr><td>${label}</td><td><b>${counts.thisMonth[k]}</b></td><td>${counts.lastMonth[k]}</td></tr>`).join('\n')}
</tbody></table></body></html>`;
}

// Twilio signs every request: HMAC-SHA1 of the exact URL followed by each form field, sorted by name.
function twilioSignature(authToken, url, params) {
  const data = Object.keys(params).sort().reduce((s, k) => s + k + params[k], url);
  return crypto.createHmac('sha1', authToken).update(Buffer.from(data, 'utf8')).digest('base64');
}
function validSignature(authToken, url, params, header) {
  const a = Buffer.from(twilioSignature(authToken, url, params));
  const b = Buffer.from(String(header || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = { handleMissedCall, handleReply, monthlyCounts, reportPage, twilioSignature, validSignature, defaultMessage, isQuiet, textable };
