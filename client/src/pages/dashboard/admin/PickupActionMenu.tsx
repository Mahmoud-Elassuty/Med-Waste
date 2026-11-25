import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChevronRight, faEllipsisVertical } from '@fortawesome/free-solid-svg-icons';
import { Link } from 'react-router-dom';
import type { Pickup } from '@medwaste/shared';
import type { PickupDialogAction } from './PickupActionDialog';
import { todayInCairo } from '../../../lib/admin/pickups';
import { t } from '../../../lib/i18n';

export type PickupMenuAction = PickupDialogAction | 'record';

export function PickupActionMenu({ pickup, onAction, secondaryOnly = false, showDetailsLink = true }: { pickup: Pickup; onAction: (action: PickupMenuAction) => void; secondaryOnly?: boolean; showDetailsLink?: boolean }) {
  const isMissDate = pickup.scheduledDate <= todayInCairo();
  let available: Array<{ action?: PickupMenuAction; label: string; disabled?: boolean; hint?: string }> = pickup.status === 'requested'
    ? [{ action: 'schedule', label: t('adminPickupConfirmDate') }, { action: 'cancel', label: t('adminPickupCancel') }]
    : pickup.status === 'scheduled'
      ? [
        { action: 'record', label: t('adminPickupRecordCollection') },
        { action: 'reschedule', label: t('adminPickupReschedule') },
        { action: 'miss', label: t('adminPickupMarkMissed'), disabled: !isMissDate, hint: !isMissDate ? t('adminPickupMissOnlyOnDate') : undefined },
        { action: 'cancel', label: t('adminPickupCancel') },
      ]
      : pickup.status === 'missed' ? [{ action: 'reschedule', label: t('adminPickupReschedule') }] : [];
  if (secondaryOnly) {
    const primaryAction = pickup.status === 'requested' ? 'schedule' : pickup.status === 'scheduled' ? 'record' : pickup.status === 'missed' ? 'reschedule' : undefined;
    available = available.filter(({ action }) => action !== primaryAction && action !== undefined && action !== 'record');
  }

  return <div className="flex min-w-0 items-center justify-end gap-1">
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button type="button" aria-label={t('adminPickupRowActions').replace('{number}', pickup.number)} className="grid h-11 w-11 place-items-center rounded-xl text-slate-500 hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon icon={faEllipsisVertical} aria-hidden="true" /></button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} className="z-50 min-w-52 rounded-xl border border-mist-100 bg-white p-1 shadow-lg focus:outline-none">
          {available.length ? available.map((item) => <DropdownMenu.Item
            key={`${item.label}-${item.action ?? 'disabled'}`}
            disabled={item.disabled}
            onSelect={() => { if (item.action && !item.disabled) onAction(item.action); }}
            className="grid min-h-11 cursor-pointer content-center rounded-lg px-3 py-2 text-sm text-ink-900 outline-none data-[highlighted]:bg-mist-100 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-55"
          >{item.label}{item.hint && <span className="text-xs text-slate-500">{item.hint}</span>}</DropdownMenu.Item>) : <DropdownMenu.Item disabled className="grid min-h-11 content-center px-3 text-sm text-slate-500">{t('adminPickupNoActions')}</DropdownMenu.Item>}
          <DropdownMenu.Arrow className="fill-white" />
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
    {showDetailsLink && <Link to={`/admin/pickups/${encodeURIComponent(pickup.id)}`} aria-label={t('adminPickupOpenDetails').replace('{number}', pickup.number)} className="grid h-11 w-11 place-items-center rounded-xl text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon icon={faChevronRight} aria-hidden="true" /></Link>}
  </div>;
}
