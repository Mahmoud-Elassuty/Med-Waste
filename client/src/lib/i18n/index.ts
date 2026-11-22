import { en } from './en';

export type TranslationKey = keyof typeof en;
export function t(key: TranslationKey): string { return en[key]; }
export function formatFooterCopyright(year = new Date().getFullYear()): string {
  return t('footerCopyright').replace('{year}', String(year));
}
