// The web addresses for missed-call text-back (routed through api/portal.js: api/ is at Vercel's 12-function limit).
//   /api/textback-voice   Twilio calls this when a forwarded (missed) call arrives
//   /api/textback-sms     Twilio calls this when someone texts back
//   /api/textback-voicemail  Twilio calls this after a caller leaves a message
//   /api/textback-report  the monthly numbers page for one business (?key=...)
//
// Needs in Vercel: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, plus the existing Anthropic, Supabase and Gmail settings.
const tb = require('../lib/textback');

const BASE = () => process.env.TEXTBACK_BASE_URL || 'https://www.griffincreativelab.com';

function database() {
  const { createClient } = require('@supabase/supabase-js');
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
}
const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

function realDeps() {
  const sb = database();
  return {
    now: () => new Date(),
    async findClient(number) { return must(await sb.from('textback_clients').select('*').eq('twilio_number', number).maybeSingle()); },
    async claim(row) {
      const { error } = await sb.from('textback_events').insert(row);
      if (!error) return true;
      if (error.code === '23505') return false;
      throw new Error(error.message);
    },
    async finish(sid, patch) { must(await sb.from('textback_events').update(patch).eq('sid', sid)); },
    async isOptedOut(clientId, hash) { return must(await sb.from('textback_optouts').select('caller_hash').eq('client_id', clientId).eq('caller_hash', hash)).length > 0; },
    async optOut(clientId, hash) { must(await sb.from('textback_optouts').upsert({ client_id: clientId, caller_hash: hash })); },
    async optIn(clientId, hash) { must(await sb.from('textback_optouts').delete().eq('client_id', clientId).eq('caller_hash', hash)); },
    async textedSince(clientId, hash, since) {
      return must(await sb.from('textback_events').select('id').eq('client_id', clientId).eq('caller_hash', hash).eq('action', 'sent').gte('received_at', since.toISOString()).limit(1)).length > 0;
    },
    async sms({ from, to, body }) {
      const sid = process.env.TWILIO_ACCOUNT_SID;
      const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: 'POST',
        headers: { Authorization: 'Basic ' + Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ From: from, To: to, Body: body }),
        signal: AbortSignal.timeout(8000),
      });
      if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(`Twilio ${r.status}: ${e.message || 'send failed'}`); }
    },
    async email({ to, subject, text, html }) {
      const { google } = require('googleapis');
      const { buildRawReply } = require('../lib/guide-autoreply');
      const auth = new google.auth.OAuth2(process.env.GMAIL_CLIENT_ID, process.env.GMAIL_CLIENT_SECRET);
      auth.setCredentials({ refresh_token: process.env.GMAIL_REFRESH_TOKEN });
      const raw = buildRawReply({ to, fromEmail: process.env.GMAIL_FROM_EMAIL, fromName: process.env.GMAIL_FROM_NAME, subject, text, html });
      await google.gmail({ version: 'v1', auth }).users.messages.send({ userId: 'me', requestBody: { raw } });
    },
    async history(clientId, hash, since) {
      return must(await sb.from('textback_messages').select('direction,body').eq('client_id', clientId).eq('caller_hash', hash).gte('created_at', since.toISOString()).order('id').limit(40));
    },
    async remember(clientId, hash, direction, body) {
      must(await sb.from('textback_messages').insert({ client_id: clientId, caller_hash: hash, direction, body }));
      must(await sb.from('textback_messages').delete().lt('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()));
    },
    async leadSince(clientId, hash, since) {
      return must(await sb.from('textback_events').select('id').eq('client_id', clientId).eq('caller_hash', hash).eq('action', 'lead').gte('received_at', since.toISOString()).limit(1)).length > 0;
    },
    // Twilio gives up after 15 seconds, so one quick try; if it fails the caller gets the plain fallback text.
    ai: process.env.ANTHROPIC_API_KEY ? (client, history) => {
      const Anthropic = require('@anthropic-ai/sdk');
      return require('../lib/textback-ai').nextTurn(client, history, new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 9000, maxRetries: 0 }));
    } : null,
    async reportData(key) {
      const client = must(await sb.from('textback_clients').select('*').eq('report_key', key).maybeSingle());
      if (!client) return null;
      const since = new Date(Date.now() - 70 * 24 * 60 * 60 * 1000).toISOString();
      const events = must(await sb.from('textback_events').select('received_at,action').eq('client_id', client.id).gte('received_at', since).limit(5000));
      return { client, events };
    },
  };
}

