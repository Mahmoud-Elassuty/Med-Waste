import { useLocale } from '../../lib/i18n/LocaleProvider';

export function LanguageToggle({ className = '', onChange }: { className?: string; onChange?: () => void }) {
  const { locale, setLocale } = useLocale();
  const next = locale === 'en' ? 'ar' : 'en';
  return <button type="button" lang="en" dir="ltr" onClick={() => { setLocale(next); onChange?.(); }}
    aria-label={locale === 'en' ? 'Switch to Arabic' : 'التحويل إلى الإنجليزية'}
    className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-mist-100 bg-white-50 text-[11px] font-bold tracking-normal text-teal-700 transition-colors hover:border-teal-700/30 hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 ${className}`}>
    {next.toUpperCase()}
  </button>;
}
