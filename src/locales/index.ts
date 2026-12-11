import { ar } from './ar'
import { en } from './en'
import type { Dictionary, Locale } from './types'

export const dictionaries: Record<Locale, Dictionary> = { ar, en }

export const directionOf = (locale: Locale) => (locale === 'ar' ? 'rtl' : 'ltr')

/** Spec ch.11: "Language device-supported else Arabic". */
export function detectDeviceLocale(language = typeof navigator === 'undefined' ? 'ar' : navigator.language): Locale {
  return language.toLowerCase().startsWith('en') ? 'en' : 'ar'
}
