import { t } from '../../lib/i18n';

/** Editorial Fraunces wordmark with the signal underline from the brand sheet. */
export function Wordmark({ className = '' }: { className?: string }) {
  return <span className={`inline-flex flex-col items-start ${className}`}>
    <span className="font-display font-semibold tracking-[-0.02em]">{t('appName')}</span>
    <span aria-hidden="true" className="mt-0.5 h-0.5 w-full bg-signal-500" />
  </span>;
}
