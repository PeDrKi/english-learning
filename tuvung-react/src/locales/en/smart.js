// "Smart review schedule": intro notice, Settings section, about page, progress on Stats.
// Wording must be HONEST: data is only being COLLECTED; no personal schedule is active yet.
export default {
  name: 'Smart review schedule',
  newBadge: 'New',
  notice: {
    title: "What's new: smart review schedule",
    text: 'To make your review schedule fit your memory better over time, the app records your review history (the grades you give, how long you take to answer, wrong answers). Data used to improve the schedule is anonymised — no words, email or name.',
    off: 'You can turn this off at any time in Settings → Smart review schedule.',
    honest: 'For now the app is only collecting data; personal schedules are not switched on yet.',
    ok: 'Got it',
    more: 'Learn more',
  },
  settings: {
    title: 'Smart review schedule',
    toggle: 'Use my review history (anonymised) to improve the review schedule',
    on: 'On — your reviews are recorded with answer time and wrong answers.',
    off: 'Off — reviews are still recorded for your streak, but without answer time / wrong answers, and they are not used to improve the schedule.',
    used: 'Used: your grades, study direction, review time, answer time, wrong answers.',
    notUsed: 'Not used: your email, name, the words / phrases themselves, your readings.',
    download: 'Download my review history',
    downloadJson: 'JSON',
    downloadCsv: 'CSV (Excel)',
    downloadFailed: 'Could not download your review history: {{message}}',
    downloadEmpty: 'You have no reviews yet.',
    learnMore: 'Learn more about the smart review schedule',
    saved_on: 'Smart review schedule turned on.',
    saved_off: 'Smart review schedule turned off.',
  },
  progress: {
    title: 'Smart review schedule',
    count: '{{count}}/{{threshold}} reviews towards your personal schedule',
    collecting: 'Collecting data — every card you grade in Study counts. Quiz and Spelling do not.',
    reached:
      'You have reached {{threshold}} reviews. Your data is ready for a personal schedule; it will be switched on in a later update.',
    off: 'You have turned the smart review schedule off in Settings.',
    loadFailed: 'Could not load your progress.',
    learnMore: 'Learn more',
  },
  page: {
    title: 'About the smart review schedule',
    description: 'How reviews are scheduled, what data is collected and how you control it.',
    whatsNewTitle: "What's new",
    whatsNew: [
      'Smart review schedule: started collecting (anonymised) data to improve scheduling. Turn it on/off in Settings.',
      'Collocations: 6 types — Phrasal Verbs, Prepositional Verbs, Phrasal-prepositional Verbs, Adjective + Preposition, Noun + Preposition, Verb + Noun.',
      'Reading notes: separate "Short sentences" and "Long texts", with boxes for your own translation.',
    ],
    howTitle: 'How are reviews scheduled today?',
    how: 'The app uses FSRS, an open-source spaced-repetition algorithm (also used by Anki). For each card FSRS estimates how likely you are to still remember it and schedules the next review when that drops to about 90%. Right now everyone shares the default FSRS parameters (optimised on hundreds of millions of reviews).',
    personalTitle: 'A schedule tuned to you',
    personal:
      'Everyone remembers differently. Once you have about {{threshold}} graded cards in Study, the FSRS parameters can be tuned to your own history to predict more accurately when you are about to forget — fewer reviews, same memory. New parameters are only applied if they predict better than the defaults.',
    statusTitle: 'Current status',
    status:
      'Data is being COLLECTED. Personal schedules are NOT switched on yet — you are still on the default parameters.',
    dataTitle: 'What data is collected?',
    dataUsed: [
      'The grade you give (Again / Hard / Good / Easy), the study direction (English→Vietnamese or back) and the review time.',
      'How long you take to answer each card / question.',
      'The wrong answer you picked in Quiz or typed in Spelling.',
      'A random id for each time you open the app, to group reviews from the same study session.',
    ],
    privacyTitle: 'Anonymisation and your rights',
    privacy: [
      'For analysis the data is anonymised: no email, name, words / phrases or readings.',
      'The data is not sold or shared with third parties.',
      'Turn off "Smart review schedule" in Settings: the app stops recording answer time / wrong answers and leaves you out of any analysis. Reviews are still recorded for your streak as before.',
      'You can download your full review history in Settings → Smart review schedule.',
    ],
    openSettings: 'Open Settings from the Study tab (gear button) to switch it on/off or download your data.',
  },
  login:
    'New: smart review schedule — the app learns from (anonymised) review history to schedule reviews closer to your memory.',
  admin: {
    title: 'FSRS data',
    hint: 'Counts only cards graded in Study by people who have the smart review schedule on. Aggregates only.',
    studyReviews: 'Graded cards (Study)',
    learners: 'People with data',
    users400: 'Reached ≥ 400',
    users1000: 'Reached ≥ 1000 (enough to tune)',
    optedOut: 'Turned the feature off',
  },
}
