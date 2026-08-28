import type { Strings } from './strings.en';

export const pl: Strings = {
  nav: {
    today: 'Dzisiaj',
    history: 'Historia',
  },
  form: {
    logPrepared: 'Dodaj przygotowanie',
    logConsumed: 'Dodaj spożycie',
    type: 'Typ',
    typeFood: 'Jedzenie',
    typeDrink: 'Napój',
    description: 'Opis',
    selectLabel: 'Wybierz etykietę',
    bowlAndContent: 'Miska + zawartość',
    grossWeight: 'Waga brutto (g)',
    grossPrefix: 'brutto',
    amount: 'Ilość (g)',
    time: 'Godzina',
    mostRecentPrepared: 'Ostatnio',
  },
  summary: {
    food: 'Jedzenie',
    drink: 'Napój',
    noneLogged: 'Brak wpisów',
    totals: 'Podsumowanie',
    categories: {
      mix: 'Mieszanka',
      dry: 'Sucha karma',
      wet: 'Mokra karma',
      water: 'Woda',
    },
    calories: 'Kalorie',
    fluids: 'Płyny',
  },
  dayFinish: {
    finish: 'Zakończ dzień',
    confirmQuestion: 'Zakończyć dzień? Nowe wpisy będą liczone do',
    confirm: 'Potwierdź',
    cancel: 'Anuluj',
    bannerPrefix: 'Dzień zakończony — nowe wpisy liczą się do',
    undo: 'Cofnij',
    viewFinishedDay: 'Zobacz podsumowanie dzisiejszego dnia',
  },
  history: {
    heading: 'Historia',
  },
  auth: {
    logout: 'Wyloguj',
  },
  login: {
    title: 'Zaloguj się',
    username: 'Nazwa użytkownika',
    password: 'Hasło',
    submit: 'Zaloguj',
    error: 'Nieprawidłowa nazwa użytkownika lub hasło',
  },
  entryList: {
    edit: 'Edytuj',
    delete: 'Usuń',
    deleteQuestion: 'Usunąć?',
    save: 'Zapisz',
    cancel: 'Anuluj',
  },
  roles: {
    prepared: 'Przygotowane',
    consumed: 'Spożyte',
  },
  units: {
    grams: 'g',
    kcal: 'kcal',
    ml: 'ml',
  },
  a11y: {
    language: 'Język',
  },
  errors: {
    loadData: 'Nie udało się wczytać danych',
    saveEntry: 'Nie udało się zapisać wpisu',
    updateEntry: 'Nie udało się zaktualizować wpisu',
    deleteEntry: 'Nie udało się usunąć wpisu',
    loadHistory: 'Nie udało się wczytać historii',
    loadEntries: 'Nie udało się wczytać wpisów',
  },
};
