const Anthropic = require('@anthropic-ai/sdk');
const { google } = require('googleapis');
const { createClient } = require('@supabase/supabase-js');
const { tipForSite, buildTipEmail } = require('../lib/outreach-audit');
const fdcOut = require('../lib/fdc-outreach');

// ============================================================
// Configuration
// ============================================================
// Daily send volume. Override via Vercel env OUTREACH_BATCH_SIZE (no redeploy
// needed after env change — just redeploy once to pick up this code).
// Gabriel raised this from 25 to 50 on Dec 11 2026 (the old plan was 25 → 40 → 50, one bump a week).
// Watch bounces and "stop" replies; if bounces pass about 3% in a day, set OUTREACH_BATCH_SIZE back down.
// The 9am run sends about 25 before its time budget ends, and the 1pm run tops up the rest.
const BATCH_SIZE = Math.max(
  1,
  Math.min(100, parseInt(process.env.OUTREACH_BATCH_SIZE, 10) || 50),
);
const DELAY_MS_MIN = 5000;
const DELAY_MS_MAX = 15000;
// The platform kills a function at ~300s. Stop starting new sends after this
// so the run always finishes and reports; the next scheduled run (see the
// crons in vercel.json) picks up whatever is left of the day's batch.
const RUN_BUDGET_MS = 235000;
// Never send more than BATCH_SIZE first emails in any rolling 20 hours, no
// matter how many times this is triggered (cron, a second cron, by hand).
const DAILY_WINDOW_MS = 20 * 60 * 60 * 1000;
let runStarted = Date.now(); // reset at the start of every request
const overBudget = () => Date.now() - runStarted > RUN_BUDGET_MS;

// ============================================================
// Clients
// ============================================================
const claude = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

const oauth2Client = new google.auth.OAuth2(
  process.env.GMAIL_CLIENT_ID,
  process.env.GMAIL_CLIENT_SECRET
);
oauth2Client.setCredentials({
  refresh_token: process.env.GMAIL_REFRESH_TOKEN,
});
const gmail = google.gmail({ version: 'v1', auth: oauth2Client });

// ============================================================
// Cold email prompt (Phase 4 design)
// ============================================================
const COLD_EMAIL_PROMPT = `You are a cold email copywriter for GriffinCreative, a done-for-you creative studio that turns DTC e-commerce brands' own product photos into finished, ready-to-upload ads.

Your job: write a FRIENDLY, SHORT, personalized cold email using the EXACT structure below. The SECOND paragraph must feel hand-written for THIS specific brand — grounded in what they actually sell. Casual lowercase, warm, direct, no fluff. The whole point is to feel like a real person offering something genuinely useful for free.

LEAD INFO:
- First name: {{first_name}}
- Job title: {{job_title}}
- Company: {{company_name}}
- City: {{company_city}}
- State: {{company_state}}
- Niche: {{niche}}

PRODUCT CONTEXT (scraped live from their website — may be empty):
{{product_context}}

SUBJECT (write exactly this, do not change it):
{{subject_line}}

EMAIL STRUCTURE (write the body in exactly this order):

Paragraph 1 (greeting):
hi {{first_name}},

Paragraph 2 (personalized hook — ONE natural, human line, max two sentences):
- IF PRODUCT CONTEXT is present and specific enough to tell what they sell: open by naming the SPECIFIC product or product category {{company_name}} actually sells (from PRODUCT CONTEXT), then say their product photos are too good to only be running a handful of ad variations. Reference the REAL product only — never a generic category example, never a product they don't sell.
- IF PRODUCT CONTEXT is empty or too thin to tell what they sell: use the NICHE HOOK below that matches {{niche}}.
Do not list products or sound like a database — write it like a person who actually looked at their site.

Paragraphs 3 and 4 (shared pitch — write this exactly, do not change wording — paragraph 4 is the FINAL paragraph of the body):
{{pitch_block}}

CLOSE (write exactly, on its own line as the last line of the body):
sound good?

DO NOT include a signature, sign-off, name, brand name, or anything else after "sound good?". The body MUST end with "sound good?". A canonical signature is appended automatically by the system.

NICHE HOOKS (fallback for paragraph 2 ONLY when PRODUCT CONTEXT is empty — use the one matching {{niche}}):

- fishing_outdoor:
  "found {{company_name}} while looking at standout fishing and outdoor brands — and your gear shots are honestly too good to only be running a handful of ad variations."

- food_beverage:
  "found {{company_name}} while looking at fast-growing food and beverage brands — and your product shots are honestly too good to only be running a handful of ad variations."

- supplements:
  "found {{company_name}} while looking at standout supplement brands — and your product shots are honestly too good to only be running a handful of ad variations."

- salmon_guide:
  "found {{company_name}} while looking at guides who actually know the oregon coast — and i know how brutal the stretch between runs can be when every booking lives or dies by word of mouth."

- elk_guide:
  "found {{company_name}} while looking at serious elk outfitters — and i know a guided hunt isn't something most hunters can book every year, so keeping tags filled means finding new hunters as much as bringing past ones back."

- anything else, missing, or "dtc_general":
  "found {{company_name}} while looking at fast-growing e-commerce brands — and your product photos are honestly too good to only be running a handful of ad variations."

DATA HANDLING RULES:
- If first_name is missing or empty → use "there"
- If company_name ends in " LLC", " Inc", " Inc.", " Corp", " Corporation" — drop the suffix in the body (keep full legal name in subject)
- Keep the company name in the subject EXACTLY as provided
- Never invent or assume a product. Only reference products that appear in PRODUCT CONTEXT. If it is empty, use the niche hook instead.

STYLE RULES:
- Casual lowercase throughout — never capitalize a sentence-start "i" or any line opener
- "i'd" / "i'll" stay lowercase
- Friendly and warm, never salesy or pushy
- Total email body under 130 words
- NO links anywhere in the body, EXCEPT: paragraphs 3 and 4 (pitch_block) are copied verbatim per the rule above, and for the guide pitch that block contains exactly one real link — never remove it, never alter it, never add any other link
- NO urgency words (URGENT, FREE in caps, LIMITED, ACT NOW)
- NO exclamation points, no all caps, no smart quotes
- Use em dashes (—) not hyphens for inline asides
- The final line must be exactly "sound good?"
- Paragraphs separated by a single blank line

OUTPUT FORMAT (JSON only, no markdown fences, no preamble):
{
  "subject": "...",
  "body": "..."
}`;

