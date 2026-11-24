import { useEffect, useMemo, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { Link, useBlocker, useLocation } from 'react-router-dom';
import { WASTE_TYPES, canRequestPickup, countPickupsInWeek, requestPickupInputSchema, type Pickup, type WasteType } from '@medwaste/shared';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Field } from '../../../components/ui/Field';
import { Input } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { Banner, Card, CardHeading, DashboardSkeleton, ErrorState, PageHeader, PickupCalendar, StatusBadge, StreamChip } from '../../../components/dashboard';
import { usePatchProfile, usePickups, usePlans, useProfile, useRequestPickup, useSubscription } from '../../../hooks/useCustomerData';
import { ApiError } from '../../../lib/api';
import { formatCustomerDate, formatKg } from '../../../lib/customer/format';
import { nextAvailablePickupDates } from '../../../lib/customer/pickups';
import { getPackagePickupWeekdays } from '../../../lib/packagesCalendar';
import { t, type TranslationKey } from '../../../lib/i18n';
import { useToast } from '../../../components/ui/Toast';

const streamLabelKeys: Record<WasteType, TranslationKey> = {
  infectious: 'wasteInfectious', sharps: 'wasteSharps', pathological: 'wastePathological',
  pharmaceutical: 'wastePharmaceutical', chemical: 'wasteChemical', general: 'wasteGeneral',
};

const formItemSchema = z.object({
  wasteType: z.enum(WASTE_TYPES),
  checked: z.boolean(),
  estimatedKg: z.number().optional(),
});

const requestFormSchema = requestPickupInputSchema.extend({
  scheduledDate: z.string().min(1, t('pickupChooseDate')),
  items: z.array(formItemSchema).length(WASTE_TYPES.length),
  address: z.string().trim().min(1, t('pickupAddressRequired')).max(300),
  city: z.string().trim().min(1, t('pickupCityRequired')).max(120),
  note: z.string().max(500),
}).superRefine((value, context) => {
  const selected = value.items.filter(({ checked }) => checked);
  if (selected.length === 0) context.addIssue({ code: z.ZodIssueCode.custom, path: ['items'], message: t('pickupChooseAtLeastOneStream') });
  value.items.forEach((item, index) => {
    if (!item.checked) return;
    if (item.estimatedKg === undefined || !Number.isFinite(item.estimatedKg) || item.estimatedKg < 0.5 || item.estimatedKg > 1000 || item.estimatedKg * 2 % 1 !== 0) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['items', index, 'estimatedKg'], message: t('pickupWeightValidation') });
    }
  });
});

type RequestFormValues = z.infer<typeof requestFormSchema>;

function emptyStreamRows() {
  return WASTE_TYPES.map((wasteType) => ({ wasteType, checked: false, estimatedKg: 0.5 }));
}

function forcedState(search: string): 'loading' | 'empty' | 'error' | null {
  if (!import.meta.env.DEV) return null;
  const state = new URLSearchParams(search).get('state');
  return state === 'loading' || state === 'empty' || state === 'error' ? state : null;
}

function apiField(details: unknown): string | undefined {
  if (!details || typeof details !== 'object') return undefined;
  if ('field' in details && typeof details.field === 'string') return details.field;
  if ('fieldErrors' in details && details.fieldErrors && typeof details.fieldErrors === 'object') return Object.keys(details.fieldErrors)[0];
  return undefined;
}

