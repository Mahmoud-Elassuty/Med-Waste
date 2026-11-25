import { useMemo, useState, type FormEvent } from 'react';
import type { Customer, PackageDTO, Subscription } from '@medwaste/shared';
import { adminSubscriptionActivateInputSchema, adminSubscriptionExtendInputSchema } from '@medwaste/shared';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { Card, PickupDayDots } from '../../../components/dashboard';
import { useToast } from '../../../components/ui/Toast';
import {
  useActivateAdminSubscription, useCancelAdminSubscription, useChangeAdminSubscriptionPackage, useExtendAdminSubscription,
} from '../../../hooks/useAdminPickups';
import { addCustomerPeriodMonths } from '../../../lib/admin/customers';
import { todayInCairo } from '../../../lib/date';
import { addCalendarDays } from '../../../lib/calendar';
import { formatCustomerDate, formatKg } from '../../../lib/customer/format';
import { formatMoney } from '../../../lib/format';
import { t } from '../../../lib/i18n';

export type CustomerSubscriptionDialogAction = 'activate' | 'reactivate' | 'assign' | 'extend' | 'change' | 'cancel';

function apiErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    if (error.code === 'INVALID_TRANSITION') return t('adminCustomerInvalidTransition');
    if (error.code === 'VALIDATION_ERROR') return t('adminCustomerValidationError');
  }
  return t('adminCustomerSubscriptionError');
}

function OperationError({ message }: { message: string }) {
  return <p role="alert" className="rounded-xl border border-status-missed/30 bg-status-missed/10 p-3 text-sm text-ink-900">{message}</p>;
}

function PlanSummary({ plan }: { plan: PackageDTO | undefined }) {
  if (!plan) return <OperationError message={t('adminCustomerValidationError')} />;
  return <Card className="grid gap-4 bg-white-50 p-4">
    <h3 className="font-display text-lg font-semibold text-ink-900">{plan.name}</h3>
    <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
      <div><dt className="text-xs text-slate-500">{t('adminCustomerPriceMonthly')}</dt><dd className="mt-1 font-mono text-ink-900">{formatMoney(plan.priceMonthly)}</dd></div>
      <div><dt className="text-xs text-slate-500">{t('adminCustomerIncludedKg')}</dt><dd className="mt-1 font-mono text-ink-900">{formatKg(plan.includedKgPerMonth)}</dd></div>
      <div><dt className="text-xs text-slate-500">{t('adminCustomerPickupsPerWeek')}</dt><dd className="mt-1 font-mono text-ink-900">{plan.pickupsPerWeek}</dd></div>
    </dl>
    <div className="grid gap-2"><p className="text-xs font-medium text-slate-500">{t('adminCustomerPickupDays')}</p><PickupDayDots plan={plan} /></div>
  </Card>;
}

