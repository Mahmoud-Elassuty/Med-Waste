import type { SVGProps } from 'react';

export interface LogoMarkProps extends SVGProps<SVGSVGElement> {
  /** Kept for existing small-icon callers; the supplied artwork scales at every size. */
  simplified?: boolean;
}

/** Supplied MedWaste mark, shared by every page and embedded icon. */
export function LogoMark({ className, simplified = false, ...props }: LogoMarkProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" className={className} data-simplified={simplified || undefined} {...props}>
      <image href="/logo-new.png" x="0" y="0" width="100" height="100" preserveAspectRatio="xMidYMid meet" />
    </svg>
  );
}
