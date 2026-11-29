import { LogoMark } from './LogoMark';
import { Wordmark } from './Wordmark';
import { t } from '../../lib/i18n';

export type LogoVariant = 'primary' | 'reverse';
export type LogoSize = 'sm' | 'md' | 'lg' | 'responsive';
export type LogoTone = 'onLight' | 'onDark';

const dimensions: Record<LogoSize, { mark: string; word: string }> = {
  sm: { mark: 'h-8 w-8', word: 'text-xl' },
  md: { mark: 'h-[46px] w-[46px]', word: 'text-[25px]' },
  lg: { mark: 'h-14 w-14', word: 'text-4xl' },
  responsive: { mark: 'h-8 w-8 sm:h-[46px] sm:w-[46px]', word: 'text-xl sm:text-[25px]' },
};

/** Brand lockup for light/dark surfaces, plus the section 01 reverse card. */
export function Logo({ tone = 'onLight', variant = 'primary', size = 'md', className = '' }: { tone?: LogoTone; variant?: LogoVariant; size?: LogoSize; className?: string }) {
  const markColor = variant === 'reverse' ? 'text-signal-500' : tone === 'onDark' ? 'text-white' : 'text-ink-900';
  const wordColor = variant === 'reverse' || tone === 'onDark' ? 'text-white' : 'text-ink-900';
  return <span role="img" aria-label={t('appName')} className={`inline-flex items-center ${size === 'sm' ? 'gap-2' : 'gap-3'} ${className}`}>
    <LogoMark className={`${dimensions[size].mark} ${markColor} transition-[width,height,transform,color] duration-300 group-hover/brand:translate-x-0.5 group-hover/brand:scale-105 group-hover/brand:text-teal-700 motion-reduce:transition-none`} />
    <Wordmark className={`${dimensions[size].word} ${wordColor} transition-[font-size,transform,color] duration-300 group-hover/brand:-translate-x-0.5 group-hover/brand:text-teal-700 motion-reduce:transition-none`} />
  </span>;
}
