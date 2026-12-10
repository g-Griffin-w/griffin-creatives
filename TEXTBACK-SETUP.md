# Missed-call text-back: setup

What it does: a business forwards unanswered calls to a texting number. The caller gets one automated text, the business gets an email with the number to call back, replies are emailed to the business, STOP is honored, and there is a monthly report page.

Code: `lib/textback.js`, `handlers/textback.js`. Tests: `node scripts/test-textback.js`. Spec: `audit-os/TEXT-ASSISTANT-V1-SPEC.md`.

## One-time setup (Gabriel)
1. Make a Twilio account at twilio.com and add a card.
2. In Twilio, register the business for texting (called "A2P 10DLC"). Texts are blocked or unreliable until this is approved.
3. Buy a local number that does Voice and SMS.
4. In Vercel > Project > Settings > Environment Variables, add `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN`, then redeploy. Never paste these into chat.
5. In Twilio, open the number and set (both HTTP POST):
   - A call comes in: `https://www.griffincreativelab.com/api/textback-voice`
   - A message comes in: `https://www.griffincreativelab.com/api/textback-sms`

## Adding a business
Add one row to `textback_clients`: `business_name`, `twilio_number` (like `+15035550100`), `notify_email`, `timezone`. Their report page is `/api/textback-report?key=<report_key>`.
To stop service (cancelled or unpaid): set `active` to false.
Then the business asks their phone company to "forward calls when unanswered" to their texting number.

## Before selling it
- Test on your own number first, including that the caller's number comes through a forwarded call.
- Forwarded calls replace their voicemail. Tell them that before they sign.
- No dental or medical offices until a lawyer has checked HIPAA and texting rules (see the spec).
- No texts from 9 pm to 8 am (business's time zone). One text per caller per 24 hours.
- Each business will likely need its own texting registration. Confirm this in Twilio.
