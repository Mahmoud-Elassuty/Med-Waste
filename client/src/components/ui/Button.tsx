import { cloneElement, forwardRef, isValidElement, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactElement, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { cva, type VariantProps } from 'class-variance-authority';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { IconProp } from '@fortawesome/fontawesome-svg-core';
import { cn } from '../../lib/cn';
import { Spinner } from './Spinner';

const buttonStyles = cva('inline-flex items-center justify-center gap-2 rounded-full font-sans text-sm font-semibold transition-[color,background-color,border-color,box-shadow,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white-50 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none', {
  variants: {
    variant: {
      primary: 'bg-signal-500 text-ink-900 hover:bg-signal-500/90',
      secondary: 'bg-teal-700 text-white hover:bg-teal-700/90',
      outline: 'border border-teal-700 bg-transparent text-teal-700 hover:bg-mist-100',
      ghost: 'bg-transparent text-teal-700 hover:bg-mist-100',
      glass: 'border border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20',
    },
    size: { sm: 'min-h-9 px-4', md: 'min-h-11 px-5', lg: 'min-h-12 px-7 text-base' },
  },
  defaultVariants: { variant: 'primary', size: 'md' },
});

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonStyles> {
  loading?: boolean;
  leadingIcon?: IconProp;
  trailingIcon?: IconProp;
  href?: string;
  to?: LinkProps['to'];
  asChild?: boolean;
  children: ReactNode;
}

/** Pill action with five brand treatments, loading state, icons, and styled links. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant, size, loading = false, leadingIcon, trailingIcon, href, to, asChild = false, disabled, className, children, onClick, ...props }, ref) {
  const blocked = Boolean(disabled || loading);
  const classes = cn(buttonStyles({ variant, size }), !blocked && 'hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.99] active:shadow-sm motion-reduce:transform-none', blocked && 'pointer-events-none opacity-50', className);
  const contents = <>{loading ? <Spinner /> : leadingIcon ? <FontAwesomeIcon aria-hidden="true" icon={leadingIcon} /> : null}{children}{!loading && trailingIcon ? <FontAwesomeIcon aria-hidden="true" icon={trailingIcon} /> : null}</>;
  if (asChild) {
    if (!isValidElement(children)) throw new Error('Button asChild requires one React element child.');
    const child = children as ReactElement<{ className?: string; onClick?: typeof onClick; children?: ReactNode; 'aria-busy'?: boolean; 'aria-disabled'?: boolean }>;
    return cloneElement(child, {
      className: cn(classes, child.props.className),
      'aria-busy': loading || undefined,
      'aria-disabled': blocked || undefined,
      onClick: (event) => { if (blocked) { event.preventDefault(); return; } child.props.onClick?.(event); onClick?.(event as never); },
    }, <>{loading ? <Spinner /> : leadingIcon ? <FontAwesomeIcon aria-hidden="true" icon={leadingIcon} /> : null}{child.props.children}{!loading && trailingIcon ? <FontAwesomeIcon aria-hidden="true" icon={trailingIcon} /> : null}</>);
  }
  if (to) return <Link to={to} className={classes} aria-busy={loading || undefined} aria-disabled={blocked || undefined} onClick={(event) => { if (blocked) { event.preventDefault(); return; } onClick?.(event as never); }} {...(props as AnchorHTMLAttributes<HTMLAnchorElement>)}>{contents}</Link>;
  if (href) return <a href={href} className={classes} aria-busy={loading || undefined} aria-disabled={blocked || undefined} onClick={(event) => { if (blocked) { event.preventDefault(); return; } onClick?.(event as never); }} {...(props as AnchorHTMLAttributes<HTMLAnchorElement>)}>{contents}</a>;
  return <button ref={ref} className={classes} disabled={blocked} aria-busy={loading || undefined} onClick={onClick} {...props}>{contents}</button>;
});

export { buttonStyles };
