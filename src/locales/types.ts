import type { ar } from './ar'

export type Locale = 'ar' | 'en'
/** Every valid translation key, e.g. 'nav.app.home'. Typos become TypeScript errors. */
export type TranslationKey = keyof typeof ar
export type Dictionary = Record<TranslationKey, string>
