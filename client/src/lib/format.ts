import { egpToPiasters, formatMoneyPiasters } from '@medwaste/shared';

export function formatMoney(amount: number, locale = 'en-EG'): string {
  return formatMoneyPiasters(egpToPiasters(amount), locale);
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
