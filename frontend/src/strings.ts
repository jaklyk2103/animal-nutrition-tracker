import { en, type Strings } from './strings.en';

const languages = { en } satisfies Record<string, Strings>;

const ACTIVE_LANGUAGE: keyof typeof languages = 'en';

export const strings: Strings = languages[ACTIVE_LANGUAGE];
export type { Strings };
