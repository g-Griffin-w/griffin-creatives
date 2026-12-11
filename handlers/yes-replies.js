// /api/yes-replies (routed through api/portal.js). The database calls this every 5 minutes (sql/yes_replies.sql).
// It takes no input: calling it only means "check the inbox now", and each thread is answered at most once,
// so it needs no password. It returns counts only, never anyone's details.
const { run } = require('../lib/yes-replies');

function realDeps() {
  const { createClient } = require('@supabase/supabase-js');
  const { google } = require('googleapis');
  const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
  const auth = new google.auth.OAuth2(process.env.GMAIL_CLIENT_ID, process.env.GMAIL_CLIENT_SECRET);
  auth.setCredentials({ refresh_token: process.env.GMAIL_REFRESH_TOKEN });
  const gmail = google.gmail({ version: 'v1', auth });
  const ourEmail = String(process.env.GMAIL_FROM_EMAIL || '').toLowerCase();
  const FREE = /@(gmail|yahoo|outlook|hotmail|aol|icloud|comcast|msn|live)\./i;
  const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  return {
    ourEmail,
    fromName: process.env.GMAIL_FROM_NAME,
    ownerEmail: process.env.ALERT_EMAIL || process.env.GMAIL_FROM_EMAIL,
    async listThreadIds() {
      const list = await gmail.users.messages.list({ userId: 'me', q: 'in:inbox newer_than:2d -from:me', maxResults: 100 });
      return [...new Set((list.data.messages || []).map((m) => m.threadId))];
    },
    async handled(ids) {
      const rows = must(await sb.from('yes_replies').select('thread_id').in('thread_id', ids));
      return new Set(rows.map((r) => r.thread_id));
    },
    async getThread(id) {
      return (await gmail.users.threads.get({ userId: 'me', id, format: 'full' })).data;
    },
    async hasPaid(email) {
      return must(await sb.from('client_orders').select('id').ilike('customer_email', email.replace(/[%_]/g, '\\$&')).eq('livemode', true).limit(1)).length > 0;
    },
    async findLead(email) {
      const exact = must(await sb.from('outreach_leads').select('niche,first_name').ilike('email', email.replace(/[%_]/g, '\\$&')).limit(1));
      if (exact[0]) return exact[0];
      if (FREE.test(email)) return null;
      const domain = email.split('@')[1].replace(/[%_]/g, '');
      const same = must(await sb.from('outreach_leads').select('niche').ilike('email', `%@${domain}`).limit(1));
      return same[0] ? { niche: same[0].niche } : null; // a colleague: same business, different first name
    },
    async claim(row) {
      const { error } = await sb.from('yes_replies').insert(row);
      if (!error) return true;
      if (error.code === '23505') return false;
      throw new Error(error.message);
    },
    async finish(threadId, status) {
      must(await sb.from('yes_replies').update({ status }).eq('thread_id', threadId));
    },
    async release(threadId) {
      must(await sb.from('yes_replies').delete().eq('thread_id', threadId));
    },
    async send(raw, threadId) {
      await gmail.users.messages.send({ userId: 'me', requestBody: { raw, ...(threadId ? { threadId } : {}) } });
    },
  };
}

module.exports = async (req, res) => {
  try {
    const out = await run(realDeps(), { dryRun: req.query?.dry_run === '1' });
    return res.status(200).json(out);
  } catch (err) {
    console.error('yes-replies failed:', err.message);
    return res.status(500).json({ error: 'Could not check replies' });
  }
};
