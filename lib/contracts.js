// Service agreements for every item we sell (Foundation, Growth, Complete,
// Google Rank Build, Missed-Call Text Assistant, Starter Assessment, Deep Assessment,
// Website Audit).
// Rendered to contracts/*.html by scripts/build-contracts.js.
//
// Monthly plans are month to month: no minimum term, cancel any time by email,
// service runs to the end of the month already paid. This matches terms.html
// (the website Terms of Service) on refunds and cancelling.
//
// Scope text comes from PRICING-AND-OFFER.md and the plan cards on
// dentists.html / insurance-agencies.html. Change a price or an inclusion here
// and the same change must be made on those pages and in Stripe.
//
// NOT lawyer-reviewed. Gabriel decided on Dec 2 2026 to go without legal review
// for the website terms; the same applies here unless he says otherwise.

const VERSION = '1.0';
const VERSION_DATE = 'December 4, 2026';

const TEXTBACK_LINE = 'Missed-call text assistant (pilot): when you miss a call, an automated AI assistant texts the caller, answers simple questions using only information you have approved, collects what they need and when to call, and emails it to you. We test it with you before it goes live';

const SERVICES = {
  foundation: {
    file: 'foundation-plan',
    name: 'Foundation Plan',
    kind: 'monthly',
    tagline: 'Get found and get reviews.',
    fee: '$497 per month',
    setup: '$500 one time (includes a website audit)',
    included: [
      'Google Business Profile management: posts, photos, hours and Q&A, kept current on a schedule we agree with you',
      'Review requests to your customers, and drafted replies to the reviews you receive',
      'One automated email sequence (for a dental practice, patient recall or reactivation; for an insurance agency, renewal reminders), written by us and approved by you before it goes live',
      'A one-page monthly scorecard: what we did, what changed, where you show up, and what is next',
    ],
    note: 'Google Rank Build can be added for $447 per month under its own agreement.',
    flags: { reviews: true, messages: true },
  },
  growth: {
    file: 'growth-plan',
    name: 'Growth Plan',
    kind: 'monthly',
    tagline: 'Rank higher, and text back the calls you miss.',
    fee: '$997 per month',
    setup: '$500 one time (includes a website audit)',
    included: [
      'Google Business Profile management: posts, photos, hours and Q&A, kept current on a schedule we agree with you',
      'Review requests to your customers, and drafted replies to the reviews you receive',
      'Google Rank Build: local ranking work (your Google profile, pages, listings and reviews) with a monthly report of where you show up for a set of local searches we agree with you at the start',
      TEXTBACK_LINE,
      'Two automated email sequences, written by us and approved by you before they go live',
      'A one-page monthly scorecard',
    ],
    note: '',
    flags: { reviews: true, messages: true, texts: true },
  },
  complete: {
    file: 'complete-plan',
    name: 'Complete Plan',
    kind: 'monthly',
    tagline: 'The full front door.',
    fee: '$1,397 per month',
    setup: '$750 one time (includes a website audit)',
    included: [
      'Google Business Profile management: posts, photos, hours and Q&A, kept current on a schedule we agree with you',
      'Review requests to your customers, and drafted replies to the reviews you receive',
      'Google Rank Build: local ranking work (your Google profile, pages, listings and reviews) with a monthly report of where you show up for a set of local searches we agree with you at the start',
      TEXTBACK_LINE,
      'Up to 4 hours each month of website changes from your website audit fix list. Hours not used in a month do not carry over',
      'Three automated email sequences in total, written by us and approved by you before they go live',
      'A one-page monthly scorecard, plus a quarterly review',
    ],
    note: '',
    flags: { reviews: true, messages: true, texts: true, web: true },
  },
  rank: {
    file: 'google-rank-build',
    name: 'Google Rank Build',
    kind: 'monthly',
    tagline: 'Local ranking work, tracked and reported every month.',
    fee: '$447 per month',
    setup: 'None unless written in the order above',
    included: [
      'Local ranking work: your Google Business Profile, the pages that support it, your local listings and your reviews',
      'A monthly report of where you show up for a set of local searches we agree with you at the start',
    ],
    note: 'This is an add-on to a plan that does not already include it (the Growth and Complete plans include it). Nobody can promise a specific Google ranking, and we do not. Local rankings usually take a few months to move.',
    flags: { reviews: true },
  },
  textback: {
    file: 'missed-call-text-back',
    name: 'Missed-Call Text Assistant',
    kind: 'monthly',
    tagline: 'Text back the calls you miss, and get a lead ready to call.',
    fee: '$299 per month',
    setup: '$500 one time, charged with your first month, so your first payment is $799',
    included: [
      'A texting number set up for your business, which your phone forwards unanswered calls to',
      TEXTBACK_LINE,
      'Callers can also leave a voicemail, which is typed up and emailed to you',
      'No missed-call texts between 9 pm and 8 am. If a caller texts you at night, the assistant does answer',
      'A report page showing your missed calls, texts sent, replies and leads each month',
    ],
    note: 'While forwarding is on, unanswered calls go to the texting number instead of your usual voicemail. The assistant is automated and can make mistakes, so please read what it sends you. The Growth and Complete plans already include this service.',
    flags: { texts: true },
  },
  practice: {
    file: 'practice-assessment',
    name: 'Starter Assessment',
    kind: 'once',
    tagline: 'A written review of how your business is found, answered and followed up.',
    fee: '$397 one time',
    setup: 'None',
    included: [
      'A review built from public information and a short owner questionnaire',
      'A website check: mobile view, tap-to-call, key pages and your search listing',
      'A scorecard across four areas: found, answered, followed up, converts',
      'A ranked 30-day roadmap of what to fix first',
      'A 30-minute walkthrough call',
    ],
    note: 'Delivered about 3 business days after your call and your completed questionnaire.',
    flags: {},
  },
  deep: {
    file: 'deep-assessment',
    name: 'Deep Assessment',
    kind: 'once',
    tagline: 'The Starter Assessment, plus the numbers and a 90-day plan.',
    fee: '$1,497 one time',
    setup: 'None',
    included: [
      'A review built from public information, a short owner questionnaire, an owner interview and your own aggregate numbers (totals and counts only, never individual client or patient records)',
      'A full page-by-page website audit',
      'A rank baseline: where you show up today for the local searches that matter',
      'A scorecard across eight areas',
      'A ranked 90-day roadmap',
      'A 60-minute walkthrough call and a 30-day progress check',
    ],
    note: 'Delivered about 7 business days after your interview and the information we need from you.',
    flags: {},
  },
  audit: {
    file: 'website-audit',
    name: 'Website Audit',
    kind: 'once',
    tagline: 'A page-by-page audit of your website.',
    fee: '$297 one time',
    setup: 'None',
    included: [
      'A full page-by-page review of your website',
      'A ranked fix list',
      'A short walkthrough call',
    ],
    note: '',
    flags: {},
  },
};

