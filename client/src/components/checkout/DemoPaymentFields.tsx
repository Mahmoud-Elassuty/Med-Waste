import { useState } from 'react';

export type DemoCard = { name: string; number: string; expiry: string; cvc: string };
const emptyCard: DemoCard = { name: '', number: '', expiry: '', cvc: '' };

function validNumber(value: string) {
  const digits = value.replace(/\s/g, '');
  if (!/^\d{13,19}$/.test(digits)) return false;
  let sum = 0;
  let double = false;
  for (let index = digits.length - 1; index >= 0; index--) {
    let digit = Number(digits[index]);
    if (double) { digit *= 2; if (digit > 9) digit -= 9; }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

function validExpiry(value: string) {
  const match = /^(0[1-9]|1[0-2])\s*\/\s*(\d{2})$/.exec(value);
  if (!match) return false;
  const now = new Date();
  const year = 2000 + Number(match[2]);
  const month = Number(match[1]);
  return year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1);
}

export function useDemoPayment() {
  const [card, setCard] = useState<DemoCard>(emptyCard);
  const [attempted, setAttempted] = useState(false);
  const errors = {
    name: card.name.trim().length >= 2 ? '' : 'Enter the name on the card.',
    number: validNumber(card.number) ? '' : 'Enter a valid test card number.',
    expiry: validExpiry(card.expiry) ? '' : 'Enter a future expiry as MM/YY.',
    cvc: /^\d{3,4}$/.test(card.cvc) ? '' : 'Enter a 3 or 4 digit security code.',
  };
  return { card, setCard, attempted, errors, validate: () => { setAttempted(true); return Object.values(errors).every((error) => !error); }, clear: () => setCard(emptyCard) };
}

export function DemoPaymentFields({ payment }: { payment: ReturnType<typeof useDemoPayment> }) {
  const { card, setCard, attempted, errors } = payment;
  const fieldClass = 'mt-1.5 min-h-11 w-full min-w-0 rounded-xl border border-mist-100 bg-white px-3 text-base text-ink-900 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20';
  const update = (key: keyof DemoCard, value: string) => setCard((previous) => ({ ...previous, [key]: value }));
  return <fieldset className="grid min-w-0 gap-3 rounded-2xl border border-teal-700/20 bg-mist-100/60 p-4">
    <legend className="px-1 font-semibold text-ink-900">Demo card payment</legend>
    <p className="text-xs leading-5 text-slate-500">Simulation only. No charge is made, and card details are never sent or saved. You can use 4242 4242 4242 4242.</p>
    <label className="text-sm font-semibold text-ink-900">Name on card<input className={fieldClass} autoComplete="cc-name" value={card.name} onChange={(event) => update('name', event.target.value)} aria-invalid={attempted && Boolean(errors.name)} />{attempted && errors.name && <span role="alert" className="mt-1 block text-xs text-red-700">{errors.name}</span>}</label>
    <label className="text-sm font-semibold text-ink-900">Card number<input className={fieldClass} inputMode="numeric" autoComplete="cc-number" maxLength={23} value={card.number} onChange={(event) => update('number', event.target.value.replace(/[^\d\s]/g, ''))} aria-invalid={attempted && Boolean(errors.number)} />{attempted && errors.number && <span role="alert" className="mt-1 block text-xs text-red-700">{errors.number}</span>}</label>
    <div className="grid grid-cols-2 gap-3">
      <label className="min-w-0 text-sm font-semibold text-ink-900">Expiry (MM/YY)<input className={fieldClass} inputMode="numeric" autoComplete="cc-exp" maxLength={5} placeholder="MM/YY" value={card.expiry} onChange={(event) => update('expiry', event.target.value.replace(/[^\d/]/g, ''))} aria-invalid={attempted && Boolean(errors.expiry)} />{attempted && errors.expiry && <span role="alert" className="mt-1 block text-xs text-red-700">{errors.expiry}</span>}</label>
      <label className="min-w-0 text-sm font-semibold text-ink-900">CVC<input className={fieldClass} inputMode="numeric" autoComplete="cc-csc" maxLength={4} value={card.cvc} onChange={(event) => update('cvc', event.target.value.replace(/\D/g, ''))} aria-invalid={attempted && Boolean(errors.cvc)} />{attempted && errors.cvc && <span role="alert" className="mt-1 block text-xs text-red-700">{errors.cvc}</span>}</label>
    </div>
  </fieldset>;
}
