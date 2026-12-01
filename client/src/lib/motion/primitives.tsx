import type { ReactNode } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { motionDuration, motionEase, motionStagger, motionViewport, revealDistance } from './tokens';

type Direction = 'up' | 'left' | 'right';
type BaseProps = { children: ReactNode; className?: string };

/** One quiet entrance. Use mount for the first screen and viewport for lower sections. */
export function Reveal({ children, className, delay = 0, direction = 'up', mount = false }: BaseProps & { delay?: number; direction?: Direction; mount?: boolean }) {
  const reduced = useReducedMotion();
  if (import.meta.env.MODE === 'test' || reduced) return <div className={className}>{children}</div>;
  const distance = revealDistance();
  const offset = direction === 'left' ? { x: -distance } : direction === 'right' ? { x: distance } : { y: distance };
  return <m.div className={className} initial={{ opacity: mount ? 0.96 : 0, ...offset }} {...(mount ? { animate: { opacity: 1, x: 0, y: 0 } } : { whileInView: { opacity: 1, x: 0, y: 0 }, viewport: motionViewport })} transition={{ duration: motionDuration, delay, ease: motionEase }}>{children}</m.div>;
}

/** Parent for a short list whose children settle in sequence. */
export function RevealGroup({ children, className, mount = false, stagger = motionStagger }: BaseProps & { mount?: boolean; stagger?: number }) {
  const reduced = useReducedMotion();
  if (import.meta.env.MODE === 'test' || reduced) return <div className={className}>{children}</div>;
  return <m.div className={className} initial="hidden" {...(mount ? { animate: 'shown' } : { whileInView: 'shown', viewport: motionViewport })} variants={{ hidden: {}, shown: { transition: { staggerChildren: stagger } } }}>{children}</m.div>;
}

/** A child of RevealGroup; its element stays in the accessibility tree. */
export function RevealItem({ children, className, direction = 'up' }: BaseProps & { direction?: Direction }) {
  const reduced = useReducedMotion();
  if (import.meta.env.MODE === 'test' || reduced) return <div className={className}>{children}</div>;
  const distance = revealDistance();
  const offset = direction === 'left' ? { x: -distance } : direction === 'right' ? { x: distance } : { y: distance };
  return <m.div className={className} variants={{ hidden: { opacity: 0, ...offset }, shown: { opacity: 1, x: 0, y: 0, transition: { duration: motionDuration, ease: motionEase } } }}>{children}</m.div>;
}

/** Small lift for interactive cards on devices that support hover. */
export function HoverLift({ children, className }: BaseProps) {
  return <div className={`public-hover-lift ${className ?? ''}`}>{children}</div>;
}

/** Tactile press without a spring or layout change. */
export function PressScale({ children, className }: BaseProps) {
  const reduced = useReducedMotion();
  if (import.meta.env.MODE === 'test' || reduced) return <div className={className}>{children}</div>;
  return <m.div className={className} whileTap={{ scale: 0.98 }} transition={{ duration: 0.12 }}>{children}</m.div>;
}

/** Short swap for result and selection content; no exit delay. */
export function Presence({ children, identity, className, inline = false }: BaseProps & { identity: string; inline?: boolean }) {
  const reduced = useReducedMotion();
  if (import.meta.env.MODE === 'test' || reduced) return inline ? <span className={className}>{children}</span> : <div className={className}>{children}</div>;
  const animation = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 }, transition: { duration: 0.2, ease: motionEase } } as const;
  return <AnimatePresence mode="wait" initial={false}>{inline ? <m.span key={identity} className={className} {...animation}>{children}</m.span> : <m.div key={identity} className={className} {...animation}>{children}</m.div>}</AnimatePresence>;
}
