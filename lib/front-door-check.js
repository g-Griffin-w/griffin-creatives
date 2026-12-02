// The Front Door Check: one question bank used by the two public pages
// (built by scripts/build-front-door.js) and by the signup email in
// api/send-starter-kit-drip.js. 20 yes/no questions, 5 per area, 5 points each.
// Self-check only: every question is something the owner can see or try
// themselves. Nothing here needs patient or client records.

const AREAS = [
  { key: 'found', name: 'Found', blurb: 'Can people who are looking for you find you?' },
  { key: 'answered', name: 'Answered', blurb: 'When someone reaches out, do they get a response?' },
  { key: 'followed', name: 'Followed up', blurb: 'Does anyone who does not book, or who has gone quiet, hear from you?' },
  { key: 'converts', name: 'Turns into a booking', blurb: 'Can a person who is ready actually book?' },
];

const dentists = {
  slug: 'dentists',
  file: 'front-door-check-dentists.html',
  who: 'dental practices',
  whoShort: 'practice',
  patient: 'patient',
  assessmentPage: '/dentists.html#assessment',
  title: 'The 10-Minute Front Door Check for Dental Practices',
  questions: [
    // FOUND
    { a: 'found', q: 'Search "dentist" plus your city on your phone. Does your practice show up on the first screen (the map or a listing)?', fix: 'Fill out your Google Business Profile fully (services, photos, hours) and make sure your website title says what you do and where.' },
    { a: 'found', q: 'Your Google profile shows today\'s correct hours, phone number and address.', fix: 'Open your Google profile and correct the hours, phone and address. Add holiday hours before each holiday.' },
    { a: 'found', q: 'Your Google profile lists your main services and has at least 10 photos of your real office and team.', fix: 'Add your top services to the profile and upload 10 real photos: front of the building, waiting room, treatment room, team.' },
    { a: 'found', q: 'Your website title and first headline say what you do and where (for example, "Family Dentist in Salem, OR").', fix: 'Change your homepage title and headline to include "dentist" and your city, in plain words.' },
    { a: 'found', q: 'You have posted an update or photo on your Google profile in the last 60 days.', fix: 'Post one short update or photo to your Google profile each month. A new patient special, a team photo or a holiday hours note is enough.' },
    // ANSWERED
    { a: 'answered', q: 'Call your main number at lunchtime. Does a person answer, or do you get a clear message with another way to reach the office?', fix: 'Make sure lunchtime calls reach a person or a message that gives a callback time and a text or web option.' },
    { a: 'answered', q: 'Call after hours. Does the message tell callers what to do (dental emergency instructions, how to book)?', fix: 'Update your after-hours message: what to do in an emergency, how to book online, and when you will call back.' },
    { a: 'answered', q: 'A missed call gets a call back or a text the same business day.', fix: 'Keep a missed-call list at the front desk and return every one the same day. Do not put treatment or health details in a text.' },
    { a: 'answered', q: 'On your phone, tapping the phone number on your website starts a call.', fix: 'Turn the phone number on your website into a tap-to-call link and add a call button at the top of the mobile page.' },
    { a: 'answered', q: 'Send a message through your website contact form. Do you get a reply within one business day?', fix: 'Test your contact form this week. Make sure it reaches a real inbox that someone checks daily.' },
    // FOLLOWED UP
    { a: 'followed', q: 'People who call about becoming a new patient but do not book get a follow-up within two business days.', fix: 'Write down every new-patient inquiry that does not book and follow up once within two days, by phone or a short text.' },
    { a: 'followed', q: 'Patients who are overdue for a visit get a reminder or reactivation message at least twice a year.', fix: 'Send a short recall message to patients overdue for a cleaning. Use your own practice software and keep it to name and "time for your visit".' },
    { a: 'followed', q: 'Patients are asked for a Google review within a few days of a visit.', fix: 'Send your Google review link to happy patients two or three days after a visit, with one reminder a week later.' },
    { a: 'followed', q: 'Every Google review gets a reply within a week, without confirming that the reviewer is a patient.', fix: 'Reply to every review in one or two sentences. Never confirm someone was a patient or mention treatment; thank them and invite them to call.' },
    { a: 'followed', q: 'One named person is responsible for these follow-ups and checks them every week.', fix: 'Name one person for follow-ups and give them a 15-minute weekly slot to work through missed calls, recalls and reviews.' },
    // CONVERTS
    { a: 'converts', q: 'On your phone, a new patient can request an appointment from your website in under two minutes.', fix: 'Try booking from your own phone. Cut the form to name, phone, email and preferred time, and put the button at the top.' },
    { a: 'converts', q: 'One page on your site says which insurance plans you accept, or how you handle out-of-network patients.', fix: 'Add an insurance page listing the plans you accept and how out-of-network and no-insurance patients are handled.' },
    { a: 'converts', q: 'Your site has a clear "new patients" page: what to bring, what to expect, and cost options.', fix: 'Add a new-patients page: what to bring, what the first visit is like, how long it takes, and payment options.' },
    { a: 'converts', q: 'Dental emergency and same-day information is easy to find on your site.', fix: 'Add a short emergency and same-day section with a phone number and when to call.' },
    { a: 'converts', q: 'You know how many new patients you booked last month and how they found you.', fix: 'Start a simple tally this month: new patients booked, and where each one said they heard about you.' },
  ],
};

