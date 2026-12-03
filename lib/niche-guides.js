// Free guides 2-4 for dental practices and insurance agencies (guide 1 is the
// Front Door Check, lib/front-door-check.js). Content only; scripts/build-niche-guides.js
// turns it into guides/*.html. Rules for everything here: nothing needs patient
// or client records, no promises about results, no legal, medical, tax or
// insurance advice, no quoted rates. Block types:
//   ['p', text] ['ul', [items]] ['ol', [items]] ['h3', text]
//   ['tpl', title, text]            copy-to-clipboard template
//   ['callout', kind, key, bold, text]   kind: '' | 'ok' | 'warn'
//   ['table', [headers], [[cells]]]      a cell of '_' becomes an input

const ASSESS = {
  dentists: { page: '/dentists.html#assessment', who: 'practice' },
  insurance: { page: '/insurance-agencies.html#assessment', who: 'agency' },
};

// ---------------------------------------------------------------- DENTISTS
const dentists = {
  missed: {
    slug: 'dental-missed-call-playbook', num: 2,
    title: 'The Missed-Call Playbook for Dental Practices',
    desc: 'What to say, what to text and when to call back, so a new-patient call never goes cold. Scripts for the voicemail, the missed-call text and the callback.',
    h1: 'NEVER LET A <em>NEW-PATIENT</em> CALL GO COLD.',
    lede: 'Someone who calls a dentist and gets no answer usually calls the next name on the list. Here is the small system that catches those calls.',
    pills: [['Setup', '45 min'], ['Daily', '10 min'], ['Cost', 'Free']],
    why: [
      'A phone ringing in a busy practice is easy to miss. The hygienist is mid-cleaning, the front desk is with a patient, it is lunch. Most missed calls are not a failure of care. They are a gap in the process.',
      'The people who matter most here are new patients. They have no loyalty to you yet, they are often calling several practices, and the one that answers or calls back first usually gets the appointment.',
    ],
    callout: ['', 'Good to know', 'The goal is not to answer every call.', 'It is that no call goes unanswered for more than a few hours. That is a process you can set up in an afternoon.'],
    steps: [
      { title: 'Find out what really happens today', blocks: [
        ['p', 'Before you change anything, call your own main number three times and write down what you hear: once at lunchtime, once after you close, and once first thing on a Monday. Use your cell phone so it looks like any other caller.'],
        ['table', ['When I called', 'What happened', 'What I would do as a new patient'], [['Lunchtime', '_', '_'], ['After hours', '_', '_'], ['Monday 8:05am', '_', '_']]],
        ['p', 'If you heard a full voicemail box, a message that just says the office is closed, or ten rings and nothing, you have found your first fix.'],
      ] },
      { title: 'Rewrite the after-hours message', blocks: [
        ['p', 'The after-hours message has three jobs: tell the caller they reached the right place, tell them what to do in an emergency, and tell them when they will hear back. Keep it under 30 seconds.'],
        ['tpl', 'After-hours voicemail (with an emergency line)', 'Thank you for calling [Practice name]. Our office is closed right now. If this is a life-threatening emergency, please call 911. If you have a dental emergency, call [emergency number] and we will get back to you as soon as we can. To book a visit, leave your name and number and we will call you back by [time] on the next business day, or book online at [website].'],
        ['tpl', 'After-hours voicemail (no emergency line)', 'Thank you for calling [Practice name]. Our office is closed right now. If this is a life-threatening emergency, please call 911. Otherwise, please leave your name and phone number, and whether you are a new or current patient, and we will call you back by [time] on the next business day. You can also book online at [website].'],
        ['callout', 'warn', 'Do not', 'Do not ask callers to leave health details.', 'Ask for a name and number only. Details about someone\'s health do not belong on a voicemail.'],
      ] },
      { title: 'Set up the missed-call text', blocks: [
        ['p', 'When someone calls and you miss them, one short text within a few minutes tells them you saw it and what happens next. Many phone systems can do this automatically. If yours cannot, the front desk can send it by hand from a business line.'],
        ['tpl', 'Missed-call text', 'Hi, this is [Practice name]. Sorry we missed your call. We will call you back by [time]. To book online: [link]. Reply STOP to opt out.'],
        ['ul', ['Send it only to people who called you. Do not use this text for marketing.', 'Identify the practice, keep it one message, and include the opt-out line.', 'Never put treatment, medical or insurance details in a text.']],
        ['callout', '', 'Note', 'Check your phone vendor and your own rules.', 'Texting rules differ by state and by situation, and this guide is not legal advice. Ask your phone or practice-software vendor how they handle consent and opt-outs before you turn on automatic texts.'],
      ] },
      { title: 'Make the same-day callback a rule', blocks: [
        ['p', 'Every missed call gets a callback the same business day. Keep a simple list at the front desk and give one person the job of clearing it before lunch and before close.'],
        ['table', ['Time of call', 'Caller number', 'New or current?', 'Called back at', 'Result'], [['_', '_', '_', '_', '_'], ['_', '_', '_', '_', '_'], ['_', '_', '_', '_', '_']]],
        ['p', 'Print the list or keep it in a shared note. At the end of each week, count how many were called back the same day. That one number tells you how well the front door is working.'],
      ] },
      { title: 'Know what to say on the callback', blocks: [
        ['p', 'The first 20 seconds decide it. Say who you are, why you are calling, and ask one simple question.'],
        ['tpl', 'Callback script (voicemail or live)', 'Hi, this is [name] from [Practice name]. You called us earlier and I did not want you to wait. Are you looking to schedule a visit? [If yes:] Great. Are you a new patient, and is there a day or time that works best for you? I can get you booked now.'],
        ['ul', ['Offer two specific times instead of asking "when works for you?".', 'Ask how they heard about you and write it down. That is your best source of marketing data.', 'If they do not pick up, leave one short voicemail and send one text. Then stop.']],
      ] },
    ],
    check: ['I called my own number at lunch, after hours and on a Monday morning and wrote down what happened', 'The after-hours message is rewritten and tested', 'A missed-call text is set up, or the front desk knows to send one', 'There is a callback list and one named person owns it', 'I know our same-day callback rate for last week'],
    cta: ['Rather not run this yourself?', 'Our Practice Assessment looks at how your calls are answered, along with how patients find and book with you, and gives you a ranked 30-day plan.'],
    next: { prev: ['/front-door-check-dentists.html', 'The Front Door Check'], next: ['/guides/dental-google-profile-and-reviews.html', 'Guide 3: Google Profile and Reviews'] },
    assess: ASSESS.dentists,
  },

  profile: {
    slug: 'dental-google-profile-and-reviews', num: 3,
    title: 'The Google Profile and Reviews Guide for Dental Practices',
    desc: 'Set up your Google Business Profile, ask for reviews the right way and reply to every review without revealing anything private.',
    h1: 'GET <em>FOUND</em> ON GOOGLE AND ANSWER EVERY REVIEW.',
    lede: 'When someone searches for a dentist, your Google profile is usually the first thing they see. Here is how to fill it out, and how to handle reviews safely.',
    pills: [['Setup', '60 min'], ['Monthly', '15 min'], ['Cost', 'Free']],
    why: [
      'Most new patients decide between two or three practices from the Google listing alone: the photos, the hours, the star rating and what other patients say. It costs nothing to make that listing complete.',
      'Reviews are the other half. They only help if you ask for them in a way Google allows, and reply to them in a way that does not reveal anything about a patient.',
    ],
    callout: ['', 'Good to know', 'Replying to a review is a privacy question, not just a marketing one.', 'Even confirming that someone is a patient can reveal private information. The reply templates below avoid that on purpose.'],
    steps: [
      { title: 'Claim and complete the profile', blocks: [
        ['p', 'Search for your practice on Google, click "Claim this business", and follow the verification steps. If it is already claimed, find out who owns it. Then fill in every field.'],
        ['ul', ['Primary category: "Dentist". Add other categories only if they really fit (for example "Cosmetic dentist", "Emergency dental service", "Pediatric dentist").', 'Hours: correct for today, plus holiday hours before every holiday.', 'Phone and website: the number that rings at the front desk, and your booking page if you have one.', 'Services: add each service you really provide, in plain words.', 'Short description: who you are, where you are and who you see. Do not stuff it with keywords.']],
        ['callout', '', 'Tip', 'Use one practice name, exactly as on your sign.', 'Do not add keywords or a city to the name field. Google can suspend profiles for that.'],
      ] },
      { title: 'Add real photos', blocks: [
        ['p', 'Aim for at least ten, and add a couple every month. Use real photos of your own office and team. Never post a photo that shows a patient unless they have agreed in writing.'],
        ['ol', ['The outside of the building and the entrance', 'The parking and how to find you', 'The waiting room', 'A treatment room', 'The front desk', 'Each dentist, smiling, in their own photo', 'The team together', 'Any equipment you are proud of', 'The kids\' corner, if you have one']],
      ] },
      { title: 'Post once a month and answer questions', blocks: [
        ['p', 'A post takes five minutes and shows the profile is alive. It does not need to be clever.'],
        ['ul', ['A holiday hours reminder', 'A new patient welcome and what to expect at the first visit', 'A photo of the team', 'A seasonal reminder, like using remaining insurance benefits before year end', 'An open appointment slot this week']],
        ['p', 'Check the "Questions" section on your profile every month. Answer anything a person has asked, and add the three questions you hear most often with your own answers.'],
      ] },
      { title: 'Ask for reviews the right way', blocks: [
        ['p', 'In your profile, find "Ask for reviews" and copy the short link. Send it to patients two or three days after a visit, with one reminder a week later. Keep it short and personal.'],
        ['tpl', 'Review request (text or email)', 'Hi [first name], thank you for coming in on [day]. If you have a minute, a short Google review would help other families find us. Here is the link: [link]. Thank you! [Your name], [Practice name]'],
        ['callout', 'ok', 'Rule', 'Ask everyone, not only the happy patients.', 'Google does not allow selectively asking for positive reviews or offering a reward for a review. Ask in the same way every time.'],
        ['p', 'A printed card at the front desk with a QR code of the same link is an easy second way in.'],
      ] },
      { title: 'Reply to every review, safely', blocks: [
        ['p', 'Reply to every review within a week, positive or not. Two rules protect you: never confirm that the reviewer is a patient, and never mention treatment, dates or any detail of care.'],
        ['tpl', 'Reply to a positive review', 'Thank you for the kind words and for taking the time to write. We are glad to hear it, and we appreciate you. [Your name], [Practice name]'],
        ['tpl', 'Reply to a mixed or critical review', 'Thank you for the feedback. We take every comment seriously. We would like to hear more and see if we can help. Please call us at [number] and ask for [name]. [Your name], [Practice name]'],
        ['callout', 'warn', 'Do not', 'Do not defend yourself in public.', 'Even if the review is wrong, do not explain what happened, name a procedure, or confirm the person was seen. Thank them, invite them to call, and handle the rest offline.'],
      ] },
    ],
    check: ['Profile claimed and every field filled in', 'Hours and holiday hours are correct', 'At least ten real photos uploaded', 'One post scheduled for the month', 'Review link copied, tested on a phone, and a request text saved', 'Every existing review has a reply'],
    cta: ['Rather not do this yourself?', 'Our Google Profile Management and Review Requests services keep this running for you every month, and our Practice Assessment shows you where your profile stands today.'],
    next: { prev: ['/guides/dental-missed-call-playbook.html', 'Guide 2: Missed-Call Playbook'], next: ['/guides/dental-recall-emails.html', 'Guide 4: Recall and Reactivation Emails'] },
    assess: ASSESS.dentists,
  },

  email: {
    slug: 'dental-recall-emails', num: 4,
    title: 'The Recall and Reactivation Email Pack for Dental Practices',
    desc: 'Three short, ready-to-send emails to bring overdue patients back, with timing, subject lines and what to leave out.',
    h1: 'BRING <em>OVERDUE</em> PATIENTS BACK.',
    lede: 'Some of your best new appointments are patients who are already yours and have simply lapsed. Three short emails and a calendar can bring many of them back.',
    pills: [['Setup', '45 min'], ['Per send', '10 min'], ['Cost', 'Free']],
    why: [
      'People do not usually leave a dentist on purpose. They get busy, move a visit back, and then six months becomes two years. A short, friendly reminder is often all it takes.',
      'These emails are written to carry as little private information as possible: a name, the practice and an invitation to book. Nothing about treatment, dates of care or health.',
    ],
    callout: ['warn', 'Before you send', 'Send from your own practice system.', 'Use the email or recall tool built into your practice software, or an email service your vendor has approved for patient contact. Do not paste patient lists into a free tool without checking with your software vendor first.'],
    steps: [
      { title: 'Build the list and the calendar', blocks: [
        ['p', 'Pull two groups from your practice software: patients overdue for a recall visit (about six to eighteen months since their last visit) and patients who have not been in for longer (eighteen months and over).'],
        ['table', ['Group', 'Overdue by', 'Email', 'Send on'], [['Recall', '6 to 18 months', 'Email 1 then Email 2', '_'], ['Reactivation', '18 months and over', 'Email 3', '_']]],
        ['p', 'Send the first email on a Tuesday or Wednesday morning. Send the follow-up about ten days later, only to people who have not booked. Stop there.'],
      ] },
      { title: 'Email 1: the friendly reminder', blocks: [
        ['tpl', 'Email 1 (recall)', 'Subject: Time to schedule your next visit?\n\nHi [first name],\n\nIt has been a little while since we have seen you at [Practice name], and we would love to have you back. Scheduling takes about a minute:\n\n[Book online]  or call us at [phone].\n\nIf you have already booked, thank you, and please ignore this note.\n\n[Name]\n[Practice name]\n[Address]\n\nIf you would rather not get reminders from us, reply "stop" and we will take you off the list.'],
        ['ul', ['Subject line options: "Time to schedule your next visit?", "We have not seen you in a while", "A quick hello from [Practice name]".', 'Keep it to a name and an invitation. No dates of care, no treatment, no health details.']],
      ] },
      { title: 'Email 2: the gentle nudge', blocks: [
        ['tpl', 'Email 2 (follow-up, about 10 days later)', 'Subject: Still thinking about it?\n\nHi [first name],\n\nJust a quick follow-up in case my last note got buried. We have openings this month, including [days or times if you have them].\n\n[Book online]  or call us at [phone].\n\nTake care,\n[Name]\n[Practice name]\n\nReply "stop" and we will take you off the list.'],
        ['p', 'Only send this to people who have not booked. If your software cannot filter that, send it by hand to the small group still on the list.'],
      ] },
      { title: 'Email 3: for patients who have been away a long time', blocks: [
        ['tpl', 'Email 3 (reactivation)', 'Subject: We would love to see you again\n\nHi [first name],\n\nIt has been a while, and we wanted to say we hope you are doing well. If you are looking for a dentist again, we would be glad to see you. A new patient visit is easy to schedule, and we can answer any questions you have first.\n\n[Book online]  or call us at [phone].\n\nWarmly,\n[Name]\n[Practice name]\n[Address]\n\nReply "stop" and we will take you off the list.'],
      ] },
      { title: 'Count what happens', blocks: [
        ['p', 'Write down how many emails went out, how many patients booked in the next two weeks, and how many replied. Do this for the first three sends and you will know whether it is worth continuing.'],
        ['table', ['Send date', 'Emails sent', 'Booked within 2 weeks', 'Replies', 'Notes'], [['_', '_', '_', '_', '_'], ['_', '_', '_', '_', '_']]],
        ['callout', '', 'Good to know', 'Rules vary.', 'Email rules require a real mailing address and a working way to stop messages, and your state and your software vendor may add more. This guide is not legal advice.'],
      ] },
    ],
    check: ['Overdue patients listed from the practice software', 'Email 1 saved with the booking link tested', 'Sending from the practice system or an approved service', 'Follow-up date set for 10 days later', 'Results table started'],
    cta: ['Rather not run this yourself?', 'Our Automated Email Sequences service writes, sends and tracks these for you, and the Practice Assessment shows you where lapsed patients rank among your priorities.'],
    next: { prev: ['/guides/dental-google-profile-and-reviews.html', 'Guide 3: Google Profile and Reviews'], next: ['/front-door-check-dentists.html', 'Back to the Front Door Check'] },
    assess: ASSESS.dentists,
  },
};

