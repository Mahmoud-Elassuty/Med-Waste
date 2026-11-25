import { useMemo, useState, type FormEvent } from 'react';
import type { PackageDTO, Pickup } from '@medwaste/shared';
import { Modal } from '../../../components/ui/Modal';
import { Button } from '../../../components/ui/Button';
import { MonthCalendar } from '../../../components/dashboard/MonthCalendar';
import { useToast } from '../../../components/ui/Toast';
import { useCancelAdminPickup, useMissAdminPickup, useRescheduleAdminPickup, useScheduleAdminPickup } from '../../../hooks/useAdminPickups';
import { ApiError } from '../../../lib/api';
import { isOnOrAfterCairoToday, todayInCairo, weekdayIndex } from '../../../lib/admin/pickups';
import { t } from '../../../lib/i18n';

export type PickupDialogAction = 'schedule' | 'miss' | 'reschedule' | 'cancel';

const weekLabels = t('adminPickupCalendarWeekdays').split(', ');
const weekdays = [6, 0, 1, 2, 3, 4, 5];

function formatError(error: unknown): string {
  if (!(error instanceof ApiError)) return t('adminPickupActionFailed');
  if (error.code === 'INVALID_TRANSITION') return t('adminPickupActionErrorTransition');
  if (error.code === 'VALIDATION_ERROR') return t('adminPickupActionErrorValidation');
  if (error.code === 'NOT_FOUND') return t('adminPickupActionErrorNotFound');
  return t('adminPickupActionFailed');
}