// The core offer differs by business type, not just the hook — a guide
// service has no "product photos" to turn into ads, and the thing that
// actually helps them (filling seats, surviving the off-season) isn't ad
// creative at all. Keyed by pitch variant, not niche directly, since several
// niches can share one offer.
const PITCH_VARIANTS = {
  dtc: `here's the idea: we turn your existing product photos into finished, ready-to-upload static ads — designed with the copy right on the image, in every placement ratio. not concepts or briefs — actual files in your google drive within 48 hours, ready to test before your current winners burn out.

want me to make you 2 free samples? you send nothing — i'll pull a product from your site, design 2 finished static ads, and they're yours to run whether or not we ever work together.`,
  // The guide play is opt-in: this cold email explains the five free marketing guides and
  // has a CTA button to /starter-kit.html (name + email). Only people who sign
  // up receive the guides — the first immediately, then one every 2 days from
  // send-starter-kit-drip.js — and the Booked Out pitch comes at the end of
  // that drip. Follow-ups to
  // non-subscribers (send-followups.js) are just reminders of this ask.
  // No inner quotes: Claude returns this inside JSON.
  guide: `so instead of pitching you anything, i'm giving away five step-by-step guides we put together for outfitters — getting found by new hunters on google, earning reviews after every hunt, a season marketing calendar, bringing past clients back, and showing up on google searches.

sign up with your name and email and the first one lands in your inbox right away, with the rest over the next week. it's free: {{signup_link}}`,
  // Wyoming variant (2026-10-15): nonresident elk applications there are due
  // Feb 2, ahead of Montana, Oregon and Idaho, so December is when new hunters
  // pick an outfitter and when a note to past clients catches them. Verified on wgfd.wyo.gov (2026-27
  // announcement). Re-check the date each January when the new cycle posts.
  // No inner quotes: Claude returns this inside JSON.
  guide_wy: `so instead of pitching you anything, i'm giving away five step-by-step guides we put together for outfitters — getting found by new hunters on google, earning reviews after every hunt, a season marketing calendar, and bringing past clients back.

one thing worth knowing in wyoming: nonresident elk applications are due feb 2, so december is when hunters pick an outfitter, and when a note to past clients catches them before they apply.

sign up with your name and email and the first one lands in your inbox right away, with the rest over the next week. it's free: {{signup_link}}`,
  // Colorado variant (2026-10-19): CPW's 2026 primary draw ran Mar 1 to Apr 7
  // (cpw.state.co.us/activities/hunting/big-game/primary-draw). Re-check each
  // spring when the new cycle posts. No inner quotes: Claude returns this inside JSON.
  guide_co: `so instead of pitching you anything, i'm giving away five step-by-step guides we put together for outfitters — getting found by new hunters on google, earning reviews after every hunt, a season marketing calendar, and bringing past clients back

one thing worth knowing in colorado: the primary draw closed april 7 this year, so the winter before it is when hunters pick an outfitter, and when a note to past clients lands before they apply.

sign up with your name and email and the first one lands in your inbox right away, with the rest over the next week. it's free: {{signup_link}}`,
  // Utah variant (2026-10-19): the 2026 big game drawing ran Mar 19 to Apr 23
  // (wildlife.utah.gov). Re-check each spring. No inner quotes.
  guide_ut: `so instead of pitching you anything, i'm giving away five step-by-step guides we put together for outfitters — getting found by new hunters on google, earning reviews after every hunt, a season marketing calendar, and bringing past clients back

one thing worth knowing in utah: the big game drawing ran march 19 to april 23 this year, so the winter before it is when hunters pick an outfitter, and when a note to past clients lands before they apply.

sign up with your name and email and the first one lands in your inbox right away, with the rest over the next week. it's free: {{signup_link}}`,
};
const NICHE_PITCH = { salmon_guide: 'guide', elk_guide: 'guide' };
const SUBJECT_VARIANTS = {
  dtc: 'a couple free ads for {{company_name}}?',
  guide: '5 free marketing guides for outfitters in the West',
};
const GUIDE_CTA_LABEL = 'Get the 5 free marketing guides';
// Links use the .html path: the site has no clean-URL routing, so
// extensionless paths 404. ?lead=<id> ties the signup back to this lead.
const signupUrl = (leadId) =>
  `https://www.griffincreativelab.com/starter-kit.html${leadId ? `?lead=${leadId}` : ''}`;
