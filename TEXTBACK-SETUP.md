# Missed-call text-back: setup

What it does: a business forwards unanswered calls to a texting number. The caller gets a text right away. An AI assistant finds out what they need, answers simple questions from facts the business gave us, and emails the business a ready-to-call lead. The caller can also leave a voicemail, which is typed up and emailed.

Code: `lib/textback.js` (calls, texts, rules), `lib/textback-ai.js` (what the assistant says and is allowed to say), `handlers/textback.js`.
Tests: `node scripts/test-textback.js` and `node scripts/test-textback-assistant.js`.
Practice phone (this computer only, nothing is sent): `node --env-file=.env.local scripts/textback-demo.js`, then open http://localhost:8103

## One-time setup (Gabriel)
1. Make a Twilio account at twilio.com and add a card.
2. In Twilio, register the business for texting (called "A2P 10DLC"). Texts are blocked or unreliable until this is approved.
3. Buy a local number that does Voice and SMS.
4. In Vercel > Project > Settings > Environment Variables, add `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN`, then redeploy. Never paste these into chat. (`ANTHROPIC_API_KEY` should already be there.)
5. Merge the `textback-pilot` branch into main.
6. In Twilio, open the number and set (both HTTP POST):
   - A call comes in: `https://www.griffincreativelab.com/api/textback-voice`
   - A message comes in: `https://www.griffincreativelab.com/api/textback-sms`
7. Call the number from your own phone and go through a whole conversation, including leaving a voicemail and texting STOP.

## Adding a business
Add one row to `textback_clients`: `business_name`, `twilio_number` (like `+15035550100`), `notify_email`, `timezone`, `business_info`, and set `ai_enabled` to true. Their report page is `/api/textback-report?key=<report_key>`.

`business_info` is the only thing the assistant is allowed to state as fact. Write it in plain sentences: what they do and don't do, hours, address, office phone, website, and any price they want quoted. Have the owner read it and approve it before switching on.

To stop service (cancelled or unpaid): set `active` to false.
Then the business asks their phone company to "forward calls when unanswered" to their texting number.

## What it will not do
- State a price, link or phone number that is not in `business_info` (checked in code, not just asked of the AI).
- Give medical, legal, insurance or tax advice, or book or change anything.
- Handle an emergency: it says to call 911 (988 for self-harm) and alerts the business.
- Send more than 8 texts to one caller in a day.
- Keep Social Security or card numbers. Conversations are deleted after 30 days.

## Before selling it
- Test on your own number first, including that the caller's number comes through a forwarded call, and that the voicemail email arrives.
- No dental or medical offices until a lawyer has checked HIPAA and texting rules (see the spec). Leave `ai_enabled` off for them.
- No missed-call texts from 9 pm to 8 am (business's time zone). One per caller per 24 hours. If a caller texts at night, the assistant does answer.
- Each business will likely need its own texting registration. Confirm this in Twilio.