export function CustomerSubscriptionDialogs({
  action, customer, subscription, plans, onClose, onSuccess,
}: {
  action: CustomerSubscriptionDialogAction;
  customer: Customer;
  subscription: Subscription | null;
  plans: readonly PackageDTO[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const toast = useToast();
  const activateMutation = useActivateAdminSubscription();
  const extendMutation = useExtendAdminSubscription();
  const changeMutation = useChangeAdminSubscriptionPackage();
  const cancelMutation = useCancelAdminSubscription();
  const [error, setError] = useState('');
  const [packageId, setPackageId] = useState(subscription?.packageId ?? plans[0]?.code ?? '');
  const [startDate, setStartDate] = useState(() => todayInCairo());
  const [length, setLength] = useState<'1' | '3' | 'custom'>('1');
  const [endDate, setEndDate] = useState(() => addCustomerPeriodMonths(todayInCairo(), 1));
  const [extendLength, setExtendLength] = useState<'1' | '3' | 'custom'>('1');
  const [extendEndDate, setExtendEndDate] = useState(() => {
    const periodEnd = subscription?.currentPeriodEnd ? todayInCairo(new Date(subscription.currentPeriodEnd)) : todayInCairo();
    return addCustomerPeriodMonths(periodEnd, 1);
  });
  const [reason, setReason] = useState('');
  const [pendingLocal, setPendingLocal] = useState(false);
  const plan = plans.find(({ code }) => code === packageId);
  const currentPeriodEnd = subscription?.currentPeriodEnd ? todayInCairo(new Date(subscription.currentPeriodEnd)) : todayInCairo();
  const computedEndDate = useMemo(() => !startDate ? '' : length === 'custom' ? endDate : addCustomerPeriodMonths(startDate, Number(length)), [endDate, length, startDate]);
  const computedExtendEndDate = useMemo(() => extendLength === 'custom' ? extendEndDate : addCustomerPeriodMonths(currentPeriodEnd, Number(extendLength)), [currentPeriodEnd, extendEndDate, extendLength]);
  const busy = pendingLocal || activateMutation.isPending || extendMutation.isPending || changeMutation.isPending || cancelMutation.isPending;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (action === 'activate' || action === 'reactivate' || action === 'assign') {
      const input = { packageId, startDate, endDate: computedEndDate };
      const parsed = adminSubscriptionActivateInputSchema.safeParse(input);
      if (!parsed.success) { setError(t('adminCustomerActivationInvalidDates')); return; }
      setPendingLocal(true);
      try {
        await activateMutation.mutateAsync({ customerId: customer.id, input: parsed.data });
        toast.success(t(action === 'assign' ? 'adminCustomerAssignedToast' : 'adminCustomerActivatedToast').replace('{facility}', customer.facilityName));
        onSuccess();
      } catch (cause) { setError(apiErrorMessage(cause)); }
      finally { setPendingLocal(false); }
      return;
    }
    if (action === 'extend') {
      const input = extendLength === 'custom' ? { endDate: computedExtendEndDate } : { months: Number(extendLength) as 1 | 3 };
      const parsed = adminSubscriptionExtendInputSchema.safeParse(input);
      if (!parsed.success || computedExtendEndDate <= currentPeriodEnd) { setError(t('adminCustomerActivationInvalidDates')); return; }
      setPendingLocal(true);
      try {
        await extendMutation.mutateAsync({ customerId: customer.id, input: parsed.data });
        toast.success(t('adminCustomerExtendedToast').replace('{facility}', customer.facilityName));
        onSuccess();
      } catch (cause) { setError(apiErrorMessage(cause)); }
      finally { setPendingLocal(false); }
      return;
    }
    if (action === 'change') {
      if (!packageId) { setError(t('adminCustomerValidationError')); return; }
      setPendingLocal(true);
      try {
        await changeMutation.mutateAsync({ customerId: customer.id, input: { packageId } });
        toast.success(t('adminCustomerPackageChangedToast').replace('{facility}', customer.facilityName));
        onSuccess();
      } catch (cause) { setError(apiErrorMessage(cause)); }
      finally { setPendingLocal(false); }
      return;
    }
    setPendingLocal(true);
    try {
      await cancelMutation.mutateAsync({ customerId: customer.id, input: { ...(reason.trim() ? { reason: reason.trim() } : {}) } });
      toast.success(t('adminCustomerCancelledToast').replace('{facility}', customer.facilityName));
      onSuccess();
    } catch (cause) { setError(apiErrorMessage(cause)); }
    finally { setPendingLocal(false); }
  };

  const activation = action === 'activate' || action === 'reactivate' || action === 'assign';
  const title = action === 'activate' ? t('adminCustomerActivationTitle')
    : action === 'reactivate' ? t('adminCustomerReactivationTitle')
      : action === 'assign' ? t('adminCustomerAssignmentTitle')
          : action === 'extend' ? t('adminCustomerExtendTitle')
            : action === 'change' ? t('adminCustomerChangePackageTitle') : t('adminCustomerCancelTitle');
  const primary = action === 'activate' ? t('adminCustomerActivatePlan')
    : action === 'reactivate' ? t('adminCustomerReactivate')
      : action === 'assign' ? t('adminCustomerAssignPlan')
          : action === 'extend' ? t('adminCustomerExtendPeriod')
            : action === 'change' ? t('adminCustomerChangePackage') : t('adminCustomerCancelSubscription');

  return <Modal open onOpenChange={(open) => { if (!open && !busy) onClose(); }} title={title} description={`${customer.facilityName} · ${customer.city ?? ''}`} className="max-w-[32.5rem]">
    <form onSubmit={(event) => void submit(event)} className="grid min-w-0 gap-5">
      {error && <OperationError message={error} />}
      {activation && <>
        <label className="grid gap-1.5 text-sm font-semibold text-ink-900">{t('adminCustomerPackage')}<select required value={packageId} onChange={(event) => setPackageId(event.target.value)} className="min-h-11 rounded-xl border border-mist-100 bg-white px-3 font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{plans.map((option) => <option key={option.code} value={option.code}>{option.name} — {formatMoney(option.priceMonthly)}/mo ({formatKg(option.includedKgPerMonth)}, {option.pickupsPerWeek}/wk)</option>)}</select></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-semibold text-ink-900">{t('adminCustomerStartDate')}<input aria-label={t('adminCustomerStartDate')} type="date" min={todayInCairo()} value={startDate} onChange={(event) => { const next = event.target.value; setStartDate(next); if (next && length !== 'custom') setEndDate(addCustomerPeriodMonths(next, Number(length))); }} className="min-h-11 rounded-xl border border-mist-100 px-3 font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" /><span className="text-xs font-normal text-slate-500">{t('adminCustomerDateFormatHint')}</span></label>
          <label className="grid gap-1.5 text-sm font-semibold text-ink-900">{t('adminCustomerPeriodLength')}<select value={length} onChange={(event) => { const next = event.target.value as typeof length; setLength(next); if (next !== 'custom' && startDate) setEndDate(addCustomerPeriodMonths(startDate, Number(next))); }} className="min-h-11 rounded-xl border border-mist-100 bg-white px-3 font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><option value="1">{t('adminCustomerOneMonth')}</option><option value="3">{t('adminCustomerThreeMonths')}</option><option value="custom">{t('adminCustomerCustomPeriod')}</option></select></label>
        </div>
        <div aria-live="polite" className="grid gap-2">
          <label className="grid gap-1.5 text-sm font-semibold text-ink-900">{t('adminCustomerEndDate')}<input type="date" min={startDate || todayInCairo()} value={length === 'custom' ? endDate : computedEndDate} onChange={(event) => { setEndDate(event.target.value); setLength('custom'); }} className="min-h-11 rounded-xl border border-mist-100 px-3 font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" /><span className="text-xs font-normal text-slate-500">{t('adminCustomerDateFormatHint')}</span></label>
          {length !== 'custom' && computedEndDate && <p role="status" className="text-xs text-slate-500">{t('adminCustomerComputedEndDate').replace('{date}', formatCustomerDate(`${computedEndDate}T00:00:00.000Z`))}</p>}
        </div>
        <div className="grid gap-3"><h3 className="font-display text-lg font-semibold text-ink-900">{t('adminCustomerFreshPeriod')}</h3><PlanSummary plan={plan} /></div>
        <p className="rounded-xl bg-mist-100/60 p-3 text-sm text-ink-900">{t('adminCustomerPickupAccessReady')}</p>
      </>}
      {action === 'extend' && <>
        <fieldset className="grid gap-2"><legend className="mb-1 text-sm font-semibold text-ink-900">{t('adminCustomerPeriodLength')}</legend>
          <label className="flex min-h-11 items-center gap-3 rounded-xl border border-mist-100 px-3 text-sm"><input type="radio" name="extend-length" value="1" checked={extendLength === '1'} onChange={() => setExtendLength('1')} className="accent-teal-700" />{t('adminCustomerExtendOneMonth')}</label>
          <label className="flex min-h-11 items-center gap-3 rounded-xl border border-mist-100 px-3 text-sm"><input type="radio" name="extend-length" value="3" checked={extendLength === '3'} onChange={() => setExtendLength('3')} className="accent-teal-700" />{t('adminCustomerExtendThreeMonths')}</label>
          <label className="flex min-h-11 items-center gap-3 rounded-xl border border-mist-100 px-3 text-sm"><input type="radio" name="extend-length" value="custom" checked={extendLength === 'custom'} onChange={() => setExtendLength('custom')} className="accent-teal-700" />{t('adminCustomerExtendCustom')}</label>
        </fieldset>
        <div aria-live="polite" className="grid gap-2"><label className="grid gap-1.5 text-sm font-semibold text-ink-900">{t('adminCustomerEndDate')}<input type="date" min={addCalendarDays(currentPeriodEnd, 1)} value={extendLength === 'custom' ? extendEndDate : computedExtendEndDate} onChange={(event) => { setExtendEndDate(event.target.value); setExtendLength('custom'); }} className="min-h-11 rounded-xl border border-mist-100 px-3 font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" /><span className="text-xs font-normal text-slate-500">{t('adminCustomerDateFormatHint')}</span></label>{extendLength !== 'custom' && <p role="status" className="text-xs text-slate-500">{t('adminCustomerComputedEndDate').replace('{date}', formatCustomerDate(`${computedExtendEndDate}T00:00:00.000Z`))}</p>}</div>
      </>}
      {action === 'change' && <>
        <label className="grid gap-1.5 text-sm font-semibold text-ink-900">{t('adminCustomerPackage')}<select value={packageId} onChange={(event) => setPackageId(event.target.value)} className="min-h-11 rounded-xl border border-mist-100 bg-white px-3 font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{plans.map((option) => <option key={option.code} value={option.code}>{option.name}</option>)}</select></label>
        <PlanSummary plan={plan} />
        <p className="rounded-xl bg-mist-100/60 p-3 text-sm leading-6 text-ink-900">{t('adminCustomerPackageConsequence')}</p>
      </>}
      {action === 'cancel' && <>
        <p className="rounded-xl border border-status-missed/30 bg-status-missed/10 p-4 text-sm leading-6 text-ink-900">{t('adminCustomerCancelConsequence')}</p>
        <label className="grid gap-1.5 text-sm font-semibold text-ink-900">{t('adminCustomerCancelReason')}<textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} rows={3} placeholder={t('adminCustomerCancelReasonPlaceholder')} className="rounded-xl border border-mist-100 px-3 py-2 font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" /></label>
      </>}
      <div className="flex flex-wrap justify-end gap-3 border-t border-mist-100 pt-4"><Button type="button" variant="outline" disabled={busy} onClick={onClose}>{t('modalClose')}</Button>{action === 'cancel'
        ? <button type="submit" disabled={busy} className="inline-flex min-h-11 items-center justify-center rounded-full bg-status-missed px-5 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 disabled:opacity-50">{busy ? t('adminCustomerSaving') : primary}</button>
        : <Button type="submit" loading={busy}>{primary}</Button>}</div>
    </form>
  </Modal>;
}
