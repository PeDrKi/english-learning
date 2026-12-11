// Tab "IPA" (tiếng Anh).
export default {
  header: {
    title: 'IPA',
    description: 'Symbol chart, words with their transcriptions, and an IPA quiz',
  },
  views: {
    label: 'IPA sections',
    reference: 'IPA chart',
    browse: 'Browse words',
    quiz: 'Practice',
  },
  reference: {
    intro:
      'Tap a cell to hear an example word containing that sound — browsers can’t read phonetic symbols aloud, so the example word is the closest model pronunciation for each sound.',
    vowels: 'Vowels',
    consonants: 'Consonants',
    kinds: {
      monophthong: 'Monophthong',
      diphthong: 'Diphthong',
    },
    speakSymbol: 'Listen to an example of the sound {{symbol}}: {{example}}',
  },
  addWord: '+ Add word',
  browse: {
    empty: {
      title: 'No words with IPA yet',
      sub: 'The automatic lookup in "Add word" fills in the IPA for you — add a few words, then come back.',
    },
    noMatch: 'No words match this filter.',
    speakWord: 'Play pronunciation of {{word}}',
    previous: '‹ Previous',
    previousLabel: 'Previous page',
    next: 'Next ›',
    nextLabel: 'Next page',
    pageInfo_one: 'Page {{page}}/{{pageCount}} · {{count}} word',
    pageInfo_other: 'Page {{page}}/{{pageCount}} · {{count}} words',
  },
  quiz: {
    empty: {
      title: 'You need at least 4 words with IPA to practise',
      sub: 'The automatic lookup in "Add word" fills in the IPA for you — add a few more words.',
    },
    notEnoughWords: 'This filter has fewer than 4 words with IPA — not enough to practise.',
    directionLabel: 'Direction',
    directions: {
      mixed: 'Both ways',
      wordToIpa: 'Word → IPA',
      ipaToWord: 'IPA → Word',
    },
    speak: 'Play pronunciation',
    speakCorrect: 'Listen to the correct word',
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
}
