import { en } from './en';
import { ar } from './ar';

export type TranslationKey = keyof typeof en;
export type Locale = 'en' | 'ar';

let activeLocale: Locale = 'en';
export function setActiveLocale(locale: Locale): void { activeLocale = locale; }
export function getActiveLocale(): Locale { return activeLocale; }
export function t(key: TranslationKey): string { return activeLocale === 'ar' ? ar[key] ?? en[key] : en[key]; }
export function formatFooterCopyright(year = new Date().getFullYear()): string {
  return t('footerCopyright').replace('{year}', String(year));
}
