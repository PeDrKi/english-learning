export default {
  title: 'Backup & restore',
  description:
    'Download all your vocabulary as a safeguard against data loss, or import many words at once from a CSV/JSON file. JSON files include your collocations too.',
  actions: {
    exportJson: 'Export JSON',
    exportCsv: 'Export CSV',
    import: 'Import from file',
    importing: 'Importing…',
  },
  csvHint:
    'A CSV file needs these columns: <code>word, meaning, meaning_en, example, ipa, audio_url, deck, tags, pos</code> (only <code>word</code> and <code>meaning</code> are required; separate multiple tags in <code>tags</code> with <code>;</code>; <code>pos</code> is the part of speech, e.g. <code>noun; verb</code>). Words that already exist are skipped automatically.',
  toast: {
    nothingToExport: 'No words to export yet.',
    importedCollocations: 'Imported $t(backup:count.collocations, {"count": {{imported}} }).',
    importedCollocationsWithSkipped:
      'Imported $t(backup:count.collocations, {"count": {{imported}} }), skipped $t(backup:count.skippedRows, {"count": {{skipped}} }).',
    exportedJson: 'JSON backup downloaded.',
    exportedCsv: 'CSV file downloaded.',
    emptyFile: 'The file contains no vocabulary.',
    imported: 'Imported $t(backup:count.words, {"count": {{imported}} }).',
    importedWithDecks:
      'Imported $t(backup:count.words, {"count": {{imported}} }), created $t(backup:count.newDecks, {"count": {{decks}} }).',
    importedWithSkipped:
      'Imported $t(backup:count.words, {"count": {{imported}} }), skipped $t(backup:count.skippedRows, {"count": {{skipped}} }).',
    importedWithDecksAndSkipped:
      'Imported $t(backup:count.words, {"count": {{imported}} }), created $t(backup:count.newDecks, {"count": {{decks}} }), skipped $t(backup:count.skippedRows, {"count": {{skipped}} }).',
  },
  count: {
    collocations_one: '{{count}} collocation',
    collocations_other: '{{count}} collocations',
    words_one: '{{count}} word',
    words_other: '{{count}} words',
    newDecks_one: '{{count}} new subtopic',
    newDecks_other: '{{count}} new subtopics',
    skippedRows_one: '{{count}} duplicate or incomplete row',
    skippedRows_other: '{{count}} duplicate or incomplete rows',
  },
  errors: {
    unreadable: "Couldn't read the file.",
    invalidFormat: 'The file is not in a valid format.',
    tooLarge: 'The file is too large (max {{mb}} MB).',
  },
}
