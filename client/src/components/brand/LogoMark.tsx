import type { SVGProps } from 'react';
import { logoMarkPath, logoMarkSimplifiedPath } from './LogoMarkPaths';

export interface LogoMarkProps extends SVGProps<SVGSVGElement> {
  /** Slightly widens the negative gaps and removes tiny details for small sizes. */
  simplified?: boolean;
}

/** Official MedWaste mark. Use the simplified trace for render sizes at or below 20px. */
export function LogoMark({ className, simplified = false, ...props }: LogoMarkProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" fill="currentColor" className={className} {...props}>
      <path d={simplified ? logoMarkSimplifiedPath : logoMarkPath} fillRule="evenodd" />
    </svg>
  );
}
