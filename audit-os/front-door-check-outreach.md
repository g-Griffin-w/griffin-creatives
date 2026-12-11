# Front Door Check: cold email (one shared draft for dentists and insurance agencies)

> **Dec 11 2026: the email wording below is the OLD v1.** The live wording is v2, see `audit-os/front-door-check-outreach-v2.md` and `lib/fdc-outreach.js`. The sending rules below (queueing, limits, follow-up timing, footer) still apply.

Nothing sends until Gabriel turns it on. Why this replaced the "three things I noticed" email: it makes no claims about the recipient's website, so nothing in it can be wrong.

## How it runs (built Dec 2 2026, switched OFF until approved)
- Prospects are queued in Supabase `outreach_leads` with niche `dental_independent` or `insurance_independent` (`scripts/queue-fdc-prospects.js`, dry run by default, `--apply` to queue).
- `api/send-outreach.js` sends up to 50 first emails per day (raised from 25 on Dec 11 2026), weekdays at 9am Pacific (cron `0 17 * * 1-5` UTC; a second weekday run at 21:00 UTC tops up whatever the first run did not finish).
- `api/send-followups.js` sends the day-4 and day-8 follow-ups in the same thread. Any reply (or "stop") ends the sequence; someone who takes the Front Door Check also ends it.
- Emails come from `lib/fdc-outreach.js` (fixed text, no AI).
- Footer: every email ends with the business street address (203 SE 7th St, Sublimity, OR 97385) and a reply-"stop" line, as US commercial-email law requires. Chosen by Gabriel Dec 2 2026. `OUTREACH_MAILING_ADDRESS` in Vercel overrides it (e.g. a PO Box later).

## Email 1 (day 0), same for both niches; only the two links differ by niche
Subject: A free 10-minute check for {{company}}'s front door

Hello,

I'm Gabriel with Griffin Creative Labs, a small team in Sublimity that helps independent local businesses, like dental practices and insurance agencies, get found and followed up with in Oregon.

I put together a free 10-minute self-check: twenty yes or no questions about how new customers find, reach and book with your business. You get a score out of 100 and a short list of what to fix first. It works from your own phone, and it never asks for patient, client or customer information.

[BUTTON: Take the Front Door Check]

If you take it, I would love to hear how you scored. Just reply with your result if it is convenient, and I will tell you what I would fix first.

Or, if you would rather skip the self-check and have it done for you: the Starter Assessment is a written review of your business from the outside, scored the same way every time, with a ranked 30-day roadmap of what to fix first. It is $397 and takes about three business days.

[BUTTON: See the Starter Assessment]

Either way, I hope it saves you some time.

Gabriel
Griffin Creative Labs · griffincreativelab.com (clickable link)
(footer: postal address, then: Reply "stop" and I won't email again.)

Links: dentists use /front-door-check-dentists.html and /dentists.html#assessment; insurance agencies use /front-door-check-insurance-agencies.html and /insurance-agencies.html#assessment.

## Follow-up 1 (day 4)
Subject: Re: (same thread)

Hello, quick follow-up in case this got buried. The Front Door Check takes about ten minutes and the score is for you alone. If you already took it, I would love to hear your result.

[BUTTON: Take the Front Door Check]

Gabriel
Griffin Creative Labs · griffincreativelab.com

## Follow-up 2 (day 8, last note)
Hello, I will leave it here so I am not cluttering your inbox. The check is yours any time:

[BUTTON: Take the Front Door Check]

Thanks for reading.

Gabriel
Griffin Creative Labs · griffincreativelab.com

## When someone takes the check
- They can email their score from the result page (a pre-filled message to hello@), or reply to the score email they receive. When a reply comes in, answer by hand with what you would fix first, and offer the Starter Assessment ($397) or a 15-minute call (Buy Now / Book a Call First). Do not pitch the monthly plans until after an assessment.
- If they ask for the score email, they also get guides 2 to 4 every two days, then one assessment pitch.

## First batch (ready, not queued)
`leads-work/outreach/fdc-prospects.json`: 11 Salem dental practices with a public practice mailbox and 5 Salem independent insurance agencies (emails found on their own sites). Vendor and patient-care mailboxes are excluded. To queue: `node scripts/queue-fdc-prospects.js leads-work/outreach/fdc-prospects.json --apply` (needs the Supabase keys from `.env.local`).

## Rules (AGENT-RULES.md)
Plain and short, buttons for every link, no HIPAA or association claims, no "LLC", greeting "Hello," unless the owner is certain, 25 a day, pause if bounces pass 5% or anyone replies angry, never email anyone who said stop.
