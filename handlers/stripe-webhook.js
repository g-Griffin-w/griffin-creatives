// /api/stripe-webhook (routed through api/portal.js: api/ is at Vercel's 12-function limit).
// Stripe calls this the moment someone pays. Logic lives in lib/client-brain.js; this file connects it
// to the real database and the real Gmail.
//
// Needs in Vercel: STRIPE_WEBHOOK_SECRET (from the webhook endpoint created in Stripe), plus the existing
// SUPABASE_URL, SUPABASE_SERVICE_KEY, GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_FROM_EMAIL.
const brain = require('../lib/client-brain');
const { runWorkers } = require('../lib/client-workers');

async function readRaw(req) {
  const chunks = [];
  for await (const c of req) chunks.push(typeof c === 'string' ? Buffer.from(c) : c);
  return Buffer.concat(chunks).toString('utf8');
}

function realDeps() {
  const { createClient } = require('@supabase/supabase-js');
  const { google } = require('googleapis');
  const { buildRawReply } = require('../lib/guide-autoreply');
  const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
  const auth = new google.auth.OAuth2(process.env.GMAIL_CLIENT_ID, process.env.GMAIL_CLIENT_SECRET);
  auth.setCredentials({ refresh_token: process.env.GMAIL_REFRESH_TOKEN });
  const gmail = google.gmail({ version: 'v1', auth });
  const FREE = /@(gmail|yahoo|outlook|hotmail|aol|icloud|comcast|msn|live)\./i;
  return {
    ownerEmail: process.env.ALERT_EMAIL || process.env.GMAIL_FROM_EMAIL,
    welcomeApproved: brain.WELCOME_APPROVED,
    // If we cold-emailed them, we already know whether they are a dentist or an agency.
    async findNiche(email) {
      const wanted = ['dental_independent', 'insurance_independent'];
      const exact = await sb.from('outreach_leads').select('niche').ilike('email', email).in('niche', wanted).limit(1);
      if (exact.data && exact.data[0]) return exact.data[0].niche;
      if (FREE.test(email)) return null;
      const domain = email.split('@')[1].replace(/[%_]/g, '');
      const byDomain = await sb.from('outreach_leads').select('niche').ilike('email', `%@${domain}`).in('niche', wanted).limit(1);
      return (byDomain.data && byDomain.data[0] && byDomain.data[0].niche) || null;
    },
    async saveOrder(row) {
      const { error } = await sb.from('client_orders').insert(row);
      if (!error) return { created: true };
      if (error.code === '23505') return { created: false }; // already saved (Stripe retry)
      throw new Error('could not save order: ' + error.message);
    },
    async markWelcome(sessionId, status) {
      await sb.from('client_orders').update({ welcome_status: status }).eq('stripe_session_id', sessionId);
    },
    // For the workers: what we already know about this client from outreach.
    async findClient(email) {
      const cols = 'company_website,company_city,company_name';
      const exact = await sb.from('outreach_leads').select(cols).ilike('email', email).not('company_website', 'is', null).limit(1);
      if (exact.data && exact.data[0]) return exact.data[0];
      if (FREE.test(email)) return null;
      const domain = email.split('@')[1].replace(/[%_]/g, '');
      const byDomain = await sb.from('outreach_leads').select(cols).ilike('email', `%@${domain}`).not('company_website', 'is', null).limit(1);
      return (byDomain.data && byDomain.data[0]) || null;
    },
    async saveWork(sessionId, { jobs, results }) {
      const { error } = await sb.from('client_orders').update({ jobs, results }).eq('stripe_session_id', sessionId);
      if (error) throw new Error('could not save the work: ' + error.message);
    },
    async send({ to, subject, text, html }) {
      const raw = buildRawReply({ to, fromEmail: process.env.GMAIL_FROM_EMAIL, fromName: process.env.GMAIL_FROM_NAME, subject, text, html });
      await gmail.users.messages.send({ userId: 'me', requestBody: { raw } });
    },
  };
}

function makeHandler(depsFactory, secretOf = () => process.env.STRIPE_WEBHOOK_SECRET) {
  return async (req, res) => {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    const secret = secretOf();
    if (!secret) return res.status(503).json({ error: 'Webhook secret is not set' });
    const raw = await readRaw(req);
    if (!brain.verifySignature(raw, req.headers['stripe-signature'], secret)) return res.status(400).json({ error: 'Bad signature' });
    let event;
    try { event = JSON.parse(raw); } catch { return res.status(400).json({ error: 'Bad JSON' }); }
    try {
      const deps = depsFactory();
      const { order, ...result } = await brain.handlePayment(event, deps);
      // A new order: start the workers now. If they fail, the order and welcome email already went through,
      // so tell Gabriel and still answer Stripe with success (a retry would only be ignored as a duplicate).
      if (order && deps.findClient && deps.saveWork) {
        try {
          result.workers = await runWorkers(order, deps);
        } catch (err) {
          console.error('workers failed:', err.message);
          await deps.send({ to: deps.ownerEmail, subject: 'The workers failed on a new order', text: `Order ${order.stripe_session_id} (${order.business_name || order.customer_email}) was saved, but the workers stopped: ${err.message}`, html: `<p>An order was saved, but the workers stopped. Ask Claude to run them again.</p>` }).catch(() => {});
        }
      }
      return res.status(200).json({ received: true, ...result });
    } catch (err) {
      console.error('stripe-webhook failed:', err.message);
      return res.status(500).json({ error: 'Could not process; Stripe will retry' });
    }
  };
}

module.exports = makeHandler(realDeps);
module.exports.makeHandler = makeHandler;