// --------------------------------------------------------------- INSURANCE
const insurance = {
  missed: {
    slug: 'insurance-missed-call-playbook', num: 2,
    title: 'The Missed-Call and Quote-Request Playbook for Insurance Agencies',
    desc: 'What to say, what to text and how fast to reply, so no call or quote request goes cold. Scripts for the voicemail, the missed-call text and the callback.',
    h1: 'NEVER LET A <em>QUOTE REQUEST</em> GO COLD.',
    lede: 'Someone who asks for a quote is usually asking several agencies. The one that answers first often gets the chance. Here is the small system that makes sure it is you.',
    pills: [['Setup', '45 min'], ['Daily', '10 min'], ['Cost', 'Free']],
    why: [
      'Phones go unanswered in agencies for ordinary reasons: a producer is on another call, the CSR is helping a client, it is lunch. A quote request on the website can sit in an inbox for a day.',
      'Quotes are time-sensitive. A person who needs coverage this week is not going to wait three days for a reply, and the first agent who responds often gets the conversation.',
    ],
    callout: ['', 'Good to know', 'You do not need to answer every call.', 'You need to make sure no call or quote request is left waiting more than a few hours. That is a process you can set up in an afternoon.'],
    steps: [
      { title: 'Find out what really happens today', blocks: [
        ['p', 'Call your own main number three times and write down what you hear: once at lunchtime, once after you close, and once first thing on a Monday. Then fill out your own website\'s quote form and note how long a reply takes.'],
        ['table', ['What I tested', 'What happened', 'How long until I heard back'], [['Lunchtime call', '_', '_'], ['After-hours call', '_', '_'], ['Monday 8:05am call', '_', '_'], ['Website quote request', '_', '_']]],
      ] },
      { title: 'Rewrite the after-hours message', blocks: [
        ['p', 'The after-hours message has three jobs: tell the caller they reached the right agency, point them to the claims line if they are reporting a loss, and tell them when they will hear back.'],
        ['tpl', 'After-hours voicemail', 'Thank you for calling [Agency name]. Our office is closed right now. If you need to report a claim, please call your carrier\'s claims line; the numbers are on our website at [website] and on your policy documents. If you would like a quote or have a question, please leave your name, your phone number and the type of insurance you need, and we will call you back by [time] on the next business day.'],
        ['callout', 'warn', 'Do not', 'Do not ask callers to leave policy numbers or personal details.', 'A name, number and type of insurance is enough. Account details belong in a secure conversation, not a voicemail.'],
      ] },
      { title: 'Set up the missed-call text and the quote-request reply', blocks: [
        ['p', 'When someone calls and you miss them, one short text tells them you saw it and what happens next. For quote requests from your website, a same-hour acknowledgement works the same way.'],
        ['tpl', 'Missed-call text', 'Hi, this is [Agency name]. Sorry we missed your call. We will call you back by [time]. Reply STOP to opt out.'],
        ['tpl', 'Quote request acknowledgement (email)', 'Subject: We got your quote request\n\nHi [first name],\n\nThanks for reaching out to [Agency name]. [Name] will call you [today / tomorrow morning] at [number] to go over what you need. If there is a better time, just reply with it.\n\n[Name]\n[Agency name]'],
        ['ul', ['Send the text only to people who called you.', 'One message, identify the agency, include the opt-out line.', 'Never put coverage details, rates or personal information in a text.']],
        ['callout', '', 'Note', 'Check your phone vendor and your carriers\' rules.', 'Texting and licensing rules differ by state and by situation, and this guide is not legal advice.'],
      ] },
      { title: 'Make the same-day callback a rule', blocks: [
        ['p', 'Every missed call and every quote request gets a reply the same business day. Keep a simple list and give one person the job of clearing it before lunch and before close.'],
        ['table', ['Time received', 'Caller / source', 'What they need', 'Called back at', 'Result'], [['_', '_', '_', '_', '_'], ['_', '_', '_', '_', '_'], ['_', '_', '_', '_', '_']]],
        ['p', 'At the end of each week, count how many were answered the same day. That one number tells you how well the front door is working.'],
      ] },
      { title: 'Know what to say on the callback', blocks: [
        ['tpl', 'Callback script', 'Hi, this is [name] from [Agency name]. You reached out about insurance and I wanted to follow up right away. What kind of coverage are you looking at? [Listen.] And when does your current policy renew, if you have one? Great. I can walk you through the options. Would [day] at [time] or [day] at [time] work for a quick call?'],
        ['ul', ['Gather four things: the line of coverage, the renewal date, the best number and the best time.', 'Offer two specific times instead of asking "when works for you?".', 'Do not quote a rate by text or email. Offer a call.', 'If they do not pick up, leave one short voicemail and send one text. Then stop.']],
      ] },
    ],
    check: ['I tested our phone at lunch, after hours and Monday morning, and our website quote form', 'The after-hours message is rewritten and tested', 'A missed-call text and a quote acknowledgement are saved', 'There is a callback list and one named person owns it', 'I know our same-day response rate for last week'],
    cta: ['Rather not run this yourself?', 'Our Practice Assessment looks at how your calls and quote requests are answered, along with how leads find you and how quotes and renewals are followed up, and gives you a ranked 30-day plan.'],
    next: { prev: ['/front-door-check-insurance-agencies.html', 'The Front Door Check'], next: ['/guides/insurance-google-profile-and-reviews.html', 'Guide 3: Google Profile and Reviews'] },
    assess: ASSESS.insurance,
  },

  profile: {
    slug: 'insurance-google-profile-and-reviews', num: 3,
    title: 'The Google Profile and Reviews Guide for Insurance Agencies',
    desc: 'Set up your Google Business Profile, ask for reviews the right way and reply to every review without revealing anything private.',
    h1: 'GET <em>FOUND</em> ON GOOGLE AND ANSWER EVERY REVIEW.',
    lede: 'When someone searches for an insurance agent near them, your Google profile is usually the first thing they see. Here is how to fill it out, and how to handle reviews safely.',
    pills: [['Setup', '60 min'], ['Monthly', '15 min'], ['Cost', 'Free']],
    why: [
      'People searching for insurance compare a few agencies on the Google listing alone: the lines of coverage, the reviews, the hours and whether it looks like a real local office. It costs nothing to make yours complete.',
      'Reviews are the other half. They only help if you ask in a way Google allows, and reply without revealing anything about a client\'s policy or claim.',
    ],
    callout: ['', 'Good to know', 'A review reply is not the place for policy details.', 'Never mention a client\'s coverage, claim or account, and never confirm that someone is a client. The templates below avoid that on purpose.'],
    steps: [
      { title: 'Claim and complete the profile', blocks: [
        ['p', 'Search for your agency on Google, click "Claim this business", and follow the verification steps. If it is already claimed, find out who owns it. Then fill in every field.'],
        ['ul', ['Primary category: "Insurance agency". Add others only if they really fit.', 'Hours: correct for today, plus holiday hours before every holiday.', 'Phone and website: the number that rings at the front desk, and a page where people can request a quote.', 'Services: list each line you write (for example home, auto, business, life, health, farm) in plain words.', 'Service area: the cities and counties where you are licensed and actually work.', 'Short description: who you are, where you are, the lines you write, and that you are independent if you are.']],
        ['callout', '', 'Tip', 'Use your agency name exactly as on your sign.', 'Do not add keywords or a city to the name field. Google can suspend profiles for that.'],
      ] },
      { title: 'Add real photos', blocks: [
        ['p', 'Aim for at least ten, and add a couple each month. Use real photos of your own office and team. Never show a client unless they have agreed in writing.'],
        ['ol', ['The outside of the office and the entrance', 'The parking and how to find you', 'The reception area', 'A meeting room or desk where you sit down with clients', 'Each agent and CSR, smiling', 'The team together', 'Community events you take part in', 'Your sign']],
      ] },
      { title: 'Post once a month', blocks: [
        ['p', 'A post takes five minutes and shows the profile is alive.'],
        ['ul', ['A holiday hours reminder', 'A short seasonal tip, such as checking home coverage before storm season', 'A photo of the team or a community event', 'A reminder of the lines you write and how to request a quote', 'A welcome to a new team member']],
        ['p', 'Check the "Questions" section every month and answer anything a person has asked. Add the three questions you hear most often with your own answers, kept general.'],
      ] },
      { title: 'Ask for reviews the right way', blocks: [
        ['p', 'In your profile, find "Ask for reviews" and copy the short link. Send it to clients a few days after a good experience, such as a smooth claim or a new policy, with one reminder a week later.'],
        ['tpl', 'Review request (text or email)', 'Hi [first name], thank you for working with us on [your policy / your claim]. If you have a minute, a short Google review would help other people find a local agency they can trust. Here is the link: [link]. Thank you! [Your name], [Agency name]'],
        ['callout', 'ok', 'Rule', 'Ask everyone, not only the happy clients.', 'Google does not allow selectively asking for positive reviews or offering a reward for a review. Ask in the same way every time.'],
      ] },
      { title: 'Reply to every review, safely', blocks: [
        ['p', 'Reply to every review within a week, positive or not. Never confirm that the reviewer is a client, and never mention coverage, a claim, a premium or any account detail.'],
        ['tpl', 'Reply to a positive review', 'Thank you for the kind words and for taking the time to write. We appreciate you. [Your name], [Agency name]'],
        ['tpl', 'Reply to a mixed or critical review', 'Thank you for the feedback. We take every comment seriously and would like to hear more. Please call us at [number] and ask for [name]. [Your name], [Agency name]'],
        ['callout', 'warn', 'Do not', 'Do not argue about a claim or a rate in public.', 'Even if the review is wrong, do not explain what happened or what a policy covered. Thank them, invite them to call, and handle the rest offline.'],
      ] },
    ],
    check: ['Profile claimed and every field filled in', 'Each line of coverage listed under services', 'At least ten real photos uploaded', 'One post scheduled for the month', 'Review link tested on a phone and a request message saved', 'Every existing review has a reply'],
    cta: ['Rather not do this yourself?', 'Our Google Profile Management and Review Requests services keep this running every month, and our Practice Assessment shows you where your profile stands today.'],
    next: { prev: ['/guides/insurance-missed-call-playbook.html', 'Guide 2: Missed-Call and Quote Playbook'], next: ['/guides/insurance-renewal-emails.html', 'Guide 4: Renewal and Quote Follow-Up Emails'] },
    assess: ASSESS.insurance,
  },

  email: {
    slug: 'insurance-renewal-emails', num: 4,
    title: 'The Renewal and Quote Follow-Up Email Pack for Insurance Agencies',
    desc: 'Ready-to-send renewal check-ins and quote follow-ups, with timing, subject lines and what to leave out.',
    h1: 'KEEP <em>RENEWALS</em> AND FOLLOW UP ON EVERY QUOTE.',
    lede: 'Renewals are the steadiest business an agency has, and an unclosed quote is a warm lead that went quiet. Short, friendly emails at the right time protect both.',
    pills: [['Setup', '45 min'], ['Per send', '10 min'], ['Cost', 'Free']],
    why: [
      'A client who hears nothing from you until the renewal notice arrives has little reason not to shop it. A quick check-in a couple of months ahead costs almost nothing and is rare enough to be noticed.',
      'Quotes work the same way. Most people who ask for a quote and do not buy are not saying no. They are busy, comparing, or waiting. A second and third touch often decides it.',
    ],
    callout: ['warn', 'Before you send', 'Do not quote rates or give coverage advice by email.', 'These emails invite a conversation. They do not recommend coverage or state prices. Send from your agency management system or a service your carriers and your own compliance rules allow.'],
    steps: [
      { title: 'Build the calendar', blocks: [
        ['table', ['Who', 'When', 'Email', 'Goal'], [['Renewing clients', '60 days before renewal', 'Renewal check-in', 'Open a conversation'], ['Renewing clients, no reply', '30 days before renewal', 'Renewal reminder', 'Book a short call'], ['Open quotes', '3 days after the quote', 'Quote follow-up 1', 'Answer questions'], ['Open quotes, no reply', '2 weeks after the quote', 'Quote follow-up 2', 'Close or release']]],
        ['p', 'Pull your renewal list from your management system once a month. Add the dates to a calendar, or let the system send them for you.'],
      ] },
      { title: 'Email 1: the renewal check-in (60 days out)', blocks: [
        ['tpl', 'Renewal check-in', 'Subject: Checking in before your renewal\n\nHi [first name],\n\nYour [home / auto / business] policy renews on [date]. This is a good moment to check that everything still fits: a new car, a move, a new employee, a project, anything that has changed.\n\nIf you would like to go over it, a ten-minute call is usually enough. You can book a time here: [link], or call me at [phone].\n\nIf nothing has changed, there is nothing you need to do.\n\n[Name]\n[Agency name]\n[Address]\n\nReply "stop" and I will take you off these reminders.'],
      ] },
      { title: 'Email 2: the renewal reminder (30 days out)', blocks: [
        ['tpl', 'Renewal reminder', 'Subject: Your policy renews in about a month\n\nHi [first name],\n\nJust a quick follow-up. Your policy renews on [date], and I want to be sure you have what you need. If you would like a quick review, here is a link to pick a time: [link].\n\nThank you for trusting us with your insurance.\n\n[Name]\n[Agency name]\n\nReply "stop" and I will take you off these reminders.'],
      ] },
      { title: 'Emails 3 and 4: quote follow-up', blocks: [
        ['tpl', 'Quote follow-up 1 (3 days after the quote)', 'Subject: Any questions about your quote?\n\nHi [first name],\n\nI wanted to check whether you had any questions about the quote we talked about. I am happy to go over any of it. A short call usually clears things up: [link] or [phone].\n\n[Name]\n[Agency name]'],
        ['tpl', 'Quote follow-up 2 (about 2 weeks later)', 'Subject: Should I keep your quote open?\n\nHi [first name],\n\nI know it is easy for a quote to get lost in the shuffle. If you are still deciding, I am glad to keep it open and answer questions. If you have gone another way, no problem at all, and thank you for considering us.\n\n[Name]\n[Agency name]\n\nReply "stop" and I will not follow up again.'],
        ['p', 'Two follow-ups is the right number. After that, stop. If they come back, you are there.'],
      ] },
      { title: 'Count what happens', blocks: [
        ['table', ['Email', 'Sent', 'Replies', 'Calls booked', 'Renewed / bound'], [['Renewal check-in', '_', '_', '_', '_'], ['Renewal reminder', '_', '_', '_', '_'], ['Quote follow-up 1', '_', '_', '_', '_'], ['Quote follow-up 2', '_', '_', '_', '_']]],
        ['callout', '', 'Good to know', 'Rules vary.', 'Email rules require a real mailing address and a working way to stop messages. Insurance communications may also be governed by your state, your license and your carrier agreements. This guide is not legal advice.'],
      ] },
    ],
    check: ['Renewal list pulled from the management system', 'Renewal check-in and reminder saved with the booking link tested', 'Quote follow-ups saved', 'Calendar reminders set', 'Results table started'],
    cta: ['Rather not run this yourself?', 'Our Automated Email Sequences service writes, sends and tracks these for you, and the Practice Assessment shows how your renewals and quotes are really being followed up today.'],
    next: { prev: ['/guides/insurance-google-profile-and-reviews.html', 'Guide 3: Google Profile and Reviews'], next: ['/front-door-check-insurance-agencies.html', 'Back to the Front Door Check'] },
    assess: ASSESS.insurance,
  },
};

module.exports = { NICHE_GUIDES: { dentists, insurance } };
