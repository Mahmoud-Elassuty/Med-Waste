import type { ReactNode } from 'react';
import { LazyMotion, MotionConfig } from 'motion/react';

const loadFeatures = () => import('motion/react').then(({ domAnimation }) => domAnimation);

/** Mount only in the public shell, so dashboard routes never load public motion features. */
export function MotionProvider({ children }: { children: ReactNode }) {
  if (import.meta.env.MODE === 'test') return <>{children}</>;
  return <MotionConfig reducedMotion="user"><LazyMotion features={loadFeatures} strict>{children}</LazyMotion></MotionConfig>;
}
