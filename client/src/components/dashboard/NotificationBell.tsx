import { useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBell, faCheck } from '@fortawesome/free-solid-svg-icons';
import { Drawer } from '../ui/Modal';
import { useCustomerNotifications, useMarkNotificationRead } from '../../hooks/useNotifications';
import { formatCustomerTimestamp } from '../../lib/customer/format';
import { t } from '../../lib/i18n';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const feed = useCustomerNotifications();
  const markRead = useMarkNotificationRead();
  const unreadCount = feed.data?.unreadCount ?? 0;
  const close = () => { setOpen(false); window.requestAnimationFrame(() => triggerRef.current?.focus()); };

  return <>
    <button ref={triggerRef} type="button" aria-label={unreadCount ? `${t('navNotifications')}, ${unreadCount} ${t('notificationsUnread')}` : t('navNotifications')}
      aria-haspopup="dialog" aria-expanded={open} onClick={() => { setOpen(true); void feed.refetch(); }}
      className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full text-teal-700 transition-colors hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
      <FontAwesomeIcon icon={faBell} aria-hidden="true" />
      {unreadCount > 0 && <span aria-hidden="true" className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-signal-500 px-1 text-[10px] font-bold text-ink-900">{unreadCount > 9 ? '9+' : unreadCount}</span>}
    </button>
    <Drawer open={open} onOpenChange={(nextOpen) => { if (nextOpen) setOpen(true); else close(); }} title={t('navNotifications')} side="right" className="w-[min(24rem,100vw)] max-w-full p-4 sm:p-6">
      <div className="grid content-start gap-4">
        {feed.isLoading ? <p role="status" className="text-sm text-slate-500">{t('notificationsLoading')}</p>
          : feed.isError ? <div role="alert" className="grid gap-3 text-sm text-status-missed"><p>{t('notificationsError')}</p><button type="button" onClick={() => { void feed.refetch(); }} className="w-fit font-semibold underline">{t('notificationsRetry')}</button></div>
            : feed.data?.items.length ? <ol className="grid gap-3">{feed.data.items.map((item) => <li key={item.id} className={`min-w-0 rounded-2xl border p-4 ${item.readAt ? 'border-mist-100 bg-white' : 'border-teal-700/20 bg-teal-700/5'}`}>
              <div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-teal-700">{t('notificationsFrom')}</p>{!item.readAt && <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-signal-500" />}</div>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-ink-900">{item.text}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><time dateTime={item.createdAt} className="text-xs text-slate-500">{formatCustomerTimestamp(item.createdAt)}</time>
                {!item.readAt && <button type="button" disabled={markRead.isPending} onClick={() => markRead.mutate(item.id)} className="inline-flex min-h-9 items-center gap-2 rounded-lg px-2 text-xs font-semibold text-teal-700 hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 disabled:opacity-50"><FontAwesomeIcon icon={faCheck} aria-hidden="true" />{t('notificationsMarkRead')}</button>}
              </div>
            </li>)}</ol> : <p className="rounded-2xl border border-mist-100 bg-white-50 p-5 text-sm text-slate-500">{t('notificationsEmpty')}</p>}
      </div>
    </Drawer>
  </>;
}
