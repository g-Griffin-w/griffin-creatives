# Service agreements (v1.0, Dec 4 2026)

One agreement per thing we sell, all month to month where the item is monthly. Source: `lib/contracts.js` (scope, fees, clauses). Build: `node scripts/build-contracts.js` writes `contracts/*.html` (noindex, not in the sitemap). PDFs for emailing are in `contracts/pdf/` (regenerate with headless Chrome `--print-to-pdf` after any change).

| Item | Price | Type |
|---|---|---|
| Foundation Plan | $497/mo + $500 setup | month to month |
| Growth Plan | $997/mo + $500 setup | month to month |
| Complete Plan | $1,397/mo + $750 setup | month to month |
| Google Rank Build | $447/mo | month to month |
| Practice Assessment | $397 | one time |
| Deep Assessment | $1,497 | one time |
| Website Audit | $297 | one time |

Live links: https://www.griffincreativelab.com/contracts/<file>.html (index at /contracts/).

## How to use
Send the link or the PDF before the sale. The client accepts by typing their name and date, replying "I agree" from the email on the order, or paying the first invoice after receiving it. Then they pay through the Stripe Buy Now link. Keep the "I agree" email or the signed PDF.

## Choices I made that Gabriel should confirm
- Cancel any time by email; service runs to the end of the paid month; no refund of the current month; setup fee refundable before work begins (all match terms.html).
- If we end a plan without cause we refund the unused part of the month. We may end with 30 days' notice. Price changes need 30 days' notice.
- Failed payment: 5 business days to fix before work pauses.
- Complete plan's 4 website hours do not roll over. Rank Build searches are "a set we agree at the start" (no number). Rank Build has no setup fee.
- Liability cap: amount paid in the prior 3 months (monthly) or the fee (one time). Oregon law, Marion County courts.
- Text assistant is described as a pilot, switchable off by email. No PHI; HIPAA agreement only if ever needed and signed.
- NOT lawyer-reviewed (Gabriel declined review Dec 2 for the website terms). The Growth and Complete text assistant, any dental patient messaging, and the liability wording are where a lawyer would matter most.