async function readForm(req) {
  const chunks = [];
  for await (const c of req) chunks.push(typeof c === 'string' ? Buffer.from(c) : c);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (raw) return Object.fromEntries(new URLSearchParams(raw));
  return req.body && typeof req.body === 'object' ? req.body : {};
}

const xml = (res, inner) => { res.setHeader('Content-Type', 'text/xml'); return res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?><Response>${inner}</Response>`); };

function makeHandler(depsFactory, tokenOf = () => process.env.TWILIO_AUTH_TOKEN) {
  return async (req, res) => {
    const path = String(req.url || '').split('?')[0];
    const route = (req.query && req.query.action) || path.split('/').filter(Boolean).pop();

    if (route === 'textback-report') {
      const key = String((req.query && req.query.key) || '');
      if (!/^[a-f0-9]{32}$/.test(key)) return res.status(404).send('Not found');
      try {
        const data = await depsFactory().reportData(key);
        if (!data) return res.status(404).send('Not found');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'private, no-store');
        return res.status(200).send(tb.reportPage(data.client, tb.monthlyCounts(data.events, data.client.timezone, new Date())));
      } catch (err) {
        console.error('textback report failed:', err.message);
        return res.status(500).send('Could not load the report');
      }
    }

    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    const token = tokenOf();
    if (!token) return res.status(503).json({ error: 'Texting is not set up yet' });
    const p = await readForm(req);
    if (!tb.validSignature(token, `${BASE()}/api/${route}`, p, req.headers['x-twilio-signature'])) return res.status(403).json({ error: 'Bad signature' });

    if (route === 'textback-voicemail') {
      // Twilio calls twice: once when they hang up, then again when the message has been typed up.
      if (!p.TranscriptionStatus) return xml(res, '<Say>Thanks. Goodbye.</Say><Hangup/>');
      try {
        await tb.handleVoicemail({ from: p.From, to: p.To, words: p.TranscriptionText, recording: p.RecordingUrl }, depsFactory());
      } catch (err) {
        console.error('textback voicemail failed:', err.message);
        return res.status(500).json({ error: 'Could not process' });
      }
      return xml(res, '');
    }

    if (route === 'textback-sms') {
      try {
        await tb.handleReply({ from: p.From, to: p.To, body: p.Body, sid: p.MessageSid }, depsFactory());
      } catch (err) {
        console.error('textback sms failed:', err.message);
        return res.status(500).json({ error: 'Could not process' });
      }
      return xml(res, '');
    }

    // A missed call. Whatever goes wrong, the caller still hears a polite goodbye.
    let result = { action: 'failed' };
    try {
      result = await tb.handleMissedCall({ from: p.From, to: p.To, sid: p.CallSid }, depsFactory());
    } catch (err) {
      console.error('textback voice failed:', err.message);
    }
    if (result.reason === 'no_client') return xml(res, '<Say>Sorry, this number is not taking calls.</Say><Hangup/>');
    const say = result.action === 'sent' ? "Sorry we missed your call. We're sending you a text message now. You can also leave a message after the tone." : 'Sorry we missed your call. Please leave a message after the tone.';
    const after = `${BASE()}/api/textback-voicemail`;
    return xml(res, `<Say>${say}</Say><Record maxLength="120" playBeep="true" action="${after}" transcribe="true" transcribeCallback="${after}"/><Hangup/>`);
  };
}

module.exports = makeHandler(realDeps);
module.exports.makeHandler = makeHandler;
