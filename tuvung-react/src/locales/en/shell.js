export default {
  error: {
    title: 'Something unexpected went wrong',
    fullscreenText: 'Your data is still safe on the server — try reloading the page.',
    inlineText: 'Try again, or switch to another section in the sidebar in the meantime.',
    panelTitle: "Couldn't load this section",
    reload: 'Reload page',
  },
  errorPages: {
    goStudy: 'Go to Study',
    signOut: 'Sign out',
    notFound: {
      title: 'Page not found',
      text: 'The address below doesn’t exist in the app — it may be mistyped or an old link.',
      open: 'Open {{page}}',
      openList: 'View word list',
    },
    forbidden: {
      title: 'This page is for administrators only',
      text: 'Your account can’t open the Admin page. Ask the app’s manager if you need access.',
    },
    load: {
      safe: 'Your words and study progress are safe on the server.',
      offline: {
        title: 'Can’t reach the server',
        text: 'Check your Wi-Fi or mobile data and try again. The app reloads by itself once you’re back online.',
      },
      rateLimited: { title: 'You’re going a bit fast', text: 'Wait about a minute, then tap Retry.' },
      server: {
        title: 'The server is having trouble',
        text: 'This is a server problem, not something you did. Try again in a few minutes.',
      },
      unknown: { title: 'Couldn’t load your data' },
    },
  },
  onboarding: {
    title: 'Welcome to Từ Vựng!',
    intro: 'Three quick steps to start learning English vocabulary in a way that sticks:',
    steps: {
      decks: { title: 'Create a topic', sub: 'For example: Travel, Work, IELTS…' },
      add: { title: 'Add vocabulary', sub: 'IPA, audio and examples looked up automatically' },
      study: { title: 'Start studying', sub: 'Flashcards come back right when you need a review' },
    },
    starter: {
      intro: 'Rather not type yet? Take a ready-made set and start straight away — edit or delete any word later:',
      added_one: '{{count}} word added — time to study!',
      added_other: '{{count}} words added — time to study!',
      sets: {
        daily: { deck: 'Everyday conversation' },
        work: { deck: 'Work & email' },
        ielts: { deck: 'IELTS basics' },
      },
    },
  },
  theme: {
    mode: { system: 'System', light: 'Light', dark: 'Dark' },
    shown: { light: 'light', dark: 'dark' },
    title: 'Theme: {{mode}}',
    ariaLabel: 'Theme: {{mode}} (showing {{shown}}) — press to change',
  },
  offline: {
    pending_one:
      '<b>Offline</b> · {{count}} review waiting to sync<wide> — you can keep studying; adding, editing and deleting need a connection.</wide>',
    pending_other:
      '<b>Offline</b> · {{count}} reviews waiting to sync<wide> — you can keep studying; adding, editing and deleting need a connection.</wide>',
    usingLocal:
      '<b>Offline</b> · using data saved on this device<wide> — you can keep studying; adding, editing and deleting need a connection.</wide>',
    syncing_one: 'Syncing {{count}} review…',
    syncing_other: 'Syncing {{count}} reviews…',
    retryLabel: 'Try reconnecting',
    retrying: 'Trying…',
  },
  undo: {
    wordDeleted: 'Deleted word "{{word}}"',
    deckDeleted: 'Deleted subtopic "{{name}}"',
    action: 'Undo',
  },
  leaveDraft: {
    title: 'Leave without saving?',
    text: 'What you entered on the "Add word" tab hasn\'t been saved and will be lost if you leave.',
    confirm: 'Leave',
  },
  toast: {
    settingsSaveFailed: "Couldn't save settings: {{message}}",
  },
}
