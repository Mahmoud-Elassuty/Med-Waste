import { t } from '../../lib/i18n';

/** Editorial Fraunces wordmark with the signal underline from the brand sheet. */
export function Wordmark({ className = '' }: { className?: string }) {
  const name = t('appName');
  return <span dir="ltr" className={`brand-wordmark inline-flex flex-col items-start ${className}`}>
    <span className="font-display font-semibold tracking-[-0.02em]">{Array.from(name).map((letter, index) => <span key={`${letter}-${index}`} aria-hidden="true" className="brand-letter inline-block transition-[transform,color,text-shadow] duration-300 motion-reduce:transition-none">{letter}</span>)}</span>
    <span aria-hidden="true" className="mt-0.5 h-0.5 w-full bg-signal-500" />
  </span>;
}