const insurance = {
  slug: 'insurance-agencies',
  file: 'front-door-check-insurance-agencies.html',
  who: 'insurance agencies',
  whoShort: 'agency',
  patient: 'client',
  assessmentPage: '/insurance-agencies.html#assessment',
  title: 'The 10-Minute Front Door Check for Insurance Agencies',
  questions: [
    // FOUND
    { a: 'found', q: 'Search "insurance agency" plus your city on your phone. Does your agency show up on the first screen (the map or a listing)?', fix: 'Fill out your Google Business Profile fully (lines of coverage, photos, hours) and make sure your website title says what you write and where.' },
    { a: 'found', q: 'Your Google profile shows today\'s correct hours, phone number and address.', fix: 'Open your Google profile and correct the hours, phone and address. Add holiday hours before each holiday.' },
    { a: 'found', q: 'Your Google profile lists the lines of coverage you write and has at least 10 photos of your real office and team.', fix: 'Add each line you write (home, auto, business, life, and so on) to the profile and upload 10 real photos of your office and team.' },
    { a: 'found', q: 'Your website title and first headline say what you write and where (for example, "Independent Insurance Agency in Salem, OR").', fix: 'Change your homepage title and headline to include "insurance agency", your city and your main lines, in plain words.' },
    { a: 'found', q: 'You have posted an update or photo on your Google profile in the last 60 days.', fix: 'Post one short update or photo to your Google profile each month: a renewal reminder tip, a team photo or a holiday hours note.' },
    // ANSWERED
    { a: 'answered', q: 'Call your main number at lunchtime. Does a person answer, or do you get a clear message with another way to reach the agency?', fix: 'Make sure lunchtime calls reach a person or a message that gives a callback time and a text or web option.' },
    { a: 'answered', q: 'Call after hours. Does the message tell callers what to do (claims line, how to request a quote)?', fix: 'Update your after-hours message: the claims number for your carriers, how to request a quote, and when you will call back.' },
    { a: 'answered', q: 'A missed call gets a call back or a text the same business day.', fix: 'Keep a missed-call list and return every one the same day. Do not put policy or account details in a text.' },
    { a: 'answered', q: 'On your phone, tapping the phone number on your website starts a call.', fix: 'Turn the phone number on your website into a tap-to-call link and add a call button at the top of the mobile page.' },
    { a: 'answered', q: 'Request a quote through your website. Do you get a reply within one business day?', fix: 'Test your quote request form this week. Make sure it reaches a real inbox that someone checks daily and gets a same-day acknowledgement.' },
    // FOLLOWED UP
    { a: 'followed', q: 'Quotes that do not close get a follow-up within three days and again about two weeks later.', fix: 'Log every open quote and follow up twice: once at three days and once at two weeks, by phone or short email.' },
    { a: 'followed', q: 'Clients get a renewal check-in 60 to 30 days before their policy renews.', fix: 'Send a short check-in 60 days before each renewal: ask if anything has changed and offer a quick review. Do not quote rates by email.' },
    { a: 'followed', q: 'Clients are asked for a Google review after a good experience (a smooth claim or a new policy).', fix: 'Send your Google review link to clients after a smooth claim or a new policy, with one reminder a week later.' },
    { a: 'followed', q: 'Every Google review gets a reply within a week, without revealing any client or policy details.', fix: 'Reply to every review in one or two sentences. Never mention a policy, claim or account detail; thank them and invite them to call.' },
    { a: 'followed', q: 'One named person is responsible for these follow-ups and checks them every week.', fix: 'Name one person for follow-ups and give them a 15-minute weekly slot to work through open quotes, renewals and reviews.' },
    // CONVERTS
    { a: 'converts', q: 'On your phone, a visitor can request a quote from your website in under two minutes.', fix: 'Try it from your own phone. Cut the form to name, phone, email and the line they need, and put the button at the top.' },
    { a: 'converts', q: 'One page on your site lists the lines of coverage you write and the states you are licensed in.', fix: 'Add one page that lists every line you write, the carriers you represent, and the states where you are licensed.' },
    { a: 'converts', q: 'Your site explains what to expect when someone becomes a client: how quoting works and how long it takes.', fix: 'Add a short "how it works" section: what you will ask for, how long a quote takes and what happens after they say yes.' },
    { a: 'converts', q: 'Claims help is easy to find on your site: who to call and when.', fix: 'Add a claims help section with your carriers\' claims numbers and what to do first after an accident or loss.' },
    { a: 'converts', q: 'You know how many quotes you gave and how many policies you bound last month, and where those leads came from.', fix: 'Start a simple tally this month: quotes given, policies bound, and where each lead said they heard about you.' },
  ],
};

const NICHES = { dentists, insurance };

// Score a set of answers (array of 20 values, 1 = yes, 0 = no or not sure).
// Returns the totals, a score per area, and the fixes for the "no" answers,
// weakest area first. The server recomputes everything; the browser score is
// never trusted.
function score(nicheKey, answers) {
  const n = NICHES[nicheKey];
  if (!n || !Array.isArray(answers) || answers.length !== n.questions.length) return null;
  const ans = answers.map((v) => (v === 1 || v === true || v === '1' ? 1 : 0));
  const areas = AREAS.map((a) => {
    const idx = n.questions.map((q, i) => (q.a === a.key ? i : -1)).filter((i) => i >= 0);
    const yes = idx.filter((i) => ans[i] === 1).length;
    return { ...a, points: yes * 5, max: idx.length * 5, misses: idx.filter((i) => ans[i] === 0) };
  });
  const total = areas.reduce((s, a) => s + a.points, 0);
  const ordered = [...areas].sort((x, y) => x.points - y.points);
  const fixes = [];
  for (const a of ordered) for (const i of a.misses) fixes.push({ area: a.name, q: n.questions[i].q, fix: n.questions[i].fix });
  return { total, areas, fixes };
}

function band(total) {
  if (total < 40) return 'Several leaks: this is where the quickest wins are.';
  if (total < 70) return 'A solid base with real gaps worth closing.';
  return 'A strong front door. The details are what is left.';
}

module.exports = { AREAS, NICHES, score, band };
