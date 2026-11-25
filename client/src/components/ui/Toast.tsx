import * as ToastPrimitive from '@radix-ui/react-toast';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { t, type TranslationKey } from '../../lib/i18n';

type ToastKind = 'success' | 'error' | 'info';
interface ToastItem { id: number; kind: ToastKind; message: ReactNode; }
interface ToastApi { success: (message?: ReactNode) => void; error: (message?: ReactNode) => void; info: (message?: ReactNode) => void; }
const ToastContext = createContext<ToastApi | null>(null);
const defaults: Record<ToastKind, TranslationKey> = { success: 'toastSuccess', error: 'toastError', info: 'toastInfo' };

/** Provider and accessible Radix toast viewport with auto-dismiss and live announcement. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((kind: ToastKind, message: ReactNode = t(defaults[kind])) => setItems((current) => [...current, { id: Date.now() + Math.random(), kind, message }]), []);
  const value = useMemo(() => ({ success: (message?: ReactNode) => push('success', message), error: (message?: ReactNode) => push('error', message), info: (message?: ReactNode) => push('info', message) }), [push]);
  return <ToastContext.Provider value={value}><ToastPrimitive.Provider duration={4500} swipeDirection="right">{children}
    {items.map((item) => <ToastPrimitive.Root key={item.id} open onOpenChange={(open) => { if (!open) setItems((all) => all.filter((entry) => entry.id !== item.id)); }} className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-2xl border border-mist-100 bg-white px-4 py-3 text-sm text-ink-900 shadow-lg">
      <ToastPrimitive.Description className="font-medium">{item.message}</ToastPrimitive.Description><ToastPrimitive.Close aria-label={t('modalClose')} className="rounded px-2 py-1 text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">×</ToastPrimitive.Close>
    </ToastPrimitive.Root>)}
    <ToastPrimitive.Viewport aria-label={t('toastNotifications')} aria-live="polite" className="fixed bottom-4 right-4 z-[70] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2 outline-none" />
  </ToastPrimitive.Provider></ToastContext.Provider>;
}

/** Returns methods to enqueue success, error, and informational toasts. */
export function useToast() {
  const value = useContext(ToastContext);
  if (!value) throw new Error('useToast must be used within ToastProvider.');
  return value;
}