export function PickupActionDialog({ pickup, action, facilityName, packageInfo, onOpenChange, onSuccess }: {
  pickup: Pickup;
  action: PickupDialogAction;
  facilityName: string;
  packageInfo?: PackageDTO;
  onOpenChange: (open: boolean) => void;
  onSuccess: (action: PickupDialogAction) => void;
}) {
  const today = todayInCairo();
  const initialDate = action === 'schedule' && isOnOrAfterCairoToday(pickup.scheduledDate) ? pickup.scheduledDate : '';
  const [date, setDate] = useState(initialDate);
  const [reason, setReason] = useState(action === 'miss' ? 'customer_unavailable' : action === 'reschedule' ? 'customer_request' : 'customer_request');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const toast = useToast();
  const schedule = useScheduleAdminPickup();
  const miss = useMissAdminPickup();
  const reschedule = useRescheduleAdminPickup();
  const cancel = useCancelAdminPickup();
  const pending = schedule.isPending || miss.isPending || reschedule.isPending || cancel.isPending;
  const dialogText = {
    schedule: { title: t('adminPickupConfirmDialog'), description: t('adminPickupConfirmDescription'), success: t('adminPickupDateConfirmed') },
    miss: { title: t('adminPickupMissDialog'), description: t('adminPickupMissDescription'), success: t('adminPickupMarkedMissed') },
    reschedule: { title: t('adminPickupRescheduleDialog'), description: t('adminPickupRescheduleDescription'), success: t('adminPickupRescheduledToast') },
    cancel: { title: t('adminPickupCancelDialog'), description: t('adminPickupCancelDescription'), success: t('adminPickupCancelledToast') },
  }[action];
  const weekdaysLabel = packageInfo?.pickupWeekdays?.length
    ? weekdays.filter((day) => packageInfo.pickupWeekdays!.includes(day)).map((day) => weekLabels[weekdays.indexOf(day)]).join(', ')
    : '';
  const dateMonth = useMemo(() => {
    const value = date || today;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), 1));
  }, [date, today]);
  const offPlan = Boolean(date && packageInfo?.pickupWeekdays?.length && !packageInfo.pickupWeekdays.includes(weekdayIndex(date)));
  const requiresOtherNote = action === 'miss' && reason === 'other';
  const canSubmit = action === 'schedule'
    ? Boolean(date && isOnOrAfterCairoToday(date))
    : action === 'miss'
      ? reason !== 'other' || Boolean(note.trim())
      : action === 'reschedule'
        ? Boolean(date && date !== pickup.scheduledDate && isOnOrAfterCairoToday(date) && reason)
        : Boolean(reason);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (action === 'schedule' && !date) { setError(t('adminPickupDateRequired')); return; }
    if ((action === 'miss' || action === 'reschedule' || action === 'cancel') && !reason) { setError(t('adminPickupReasonRequired')); return; }
    if (requiresOtherNote && !note.trim()) { setError(t('adminPickupNoteOtherRequired')); return; }
    try {
      if (action === 'schedule') await schedule.mutateAsync({ id: pickup.id, input: { scheduledDate: date, ...(note.trim() ? { note: note.trim() } : {}) } });
      if (action === 'miss') await miss.mutateAsync({ id: pickup.id, input: { reason: reason as 'customer_unavailable' | 'access_problem' | 'other', ...(note.trim() ? { note: note.trim() } : {}) } });
      if (action === 'reschedule') await reschedule.mutateAsync({ id: pickup.id, input: { scheduledDate: date, reason, ...(note.trim() ? { note: note.trim() } : {}) } });
      if (action === 'cancel') await cancel.mutateAsync({ id: pickup.id, input: { reason, ...(note.trim() ? { note: note.trim() } : {}) } });
      toast.success(dialogText.success);
      onSuccess(action);
      onOpenChange(false);
    } catch (cause) {
      setError(formatError(cause));
    }
  };

  const reasonOptions = action === 'miss'
    ? [
      ['customer_unavailable', t('adminPickupMissReasonUnavailable')],
      ['access_problem', t('adminPickupMissReasonAccess')],
      ['other', t('adminPickupReasonOther')],
    ]
    : action === 'reschedule'
      ? [['customer_request', t('adminPickupRescheduleCustomerRequest')], ['facility_unavailable', t('adminPickupRescheduleFacility')], ['other', t('adminPickupReasonOther')]]
      : [['customer_request', t('adminPickupCancelCustomer')], ['facility_closed', t('adminPickupCancelFacility')], ['other', t('adminPickupCancelOther')]];

  return <Modal open onOpenChange={onOpenChange} title={`${dialogText.title} · ${pickup.number} · ${facilityName}`} description={dialogText.description} footer={<div className="flex flex-wrap justify-end gap-3"><Button type="button" variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>{t('modalClose')}</Button><Button type="submit" form={`admin-pickup-${action}-form`} disabled={!canSubmit || pending} loading={pending}>{action === 'schedule' ? t('adminPickupConfirmAction') : action === 'miss' ? t('adminPickupMarkMissed') : action === 'reschedule' ? t('adminPickupReschedule') : t('adminPickupCancel')}</Button></div>}>
    <form id={`admin-pickup-${action}-form`} onSubmit={(event) => void submit(event)} className="grid min-w-0 gap-4">
      {(action === 'schedule' || action === 'reschedule') && <>
        {weekdaysLabel && <p className="w-fit rounded-full bg-mist-100 px-3 py-2 text-xs font-semibold text-teal-700">{t('pickupPlanDays')}: {weekdaysLabel}</p>}
        <MonthCalendar
          month={dateMonth}
          selected={date}
          isSelectable={(day) => isOnOrAfterCairoToday(day) && (action !== 'reschedule' || day !== pickup.scheduledDate)}
          disabledReason={(day) => !isOnOrAfterCairoToday(day) ? t('adminPickupDateTooEarly') : t('adminPickupDateNotSelectable')}
          highlightedWeekdays={packageInfo?.pickupWeekdays ?? []}
          onSelect={(value) => { setDate(value); setError(''); }}
          labels={{ calendar: t('adminPickupCalendarLabel'), previousMonth: t('pickupPreviousMonth'), nextMonth: t('pickupNextMonth'), weekdays: weekLabels, available: t('adminPickupDateSelectable'), marked: t('pickupExistingOnDate') }}
          today={today}
          initialFocusedDate={date || today}
        />
        {offPlan && <p className="rounded-xl border border-status-ontheway/30 bg-status-ontheway/10 p-3 text-sm text-ink-900" role="status">{t('adminPickupOffPlanWarning')}</p>}
      </>}
      {(action === 'miss' || action === 'reschedule' || action === 'cancel') && <div className="grid gap-2">
        <label htmlFor={`admin-pickup-${action}-reason`} className="text-sm font-semibold text-ink-900">{action === 'miss' ? t('adminPickupMissReason') : action === 'reschedule' ? t('adminPickupRescheduleReason') : t('adminPickupCancelReason')}</label>
        <select id={`admin-pickup-${action}-reason`} value={reason} onChange={(event) => { setReason(event.target.value); setError(''); }} className="min-h-11 w-full rounded-xl border border-mist-100 bg-white px-3 text-sm text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
          {reasonOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>}
      {action === 'cancel' && <p className="rounded-xl bg-mist-100 p-3 text-sm leading-6 text-ink-900">{t('adminPickupCancelConsequence')}</p>}
      <div className="grid gap-2">
        <label htmlFor={`admin-pickup-${action}-note`} className="text-sm font-semibold text-ink-900">{t('adminPickupCustomerVisibleNote')}</label>
        <textarea id={`admin-pickup-${action}-note`} value={note} onChange={(event) => { setNote(event.target.value); setError(''); }} maxLength={300} aria-invalid={requiresOtherNote && !note.trim() ? true : undefined} aria-describedby={requiresOtherNote && !note.trim() ? `admin-pickup-${action}-note-error` : undefined} rows={3} placeholder={t('adminPickupNotePlaceholder')} className="w-full rounded-xl border border-mist-100 px-3 py-2 text-sm text-ink-900 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" />
        {requiresOtherNote && !note.trim() && <p id={`admin-pickup-${action}-note-error`} className="text-sm text-status-missed">{t('adminPickupNoteOtherRequired')}</p>}
        <p className="text-right font-mono text-[10px] text-slate-500">{note.length} / 300</p>
      </div>
      {error && <p role="alert" className="rounded-xl border border-status-missed/30 bg-status-missed/10 p-3 text-sm text-ink-900">{error}</p>}
    </form>
  </Modal>;
}