// Shared terms. Each clause: { h: heading, p: [paragraphs], only?: fn(svc) }.
const isMonthly = (s) => s.kind === 'monthly';
const isOnce = (s) => s.kind === 'once';

function terms(svc) {
  const c = [];
  const add = (h, p, only) => { if (!only || only(svc)) c.push({ h, p }); };

  add('The service', [
    'Griffin Creative Labs, operated by Gabriel Wigginton in Sublimity, Oregon ("we", "us"), will provide the service described in Part A to the business named there ("you"). The service is what Part A lists. Anything else needs your written agreement (an email is enough) and may cost extra.',
  ]);

  add('Term and cancelling', [
    'This agreement is month to month. It starts on the start date in Part A and renews automatically each month, on the same day, until it is cancelled. There is no minimum term and no cancellation fee.',
    'You can cancel at any time by emailing hello@griffincreativelab.com. Service continues through the end of the month you have already paid for, and you will not be billed again. We may end the agreement with 30 days’ written notice; if we end it for any reason other than your breach, we will refund the unused part of the current month.',
  ], isMonthly);

  add('Term', [
    'This agreement starts on the start date in Part A and ends when we have delivered the work described in Part A, including any walkthrough call listed there. There is no ongoing commitment. If you would like us to keep working with you afterward, that is a separate agreement.',
  ], isOnce);

  add('Fees and payment', isMonthly(svc)
    ? [
      'Fees are in US dollars and are shown in Part A. Any setup fee is a one-time charge taken with your first payment. The monthly fee is charged each month on the same day by Stripe, which processes the payment; we never see your card number. Prices do not include taxes, which are added where the law requires.',
      'If a payment fails, we will tell you and give you 5 business days to fix it before we pause work. If we ever want to change the price of your plan, we will tell you in writing at least 30 days before the change, and you can cancel instead.',
    ]
    : [
      'The fee is in US dollars, is shown in Part A, and is charged once at checkout by Stripe, which processes the payment; we never see your card number. The price does not include taxes, which are added where the law requires.',
    ]);

  add('Refunds', isMonthly(svc)
    ? [
      'Setup fee: you can ask for a full refund any time before we begin the work. We will tell you by email when work begins. Once it has begun, the setup fee is not refundable.',
      'Monthly fee: the current month, once paid, is not refunded. To ask for a refund, email hello@griffincreativelab.com from the address you used to pay. Approved refunds go back to your original payment method.',
    ]
    : [
      'You can ask for a full refund any time before we begin the work. We will tell you by email when work begins. Once work has begun or been delivered, the fee is not refundable. To ask for a refund, email hello@griffincreativelab.com from the address you used to pay. Approved refunds go back to your original payment method.',
    ]);

  add('What we need from you', [
    'Accurate information about your business, and answers to our questions within 3 business days. Delivery dates and timelines start once we have what we need, and move if we are waiting on you.',
    'Access, where the work needs it, given through the platform’s own sharing tools (for example, adding us as a manager on your Google Business Profile). Never send us a password.',
    isMonthly(svc) ? 'Your approval, by reply email, of anything we publish or send in your name before it goes out. We will not publish or send on your behalf without it.' : '',
  ].filter(Boolean));

  add('Your information', [
    'We work from public information and from totals and answers you choose to share. Please do not send us patient health information, individual client or customer records, passwords or payment card numbers. If you send any by mistake, tell us and we will delete it.',
    'We are not your business associate under HIPAA, and we do not need or intend to receive protected health information. If a service ever requires it (for example, a patient messaging feature), we will not turn it on until you have approved it in writing and we have both signed any agreement the law requires.',
  ]);

  add('Compliance and professional rules', [
    'You remain responsible for your own advertising, communications and services meeting the rules that apply to you. For a dental practice that includes your state dental board’s advertising rules and HIPAA. For an insurance agency it includes your state insurance department’s licensing and advertising rules. We follow your approvals and flag concerns we notice, but we do not give legal, medical, tax or insurance advice, we do not quote insurance rates or sell insurance, and our assessments and audits are professional reviews, not certified audits.',
  ]);

  add('No guarantees', [
    'We will do the work carefully and honestly, but we do not promise any specific Google ranking, number of calls, patients, clients, policies or reviews, or amount of revenue. Local rankings depend on many things outside our control and usually take a few months to move.',
  ]);

  add('Reviews', [
    'We ask real customers for honest reviews. We never buy, fake, filter or offer rewards for reviews, because it breaks Google’s rules and can get your profile suspended. Replies to reviews never reveal, confirm or discuss anyone’s care, policy or account details.',
  ], (s) => s.flags.reviews);

  add('Messages we send for you', [
    svc.flags.messages
      ? 'Email sequences go only to people who have a relationship with you and have not opted out. You confirm you have the right to contact the people on any list you give us. Every email includes your business name and postal address and a way to opt out, as the law requires, and we honor opt-outs.'
      : '',
    svc.flags.texts
      ? 'The text assistant replies only to people who call or text you first, always identifies itself as an automated assistant, honors "stop" immediately, never gives medical, insurance or legal advice, never quotes a price it was not given, and hands off to your team for anything unclear. It is a pilot: we review it with you before it goes live, and you can have it switched off at any time by email. You are responsible for having the consent the law requires to message the people it contacts.'
      : '',
  ].filter(Boolean), (s) => s.flags.messages || s.flags.texts);

  add('Who owns what', [
    'You keep the reports, roadmaps, content and accounts we deliver or set up for you, and may use them however you like. We keep our own methods, templates and tools. We will not name you or share your results publicly without your permission.',
    isMonthly(svc) ? 'If the agreement ends, we will remove our access to your accounts within 5 business days of your asking, and hand over anything we built for you that lives with us.' : '',
  ].filter(Boolean));

  add('Confidentiality', [
    'Each of us will keep the other’s non-public business information confidential and use it only for this agreement, except where the law requires disclosure.',
  ]);

  add('Limits on our responsibility', [
    isMonthly(svc)
      ? 'To the extent the law allows, our total responsibility to you for any claim related to this agreement is limited to the amount you paid us in the 3 months before the claim, and we are not liable for lost profits or indirect losses.'
      : 'To the extent the law allows, our total responsibility to you for any claim related to this agreement is limited to the amount you paid us for it, and we are not liable for lost profits or indirect losses.',
    'You are responsible for claims that arise from information, content or lists you give us. Nothing here limits rights you have under the law that cannot be waived.',
  ]);

  add('Ending early for cause', [
    'Either of us may end this agreement if the other materially breaks it and does not fix the problem within 10 days of written notice.',
  ]);

  add('General', [
    'We are an independent contractor, not your employee or partner, and we may work with other clients, including others in your field. This agreement, together with the Terms of Service at griffincreativelab.com/terms.html, is the whole agreement. If they conflict, this agreement controls. Changes must be in writing (an email from both sides is enough). It is governed by the laws of the State of Oregon; we will first try in good faith to resolve any dispute by talking for 30 days, and any court case will be in Marion County, Oregon. Electronic signatures and acceptance by email are valid.',
  ]);

  return c;
}

module.exports = { VERSION, VERSION_DATE, SERVICES, terms };
