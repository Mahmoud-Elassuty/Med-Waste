export function formatMoney(amount: number, locale = 'en-EG'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'EGP' }).format(amount);
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
