import { egpToPiasters, formatMoneyPiasters } from '@medwaste/shared';
import { getActiveLocale } from './i18n';

export function formatMoney(amount: number, locale?: string): string {
  return formatMoneyPiasters(egpToPiasters(amount), locale ?? (getActiveLocale() === 'ar' ? 'ar-EG' : 'en-EG'));
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