export function RequestPickupPage() {
  const location = useLocation();
  const toast = useToast();
  const profileQuery = useProfile();
  const subscriptionQuery = useSubscription();
  const plansQuery = usePlans();
  const pickupsQuery = usePickups();
  const requestMutation = useRequestPickup();
  const patchProfileMutation = usePatchProfile();
  const summaryRef = useRef<HTMLDivElement>(null);
  const limitAlertRef = useRef<HTMLDivElement>(null);
  const [focusSummary, setFocusSummary] = useState(false);
  const [limitErrorDates, setLimitErrorDates] = useState<string[]>([]);
  const [serverError, setServerError] = useState('');
  const [serverGate, setServerGate] = useState(false);
  const [successPickup, setSuccessPickup] = useState<Pickup | null>(null);
  const [today] = useState(() => {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  });
  const forced = forcedState(location.search);
  const profile = profileQuery.data;
  const subscription = subscriptionQuery.data;
  const pickups = pickupsQuery.data ?? [];
  const plan = plansQuery.data?.find(({ code }) => code === subscription?.packageId);
  const planWeekdays = plan ? getPackagePickupWeekdays(plan) : [];
  const active = canRequestPickup(subscription) && Boolean(plan);

  const form = useForm<RequestFormValues>({
    resolver: zodResolver(requestFormSchema),
    mode: 'onSubmit',
    defaultValues: {
      scheduledDate: '', items: emptyStreamRows(), address: '', city: '', note: '',
    },
  });
  const blocker = useBlocker(({ currentLocation, nextLocation }) => form.formState.isDirty && !successPickup && currentLocation.pathname !== nextLocation.pathname);
  const watchedItems = useWatch({ control: form.control, name: 'items' }) ?? emptyStreamRows();
  const selectedDate = form.watch('scheduledDate');
  const selectedStreams = watchedItems.filter(({ checked }) => checked);
  const estimatedTotal = selectedStreams.reduce((sum, item) => sum + (item.estimatedKg ?? 0), 0);
  const selectedWeekCount = selectedDate && profile ? countPickupsInWeek(pickups, profile.id, selectedDate) : null;
  const errorMessages = useMemo(() => {
    const errors = form.formState.errors;
    const messages = [errors.scheduledDate?.message, errors.address?.message, errors.city?.message, errors.note?.message, errors.items?.message];
    if (Array.isArray(errors.items)) errors.items.forEach((item) => { if (item?.estimatedKg?.message) messages.push(item.estimatedKg.message); });
    return messages.filter((message): message is string => typeof message === 'string');
  }, [form.formState.errors]);
  const hasFormErrors = errorMessages.length > 0 || Boolean(serverError);
  const disabled = !active || serverGate || requestMutation.isPending || patchProfileMutation.isPending;

  useEffect(() => {
    if (!profile || form.formState.isDirty) return;
    form.reset({
      scheduledDate: '', items: emptyStreamRows(), address: profile.address ?? '', city: profile.city ?? '', note: '',
    });
  }, [form, form.formState.isDirty, profile]);

  useEffect(() => {
    if (!focusSummary || !hasFormErrors) return;
    setFocusSummary(false);
    window.requestAnimationFrame(() => summaryRef.current?.focus());
  }, [focusSummary, hasFormErrors]);

  useEffect(() => {
    if (!limitErrorDates.length) return;
    window.requestAnimationFrame(() => limitAlertRef.current?.focus());
  }, [limitErrorDates]);

  useEffect(() => {
    if (!form.formState.isDirty || successPickup) return;
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warnBeforeLeaving);
    return () => window.removeEventListener('beforeunload', warnBeforeLeaving);
  }, [form.formState.isDirty, successPickup]);

  const retry = () => { void profileQuery.refetch(); void subscriptionQuery.refetch(); void plansQuery.refetch(); void pickupsQuery.refetch(); };
  if (forced === 'loading') return <DashboardSkeleton variant="overview" label={t('pickupRequestLoading')} />;
  if (forced === 'error' || profileQuery.isError || subscriptionQuery.isError || plansQuery.isError || pickupsQuery.isError) return <div className="grid gap-6"><PageHeader title={t('pickupRequestTitle')} showTitle={false} /><ErrorState title={t('pickupRequestErrorTitle')} description={t('pickupRequestErrorDescription')} onRetry={retry} /></div>;
  if (forced === 'empty' || (active && planWeekdays.length === 0)) return <section className="grid min-w-0 gap-6"><PageHeader title={t('pickupRequestTitle')} showTitle={false} /><EmptyState headingLevel={2} title={t('pickupNoPlanDaysTitle')} description={t('pickupNoPlanDaysDescription')} action={<Button to="/contact" variant="outline">{t('navContact')}</Button>} /></section>;
  if (profileQuery.isLoading || subscriptionQuery.isLoading || plansQuery.isLoading || pickupsQuery.isLoading) return <DashboardSkeleton variant="overview" label={t('pickupRequestLoading')} />;

  const handleInvalid = () => { setFocusSummary(true); };
  const submit = async (values: RequestFormValues) => {
    setServerError('');
    setServerGate(false);
    setLimitErrorDates([]);
    const profileValues = { address: values.address.trim(), city: values.city.trim() };
    try {
      if (!profile || profile.address?.trim() !== profileValues.address || profile.city?.trim() !== profileValues.city) {
        await patchProfileMutation.mutateAsync(profileValues);
      }
      const payload = requestPickupInputSchema.parse({
        scheduledDate: values.scheduledDate,
        items: values.items.filter(({ checked }) => checked).map(({ wasteType, estimatedKg }) => ({ wasteType, estimatedKg })),
        ...(values.note.trim() ? { note: values.note.trim() } : {}),
      });
      const pickup = await requestMutation.mutateAsync(payload);
      setSuccessPickup(pickup);
      toast.success(t('pickupRequestSuccessToast'));
    } catch (error) {
      if (error instanceof ApiError && error.code === 'PICKUP_LIMIT_REACHED') {
        if (plan && profile) setLimitErrorDates(nextAvailablePickupDates(plan, pickups, profile.id, values.scheduledDate));
        else setServerError(t('pickupLimitReached'));
        return;
      }
      if (error instanceof ApiError && error.code === 'SUBSCRIPTION_REQUIRED') {
        setServerGate(true);
        void subscriptionQuery.refetch();
        return;
      }
      if (error instanceof ApiError && error.code === 'VALIDATION_ERROR') {
        const field = apiField(error.details);
        if (field === 'scheduledDate') form.setError('scheduledDate', { type: 'server', message: t('pickupDateNotOnPlan') });
        else if (field === 'items') form.setError('items', { type: 'server', message: t('pickupChooseAtLeastOneStream') });
        else if (field === 'address') form.setError('address', { type: 'server', message: t('pickupAddressRequired') });
        else if (field === 'city') form.setError('city', { type: 'server', message: t('pickupCityRequired') });
        else setServerError(t('pickupValidationError'));
        setFocusSummary(true);
        return;
      }
      setServerError(t('pickupRequestFailed'));
      setFocusSummary(true);
    }
  };

  const resetForAnother = () => {
    form.reset({ scheduledDate: '', items: emptyStreamRows(), address: profile?.address ?? '', city: profile?.city ?? '', note: '' });
    setSuccessPickup(null);
    setServerError('');
    setLimitErrorDates([]);
  };

  if (successPickup) return <section className="grid min-w-0 gap-6">
    <div className="grid gap-4"><div className="flex justify-center"><StatusBadge kind="pickup" status={successPickup.status} /></div><EmptyState headingLevel={2} title={t('pickupRequestSuccessTitle')} description={t('pickupRequestSuccessDescription')} action={<div className="flex flex-wrap justify-center gap-3"><Button to={`/app/pickups/${successPickup.id}`} variant="primary">{t('pickupViewPickup')}</Button><Button type="button" variant="outline" onClick={resetForAnother}>{t('pickupRequestAnother')}</Button></div>} /></div>
  </section>;

  const currentWeekUsed = selectedWeekCount ?? 0;
  const currentWeekLimit = plan?.pickupsPerWeek ?? 0;

  return <section className="grid min-w-0 gap-6">
    <PageHeader title={t('pickupRequestTitle')} showTitle={false} subtitle={t('pickupRequestSubtitle')} />
    {(!active || serverGate) && <Banner level={2} variant="warning" title={t('customerActiveSubscriptionRequired')} description={serverGate ? t('pickupSubscriptionRequiredAgain') : t('pickupRequestGateDescription')}><Link to="/app/subscription" className="inline-flex min-h-11 items-center rounded-xl border border-mist-100 px-4 text-sm font-semibold text-teal-700 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('customerViewSubscription')}</Link></Banner>}
    {limitErrorDates.length > 0 && <div ref={limitAlertRef} tabIndex={-1} role="alert" className="grid gap-3 rounded-2xl border border-status-missed/25 bg-white p-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><h2 className="font-display text-lg font-semibold text-ink-900">{t('pickupLimitReached')}</h2><p className="text-sm leading-6 text-slate-500">{t('pickupLimitNextDates')}</p><ul className="flex flex-wrap gap-2">{limitErrorDates.map((date) => <li key={date} className="rounded-full bg-mist-100 px-3 py-2 font-mono text-xs text-ink-900">{formatCustomerDate(date)}</li>)}</ul></div>}
    {serverError && <div ref={summaryRef} tabIndex={-1} role="alert" className="rounded-2xl border border-status-missed/25 bg-white p-5 text-sm text-ink-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{serverError}</div>}
    {hasFormErrors && !serverError && <div ref={summaryRef} tabIndex={-1} role="alert" aria-labelledby="pickup-error-title" className="grid gap-2 rounded-2xl border border-status-missed/25 bg-white p-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><h2 id="pickup-error-title" className="font-display text-lg font-semibold text-ink-900">{t('pickupErrorSummaryTitle')}</h2><ul className="list-disc pl-5 text-sm text-ink-900">{errorMessages.map((message, index) => <li key={`${index}-${message}`}>{message}</li>)}</ul></div>}

    <form noValidate onSubmit={form.handleSubmit(submit, handleInvalid)} className="min-w-0">
      <fieldset disabled={disabled} className="grid min-w-0 gap-5 border-0 p-0">
        <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="grid min-w-0 gap-5">
            <Card className="grid gap-4"><CardHeading level={2} eyebrow={t('pickupStepOne')} title={t('pickupCollectionDay')} /><PickupCalendar value={selectedDate} onChange={(date) => { form.setValue('scheduledDate', date, { shouldDirty: true, shouldValidate: true }); setServerError(''); setLimitErrorDates([]); }} pickupWeekdays={planWeekdays} pickups={pickups} customerId={profile?.id} weeklyLimit={plan?.pickupsPerWeek} today={today} disabled={disabled} error={form.formState.errors.scheduledDate?.message} />{form.formState.errors.scheduledDate?.message && <p id="pickup-date-error" className="text-sm font-medium text-waste-infectious">{form.formState.errors.scheduledDate.message}</p>}</Card>

            <Card className="grid gap-4"><CardHeading level={2} eyebrow={t('pickupStepTwo')} title={t('pickupWasteStreams')} /><fieldset aria-invalid={Boolean(form.formState.errors.items)} aria-describedby={form.formState.errors.items?.message ? 'pickup-items-error' : undefined} className="grid gap-1 border-0 p-0"><legend className="sr-only">{t('pickupWasteStreams')}</legend>{WASTE_TYPES.map((wasteType, index) => {
              const isChecked = Boolean(watchedItems[index]?.checked);
              const checkboxName = `items.${index}.checked` as const;
              const weightName = `items.${index}.estimatedKg` as const;
              const weightError = form.formState.errors.items?.[index]?.estimatedKg?.message;
              return <div key={wasteType} className="grid gap-3 border-b border-mist-100 py-3 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_10rem] sm:items-center">
                <label htmlFor={`pickup-stream-${wasteType}`} className="flex min-h-11 items-center gap-3 rounded-lg focus-within:outline-none focus-within:ring-2 focus-within:ring-signal-500"><input id={`pickup-stream-${wasteType}`} type="checkbox" className="h-5 w-5 rounded border-mist-100 text-teal-700 focus:ring-signal-500" {...form.register(checkboxName, { onChange: () => { setServerError(''); } })} /><StreamChip stream={wasteType} /></label>
                <Input label={`${t('pickupEstimatedWeight')} · ${t(streamLabelKeys[wasteType])}`} type="number" min={0.5} max={1000} step={0.5} inputMode="decimal" disabled={!isChecked || disabled} error={weightError} {...form.register(weightName, { setValueAs: (value) => value === '' ? undefined : Number(value), onChange: () => setServerError('') })} />
              </div>;
            })}</fieldset>{form.formState.errors.items?.message && <p id="pickup-items-error" className="text-sm font-medium text-waste-infectious">{form.formState.errors.items.message}</p>}</Card>

            <Card className="grid gap-4"><CardHeading level={2} eyebrow={t('pickupStepThree')} title={t('pickupHandoverPoint')} /><div className="grid gap-4 sm:grid-cols-2"><Input label={t('pickupAddress')} required autoComplete="street-address" error={form.formState.errors.address?.message} {...form.register('address', { onChange: () => setServerError('') })} /><Input label={t('pickupCity')} required autoComplete="address-level2" error={form.formState.errors.city?.message} {...form.register('city', { onChange: () => setServerError('') })} /><Field label={t('pickupNotes')} hint={t('pickupNotesCounter').replace('{count}', String(form.watch('note')?.length ?? 0))} error={form.formState.errors.note?.message}>{(id, describedBy) => <textarea id={id} maxLength={500} rows={3} aria-describedby={describedBy} aria-invalid={Boolean(form.formState.errors.note) || undefined} className="min-h-24 w-full resize-y rounded-xl border border-mist-100 bg-white px-3.5 py-3 text-sm text-ink-900 focus-visible:border-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" placeholder={t('pickupNotesPlaceholder')} {...form.register('note', { onChange: () => setServerError('') })} />}</Field></div></Card>
          </div>

          <aside aria-label={t('pickupRequestSummary')} className="order-last grid min-w-0 content-start gap-4 rounded-2xl border border-teal-700 bg-ink-900 p-5 text-white lg:sticky lg:top-24">
            <div><p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-mist-100">{t('pickupRequestSummary')}</p><h2 className="mt-2 font-display text-2xl font-semibold tabular-nums text-white">{formatKg(estimatedTotal)}</h2><p className="mt-1 text-sm text-mist-100">{t('pickupTotalEstimatedWeight')}</p></div>
            <dl className="grid gap-3 border-t border-teal-700 pt-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><dt className="text-mist-100">{t('pickupDateTile')}</dt><dd className="font-semibold">{selectedDate ? formatCustomerDate(selectedDate) : t('pickupSelectDate')}</dd></div><div className="grid gap-2"><dt className="text-mist-100">{t('pickupWasteStreams')}</dt><dd className="flex flex-wrap gap-1.5">{selectedStreams.length ? selectedStreams.map(({ wasteType }) => <StreamChip key={wasteType} stream={wasteType} />) : <span>{t('pickupNoStreamsSelected')}</span>}</dd></div></dl>
            <p className="rounded-xl bg-teal-700/70 p-3 font-mono text-[10px] font-medium uppercase tracking-wider text-white">{selectedWeekCount === null ? t('pickupSelectDateForWeek') : t('pickupWeeklyUsage').replace('{used}', String(currentWeekUsed)).replace('{limit}', String(currentWeekLimit))}</p>
            <Button type="submit" variant="primary" className="w-full" disabled={disabled}>{requestMutation.isPending || patchProfileMutation.isPending ? t('pickupSubmitting') : t('pickupSubmitRequest')}</Button>
            <Button to="/app/pickups" variant="outline" className="w-full border-teal-500/60 bg-transparent text-white hover:bg-teal-700">{t('pickupCancelAction')}</Button>
          </aside>
        </div>
      </fieldset>
    </form>
    <Modal open={blocker.state === 'blocked'} onOpenChange={(open) => { if (!open) blocker.reset?.(); }} title={t('pickupUnsavedTitle')} description={t('pickupUnsavedDescription')} footer={<div className="flex flex-wrap justify-end gap-3"><Button variant="outline" onClick={() => blocker.reset?.()}>{t('pickupKeepEditing')}</Button><Button variant="primary" onClick={() => blocker.proceed?.()}>{t('pickupLeaveRequest')}</Button></div>}>{null}</Modal>
  </section>;
}
