import { forwardRef, type InputHTMLAttributes } from 'react';
import { Input, type InputProps } from './Input';

/** Native date input using the shared field treatment. */
export const DateInput = forwardRef<HTMLInputElement, Omit<InputProps, 'type'>>(function DateInput(props, ref) {
  return <Input type="date" ref={ref} {...props as InputHTMLAttributes<HTMLInputElement> & Omit<InputProps, 'type'>} />;
});
