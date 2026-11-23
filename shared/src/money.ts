/** Convert a decimal EGP input to the canonical integer-piaster representation. */
export function egpToPiasters(amount: number | string): number {
  const value = typeof amount === 'number' ? String(amount) : amount.trim();
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) throw new RangeError('Money must be a non-negative EGP amount with at most two decimals.');
  const whole = Number(match[1]);
  const fraction = Number((match[2] ?? '').padEnd(2, '0'));
  const piasters = whole * 100 + fraction;
  if (!Number.isSafeInteger(piasters)) throw new RangeError('Money exceeds the safe integer range.');
  return piasters;
}

/** Convert canonical integer piasters to a presentation-only EGP number. */
export function piastersToEgp(piasters: number): number {
  if (!Number.isSafeInteger(piasters) || piasters < 0) throw new RangeError('Piasters must be a non-negative safe integer.');
  return piasters / 100;
}

/** The shared currency formatter. Its input is always integer piasters. */
export function formatMoneyPiasters(piasters: number, locale = 'en-EG'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'EGP' }).format(piastersToEgp(piasters));
}