function subjectForNiche(niche, companyName) {
  return SUBJECT_VARIANTS[NICHE_PITCH[niche] || 'dtc'].replace('{{company_name}}', companyName);
}
// pitch_block is inserted after the prompt's global {{company_name}} replace,
// so any tokens inside it must be resolved here.
// NOTE: the guides are written for elk outfitters. NICHE_PITCH maps
// salmon_guide here too, but salmon is dormant — it needs its own guides
// before any salmon lead is queued.
function pitchForNiche(niche, leadId, companyName, state) {
  let key = NICHE_PITCH[niche] || 'dtc';
  // Wyoming leads get the Feb 2 deadline line (see PITCH_VARIANTS.guide_wy).
  if (key === 'guide' && /^(wy|wyoming)$/i.test(String(state || '').trim())) key = 'guide_wy';
  // Colorado and Utah leads get their own application-window line.
  if (key === 'guide' && /^(co|colorado)$/i.test(String(state || '').trim())) key = 'guide_co';
  if (key === 'guide' && /^(ut|utah)$/i.test(String(state || '').trim())) key = 'guide_ut';
  const block = PITCH_VARIANTS[key];
  return block
    .replace(/{{company_name}}/g, companyName || 'your business')
    .replace('{{signup_link}}', signupUrl(leadId));
}

// ============================================================
// Helpers
// ============================================================

// Clean a raw Apollo company name for use in the email:
//   - Strip trademark / copyright / registered symbols (®, ™, ©)
//   - Drop common legal suffixes (LLC, Inc, Corp, etc.)
//   - Convert ALL-CAPS names to Title Case (HOMEMASTERS -> Homemasters),
//     but leave intentional mixed-case (iRoofing, RoofersCoffeeShop) alone.
function sanitizeCompanyName(raw) {
  if (!raw) return '';
  let name = raw.trim();
  name = name.replace(/[®™©]/g, '').trim();
  name = name.replace(
    /\s+(LLC|L\.L\.C\.|Inc\.?|Incorporated|Corp\.?|Corporation|Co\.?|Company|Ltd\.?|Limited)\.?$/i,
    '',
  ).trim();
  // ALL-CAPS → Title Case (only if no lowercase letter exists)
  if (name.length > 3 && /[A-Z]/.test(name) && !/[a-z]/.test(name)) {
    name = name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return name;
}

// Decode the handful of HTML entities that commonly show up in <title>/meta tags.
function unescapeHtml(s) {
  if (!s) return '';
  return s
    .replace(/&amp;/g, '&')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ');
}

// Normalize a raw website value into a fetchable absolute URL, or '' if junk.
function normalizeUrl(raw) {
  if (!raw) return '';
  let u = String(raw).trim();
  if (!u || /^(n\/a|none|null)$/i.test(u)) return '';
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  try {
    return new URL(u).href;
  } catch {
    return '';
  }
}

// Pull a short, human-readable "what does this brand sell" snippet from raw HTML.
// Uses title + meta/og description + first H1. Dependency-free (regex only) so we
// don't add cheerio to the deploy. Returns '' if nothing usable is found.
function extractContext(html) {
  if (!html) return '';
  const pick = (re) => {
    const m = html.match(re);
    return m ? unescapeHtml(m[1]).replace(/\s+/g, ' ').trim() : '';
  };
  const title = pick(/<title[^>]*>([^<]{1,200})<\/title>/i);
  const ogTitle = pick(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']{1,200})["']/i);
  const metaDesc =
    pick(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{1,300})["']/i) ||
    pick(/<meta[^>]+content=["']([^"']{1,300})["'][^>]+name=["']description["']/i);
  const ogDesc = pick(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']{1,300})["']/i);
  const h1 = pick(/<h1[^>]*>([\s\S]{1,160}?)<\/h1>/i).replace(/<[^>]+>/g, ' ').trim();

  const parts = [ogTitle || title, metaDesc || ogDesc, h1].filter(Boolean);
  const seen = new Set();
  const out = [];
  for (const p of parts) {
    const key = p.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(p);
    }
  }
  return out.join(' — ').slice(0, 400);
}

// Fetch the lead's homepage and extract product context. Hard 6s timeout,
// HTML-only, and every failure path returns '' so a bad site can NEVER block a send.
async function fetchProductContext(lead) {
  const url = normalizeUrl(lead.company_website);
  if (!url) return '';
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const resp = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; GriffinCreativeBot/1.0; +https://griffincreativelab.com)',
      },
    });
    clearTimeout(timer);
    if (!resp.ok) return '';
    const ct = resp.headers.get('content-type') || '';
    if (!/text\/html/i.test(ct)) return '';
    const html = (await resp.text()).slice(0, 250000);
    return extractContext(html);
  } catch {
    return '';
  }
}

