import type { SVGProps } from 'react';
import { logoMarkFullPath, logoMarkSimplifiedPath } from './LogoMarkPath';

export interface LogoMarkProps extends SVGProps<SVGSVGElement> {
  /** Slightly widens the negative gaps and removes tiny details for small sizes. */
  simplified?: boolean;
}

/** Three-fold biohazard mark traced from section 01 of the supplied identity reference. */
export function LogoMark({ className, simplified = false, ...props }: LogoMarkProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" fill="currentColor" className={className} {...props}>
      <path d={simplified ? logoMarkSimplifiedPath : logoMarkFullPath} fillRule="nonzero" />
    </svg>
  );
}
