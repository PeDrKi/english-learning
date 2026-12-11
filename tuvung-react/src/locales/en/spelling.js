export default {
  header: {
    title: 'Spelling',
    description: 'Listen to the word or read its meaning, then type it in English',
  },
  empty: {
    title: 'No words yet',
    description: 'Add a few words to practise spelling.',
    action: '+ Add word',
  },
  setup: {
    countLabel: 'Words to practise',
    countOption_one: '{{count}} word',
    countOption_other: '{{count}} words',
  },
  toast: {
    noWords: 'This filter has no words yet.',
  },
  question: {
    progress: 'Word {{current}} of {{total}}',
    listen: 'Play pronunciation',
    placeholder: 'Type the English word…',
    check: 'Check',
    next: 'Next word →',
    seeResult: 'See results',
    correct: '✓ Correct!',
    wrong: '✗ Correct answer: <b>{{answer}}</b>',
  },
  result: {
    title: 'Results',
    accuracy: '{{pct}}% spelled correctly',
    retry: 'Practise again',
  },
}