// Keyword sets for send-time niche classification. Order of evaluation matters:
// fishing first (very distinct), then supplements (so "protein"/"nutrition" land
// here, not in food), then food/beverage. Everything else -> dtc_general.
const NICHE_KEYWORDS = {
  // Checked before fishing_outdoor (gear/tackle DTC) since a guide site's
  // "rod", "reel", "fishing" language would otherwise misclassify it as a
  // product brand instead of a booking-based service business.
  salmon_guide: [
    'salmon', 'steelhead', 'chinook', 'coho', 'fishing charter', 'fishing guide',
    'drift boat', 'guided fishing', 'river guide', 'bar fishing', 'ocean charter',
    'guide service',
  ],
  // Elk-only, not general big-game — niched down further on 2026-10-01.
  elk_guide: [
    'elk hunt', 'elk hunting', 'elk tag', 'hunting guide', 'outfitter',
    'guided elk hunt', 'bow hunt', 'rifle hunt', 'archery hunt',
    'backcountry hunt', 'wilderness hunt', 'tag draw',
  ],
  fishing_outdoor: [
    'fishing', 'tackle', 'lure', 'rod', 'reel', 'angler', 'bait', 'fly fishing',
    'outdoor', 'hunting', 'camping', 'hiking', 'kayak', 'archery', 'tactical',
    'trail', 'backpack', 'fishing gear', 'outdoor gear',
  ],
  supplements: [
    'supplement', 'vitamin', 'protein', 'collagen', 'creatine', 'nootropic',
    'probiotic', 'electrolyte', 'adaptogen', 'greens powder', 'pre-workout',
    'preworkout', 'capsule', 'gummies', 'amino', 'omega', 'nutrition',
  ],
  food_beverage: [
    'snack', 'beverage', 'coffee', 'tea', 'drink', 'soda', 'juice', 'kombucha',
    'hot sauce', 'sauce', 'seasoning', 'spice', 'chocolate', 'candy', 'jerky',
    'granola', 'cookie', 'condiment', 'cpg', 'functional beverage', 'energy drink',
    'sparkling', 'snacks', 'foods',
  ],
};

// Classify a lead into one of the three target niches (or dtc_general) using the
// company name, Apollo industry, existing niche tag, and live product context.
function inferNiche(lead, productContext) {
  // A lead we sourced as an elk outfitter stays one. Keyword matching on its
  // site text used to re-label some of them salmon_guide ("charter", "guide
  // service"), which sent Montana hunting outfitters the Oregon-coast salmon
  // hook (4 leads, 2026-10-11..13).
  if (lead.niche === 'elk_guide') return 'elk_guide';
  const hay = [lead.company_name, lead.company_industry, lead.niche, productContext]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  for (const niche of ['salmon_guide', 'elk_guide', 'fishing_outdoor', 'supplements', 'food_beverage']) {
    if (NICHE_KEYWORDS[niche].some((kw) => hay.includes(kw))) return niche;
  }
  return 'dtc_general';
}

