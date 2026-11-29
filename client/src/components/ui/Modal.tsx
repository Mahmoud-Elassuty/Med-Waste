import * as Dialog from '@radix-ui/react-dialog';
import type { ReactNode } from 'react';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/cn';

/** Accessible modal dialog; Radix provides focus trapping, Escape, and overlay dismissal. */
export function Modal({ open, onOpenChange, title, description, children, footer, className }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; description?: string; children: ReactNode; footer?: ReactNode; className?: string }) {
  return <Dialog.Root open={open} onOpenChange={onOpenChange}>
    <Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-50 bg-ink-900/60 backdrop-blur-sm" />
      <Dialog.Content className={cn('fixed left-1/2 top-1/2 z-50 grid max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 gap-4 overflow-auto rounded-3xl border border-mist-100 bg-white p-6 shadow-xl focus:outline-none', className)}>
        <div className="flex items-start justify-between gap-4"><div className="grid gap-2"><Dialog.Title className="font-display text-2xl text-ink-900">{title}</Dialog.Title>{description && <Dialog.Description className="text-sm leading-6 text-slate-500">{description}</Dialog.Description>}</div><Dialog.Close className="rounded-full px-3 py-2 text-sm text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('modalClose')}</Dialog.Close></div>
        <div>{children}</div>{footer && <div className="border-t border-mist-100 pt-4">{footer}</div>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

/** Side or bottom accessible navigation drawer built on the modal dialog primitive. */
export function Drawer({ open, onOpenChange, title, side = 'right', children, className, overlayClassName }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; side?: 'left' | 'right' | 'bottom'; children: ReactNode; className?: string; overlayClassName?: string }) {
  const positions = { left: 'inset-y-0 left-0 h-full w-[min(22rem,88vw)] border-r', right: 'inset-y-0 right-0 h-full w-[min(22rem,88vw)] border-l', bottom: 'inset-x-0 bottom-0 max-h-[85vh] rounded-t-3xl' };
  const position = positions[side];
  return <Dialog.Root open={open} onOpenChange={onOpenChange}><Dialog.Portal><Dialog.Overlay className={cn('fixed inset-0 z-50 bg-ink-900/60', overlayClassName)} />
    <Dialog.Content className={cn('fixed z-50 grid gap-6 overflow-y-auto border-mist-100 bg-white p-6 shadow-xl focus:outline-none', position, className)}>
      <div className="flex items-center justify-between gap-3"><Dialog.Title className="font-display text-2xl text-ink-900">{title}</Dialog.Title><Dialog.Close className="rounded-full px-3 py-2 text-sm text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('modalClose')}</Dialog.Close></div>
      {children}
    </Dialog.Content>
  </Dialog.Portal></Dialog.Root>;
}
