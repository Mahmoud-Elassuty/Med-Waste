import type { SVGProps } from 'react';
import { LogoMark } from './LogoMark';

/** Primary app icon: signal mark on an ink rounded square. */
export function AppIconPrimary({ className = '', ...props }: SVGProps<SVGSVGElement>) {
  return <svg aria-hidden="true" viewBox="0 0 120 120" className={className} {...props}><rect width="120" height="120" rx="24" className="fill-ink-900" /><LogoMark x="24" y="24" width="72" height="72" className="text-signal-500" /></svg>;
}

/** Alternate app icon: ink mark on a signal rounded square. */
export function AppIconAlternate({ className = '', ...props }: SVGProps<SVGSVGElement>) {
  return <svg aria-hidden="true" viewBox="0 0 120 120" className={className} {...props}><rect width="120" height="120" rx="24" className="fill-signal-500" /><LogoMark x="24" y="24" width="72" height="72" className="text-ink-900" /></svg>;
}