// Hard-correct any near-miss of "griffincreative" that Claude might emit
// inside the body (e.g. in the pitch paragraph). Backstop for the verbatim
// pitch — the signature is handled by applyCanonicalSignature() and never
// trusts the model.
function enforceBrandName(text) {
  if (!text) return text;
  return text.replace(
    /\bgri[f]{1,2}[in]{0,5}\s*c\s*reative(?:\s+lab)?\b/gi,
    'griffincreative',
  );
}

// The signature is non-negotiable and 100% deterministic, so we never let
// the model write it. We slice the body at the locked closing question
// ("sound good?") and append a canonical signature ourselves. This is
// bulletproof against any spelling typo Claude tries.
const CANONICAL_SIGNATURE = '\n\ngabriel\ngriffincreative\ngriffincreativelab.com';

function applyCanonicalSignature(body) {
  if (!body) return CANONICAL_SIGNATURE.trimStart();
  const trimmed = body.trimEnd();
  // Locate the locked close — case-insensitive, last occurrence wins.
  const closeRegex = /sound good\?/gi;
  let lastMatch = null;
  let m;
  while ((m = closeRegex.exec(trimmed)) !== null) {
    lastMatch = m;
  }
  if (!lastMatch) {
    // Close was somehow missing — just append signature at the end.
    return trimmed + CANONICAL_SIGNATURE;
  }
  const cutoff = lastMatch.index + lastMatch[0].length;
  return trimmed.slice(0, cutoff) + CANONICAL_SIGNATURE;
}

// Build the Claude prompt with lead data filled in. resolvedNiche drives the
// fallback hook; productContext drives the product-specific paragraph 2.
function buildPrompt(lead, { productContext = '', resolvedNiche = '' } = {}) {
  const cleanCompany = sanitizeCompanyName(lead.company_name);
  const niche = resolvedNiche || lead.niche || '';
  return COLD_EMAIL_PROMPT
    .replace('{{subject_line}}', subjectForNiche(niche, cleanCompany))
    .replace(/{{first_name}}/g, lead.first_name || '')
    .replace(/{{job_title}}/g, lead.job_title || '')
    .replace(/{{company_name}}/g, cleanCompany)
    .replace(/{{company_city}}/g, lead.company_city || '')
    .replace(/{{company_state}}/g, lead.company_state || '')
    .replace(/{{niche}}/g, niche)
    .replace(/{{product_context}}/g, productContext || '(none found — use the niche hook)')
    .replace('{{pitch_block}}', pitchForNiche(niche, lead.id, cleanCompany, lead.company_state));
}

// Parse Claude's JSON response (strip any markdown fences if Claude adds them)
function parseClaudeJson(text) {
  if (!text) throw new Error('Empty response from Claude');
  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  const first = cleaned.indexOf('{');
  const last = cleaned.lastIndexOf('}');
  if (first !== -1 && last !== -1 && last > first) {
    cleaned = cleaned.slice(first, last + 1);
  }
  return JSON.parse(cleaned);
}

// Generate the personalized email via Claude. Scrapes the brand's site for
// product context and classifies its niche first, then returns both alongside
// the email so the caller can write the resolved niche back to Supabase.
async function generateEmail(lead) {
  const productContext = await fetchProductContext(lead);
  const resolvedNiche = inferNiche(lead, productContext);
  const prompt = buildPrompt(lead, { productContext, resolvedNiche });
  const msg = await claude.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 500,
    messages: [{ role: 'user', content: prompt }],
  });
  // content[0] isn't reliably the text block — some model versions return a
  // "thinking" block first by default (caught live in draft-prospect-config.js,
  // 2026-10-06). Find the text block by type instead of assuming position.
  const textBlock = msg.content.find((b) => b.type === 'text');
  if (!textBlock) throw new Error(`Claude response had no text block (got: ${msg.content.map((b) => b.type).join(', ')})`);
  const text = textBlock.text;
  const parsed = parseClaudeJson(text);
  if (!parsed.subject || !parsed.body) {
    throw new Error('Claude returned malformed email (missing subject or body)');
  }
  // Post-process: scrub any brand-name typos Claude wrote in the body,
  // then strip whatever signature Claude appended and replace with the
  // canonical one. The signature is deterministic and never trusted to AI.
  parsed.subject = enforceBrandName(parsed.subject);
  parsed.body = enforceBrandName(parsed.body);
  parsed.body = applyCanonicalSignature(parsed.body);
  parsed.resolvedNiche = resolvedNiche;
  parsed.productContext = productContext;
  return parsed;
}

// MIME-encode a header value if it contains non-ASCII characters (RFC 2047).
// Required for Subject lines with em dashes, smart quotes, emojis, etc.
function encodeMimeHeader(value) {
  // eslint-disable-next-line no-control-regex
  if (/^[\x00-\x7F]*$/.test(value)) return value;
  const base64 = Buffer.from(value, 'utf-8').toString('base64');
  return `=?utf-8?B?${base64}?=`;
}

