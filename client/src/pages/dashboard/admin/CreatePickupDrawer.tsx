import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCheck, faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import { WASTE_TYPES, countPickupsInWeek, type Customer, type PackageDTO, type Pickup, type Subscription, type WasteType } from '@medwaste/shared';
import { Button } from '../../../components/ui/Button';
import { Drawer } from '../../../components/ui/Modal';
import { useToast } from '../../../components/ui/Toast';
import { MonthCalendar } from '../../../components/dashboard/MonthCalendar';
import { StatusBadge, StreamChip } from '../../../components/dashboard';
import { useAdminCustomerSubscriptions, useAdminCustomers, useAdminPickups, useCreateAdminPickup } from '../../../hooks/useAdminPickups';
import { usePlans } from '../../../hooks/useCustomerData';
import { formatCustomerDate, formatKg } from '../../../lib/customer/format';
import { calendarDate } from '../../../lib/calendar';
import { isOnOrAfterCairoToday, todayInCairo } from '../../../lib/admin/pickups';
import { t, type TranslationKey } from '../../../lib/i18n';

const wasteLabels: Record<WasteType, TranslationKey> = {
  infectious: 'wasteInfectious', sharps: 'wasteSharps', pathological: 'wastePathological',
  pharmaceutical: 'wastePharmaceutical', chemical: 'wasteChemical', general: 'wasteGeneral',
};
const weekdayLabels: Record<number, TranslationKey> = {
  0: 'customerWeekdaySunday', 1: 'customerWeekdayMonday', 2: 'customerWeekdayTuesday',
  3: 'customerWeekdayWednesday', 4: 'customerWeekdayThursday', 5: 'customerWeekdayFriday', 6: 'customerWeekdaySaturday',
};
const weekdayNames = t('adminPickupCalendarWeekdays').split(', ');

function planForSubscription(plans: readonly PackageDTO[], subscription: Subscription | null | undefined): PackageDTO | undefined {
  return subscription ? plans.find(({ code }) => code === subscription.packageId) : undefined;
}

function isApiError(value: unknown): value is { code: string; details?: unknown } {
  return Boolean(value && typeof value === 'object' && 'code' in value);
}

