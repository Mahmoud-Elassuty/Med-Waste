const cairoDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
});

/** Returns today's Cairo calendar date as YYYY-MM-DD. The Date can be injected for deterministic tests. */
export function todayInCairo(now = new Date()): string {
  const values = Object.fromEntries(cairoDateFormatter.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}
