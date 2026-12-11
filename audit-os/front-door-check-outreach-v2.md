# SUPERSEDED Dec 11 2026 (v3). Gabriel: there is no free offer right now. Live wording is in lib/fdc-outreach.js and sells ONLY the $397 Starter Assessment (day 0: assessment + example report buttons; day 4: example report; day 8: assessment, last note). Subjects: A 'A business assessment for {Agency}', B '{Agency}: where are you losing new clients?'. The text below is the old v2 (free scorecard) kept for history only.

# Cold email v2. Approved by Gabriel and switched on Dec 11 2026. Code: lib/fdc-outreach.js. Tests: node scripts/test-fdc-outreach.js

Why: about 200 automatic emails went out Dec 4 to Dec 11 with the v1 wording and none got a positive reply (2 said "stop", 1 was an auto-reply). v1 opens with who we are, not with their problem, has two asks (check, then $397), and gives no proof. v2 opens with one question about how a new customer sees them (Google, website, reaching them, follow-up), offers one free thing, and shows a finished example with dollars.

Rules kept: no claim about the recipient's site, no invented numbers, no promises, no urgency words, postal address and "stop" line in the footer (added by code), every link is a button, fixed copy (no AI).

## Subjects (two variants, split by lead id odd/even; the subject is already saved on each lead so replies can be compared)
Insurance: A "What does a new client see when they search {Agency}?"   B "{Agency}: a quick question about your front door"
Dental:    A "What does a new patient see when they search {Practice}?"   B "{Practice}: a quick question about your front door"
(No company name on file: A only.)

## Email 1 (day 0), insurance. Sells the assessment's whole front door, not any one fix.
Hello,

When was the last time someone checked {Agency} from a new client's side? Your Google listing, your website on a phone, what happens when they call or fill out a form, and whether anyone follows up.

That path is what I check for independent agencies in {State}. I turned it into a free 10-minute scorecard: twenty yes or no questions, a score out of 100, and your first fix. It works from your phone and never asks about your clients or policies.

[BUTTON: Take the free scorecard]

Want to see a finished one first? Here is an example for a made-up agency, with a score, what to fix first, and what gaps like these could cost, in dollars.

[BUTTON: See the example report]

Gabriel
Griffin Creative Labs · Sublimity, Oregon

## Email 1 (day 0), dental
Same shape. First line: "When was the last time someone checked {Practice} from a new patient's side?" Then: "...your Google listing, your website on a phone, what happens when they call or ask for an appointment, and whether anyone follows up." Scorecard line ends "never asks about your patients." Example line: "an example for a made-up practice."

## Follow-up 1 (day 4, same thread): a free gift, not a nudge
Hello, in case it is useful even if you skip the scorecard: a short guide to getting your Google profile and reviews in shape. About an hour to set up, free.

[BUTTON: Read the Google profile guide]   (/guides/insurance-google-profile-and-reviews.html or /guides/dental-google-profile-and-reviews.html)

Gabriel
Griffin Creative Labs · griffincreativelab.com

## Follow-up 2 (day 8, last note): the assessment, once
Hello, last note from me. If you would rather have it done for you: the Starter Assessment is a written review of your {agency | practice} from the outside, scored the same way every time, with a ranked 30-day plan. It is $397 and takes about three business days.

[BUTTON: See the Starter Assessment]

Thanks for reading.
Gabriel
Griffin Creative Labs · griffincreativelab.com

## Free pieces, in the order they appear
1. Example report with dollars (new link; needs the insurance example hosted at /examples/insurance-assessment.html, noindex; dental already hosted at /examples/practice-assessment.html)
2. Front Door Check (existing: /front-door-check-insurance-agencies.html, /front-door-check-dentists.html)
3. Google profile and reviews guide (existing; used as the day-4 gift)
Not in the emails, still available on a call: the missed-call playbook and the other guides. Rule (Gabriel, Dec 11): cold calls and emails sell the assessment only. Fix pitches, including the text assistant, come after the assessment is done.

## What was switched on (Dec 11)
- lib/fdc-outreach.js: the subjects, bodies and follow-ups above. Subject A/B is by lead id (even = A, odd = B).
- Hosted examples/insurance-assessment.html (noindex, made-up agency, cost section moved up). The dental example is the existing /examples/practice-assessment.html.
- Leads already emailed with v1 get the new day-4 and day-8 follow-ups (they are generic enough to follow v1).
- Compare reply rates by subject once about 150 sends per variant are in (the subject is saved on each lead in outreach_leads.email_subject).
