export default {
  title: 'Study settings',
  description: 'Split your study into short sessions that fit the spare moments you have.',
  sessionSize: 'Cards per session',
  sessionSizeOption_one: '{{count}} card — about {{minutes}} min',
  sessionSizeOption_other: '{{count}} cards — about {{minutes}} min',
  dailyGoal: 'Daily goal (reviews)',
  newCardsPerDay: 'New words per day',
  reviewsPerDay: 'Maximum review cards per day',
  reviewsPerDayHint:
    "Take a few days off and you won't come back to a pile of cards: anything over the limit is spread across the following days, with the most overdue cards first.",
  minutes: {
    title: 'How many minutes a day do you have?',
    option_one: '{{count}} min',
    option_other: '{{count}} min',
    estimate:
      'Once you settle into a rhythm, this takes about {{minutes}} min a day (including reviews of older words).',
  },
  reminder: {
    title: 'Daily study reminder',
    hourOption: '{{hour}}:00',
    turnOn: 'Turn on for this device',
    turnOff: 'Turn off for this device',
    test: 'Send a test',
    hintOn:
      'This device will be reminded — but only on days you have not studied and have cards due. Use “Send a test” to see what the notification looks like. On a computer the browser has to be running (even just in the background) to receive it.',
    hintOff: 'Turn on to be reminded at the hour you pick. Each device is enabled separately.',
    blockedHint:
      'Your browser is blocking notifications for this site, so this cannot be turned on. On a computer: click the padlock (or 🔔) at the start of the address bar → allow Notifications → reload the page.',
    on: 'Reminders on at {{hour}}:00.',
    testSent:
      'Test notification sent. If nothing shows up after a few seconds, check your system notification settings.',
    testFailed: 'Could not send the test. Try turning the reminder off and on again on this device.',
    denied: 'Your browser is blocking notifications for this site — allow them again in the site settings.',
    unsupported: 'This browser cannot receive notifications yet. On iPhone, install the app to the Home Screen first.',
    saveFailed: "Couldn't save your reminder. Please try again later.",
  },
}
