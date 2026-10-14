import { reactive, ref } from 'vue';
import { en, type Strings } from './strings.en';
import { pl } from './strings.pl';

const languages = { en, pl } satisfies Record<string, Strings>;
export type Language = keyof typeof languages;

const STORAGE_KEY = 'animal-nutrition-tracker:language';

export function detectInitialLanguage(
  storage: Pick<Storage, 'getItem'> = localStorage,
  browserLanguage: string = navigator.language
): Language {
  const saved = storage.getItem(STORAGE_KEY);
  if (saved === 'en' || saved === 'pl') return saved;
  return browserLanguage.toLowerCase().startsWith('pl') ? 'pl' : 'en';
}

export const currentLanguage = ref<Language>(detectInitialLanguage());

export const strings: Strings = reactive({ ...languages[currentLanguage.value] });

export function setLanguage(language: Language): void {
  currentLanguage.value = language;
  localStorage.setItem(STORAGE_KEY, language);
  Object.assign(strings, languages[language]);
}

export type { Strings };
