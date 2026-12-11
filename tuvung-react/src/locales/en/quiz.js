export default {
  header: {
    title: 'Quiz',
    description: 'Test yourself on word meanings with multiple-choice questions',
  },
  empty: {
    title: 'You need at least 4 words to take a quiz',
    description: 'Add a few more words.',
    action: '+ Add word',
  },
  setup: {
    countLabel: 'Number of questions',
    countOption_one: '{{count}} question',
    countOption_other: '{{count}} questions',
  },
  toast: {
    notEnoughWords: 'This filter has fewer than 4 words — not enough for a quiz.',
  },
  question: {
    progress: 'Question {{current}} of {{total}}',
    optionCorrect: ' — correct answer',
    optionWrong: ' — your answer, incorrect',
    announceCorrect: 'Correct!',
    announceWrong: 'Not quite. The correct answer is: {{answer}}',
    next: 'Next question →',
    seeResult: 'See results',
    shortcuts: 'Shortcuts: <kbd>1</kbd>–<kbd>4</kbd> choose an answer · <kbd>Enter</kbd> next question',
  },
  result: {
    title: 'Results',
    accuracy: '{{pct}}% correct',
    retry: 'Try again',
    missedTitle_one: '{{count}} word to review',
    missedTitle_other: '{{count}} words to review',
    correctAnswer: 'Correct answer: {{answer}}',
    yourAnswer: 'You chose: {{answer}}',
    retryMissed_one: 'Practise this word again',
    retryMissed_other: 'Practise these {{count}} words again',
  },
  resultMessage: {
    perfect: 'Excellent — a perfect score! 🎉',
    great: 'Great job! Just a few small things left to practise.',
    good: 'Not bad — practise a few more times to make it stick.',
    keepGoing: 'Still getting the hang of it? No problem — practising again is the best way to remember.',
  },
}
