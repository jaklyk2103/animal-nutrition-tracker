export const en = {
  nav: {
    today: 'Today',
    history: 'History',
  },
  form: {
    logPrepared: 'Log prepared',
    logConsumed: 'Log consumed',
    type: 'Type',
    typeFood: 'Food',
    typeDrink: 'Drink',
    typeSnack: 'Snack',
    description: 'Description',
    selectLabel: 'Select a label',
    selectSnack: 'Select a snack',
    bowlAndContent: 'Bowl + content',
    grossWeight: 'Gross weight (g)',
    grossPrefix: 'gross',
    amount: 'Amount (g)',
    pieceCount: 'Piece count',
    time: 'Time',
    mostRecentPrepared: 'Most recent',
  },
  summary: {
    food: 'Food',
    drink: 'Drink',
    noneLogged: 'None logged',
    totals: 'Totals',
    categories: {
      mix: 'Mix',
      dry: 'Dry food',
      wet: 'Wet food',
      water: 'Water',
    },
    calories: 'Calories',
    fluids: 'Fluids',
    snacks: 'Snacks',
  },
  dayFinish: {
    finish: 'Finish day',
    confirmQuestion: 'Finish the day? New entries will count toward',
    confirm: 'Confirm',
    cancel: 'Cancel',
    bannerPrefix: 'Day finished — new entries count toward',
    undo: 'Undo',
    viewFinishedDay: "View today's summary",
  },
  history: {
    heading: 'History',
  },
  auth: {
    logout: 'Log out',
  },
  login: {
    title: 'Log in',
    username: 'Username',
    password: 'Password',
    submit: 'Log in',
    error: 'Incorrect username or password',
  },
  entryList: {
    edit: 'Edit',
    delete: 'Delete',
    deleteQuestion: 'Delete?',
    save: 'Save',
    cancel: 'Cancel',
  },
  roles: {
    prepared: 'Prepared',
    consumed: 'Consumed',
  },
  units: {
    grams: 'g',
    kcal: 'kcal',
    ml: 'ml',
    pieces: 'pcs',
  },
  a11y: {
    language: 'Language',
  },
  errors: {
    loadData: 'Failed to load data',
    saveEntry: 'Failed to save entry',
    updateEntry: 'Failed to update entry',
    deleteEntry: 'Failed to delete entry',
    loadHistory: 'Failed to load history',
    loadEntries: 'Failed to load entries',
  },
} as const;

type DeepStringShape<T> = { [K in keyof T]: T[K] extends string ? string : DeepStringShape<T[K]> };

export type Strings = DeepStringShape<typeof en>;