// Generate a deterministic RFC 2822 Message-ID we control, so follow-ups can
// thread against it via In-Reply-To / References without an extra API fetch.
function generateMessageId(fromEmail) {
  const domain = (fromEmail && fromEmail.split('@')[1]) || 'griffincreativelab.com';
  const rand = Math.random().toString(36).slice(2);
  return `<${Date.now()}.${rand}@${domain}>`;
}

// Plain text -> a minimal HTML email, turning the one CTA url into a button.
// The plain-text part is always sent too, so text-only clients see the url.
function textToHtml(body, cta) {
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const para = (t) => `<p style="margin:0 0 14px">${esc(t).replace(/\n/g, '<br>')}</p>`;
  const button =
    `<p style="margin:22px 0"><a href="${esc(cta ? cta.url : '')}" ` +
    `style="background:#ff4d00;color:#ffffff;text-decoration:none;font-weight:bold;` +
    `padding:13px 24px;border-radius:4px;display:inline-block;font-size:15px">${esc(cta ? cta.label : '')}</a></p>`;
  const html = body
    .split(/\n{2,}/)
    .map((p) => {
      if (cta && p.includes(cta.url)) {
        const rest = p.replace(cta.url, '').trim();
        return (rest ? para(rest) : '') + button;
      }
      return para(p);
    })
    .join('');
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#222222;max-width:560px">${html}</div>`;
}

const b64 = (str) => Buffer.from(str, 'utf-8').toString('base64').match(/.{1,76}/g).join('\r\n');

// Compliance footer appended to every outbound message (text + HTML parts):
// who we are, a real postal address, and a working opt-out. A reply of "stop"
// (or any negative reply) is honored: cold leads stop via check-replies'
// reply_received flag; starter-kit subscribers are removed by hand from the
// hello@ inbox (see CLAUDE notes / BACKLOG).
const EMAIL_FOOTER =
  '\n\n\u2014\nGriffin Creative Labs \u00b7 203 SE 7th St, Sublimity, OR 97385\n' +
  'Not for you? Just reply "stop" and I won\'t email you again.';

// Build raw RFC 2822 email and send via Gmail API. With `cta` ({url, label})
// the message is multipart/alternative (text + HTML with a button); without it
// it stays plain text exactly as before.
// Returns { id, threadId, rfcMessageId } so the caller can persist the thread
// + message id for later in-thread follow-ups.
async function sendEmail({ to, subject, body, cta, ctas, footer }) {
  // `ctas` (an array of {url, label}) is the Front Door Check campaign: several
  // buttons and its own footer. Everything else keeps the single `cta`.
  body = body + (footer !== undefined ? footer : EMAIL_FOOTER);
  const fromEmail = process.env.GMAIL_FROM_EMAIL;
  const fromName = process.env.GMAIL_FROM_NAME;

  const fromHeader = `${encodeMimeHeader(fromName)} <${fromEmail}>`;
  const subjectHeader = encodeMimeHeader(subject);
  const rfcMessageId = generateMessageId(fromEmail);

  const headers = [
    `From: ${fromHeader}`,
    `To: ${to}`,
    `Subject: ${subjectHeader}`,
    `Message-ID: ${rfcMessageId}`,
    'MIME-Version: 1.0',
  ];

  let message;
  if (cta || ctas) {
    const boundary = `=_gc_${Math.random().toString(36).slice(2)}`;
    headers.push(`Content-Type: multipart/alternative; boundary="${boundary}"`);
    message =
      headers.join('\r\n') + '\r\n\r\n' +
      `--${boundary}\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(body)}\r\n` +
      `--${boundary}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(ctas ? fdcOut.ctasToHtml(body, ctas) : textToHtml(body, cta))}\r\n` +
      `--${boundary}--`;
  } else {
    headers.push('Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64');
    message = headers.join('\r\n') + '\r\n\r\n' + b64(body);
  }

  const encoded = Buffer.from(message)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const result = await gmail.users.messages.send({
    userId: 'me',
    requestBody: { raw: encoded },
  });

  return { ...result.data, rfcMessageId };
}

