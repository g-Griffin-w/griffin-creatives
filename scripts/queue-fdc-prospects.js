#!/usr/bin/env node
// Queue prospects for the Front Door Check campaign (dental_independent and
// insurance_independent). Reads a JSON array of
//   { company_name, email, company_website, company_city, company_state, niche,
//     first_name?, last_name?, notes?, phone? }
// Dry run by default. With --apply it inserts rows as status 'queued' (the daily
// send-outreach cron picks up 25 a day, weekdays 9am Pacific). Rows whose email is
// already in outreach_leads (or in the do-not-email list) are skipped.
//
//   node scripts/queue-fdc-prospects.js leads-work/outreach/fdc-prospects.json
//   node scripts/queue-fdc-prospects.js leads-work/outreach/fdc-prospects.json --apply
// Needs SUPABASE_URL and SUPABASE_SERVICE_KEY in the environment (.env.local).
const fs = require('fs');
const { createClient } = require('@supabase/supabase-js');
const { NICHES } = require('../lib/fdc-outreach');

const file = process.argv[2];
const APPLY = process.argv.includes('--apply');
if (!file) { console.error('pass a JSON file'); process.exit(1); }
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BAD = /^(noreply|no-reply|donotreply|webmaster|postmaster)@|weomedia\.com$|arvory\.com$/i;

(async () => {
  const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) { console.error('SUPABASE_URL / SUPABASE_SERVICE_KEY not set'); process.exit(1); }
  const sb = createClient(url, key);
  const emails = rows.map((r) => String(r.email || '').toLowerCase());
  const { data: existing } = await sb.from('outreach_leads').select('email').in('email', emails);
  const have = new Set((existing || []).map((r) => r.email.toLowerCase()));
  const todo = [], skip = [];
  for (const r of rows) {
    const email = String(r.email || '').trim().toLowerCase();
    if (!NICHES[r.niche]) skip.push([email, 'unknown niche']);
    else if (!EMAIL_RE.test(email) || BAD.test(email)) skip.push([email, 'bad or vendor email']);
    else if (have.has(email)) skip.push([email, 'already in outreach_leads']);
    else todo.push({
      email, first_name: r.first_name || null, last_name: r.last_name || null,
      company_name: r.company_name, company_website: r.company_website || null,
      company_city: r.company_city || null, company_state: r.company_state || null,
      company_industry: r.niche === 'dental_independent' ? 'Dental practice' : 'Insurance agency',
      niche: r.niche, status: 'queued', phone: r.phone || null, notes: r.notes || null, followup_stage: 0,
    });
  }
  console.log(`${todo.length} to queue, ${skip.length} skipped`);
  skip.forEach(([e, why]) => console.log('  skip', e, '-', why));
  todo.forEach((t) => console.log('  queue', t.email, '|', t.company_name, '|', t.niche));
  if (!APPLY) { console.log('\nDry run. Add --apply to insert.'); return; }
  const { error } = await sb.from('outreach_leads').insert(todo);
  if (error) { console.error('insert failed:', error.message); process.exit(1); }
  console.log('inserted', todo.length);
})();
