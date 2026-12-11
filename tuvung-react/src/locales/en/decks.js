// "Topics" tab.
export default {
  title: 'Topics',
  description: 'Put words into subtopics, and group subtopics into topics',
  uncategorized: 'Uncategorised',
  create: {
    label: 'New subtopic name',
    placeholder: 'New subtopic, e.g. Lesson 1',
    busy: 'Create — working…',
  },
  empty: {
    title: 'No subtopics yet',
    sub: 'Create a subtopic to group your vocabulary, e.g. Lesson 1, Travel. Several subtopics make up a topic.',
  },
  row: {
    groupTag: 'Group: {{name}}',
    wordCount_one: '{{count}} word',
    wordCount_other: '{{count}} words',
    rename: 'Edit',
    renameLabel: 'Edit subtopic {{name}}',
    deleteLabel: 'Delete subtopic {{name}}',
  },
  shared: {
    title: 'Shared group subtopics',
    description: 'Only a group admin can edit or delete these — create new group subtopics in the "Groups" tab.',
  },
  confirmDelete: {
    title: 'Delete subtopic "{{name}}"?',
    textWithWords_one: '{{count}} word in this subtopic will move to "Uncategorised" — it won\'t be deleted.',
    textWithWords_other: '{{count}} words in this subtopic will move to "Uncategorised" — they won\'t be deleted.',
    textEmpty: 'This subtopic has no words yet.',
  },
  rename: {
    title: 'Edit subtopic',
    name: 'Subtopic name',
  },
  // Two levels: a "topic" (chapters table) groups several "subtopics" (decks table).
  chapter: {
    new: 'New topic',
    createTitle: 'Create a topic',
    renameTitle: 'Rename topic',
    name: 'Topic name',
    namePlaceholder: 'e.g. Unit 1, Travel',
    hint: 'A topic groups several subtopics, e.g. topic "Unit 1" holds Lessons 1 to 10. In Study, Quiz and Spelling pick "Whole topic" to study it in one go.',
    none: 'Not in a topic',
    noneShort: 'No topic',
    field: 'Topic',
    newOption: '+ New topic…',
    newName: 'New topic name',
    deckCount_one: '{{count}} subtopic',
    deckCount_other: '{{count}} subtopics',
    renameLabel: 'Rename topic {{name}}',
    deleteLabel: 'Delete topic {{name}}',
    empty: 'No subtopics yet. Tap Edit on a subtopic to put it here.',
    confirmDeleteTitle: 'Delete topic "{{name}}"?',
    confirmDeleteText_one:
      '{{count}} subtopic inside will move to "Not in a topic". No subtopics or words are deleted.',
    confirmDeleteText_other:
      '{{count}} subtopics inside will move to "Not in a topic". No subtopics or words are deleted.',
    confirmDeleteEmpty: 'This topic has no subtopics yet.',
  },
}
