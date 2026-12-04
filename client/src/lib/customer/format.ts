import { getActiveLocale } from '../i18n';

const dateOptions: Intl.DateTimeFormatOptions = {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
};

const kilogramOptions: Intl.NumberFormatOptions = {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
};

const timestampOptions: Intl.DateTimeFormatOptions = {
  day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  timeZone: 'Africa/Cairo', hourCycle: 'h23',
};

function displayLocale(): string { return getActiveLocale() === 'ar' ? 'ar-EG' : 'en-GB'; }

/** Shared customer-dashboard date display, for example "21 Nov 2026". */
export function formatCustomerDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.valueOf())) return '';
  return new Intl.DateTimeFormat(displayLocale(), dateOptions).format(date);
}

/** Shared kilogram display, for example "14.5 kg". */
export function formatKg(value: number): string {
  return `${new Intl.NumberFormat(displayLocale(), kilogramOptions).format(value)} ${getActiveLocale() === 'ar' ? 'كجم' : 'kg'}`;
}

/** Shared event timestamp display, for example "21 Nov 2026, 09:30" in UTC. */
export function formatCustomerTimestamp(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.valueOf())) return '';
  return new Intl.DateTimeFormat(displayLocale(), timestampOptions).format(date);
}
