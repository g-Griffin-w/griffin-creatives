// Tests for the dental and insurance cold emails (lib/fdc-outreach.js). Sends nothing.
//   node scripts/test-fdc-outreach.js
const fs = require('fs');
const f = require('../lib/fdc-outreach');
let bad = 0;
const check = (name, ok) => { console.log((ok ? 'PASS  ' : 'FAIL  ') + name); if (!ok) bad++; };

const leads = [
  { id: 2, niche: 'insurance_independent', company_name: 'Hart Insurance Agency', company_state: 'OR', notes: '' },
  { id: 3, niche: 'insurance_independent', company_name: 'Hart Insurance Agency', company_state: 'OR', notes: '' },
  { id: 4, niche: 'dental_independent', company_name: 'Rabe Family Dentistry LLC', company_state: 'WA', notes: '' },
  { id: 5, niche: 'dental_independent', company_name: '', company_state: 'CA', notes: '[owner]', last_name: 'Rabe' },
];
const all = [];
for (const l of leads) {
  const e = f.buildFdcEmail(l);
  const parts = [e.subject, e.body, ...[0, 1].map((st) => f.buildFdcFollowup(l, st).body)].join('\n');
  all.push(parts);
  check(`lead ${l.id}: no undefined/null in any email`, !/undefined|null|\[object/.test(parts));
  check(`lead ${l.id}: first email has exactly two buttons (assessment, example) and both links appear in the body`, e.ctas.length === 2 && e.ctas.every((c) => e.body.includes(c.url)));
  check(`lead ${l.id}: first email names the $397 price once`, (e.body.match(/\$397/g) || []).length === 1);
  check(`lead ${l.id}: day-4 email has one button and no price`, f.buildFdcFollowup(l, 0).ctas.length === 1 && !/\$\d/.test(f.buildFdcFollowup(l, 0).body));
  check(`lead ${l.id}: day-8 email names the $397 Starter Assessment once`, (f.buildFdcFollowup(l, 1).body.match(/\$397/g) || []).length === 1);
}
const text = all.join('\n');
check('cold outreach never mentions the text assistant, texting or missed calls', !/text[- ]?back|text assistant|texting|missed[- ]call|missed calls/i.test(text));
check('no promises or urgency words', !/guarantee|promise|act now|urgent|limited time/i.test(text));
check('NO free offers anywhere (there are none right now)', !/\bfree\b|no cost|no charge|complimentary|scorecard\b.*\bgift/i.test(text));
check('no free guide or self-check links', !/guides\/|front-door-check/.test(text));
check('no invented statistics (no percent signs)', !/%/.test(text));
check('insurance leads get the insurance links only', /insurance-assessment\.html/.test(f.buildFdcEmail(leads[0]).body) && !/dentist|practice-assessment/.test(f.buildFdcEmail(leads[0]).body));
check('dental leads get the dental links only', /practice-assessment\.html/.test(f.buildFdcEmail(leads[2]).body) && !/insurance/.test(f.buildFdcEmail(leads[2]).body.replace(/insurance-assessment/g, '')));
check('even lead ids get subject A, odd get subject B', /^A business assessment for/.test(f.buildFdcEmail(leads[0]).subject) && /where are you losing new/.test(f.buildFdcEmail(leads[1]).subject));
check('no company name: everyone gets the plain subject and a safe first line', !/\bundefined\b/.test(f.buildFdcEmail(leads[3]).subject) && /your dental practice|your practice/.test(f.buildFdcEmail(leads[3]).subject + f.buildFdcEmail(leads[3]).body));
check('"LLC" is dropped from the company name', !/LLC/.test(f.buildFdcEmail(leads[2]).subject + f.buildFdcEmail(leads[2]).body));
check('a known owner is greeted by name, otherwise "Hello,"', /^Hello Dr\. Rabe,/.test(f.buildFdcEmail(leads[3]).body) && /^Hello,/.test(f.buildFdcEmail(leads[0]).body));
check('the footer has the postal address and the stop line', /203 SE 7th St/.test(f.fdcFooter()) && /stop/i.test(f.fdcFooter()));
check('first email is short (under 150 words)', f.buildFdcEmail(leads[0]).body.split(/\s+/).length < 150);
check('the hosted example pages exist and are marked noindex', ['examples/insurance-assessment.html', 'examples/practice-assessment.html'].every((p) => { const h = fs.readFileSync(require('path').join(__dirname, '..', p), 'utf8'); return /name="robots" content="noindex"/.test(h) && /made-up|fictional/i.test(h); }));
console.log(bad ? `\n${bad} check(s) FAILED` : '\nAll tests passed. Nothing was sent or saved.');
process.exit(bad ? 1 : 0);