// ============================================================
// Elk outfitter email: a fixed, short, personal ask (2026-10-21).
// No AI writing, no link in the first email. It asks one question ("Want me to
// send them over?") and the follow-ups (send-followups.js) carry the signup
// link. A "yes" reply is answered by hand with the starter-kit link.
// ============================================================
const ELK_ASK = 'Want me to send them over?';
const STATE_FULL = {
  OR: 'Oregon', ID: 'Idaho', MT: 'Montana', WA: 'Washington', CA: 'California', WY: 'Wyoming', CO: 'Colorado', UT: 'Utah',
};
function stateFull(raw) {
  const t = String(raw || '').trim();
  if (STATE_FULL[t.toUpperCase()]) return STATE_FULL[t.toUpperCase()];
  const hit = Object.values(STATE_FULL).find((n) => n.toLowerCase() === t.toLowerCase());
  return hit || 'the West';
}
function elkFirstName(lead) {
  const n = String(lead.first_name || '').trim().split(/\s+/)[0];
  return /^[A-Za-z'’-]{2,}$/.test(n) ? n : 'there';
}
function buildElkEmail(lead) {
  const company = sanitizeCompanyName(lead.company_name).replace(/[,.;\s]+$/, '') || 'your outfit';
  const state = stateFull(lead.company_state);
  // The season-calendar guide has all eight states' application dates filled in.
  const dates = state === 'the West' ? "your state's application dates" : `${state}'s application dates`;
  const body =
    `Hey ${elkFirstName(lead)},\n\n` +
    `I came across ${company} while looking at hunting outfitters in ${state}. I'm Gabriel with Griffin Creative Labs, a marketing agency that works with outfitters in the West.\n\n` +
    `I put together five free marketing guides for outfitters:\n` +
    `- Setting up and editing your Google Business Profile\n` +
    `- A rebooking email sequence for past hunters\n` +
    `- A marketing season calendar, with ${dates} filled in\n` +
    `- A review system to run after every hunt\n` +
    `- Getting found on Google\n\n` +
    `${ELK_ASK} Just reply "send" and I will.\n\n` +
    `Gabriel\nGriffin Creative Labs`;
  return { subject: `Guides for ${company}`, body, resolvedNiche: 'elk_guide', productContext: '' };
}

// Tip opener (2026-11-02): when the lead's own home page shows one clear, checkable
// gap (no 2027 dates, no reviews, a title that doesn't say elk, no description),
// the email leads with a free fix for it and a "Book a 15-minute call" button.
// It keeps ELK_ASK so send-followups.js treats it like the standard email.
// Any miss (no site, unreadable, nothing wrong, kill switch) returns the standard
// email, so a bad site can never block a send.
async function buildElkEmailForLead(lead) {
  // The site tip talks about elk (title, description). Outfitters who hunt other game
  // (company_industry 'Hunting Outfitter (non-elk)') get the standard email instead.
  if (/non-elk|^hunting outfitter/i.test(lead.company_industry || '')) return buildElkEmail(lead);
  try {
    const company = sanitizeCompanyName(lead.company_name).replace(/[,.;\s]+$/, '') || 'your outfit';
    const state = stateFull(lead.company_state);
    const stateName = state === 'the West' ? '' : state;
    const tip = await tipForSite(lead.company_website, { company, state: stateName });
    if (tip) {
      const datesPhrase = stateName ? `${stateName}'s application dates` : "your state's application dates";
      const email = buildTipEmail({ firstName: elkFirstName(lead), company, datesPhrase, tip });
      return { ...email, resolvedNiche: 'elk_guide', productContext: '' };
    }
  } catch {
    // fall through to the standard email
  }
  return buildElkEmail(lead);
}

// Sleep helper
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const randomDelay = () =>
  Math.floor(Math.random() * (DELAY_MS_MAX - DELAY_MS_MIN)) + DELAY_MS_MIN;

// ============================================================
// Main handler
// ============================================================
module.exports = async (req, res) => {
  runStarted = Date.now();
  // Bearer token auth (prevents random people from triggering this)
  const authHeader = req.headers.authorization || '';
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  // Optional: ?dry_run=1 generates emails but doesn't send (for testing)
  const dryRun = req.query?.dry_run === '1';

  // Optional: ?limit=N caps the batch size (useful for fast dry-run tests).
  // Defaults to BATCH_SIZE (50). Clamped 1..BATCH_SIZE.
  const rawLimit = parseInt(req.query?.limit, 10);
  let batchLimit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(BATCH_SIZE, rawLimit))
    : BATCH_SIZE;

  try {
    // Daily cap: how many first emails already went out in the last 20 hours?
    if (!dryRun) {
      const { count: sentRecently, error: capError } = await supabase
        .from('outreach_leads')
        .select('id', { count: 'exact', head: true })
        .gte('sent_at', new Date(Date.now() - DAILY_WINDOW_MS).toISOString());
      if (capError) {
        return res.status(500).json({ error: 'Supabase cap check failed', detail: capError.message });
      }
      const remaining = BATCH_SIZE - (sentRecently || 0);
      if (remaining <= 0) {
        return res.status(200).json({
          success: true,
          message: `Daily cap reached (${sentRecently} sent in the last 20 hours)`,
          sent: 0,
          timestamp: new Date().toISOString(),
        });
      }
      batchLimit = Math.min(batchLimit, remaining);
    }

    // Pull next batch of queued leads. elk_guide leads are included: their
    // email is the opt-in guide pitch (CTA button to /starter-kit.html), and
    // the follow-up + drip crons in vercel.json take it from there.
    // (The old exclusion was lifted 2026-10-13.)
    const { data: leads, error: fetchError } = await supabase
      .from('outreach_leads')
      .select('*')
      .eq('status', 'queued')
      .order('created_at', { ascending: true })
      .limit(batchLimit);

    if (fetchError) {
      return res.status(500).json({ error: 'Supabase fetch failed', detail: fetchError.message });
    }

    if (!leads || leads.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No queued leads to process',
        sent: 0,
        timestamp: new Date().toISOString(),
      });
    }

    const results = { sent: 0, failed: 0, dry_run: dryRun, errors: [], drafts: [] };

    for (const lead of leads) {
      if (overBudget()) {
        results.stopped_for_time = true;
        break;
      }
      try {
        // Generate personalized email (also scrapes site + classifies niche)
        const isElkTemplate = lead.niche === 'elk_guide';
        const isFdc = fdcOut.isFdcLead(lead);
        let fdcCtas = null;
        let built;
        if (isFdc) {
          // Front Door Check campaign: fixed copy, several buttons, no AI.
          const e = fdcOut.buildFdcEmail(lead);
          fdcCtas = e.ctas;
          built = { subject: e.subject, body: e.body, resolvedNiche: lead.niche, productContext: '' };
        } else {
          built = isElkTemplate ? await buildElkEmailForLead(lead) : await generateEmail(lead);
        }
        const { subject, body, resolvedNiche, productContext, cta: elkCta } = built;

        if (dryRun) {
          // Don't actually send — just capture the draft for inspection
          results.drafts.push({
            lead_id: lead.id,
            email: lead.email,
            company_name: lead.company_name,
            resolved_niche: resolvedNiche,
            product_context: productContext || '(none found)',
            subject,
            body,
          });
        } else {
          // Send the email (returns Gmail thread id + the Message-ID we set)
          const isGuide = NICHE_PITCH[resolvedNiche] === 'guide';
          const sendResult = await sendEmail({
            to: lead.email,
            subject,
            body,
            ...(isFdc
              ? { ctas: fdcCtas, footer: fdcOut.fdcFooter() }
              : { cta: elkCta || (isGuide && !isElkTemplate ? { url: signupUrl(lead.id), label: GUIDE_CTA_LABEL } : null) }),
          });

          // Schedule the first follow-up 3 days out (4 for the Front Door Check
          // campaign). The follow-up job threads against gmail_thread_id +
          // rfc_message_id and auto-stops on reply.
          const nextFollowup = new Date(Date.now() + (isFdc ? 4 : 3) * 24 * 60 * 60 * 1000);

          // Update Supabase: mark as sent, save the content, and write back the
          // niche we resolved from the live site so per-niche reporting is real.
          const { error: updateError } = await supabase
            .from('outreach_leads')
            .update({
              status: 'sent',
              sent_at: new Date().toISOString(),
              email_subject: subject,
              email_body: body,
              niche: resolvedNiche,
              gmail_thread_id: sendResult.threadId || null,
              rfc_message_id: sendResult.rfcMessageId || null,
              followup_stage: 0,
              next_followup_at: nextFollowup.toISOString(),
            })
            .eq('id', lead.id);

          if (updateError) {
            results.failed++;
            results.errors.push({
              lead_id: lead.id,
              stage: 'supabase_update',
              error: updateError.message,
            });
            continue;
          }

          results.sent++;
        }

        // Throttle between sends to avoid Gmail rate flags.
        // Skip on the last iteration AND skip entirely during dry-run
        // (nothing is being sent, so no rate limit to respect).
        if (!dryRun && lead !== leads[leads.length - 1]) {
          await sleep(randomDelay());
        }
      } catch (err) {
        results.failed++;
        results.errors.push({
          lead_id: lead.id,
          email: lead.email,
          stage: 'generate_or_send',
          error: err.message,
        });
      }
    }

    console.log('send-outreach', JSON.stringify({ batch: leads.length, sent: results.sent, failed: results.failed, errors: results.errors.slice(0, 5), stopped_for_time: Boolean(results.stopped_for_time) }));
    return res.status(200).json({
      success: true,
      batch_size: leads.length,
      ...results,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};
