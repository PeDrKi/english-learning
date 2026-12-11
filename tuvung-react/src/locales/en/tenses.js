// Tab "12 Thì" (tiếng Anh). Tên thì ở `items.*.name` phải TRÙNG `enName` trong lib/tenses.js — TensesPanel
// dựa vào đó để không hiện 2 lần cùng một tên.
export default {
  header: {
    title: '12 Tenses',
    description: 'Structures, usage and signal words — with examples built from your own vocabulary',
  },
  views: {
    label: '12 Tenses sections',
    list: 'Tense chart',
    quiz: 'Practice',
  },
  groups: {
    all: 'All 12 tenses',
    present: 'Present',
    past: 'Past',
    future: 'Future',
  },
  forms: {
    aff: 'Affirmative',
    neg: 'Negative',
    q: 'Question',
  },
  card: {
    usage: 'Usage',
    signals: 'Signal words',
    exampleLabel: 'Examples (using "{{word}}" from your vocabulary)',
    shuffleWord: 'Another word',
    shuffleWordLabel: 'Use a different example word',
    speakWord: 'Play pronunciation of {{word}}',
  },
  quiz: {
    scopeLabel: 'Practice scope',
    prompt: 'Which tense is this sentence in?',
    countLabel: 'Number of questions',
    countOption_one: '{{count}} question',
    countOption_other: '{{count}} questions',
    progress: 'Question {{current}} of {{total}}',
    optionsLabel: 'Answer options',
    correctSuffix: ' — correct answer',
    wrongSuffix: ' — your answer, incorrect',
    liveCorrect: 'Correct!',
    liveWrong: 'Not quite. The correct answer is: {{answer}}',
    next: 'Next question →',
    seeResult: 'See results',
    shortcuts: 'Shortcuts: <kbd>1</kbd>–<kbd>4</kbd> choose an answer · <kbd>Enter</kbd> next question',
    result: {
      title: 'Results',
      accuracy: '{{percent}}% correct',
      retry: 'Try again',
    },
  },
  signals: {
    alreadyInPast: 'already (in the past)',
    forDurationByThen: 'for + period of time + by then',
  },
  items: {
    presentSimple: {
      name: 'Present Simple',
      usage: [
        'Habits and actions that happen repeatedly.',
        'General truths and facts.',
        'Fixed schedules and timetables (trains, class times...).',
      ],
    },
    presentContinuous: {
      name: 'Present Continuous',
      usage: [
        'An action happening at the moment of speaking.',
        'A temporary action going on over a period of time.',
        'An arranged plan for the near future.',
      ],
    },
    presentPerfect: {
      name: 'Present Perfect',
      usage: [
        'An action that happened at an unknown or unimportant time and still matters now.',
        'Life experiences.',
        'An action that has only just happened.',
      ],
    },
    presentPerfectContinuous: {
      name: 'Present Perfect Continuous',
      usage: [
        'Emphasises an action that started in the past and is still going on now.',
        'Emphasises how long an action has been going on without a break.',
      ],
    },
    pastSimple: {
      name: 'Past Simple',
      usage: ['An action that happened and finished completely in the past, at a specific time.'],
    },
    pastContinuous: {
      name: 'Past Continuous',
      usage: [
        'An action in progress at a specific time in the past.',
        'Two actions happening at the same time in the past.',
        'An action in progress that was interrupted by another action (in the simple past).',
      ],
    },
    pastPerfect: {
      name: 'Past Perfect',
      usage: ['An action that happened BEFORE another action or time in the past ("the past of the past").'],
    },
    pastPerfectContinuous: {
      name: 'Past Perfect Continuous',
      usage: ['Emphasises how long an action had been going on continuously BEFORE another point in the past.'],
    },
    futureSimple: {
      name: 'Future Simple',
      usage: [
        'A prediction without firm evidence.',
        'A decision made at the moment of speaking.',
        'Promises, offers and invitations.',
      ],
    },
    futureContinuous: {
      name: 'Future Continuous',
      usage: ['An action that will be in progress at a specific time in the future.'],
    },
    futurePerfect: {
      name: 'Future Perfect',
      usage: ['An action that will be COMPLETED before another time or action in the future.'],
    },
    futurePerfectContinuous: {
      name: 'Future Perfect Continuous',
      usage: ['Emphasises how long an action will have been going on by a certain time in the future.'],
    },
  },
}
