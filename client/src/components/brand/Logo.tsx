import { LogoMark } from './LogoMark';
import { Wordmark } from './Wordmark';
import { t } from '../../lib/i18n';

export type LogoVariant = 'primary' | 'reverse';
export type LogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'responsive';
export type LogoTone = 'onLight' | 'onDark';

const dimensions: Record<LogoSize, { mark: string; word: string }> = {
  xs: { mark: 'h-8 w-8', word: 'text-lg' },
  sm: { mark: 'h-10 w-10', word: 'text-xl' },
  md: { mark: 'h-12 w-12', word: 'text-[25px]' },
  lg: { mark: 'h-16 w-16', word: 'text-4xl' },
  responsive: { mark: 'h-10 w-10 sm:h-12 sm:w-12', word: 'text-xl sm:text-[25px]' },
};

/** Brand lockup for light/dark surfaces, plus the section 01 reverse card. */
export function Logo({ tone = 'onLight', variant = 'primary', size = 'md', animateRing = false, className = '' }: { tone?: LogoTone; variant?: LogoVariant; size?: LogoSize; animateRing?: boolean; className?: string }) {
  const markColor = variant === 'reverse' ? 'text-signal-500' : tone === 'onDark' ? 'text-white' : 'text-ink-900';
  const wordColor = variant === 'reverse' || tone === 'onDark' ? 'text-white' : 'text-ink-900';
  return <span role="img" aria-label={t('appName')} dir="ltr" className={`inline-flex items-center whitespace-nowrap ${size === 'sm' || size === 'xs' ? 'gap-1.5' : 'gap-2 sm:gap-3'} ${className}`}>
    {animateRing ? <span aria-hidden="true" className={`relative block ${dimensions[size].mark} shrink-0`}><LogoMark className="nav-logo-core absolute inset-0 h-full w-full" /><LogoMark className="nav-logo-ring absolute inset-0 h-full w-full" /></span>
      : <LogoMark className={`${dimensions[size].mark} ${markColor} shrink-0 transition-[width,height,transform,filter] duration-300 group-hover/brand:scale-110 group-hover/brand:drop-shadow-[0_0_9px_rgba(61,194,195,0.65)] motion-reduce:transition-none`} />}
    <Wordmark className={`${dimensions[size].word} ${wordColor} transition-[font-size,color] duration-300 motion-reduce:transition-none`} />
  </span>;
}