export function CreatePickupDrawer({ onOpenChange, onCreated, initialCustomerId, lockCustomer = false }: { onOpenChange: (open: boolean) => void; onCreated: (pickup: Pickup) => void; initialCustomerId?: string; lockCustomer?: boolean }) {
  const customersQuery = useAdminCustomers();
  const pickupsQuery = useAdminPickups();
  const plansQuery = usePlans();
  const subscriptionsQuery = useAdminCustomerSubscriptions();
  const createMutation = useCreateAdminPickup();
  const toast = useToast();
  const [customerId, setCustomerId] = useState(initialCustomerId ?? '');
  const [customerSearch, setCustomerSearch] = useState('');
  const [comboboxOpen, setComboboxOpen] = useState(false);
  const [activeOption, setActiveOption] = useState(0);
  const [selectedDate, setSelectedDate] = useState(() => todayInCairo());
  const [visibleMonth, setVisibleMonth] = useState(() => calendarDate(todayInCairo()));
  const [weights, setWeights] = useState<Partial<Record<WasteType, string>>>({});
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmed, setConfirmed] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [summaryError, setSummaryError] = useState('');
  const [limitDates, setLimitDates] = useState<string[] | null>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const today = todayInCairo();
  const customers = customersQuery.data ?? [];
  const plans = plansQuery.data ?? [];
  const pickups = pickupsQuery.data ?? [];
  const subscriptionMap = useMemo(() => new Map((subscriptionsQuery.data ?? []).map((subscription) => [subscription.customerId, subscription])), [subscriptionsQuery.data]);
  const selectedCustomer = customers.find(({ id }) => id === customerId);
  const subscription = customerId ? subscriptionMap.get(customerId) : undefined;
  const plan = planForSubscription(plans, subscription);
  const activeSubscription = subscription?.status === 'active';
  const metadataLoading = customersQuery.isLoading || plansQuery.isLoading || subscriptionsQuery.isLoading;
  const metadataError = customersQuery.isError || plansQuery.isError || subscriptionsQuery.isError || pickupsQuery.isError;
  const filteredCustomers = useMemo(() => {
    const query = customerSearch.trim().toLocaleLowerCase('en');
    return customers.filter((customer) => !query || `${customer.facilityName} ${customer.contactName} ${customer.email} ${customer.city ?? ''}`.toLocaleLowerCase('en').includes(query));
  }, [customerSearch, customers]);
  const weekCount = selectedCustomer && selectedDate ? countPickupsInWeek(pickups, selectedCustomer.id, selectedDate) : 0;
  const isDirty = Boolean((customerId && customerId !== initialCustomerId) || selectedDate !== today || Object.keys(weights).length || (address && address !== selectedCustomer?.address) || (city && city !== selectedCustomer?.city) || notes || !confirmed);
  const offPlan = Boolean(plan && !(plan.pickupWeekdays ?? []).includes(new Date(`${selectedDate}T00:00:00.000Z`).getUTCDay()));

  useEffect(() => { if (summaryError) summaryRef.current?.focus(); }, [summaryError]);

  const setCustomer = (customer: Customer) => {
    setCustomerId(customer.id);
    setCustomerSearch(customer.facilityName);
    setAddress(customer.address ?? '');
    setCity(customer.city ?? '');
    setWeights({});
    setNotes('');
    setSelectedDate(today);
    setVisibleMonth(calendarDate(today));
    setFieldErrors({});
    setSummaryError('');
    setLimitDates(null);
    setComboboxOpen(false);
  };

  useEffect(() => {
    if (!initialCustomerId || !customers.length) return;
    const initialCustomer = customers.find(({ id }) => id === initialCustomerId);
    if (initialCustomer && customerId !== initialCustomer.id) setCustomer(initialCustomer);
  }, [initialCustomerId, customers, customerId]);

  const handleComboboxKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (lockCustomer) return;
    if (event.key === 'ArrowDown') { event.preventDefault(); setComboboxOpen(true); setActiveOption((current) => Math.min(current + 1, filteredCustomers.length - 1)); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setComboboxOpen(true); setActiveOption((current) => Math.max(current - 1, 0)); }
    else if (event.key === 'Enter' && comboboxOpen && filteredCustomers[activeOption]) { event.preventDefault(); setCustomer(filteredCustomers[activeOption]!); }
    else if (event.key === 'Escape') setComboboxOpen(false);
  };

  const reportValidation = (errors: Record<string, string>) => {
    setFieldErrors(errors);
    setSummaryError(Object.keys(errors).length ? t('adminCreatePickupErrorSummary') : '');
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLimitDates(null);
    const errors: Record<string, string> = {};
    if (!selectedCustomer) errors.customerId = t('adminCreatePickupRequiredCustomer');
    if (!selectedDate || !isOnOrAfterCairoToday(selectedDate)) errors.scheduledDate = t('adminCreatePickupRequiredDate');
    const selectedStreams = WASTE_TYPES.filter((stream) => weights[stream] !== undefined);
    if (!selectedStreams.length || selectedStreams.some((stream) => !Number.isFinite(Number(weights[stream])) || Number(weights[stream]) <= 0)) errors.items = t('adminCreatePickupRequiredStreams');
    if (!address.trim()) errors.address = t('adminCreatePickupRequiredAddress');
    if (!city.trim()) errors.city = t('adminCreatePickupRequiredCity');
    if (!reportValidation(errors) || !selectedCustomer || !activeSubscription) return;
    try {
      const pickup = await createMutation.mutateAsync({
        customerId: selectedCustomer.id,
        scheduledDate: selectedDate,
        items: selectedStreams.map((wasteType) => ({ wasteType, estimatedKg: Number(weights[wasteType]) })),
        address: address.trim(), city: city.trim(), ...(notes.trim() ? { note: notes.trim() } : {}), confirmed,
      });
      toast.success(<span className="grid gap-1"><span>{t('adminCreatePickupCreated')}</span><Link className="font-semibold text-teal-700 underline" to={`/admin/pickups/${encodeURIComponent(pickup.id)}`}>{t('adminCreatePickupView').replace('{number}', pickup.number)}</Link></span>);
      onCreated(pickup);
      onOpenChange(false);
    } catch (error) {
      if (isApiError(error) && error.code === 'PICKUP_LIMIT_REACHED') {
        const details = error.details && typeof error.details === 'object' ? error.details as { nextAvailableDates?: unknown } : {};
        setLimitDates(Array.isArray(details.nextAvailableDates) ? details.nextAvailableDates.filter((date): date is string => typeof date === 'string') : []);
        return;
      }
      if (isApiError(error) && error.code === 'SUBSCRIPTION_REQUIRED') {
        setSummaryError(t('adminCreatePickupBlockedTitle'));
        return;
      }
      setSummaryError(t('adminCreatePickupSubmitFailed'));
    }
  };

  const requestClose = (open: boolean) => {
    if (open) { onOpenChange(true); return; }
    if (isDirty && !window.confirm(t('adminCreatePickupUnsaved'))) return;
    onOpenChange(false);
  };

  const retry = () => { void Promise.all([customersQuery.refetch(), plansQuery.refetch(), subscriptionsQuery.refetch(), pickupsQuery.refetch()]); };
  const planDays = plan?.pickupWeekdays?.map((weekday) => t(weekdayLabels[weekday]!)).join(' & ') ?? '';

  return <Drawer open onOpenChange={requestClose} title={t('adminCreatePickupTitle')} className="w-screen p-5 sm:w-[35rem] sm:p-6">
    {metadataError ? <div className="grid gap-3 rounded-2xl border border-status-missed/40 bg-status-missed/10 p-4 text-sm text-ink-900" role="alert">
      <p>{t('adminCreatePickupLoadError')}</p><Button type="button" variant="outline" onClick={retry}>{t('adminManifestTryAgain')}</Button>
    </div> : <form onSubmit={(event) => void handleSubmit(event)} className="grid min-w-0 gap-5">
      {summaryError && <div ref={summaryRef} tabIndex={-1} role="alert" className="rounded-xl border border-status-missed/40 bg-status-missed/10 p-3 text-sm text-ink-900">{summaryError}</div>}
      {limitDates && <div role="alert" className="grid gap-2 rounded-xl border border-status-missed/40 bg-status-missed/10 p-3 text-sm text-ink-900">
        <strong>{t('adminCreatePickupLimitTitle')}</strong>
        <p>{t('adminCreatePickupLimitDescription').replace('{dates}', limitDates.length ? limitDates.map(formatCustomerDate).join(', ') : t('adminCreatePickupNoDates'))}</p>
      </div>}

      <div className="grid min-w-0 gap-2">
        <label htmlFor="admin-create-customer" className="text-sm font-semibold text-ink-900">{t('adminCreatePickupCustomer')}</label>
        <div className="relative min-w-0">
          <div className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-slate-500"><FontAwesomeIcon icon={faMagnifyingGlass} aria-hidden="true" /></div>
          <input id="admin-create-customer" role="combobox" aria-autocomplete="list" aria-expanded={!lockCustomer && comboboxOpen} aria-controls="admin-create-customer-listbox" aria-activedescendant={!lockCustomer && comboboxOpen && filteredCustomers[activeOption] ? `admin-create-customer-option-${filteredCustomers[activeOption]!.id}` : undefined} aria-invalid={Boolean(fieldErrors.customerId) || undefined} aria-describedby={fieldErrors.customerId ? 'admin-create-customer-error' : undefined} value={customerSearch} placeholder={t('adminCreatePickupSearch')} readOnly={lockCustomer} onFocus={() => { if (!lockCustomer) setComboboxOpen(true); }} onBlur={() => window.setTimeout(() => setComboboxOpen(false), 100)} onKeyDown={handleComboboxKeyDown} onChange={(event) => { if (lockCustomer) return; setCustomerSearch(event.target.value); setCustomerId(''); setAddress(''); setCity(''); setComboboxOpen(true); setActiveOption(0); setFieldErrors((current) => { const next = { ...current }; delete next.customerId; return next; }); }} className="min-h-11 w-full rounded-xl border border-mist-100 bg-white pl-10 pr-3 text-sm text-ink-900 placeholder:text-slate-500 read-only:bg-white-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" />
          {!lockCustomer && comboboxOpen && <div id="admin-create-customer-listbox" role="listbox" aria-label={t('adminCreatePickupCustomer')} className="absolute inset-x-0 top-full z-10 mt-1 max-h-64 overflow-auto rounded-2xl border border-mist-100 bg-white p-1 shadow-xl">
            {filteredCustomers.length ? filteredCustomers.map((customer, index) => {
              const customerSubscription = subscriptionMap.get(customer.id);
              const customerPlan = planForSubscription(plans, customerSubscription);
              return <div key={customer.id} id={`admin-create-customer-option-${customer.id}`} role="option" aria-selected={customer.id === customerId} onMouseDown={(event) => event.preventDefault()} onClick={() => setCustomer(customer)} onMouseEnter={() => setActiveOption(index)} className={`grid min-h-16 cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl px-3 py-2 focus-visible:outline-none ${index === activeOption ? 'bg-mist-100' : 'hover:bg-white-50'}`}>
                <span className="grid min-w-0 gap-0.5"><span className="truncate text-sm font-semibold text-ink-900">{customer.facilityName}</span><span className="truncate text-xs text-slate-500">{customer.contactName} · {customer.city ?? ''} · {customer.email}</span><span className="text-xs text-slate-500">{customerPlan?.name ?? t('adminPickupNoPackage')}</span></span>
                <span className="grid justify-items-end gap-1">{customerSubscription ? <StatusBadge kind="subscription" status={customerSubscription.status} /> : <span className="rounded-full bg-mist-100 px-2 py-1 text-[10px] font-medium text-slate-500">{t('adminPickupNoSubscription')}</span>}{customer.id === customerId && <FontAwesomeIcon icon={faCheck} aria-hidden="true" className="text-teal-700" />}</span>
              </div>;
            }) : <p role="status" className="px-3 py-4 text-sm text-slate-500">{t('adminCreatePickupNoCustomers')}</p>}
          </div>}
        </div>
        {fieldErrors.customerId && <p id="admin-create-customer-error" className="text-xs text-status-missed">{fieldErrors.customerId}</p>}
      </div>

      {selectedCustomer && subscription && plan && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white-50 px-3 py-2 text-sm">
        <span className="font-medium text-ink-900">{plan.name}</span><span className="font-mono text-xs text-slate-500">{selectedCustomer.city}</span><StatusBadge kind="subscription" status={subscription.status} />
      </div>}
      {selectedCustomer && !metadataLoading && !activeSubscription && <div role="alert" className="grid gap-2 rounded-2xl border border-status-missed/40 bg-status-missed/10 p-4 text-sm text-ink-900">
        <strong>{t('adminCreatePickupBlockedTitle')}</strong><p>{t('adminCreatePickupBlockedDescription')}</p>
        <Link to={`/admin/customers?customer=${encodeURIComponent(selectedCustomer.id)}`} className="inline-flex min-h-11 w-fit items-center font-semibold text-teal-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('adminCreatePickupActivate')}</Link>
      </div>}

      <fieldset disabled={!selectedCustomer || !activeSubscription || metadataLoading || metadataError || createMutation.isPending} className="grid min-w-0 gap-5 disabled:opacity-60">
        <legend className="sr-only">{t('adminCreatePickupTitle')}</legend>
        <div className="grid min-w-0 gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2"><label className="text-sm font-semibold text-ink-900">{t('adminCreatePickupDate')}</label>{plan && <span className="text-xs text-slate-500">{t('adminCreatePickupPlanDays').replace('{days}', planDays)}</span>}</div>
          <MonthCalendar month={visibleMonth} selected={selectedDate} isSelectable={(date) => isOnOrAfterCairoToday(date)} disabledReason={() => t('adminPickupDateTooEarly')} highlightedWeekdays={plan?.pickupWeekdays ?? []} onSelect={(date) => { setSelectedDate(date); setFieldErrors((current) => { const next = { ...current }; delete next.scheduledDate; return next; }); setSummaryError(''); }} onMonthChange={setVisibleMonth} labels={{ calendar: t('adminCreatePickupDate'), previousMonth: t('pickupPreviousMonth'), nextMonth: t('pickupNextMonth'), weekdays: weekdayNames, available: t('adminPickupDateSelectable'), marked: t('adminCreatePickupPlanDays').replace('{days}', planDays) }} today={today} minMonth={calendarDate(today)} initialFocusedDate={selectedDate} invalid={Boolean(fieldErrors.scheduledDate)} describedBy={fieldErrors.scheduledDate ? 'admin-create-date-error' : undefined} />
          {fieldErrors.scheduledDate && <p id="admin-create-date-error" className="text-xs text-status-missed">{fieldErrors.scheduledDate}</p>}
          {offPlan && <p role="status" className="rounded-xl border border-status-ontheway/30 bg-status-ontheway/10 p-3 text-sm text-ink-900">{t('adminCreatePickupOffPlan')}</p>}
          {plan && <p className="text-xs text-slate-500">{t('adminCreatePickupUsage').replace('{used}', String(weekCount)).replace('{limit}', String(plan.pickupsPerWeek))}</p>}
        </div>

        <fieldset className="grid min-w-0 gap-3" aria-invalid={Boolean(fieldErrors.items) || undefined} aria-describedby={fieldErrors.items ? 'admin-create-items-error' : undefined}>
          <legend className="text-sm font-semibold text-ink-900">{t('adminCreatePickupStreams')}</legend>
          {WASTE_TYPES.map((stream) => {
            const checked = weights[stream] !== undefined;
            const inputId = `admin-create-weight-${stream}`;
            return <div key={stream} className="grid min-w-0 grid-cols-[minmax(0,1fr)_7rem] items-center gap-3 rounded-xl border border-mist-100 p-3">
              <label htmlFor={`admin-create-stream-${stream}`} className="inline-flex min-h-11 min-w-0 items-center gap-2"><input id={`admin-create-stream-${stream}`} type="checkbox" checked={checked} onChange={(event) => { setWeights((current) => { const next = { ...current }; if (event.target.checked) next[stream] = ''; else delete next[stream]; return next; }); setFieldErrors((current) => { const next = { ...current }; delete next.items; return next; }); setSummaryError(''); }} className="h-4 w-4 shrink-0 accent-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" /><StreamChip stream={stream} /></label>
              {checked ? <label htmlFor={inputId} className="grid gap-1"><span className="sr-only">{t('adminCreatePickupEstimateLabel').replace('{stream}', t(wasteLabels[stream]))}</span><input id={inputId} type="number" inputMode="decimal" min="0.1" max="5000" step="0.1" value={weights[stream]} onChange={(event) => setWeights((current) => ({ ...current, [stream]: event.target.value }))} aria-invalid={Boolean(fieldErrors.items) || undefined} aria-describedby={fieldErrors.items ? 'admin-create-items-error' : undefined} className="min-h-11 w-full rounded-xl border border-mist-100 px-2 text-sm font-mono text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" /></label> : <span aria-hidden="true" className="text-right font-mono text-xs text-slate-500">—</span>}
            </div>;
          })}
          {fieldErrors.items && <p id="admin-create-items-error" className="text-xs text-status-missed">{fieldErrors.items}</p>}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <label htmlFor="admin-create-address" className="grid min-w-0 gap-1.5 text-sm font-semibold text-ink-900">{t('adminCreatePickupAddress')}<input id="admin-create-address" value={address} maxLength={300} onChange={(event) => setAddress(event.target.value)} aria-invalid={Boolean(fieldErrors.address) || undefined} aria-describedby={fieldErrors.address ? 'admin-create-address-error' : undefined} className="min-h-11 min-w-0 rounded-xl border border-mist-100 px-3 font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" />{fieldErrors.address && <span id="admin-create-address-error" className="text-xs font-normal text-status-missed">{fieldErrors.address}</span>}</label>
          <label htmlFor="admin-create-city" className="grid min-w-0 gap-1.5 text-sm font-semibold text-ink-900">{t('adminCreatePickupCity')}<input id="admin-create-city" value={city} maxLength={120} onChange={(event) => setCity(event.target.value)} aria-invalid={Boolean(fieldErrors.city) || undefined} aria-describedby={fieldErrors.city ? 'admin-create-city-error' : undefined} className="min-h-11 min-w-0 rounded-xl border border-mist-100 px-3 font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" />{fieldErrors.city && <span id="admin-create-city-error" className="text-xs font-normal text-status-missed">{fieldErrors.city}</span>}</label>
        </div>
        <label htmlFor="admin-create-notes" className="grid min-w-0 gap-1.5 text-sm font-semibold text-ink-900">{t('adminCreatePickupNotes')}<textarea id="admin-create-notes" value={notes} maxLength={500} rows={3} onChange={(event) => setNotes(event.target.value)} placeholder={t('adminCreatePickupNotesPlaceholder')} className="min-w-0 rounded-xl border border-mist-100 px-3 py-2 font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" /><span className="text-right font-mono text-[10px] font-normal text-slate-500">{notes.length} / 500</span></label>
        <label htmlFor="admin-create-confirmed" className="flex min-h-11 items-start gap-3 rounded-xl border border-mist-100 p-3 text-sm text-ink-900"><input id="admin-create-confirmed" type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} className="mt-1 h-4 w-4 accent-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" /><span className="grid gap-1"><strong>{t('adminCreatePickupConfirmed')}</strong><span className="text-xs text-slate-500">{t('adminCreatePickupConfirmedHint')}</span></span></label>
      </fieldset>

      <div className="sticky bottom-0 grid gap-3 border-t border-mist-100 bg-white pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm"><span className="text-slate-500">{t('adminCreatePickupEstimatedTotal')}</span><strong className="font-mono text-ink-900">{formatKg(Object.values(weights).reduce((sum, value) => sum + (Number(value) > 0 ? Number(value) : 0), 0))}</strong></div>
        <div className="flex flex-wrap justify-end gap-3"><Button type="button" variant="outline" disabled={createMutation.isPending} onClick={() => requestClose(false)}>{t('modalClose')}</Button><Button type="submit" disabled={!selectedCustomer || !activeSubscription || metadataLoading || metadataError || createMutation.isPending} loading={createMutation.isPending}>{t('adminCreatePickupSubmit')}</Button></div>
      </div>
    </form>}
  </Drawer>;
}
