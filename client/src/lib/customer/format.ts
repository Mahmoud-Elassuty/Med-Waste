const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const kilogramFormatter = new Intl.NumberFormat('en-GB', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
});

const timestampFormatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  timeZone: 'Africa/Cairo', hourCycle: 'h23',
});

/** Shared customer-dashboard date display, for example "21 Nov 2026". */
export function formatCustomerDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.valueOf())) return '';
  return dateFormatter.format(date);
}

/** Shared kilogram display, for example "14.5 kg". */
export function formatKg(value: number): string {
  return `${kilogramFormatter.format(value)} kg`;
}

/** Shared event timestamp display, for example "21 Nov 2026, 09:30" in UTC. */
export function formatCustomerTimestamp(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.valueOf())) return '';
  return timestampFormatter.format(date);
}
