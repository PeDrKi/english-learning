export default {
  header: {
    title: 'Stats',
    description: 'Track your learning progress',
  },
  empty: {
    title: 'No data yet',
    description: 'Add a few words and try studying — your stats will show up here.',
    action: '+ Add word',
  },
  cards: {
    streak: 'day streak',
    totalWords: 'total words',
    mastered: 'learned',
    dueToday: 'due today',
  },
  activity: {
    title: 'Activity in the last 7 days',
    reviews_one: '{{count}} review',
    reviews_other: '{{count}} reviews',
  },
  weekdays: {
    0: 'Sun',
    1: 'Mon',
    2: 'Tue',
    3: 'Wed',
    4: 'Thu',
    5: 'Fri',
    6: 'Sat',
  },
  mastery: {
    title: 'Learning progress',
    mastered: 'Learned ({{value}})',
    learning: 'Learning ({{value}})',
    new: 'Not studied ({{value}})',
    hint: 'Based on how many times you have studied each word in Study, Quiz and Spelling: not studied is 0 times, learning is 1 to {{max}}, learned is {{min}} or more.',
  },
  quiz: {
    title: 'Quiz accuracy',
    summary: '{{correct}} correct / {{total}} answered',
    missedTitle: 'Most often wrong',
    missedItem: 'wrong {{wrong}} of {{total}}',
  },
  decks: {
    title: 'By subtopic',
  },
}
