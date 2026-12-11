# Offer and pricing (v1, Dec 1 2026). All prices are starting hypotheses to test, not market data. Gabriel sets the final numbers.

## The shape (decided Dec 1)
1. **Assessment is the draw.** Two tiers. Cheaper one gives a 30-day roadmap. Deeper one costs more and gives a 90-day roadmap.
2. **After the assessment we pitch the fixes** as monthly services, filling the gaps the assessment found.
3. Niches: independent dental practices and insurance agencies (brokerages fold in). States: Oregon, California, Hawaii. Hawaii is 2 hours behind Pacific in winter (3 in summer), so Hawaii business hours land at about 11am to 5pm PT.

## Assessments
| | **Starter Assessment** | **Deep Assessment** |
|---|---|---|
| Starting price | **$397** | **$1,497** |
| Based on | Public information + a short owner questionnaire | Everything in Practice + owner interview + their own aggregate numbers (counts only, no client or patient records) |
| Website | Website check (mobile, tap-to-call, key pages, search listing) | Full page-by-page website audit |
| Google rank | n/a | Rank baseline: where they show today for the searches that matter |
| Scorecard | 4 areas (found, answered, followed up, converts) | 8 areas |
| Roadmap | **30-day** | **90-day** |
| Walkthrough | 30 minutes | 60 minutes + a 30-day progress check |
| Delivered in | 3 business days | 7 business days |

## Standalone and add-ons (added Dec 1, evening)
| | Price | Notes |
|---|---|---|
| **Website Audit** (one time) | **$297** | Full page-by-page audit, ranked fix list, short walkthrough. Entry product for someone not ready for an assessment. Option: credit it toward an assessment booked within 30 days. |
| **Google Rank Build** (add-on) | **$447/mo** | Local ranking work (profile, pages, listings, reviews) plus a monthly rank report. Included in Growth and Complete. |
| **Missed-Call Text Assistant** (on its own, pilot) | **$799 to start, then $299/mo** | AI assistant texts missed callers, answers from approved facts, emails you a ready-to-call lead. $799 = $500 setup + first month. Included in Growth and Complete. |
Never promise a ranking. Local rankings usually take a few months to move, so we track and report where they show up. Consider a 3-month minimum on Rank Build; the site currently says month to month.

## Monthly services (pitched after the assessment)
| | **Foundation** | **Growth** | **Complete** |
|---|---|---|---|
| Starting price | **$497/mo** | **$997/mo** (was $897) | **$1,397/mo** (was $1,497) |
| Setup (one time, includes a website audit) | $500 | $500 | $750 |
| Google profile management (posts, photos, hours, Q&A) | yes | yes | yes |
| Review requests and review replies | yes | yes | yes |
| Automated email sequences | 1 (recall or renewal) | 2 | 3 |
| Google Rank Build | add-on $447 | yes | yes |
| Missed-call text-back and AI text replies (pilot) | | yes | yes |
| Website changes from the audit (up to 4 hrs/mo) | | | yes |
| AI voice receptionist | not offered yet (Dec 1 decision: text only for now) | | |
| Monthly one-page scorecard | yes | yes | yes + quarterly review |

Niche versions: for dentists the email sequences are patient recall and reactivation; for insurance agencies they are renewal reminders and cross-sell. The assessment tells us which gaps matter, so we only sell what the findings support.

## What it costs us to deliver (from vendor pricing found Dec 1; vendor figures conflict, so confirm before buying)
- **Text:** Twilio about $0.0079 per message plus a small monthly number fee; AI reply cost is cents. About $10 to $30 a month at normal volume. GoHighLevel is $97 to $497 a month if we used a platform instead.
- **Voice, build on a platform:** Retell about $0.07 to $0.31 a minute all-in (self-serve HIPAA agreement); Vapi about $0.08 to $0.20 a minute. At 300 minutes a month that is roughly $20 to $95.
- **Voice, off the shelf:** Goodcall $79/mo, Rosie $49/mo for 250 min, Smith.ai AI about $95+/mo, CloudTalk $99/mo for 200 min, Allo about $32 to $45 (+$50 for a HIPAA agreement), Dentina $299 to $399 per location, Weave from $199 (dental), Sonant about $99 to $349 (insurance, quote-based).
- **Rank Build tools (unverified estimates, confirm before buying):** local rank trackers and citation tools commonly run about $30 to $100 a month; the real cost is about 4 to 6 hours of our time a month.
- **Our time:** about 2 to 4 hours a month per client for Foundation; more for Growth and Complete during setup.
Estimated tool cost per client: Foundation $20 to $40, Growth $50 to $120, Complete $120 to $250. Time is the real constraint, not software.

## AI receptionist recommendation
1. **Launch with text only:** missed-call text-back and AI text replies. Cheapest, no spoken-recording issues, built on our own stack (Twilio + Make + Claude).
2. **Voice later, as a pilot on a vendor platform** (Retell or Vapi), billed to the client at cost plus a margin. Not built from scratch.
3. **Insurance agencies first for the pilot.** Dentists need a signed HIPAA agreement with every vendor that touches patient messages; confirm that before piloting there.
4. **Always disclose.** The call or text says it is an automated assistant. California requires consent from everyone on a recorded call. Not legal advice; a lawyer should review before launch.
5. The AI never gives insurance, medical or legal advice, never quotes a price it was not given, and hands off to a human on anything unclear. See AGENT-RULES.md.
