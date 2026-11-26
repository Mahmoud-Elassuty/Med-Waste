import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faChevronRight, faExternalLinkAlt, faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import { Link, useSearchParams } from 'react-router-dom';
import { INQUIRY_TYPES, formatRelative, piastersToEgp, type Inquiry, type Package, type Subscription } from '@medwaste/shared';
import { Card, DashboardSkeleton, ErrorState, InternalNotes, PageHeader, StatusBadge } from '../../../components/dashboard';
import { Button } from '../../../components/ui/Button';
import { Drawer } from '../../../components/ui/Modal';
import { EmptyState } from '../../../components/ui/EmptyState';
import { useToast } from '../../../components/ui/Toast';
import { useAdminCustomers, useAdminCustomerSubscriptions, useAdminInquiryNotes, useAdminInquiries, useAdminPackages, useCreateAdminInquiryNote, useSetAdminInquiryStatus } from '../../../hooks/useAdminPickups';
import { formatCustomerDate, formatCustomerTimestamp } from '../../../lib/customer/format';
import { formatMoney } from '../../../lib/format';
import { t } from '../../../lib/i18n';

type InquiryTab = 'new' | 'handled' | 'all';
type InquiryTypeFilter = Inquiry['type'] | '';
const pageSize = 12;
export const inquiryTypeChipClassName = 'inline-flex min-h-7 items-center rounded-full border border-mist-100 bg-white-50 px-3 py-1 text-xs font-medium text-slate-500';

function getTypeLabel(type: Inquiry['type']): string {
  if (type === 'contact') return t('adminInquiriesContact');
  if (type === 'plan_change') return t('adminInquiriesPlanChange');
  if (type === 'renewal') return t('adminInquiriesRenewal');
  return '';
}
function inquirySubject(inquiry: Inquiry): string {
  const subject = inquiry.subject?.trim() || inquiry.message.split(/\r?\n/)[0]?.trim() || '';
  return subject.length > 120 ? `${subject.slice(0, 117)}…` : subject;
}
function fullDate(value: string): string { return formatCustomerTimestamp(value); }

function parseTab(value: string | null): InquiryTab { return value === 'handled' || value === 'all' || value === 'new' ? value : 'new'; }
function parseType(value: string | null): InquiryTypeFilter { return value && INQUIRY_TYPES.includes(value as typeof INQUIRY_TYPES[number]) ? value as InquiryTypeFilter : ''; }
function parsePage(value: string | null): number { const page = Number(value); return Number.isSafeInteger(page) && page > 0 ? page : 1; }

function useInquiryUrl() {
  const [params, setParams] = useSearchParams();
  const tab = parseTab(params.get('tab'));
  const type = parseType(params.get('type'));
  const query = params.get('q') ?? '';
  const page = parsePage(params.get('page'));
  const update = (change: { tab?: InquiryTab; type?: InquiryTypeFilter; q?: string; page?: number; id?: string | null }) => {
    const next = new URLSearchParams(params);
    const put = (key: string, value: string | number | null | undefined) => value === null || value === undefined || value === '' || value === 1 ? next.delete(key) : next.set(key, String(value));
    if (change.tab !== undefined) put('tab', change.tab === 'new' ? '' : change.tab);
    if (change.type !== undefined) put('type', change.type);
    if (change.q !== undefined) put('q', change.q);
    if (change.page !== undefined) put('page', change.page);
    if (change.id !== undefined) put('id', change.id);
    setParams(next, { replace: true });
  };
  return { params, tab, type, query, page, update, replace: (next: URLSearchParams) => setParams(next, { replace: true }) };
}

function pageFooter(page: number, pageCount: number, total: number, onPage: (page: number) => void) {
  const start = total ? (page - 1) * pageSize + 1 : 0;
  const end = Math.min(page * pageSize, total);
  return <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-t border-mist-100 px-4 py-3 sm:px-5">
    <p aria-live="polite" className="font-mono text-xs tabular-nums text-slate-500">{t('adminInquiriesShowing').replace('{start}', String(start)).replace('{end}', String(end)).replace('{total}', String(total))}</p>
    <div className="flex min-w-0 items-center gap-2"><Button type="button" variant="ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>{t('adminInquiriesPrevious')}</Button><span className="min-w-24 text-center font-mono text-[10px] text-slate-500">{t('adminInquiriesPage').replace('{page}', String(page)).replace('{pages}', String(pageCount))}</span><Button type="button" variant="ghost" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>{t('adminInquiriesNext')}</Button></div>
  </div>;
}

function InquiryDrawer({ inquiry, close, matchingCustomer, plans, subscription }: {
  inquiry: Inquiry; close: () => void; matchingCustomer?: { id: string; facilityName: string; email: string; phone: string; city: string | null };
  plans: readonly Package[]; subscription?: Subscription;
}) {
  const notesQuery = useAdminInquiryNotes(inquiry.id);
  const noteMutation = useCreateAdminInquiryNote();
  const statusMutation = useSetAdminInquiryStatus();
  const toast = useToast();
  const [noteText, setNoteText] = useState('');
  const [noteError, setNoteError] = useState('');
  const currentSubscription = matchingCustomer ? subscription : undefined;
  const plan = currentSubscription ? plans.find((item) => item.id === currentSubscription.packageId || item.code === currentSubscription.packageId) : undefined;
  const emailSubject = `Re: ${inquirySubject(inquiry)}`;
  const handleStatus = async () => {
    try { await statusMutation.mutateAsync({ id: inquiry.id, status: inquiry.status === 'new' ? 'handled' : 'new' }); toast.success(t('adminInquiryUpdated')); close(); }
    catch { toast.error(t('adminInquiryUpdateFailed')); }
  };
  const saveNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!noteText.trim()) { setNoteError(t('adminPickupNoteRequired')); return; }
    setNoteError('');
    try { await noteMutation.mutateAsync({ id: inquiry.id, text: noteText.trim() }); setNoteText(''); toast.success(t('adminInquiryNoteSaved')); }
    catch { setNoteError(t('adminInquiryNoteError')); }
  };
  const noteLabels = {
    title: t('adminInquiryInternalNotes'), loading: t('adminCustomerNotesLoading'), loadError: t('adminCustomerNotesLoadError'), tryAgain: t('adminCustomerTryAgain'), empty: t('adminInquiryNoNotes'),
    addLabel: t('adminInquiryAddNote'), placeholder: t('adminInquiryNotePlaceholder'), save: t('adminInquirySaveNote'), saving: t('adminInquirySavingNote'),
    required: t('adminPickupNoteRequired'), saveError: t('adminInquiryNoteError'), savedLength: (count: number) => t('adminInquiryNoteLength').replace('{count}', String(count)),
  };
  return <Drawer open onOpenChange={(open) => { if (!open) close(); }} title={inquiry.name} side="right" className="!w-full sm:!w-[560px] sm:!max-w-none gap-0 p-0">
    <div className="grid min-w-0 gap-5 overflow-y-auto px-5 pb-6 sm:px-6">
      <div className="flex min-w-0 flex-wrap items-center gap-2"><span className="rounded-full border border-mist-100 bg-white-50 px-3 py-1 text-xs font-semibold text-slate-500">{getTypeLabel(inquiry.type)}</span><StatusBadge kind="inquiry" status={inquiry.status} /></div>
      <p className="text-xs text-slate-500" title={fullDate(inquiry.createdAt)}>{fullDate(inquiry.createdAt)}</p>
      <section className="grid min-w-0 gap-3 rounded-2xl border border-mist-100 p-4"><div><h3 className="font-display text-xl font-semibold text-ink-900">{inquiry.name}</h3><p className="mt-1 break-words text-sm text-slate-500">{inquiry.facility || matchingCustomer?.facilityName || ''}</p></div>
        <dl className="grid min-w-0 gap-3 sm:grid-cols-2"><div className="min-w-0"><dt className="text-[10px] font-mono uppercase text-slate-500">{t('adminInquiryEmail')}</dt><dd className="mt-1 break-all text-sm text-ink-900">{inquiry.email}</dd></div><div className="min-w-0"><dt className="text-[10px] font-mono uppercase text-slate-500">{t('adminInquiryPhone')}</dt><dd className="mt-1 break-words text-sm text-ink-900">{matchingCustomer?.phone ?? '—'}</dd></div></dl>
      </section>
      {matchingCustomer && <Card className="grid min-w-0 gap-3"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-mono text-[10px] uppercase tracking-wider text-slate-500">{t('adminInquiryCustomer')}</p><h3 className="mt-1 font-display text-lg font-semibold text-ink-900">{matchingCustomer.facilityName}</h3></div><Link to={`/admin/customers/${encodeURIComponent(matchingCustomer.id)}`} onClick={close} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-teal-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('adminInquiryOpenCustomer')}<FontAwesomeIcon icon={faArrowRight} aria-hidden="true" /></Link></div>
        {currentSubscription ? <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>{plan?.name ?? currentSubscription.packageId} · {plan ? formatMoney(piastersToEgp(plan.priceMonthlyPiasters)) : ''}</span><StatusBadge kind="subscription" status={currentSubscription.status} /></div> : <p className="text-sm text-slate-500">{t('adminCustomerStatusNone')}</p>}
        {currentSubscription?.currentPeriodEnd && <p className="text-xs text-slate-500">{t('adminInquiryPeriodEnd').replace('{date}', formatCustomerDate(currentSubscription.currentPeriodEnd))}</p>}
        {inquiry.type === 'plan_change' && <Button to={`/admin/customers/${encodeURIComponent(matchingCustomer.id)}?dialog=change`} onClick={close} variant="outline">{t('adminInquiryChangePackage')}</Button>}
        {inquiry.type === 'renewal' && <Button to={`/admin/customers/${encodeURIComponent(matchingCustomer.id)}?dialog=extend`} onClick={close} variant="outline">{t('adminInquiryExtendPeriod')}</Button>}
      </Card>}
      {!matchingCustomer && <p className="rounded-xl border border-mist-100 bg-white-50 p-3 text-sm text-slate-500">{t('adminInquiryNoMatchingCustomer')}</p>}
      <section className="grid min-w-0 gap-2"><h3 className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">{t('adminInquiryMessage')}</h3><p className="break-words rounded-xl bg-white-50 p-4 text-sm leading-6 text-ink-900 whitespace-pre-wrap">{inquiry.message}</p></section>
      <InternalNotes notes={notesQuery.data ?? []} loading={notesQuery.isLoading} error={notesQuery.isError} pending={noteMutation.isPending} value={noteText} noteError={noteError} onValueChange={(value) => { setNoteText(value); setNoteError(''); }} onSubmit={(event) => void saveNote(event)} onRetry={() => { void notesQuery.refetch(); }} labels={noteLabels} />
    </div>
    <div className="sticky bottom-0 flex flex-wrap justify-end gap-3 border-t border-mist-100 bg-white p-4 sm:px-6">
      <Button href={`mailto:${inquiry.email}?subject=${encodeURIComponent(emailSubject)}`} variant="outline" leadingIcon={faExternalLinkAlt}>{t('adminInquiryReply')}</Button>
      <Button type="button" disabled={statusMutation.isPending} loading={statusMutation.isPending} onClick={() => void handleStatus()}>{t(inquiry.status === 'new' ? 'adminInquiryMarkHandled' : 'adminInquiryMarkNew')}</Button>
    </div>
  </Drawer>;
}

export function InquiriesPage() {
  const url = useInquiryUrl();
  const inquiriesQuery = useAdminInquiries();
  const customersQuery = useAdminCustomers();
  const subscriptionsQuery = useAdminCustomerSubscriptions();
  const packagesQuery = useAdminPackages();
  const forced = import.meta.env.DEV ? url.params.get('state') : null;
  const inquiries = forced === 'empty' ? [] : (inquiriesQuery.data ?? []).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
  const counts = { new: inquiries.filter(({ status }) => status === 'new').length, handled: inquiries.filter(({ status }) => status === 'handled').length, all: inquiries.length };
  const normalizedQuery = url.query.trim().toLocaleLowerCase('en');
  const matchingRows = inquiries.filter((inquiry) => (url.tab === 'all' || inquiry.status === url.tab)
    && (!url.type || inquiry.type === url.type)
    && (!normalizedQuery || `${inquiry.name} ${inquiry.facility ?? ''} ${inquiry.email} ${inquiry.subject ?? ''} ${inquiry.message}`.toLocaleLowerCase('en').includes(normalizedQuery)));
  const pageCount = Math.max(1, Math.ceil(matchingRows.length / pageSize));
  const page = Math.min(url.page, pageCount);
  const rows = matchingRows.slice((page - 1) * pageSize, page * pageSize);
  const selectedId = url.params.get('id');
  const selected = selectedId ? inquiries.find(({ id }) => id === selectedId) : undefined;
  const matchingCustomer = selected && customersQuery.data?.find(({ email }) => email.toLocaleLowerCase('en') === selected.email.toLocaleLowerCase('en'));
  const subscription = matchingCustomer && subscriptionsQuery.data?.find(({ customerId }) => customerId === matchingCustomer.id);
  const packages = packagesQuery.data ?? [];
  const retry = () => { void Promise.all([inquiriesQuery.refetch(), customersQuery.refetch(), subscriptionsQuery.refetch(), packagesQuery.refetch()]); };
  const loading = forced === 'loading' || (forced !== 'error' && (inquiriesQuery.isLoading || customersQuery.isLoading || subscriptionsQuery.isLoading || packagesQuery.isLoading));
  const error = forced === 'error' || inquiriesQuery.isError || customersQuery.isError || subscriptionsQuery.isError || packagesQuery.isError;

  useEffect(() => {
    const next = new URLSearchParams(url.params);
    let changed = false;
    if (url.params.has('tab') && !['new', 'handled', 'all'].includes(url.params.get('tab') ?? '')) { next.delete('tab'); changed = true; }
    if (url.params.has('type') && !INQUIRY_TYPES.includes(url.params.get('type') as typeof INQUIRY_TYPES[number])) { next.delete('type'); changed = true; }
    const rawPage = url.params.get('page');
    const maxPage = Math.max(1, Math.ceil(matchingRows.length / pageSize));
    if (rawPage && String(parsePage(rawPage)) !== rawPage) { next.delete('page'); changed = true; }
    else if (inquiriesQuery.data && rawPage && Number(rawPage) > maxPage) { next.set('page', String(maxPage)); changed = true; }
    if (inquiriesQuery.data && selectedId && !inquiriesQuery.data.some(({ id }) => id === selectedId)) { next.delete('id'); changed = true; }
    if (changed) url.replace(next);
  }, [inquiriesQuery.data, matchingRows.length, selectedId, url]);

  const open = (id: string) => url.update({ id });
  const typeChip = (inquiry: Inquiry) => <span className={inquiryTypeChipClassName}>{getTypeLabel(inquiry.type)}</span>;
  const from = (inquiry: Inquiry) => <div className={`grid min-w-0 gap-1 ${inquiry.status === 'new' ? 'font-semibold' : ''}`}><span className="break-words text-ink-900">{inquiry.name}{inquiry.facility ? ` · ${inquiry.facility}` : ''}</span><span className="break-all text-xs font-normal text-slate-500">{inquiry.email}</span></div>;
  const subject = (inquiry: Inquiry) => <span className={`block min-w-0 break-words text-ink-900 ${inquiry.status === 'new' ? 'font-semibold' : ''}`}>{inquirySubject(inquiry)}</span>;
  const received = (inquiry: Inquiry): ReactNode => { const exact = fullDate(inquiry.createdAt); return <time dateTime={inquiry.createdAt} title={exact} className="text-xs text-slate-500"><span>{formatRelative(inquiry.createdAt)}</span><span className="sr-only">{exact}</span></time>; };
  const columns = [
    { key: 'type', label: t('adminInquiriesColumnType'), render: typeChip },
    { key: 'from', label: t('adminInquiriesColumnFrom'), render: from },
    { key: 'message', label: t('adminInquiriesColumnMessage'), render: subject },
    { key: 'received', label: t('adminInquiriesColumnReceived'), render: received },
    { key: 'status', label: t('adminInquiriesColumnStatus'), render: (item: Inquiry) => <StatusBadge kind="inquiry" status={item.status} /> },
    { key: 'open', label: t('adminInquiriesColumnOpen'), render: (item: Inquiry) => <Link to={`/admin/inquiries?id=${encodeURIComponent(item.id)}`} aria-label={t('adminInquiriesOpen').replace('{sender}', item.name)} onClick={(event) => { event.preventDefault(); open(item.id); }} className="inline-grid min-h-11 min-w-11 place-items-center rounded-lg text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon aria-hidden="true" icon={faChevronRight} /></Link> },
  ];
  const typeOptions = [{ value: 'contact', label: t('adminInquiriesContact') }, { value: 'plan_change', label: t('adminInquiriesPlanChange') }, { value: 'renewal', label: t('adminInquiriesRenewal') }];

  return <div className="mx-auto grid w-full max-w-[1440px] min-w-0 gap-5 sm:gap-6">
    <PageHeader title={t('adminInquiriesTitle')} subtitle={t('adminInquiriesSubtitle')} showTitle={false} />
    {loading ? <DashboardSkeleton variant="table" label={t('adminInquiriesLoading')} /> : error ? <ErrorState title={t('adminInquiriesError')} description={t('adminInquiriesErrorDescription')} retryLabel={t('customerRetry')} onRetry={retry} /> : inquiries.length === 0 ? <Card><EmptyState headingLevel={2} title={t('adminInquiriesEmpty')} description={t('adminInquiriesEmptyDescription')} /></Card> : <>
      <Card className="grid min-w-0 gap-4 p-4 sm:p-5">
        <nav aria-label={t('adminInquiriesTitle')} className="flex min-w-0 flex-wrap gap-2">
          {(['new', 'handled', 'all'] as const).map((tab) => <Link key={tab} aria-current={url.tab === tab ? 'page' : undefined} to={`/admin/inquiries?${new URLSearchParams({ ...(tab !== 'new' ? { tab } : {}), ...(url.type ? { type: url.type } : {}), ...(url.query ? { q: url.query } : {}) }).toString()}`} className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 ${url.tab === tab ? 'border-teal-700 bg-mist-100 text-ink-900' : 'border-mist-100 bg-white text-slate-500'}`}>{t(tab === 'new' ? 'adminInquiriesNew' : tab === 'handled' ? 'adminInquiriesHandled' : 'adminInquiriesAll')}<span className="rounded-full bg-white px-2 py-0.5 font-mono text-xs text-ink-900">{counts[tab]}</span></Link>)}
        </nav>
        <div className="grid min-w-0 gap-3 md:grid-cols-[minmax(12rem,0.5fr)_minmax(16rem,1fr)]">
          <label className="grid min-w-0 gap-1.5 text-xs font-semibold text-ink-900">{t('adminInquiriesFilterType')}<select value={url.type} onChange={(event) => url.update({ type: parseType(event.target.value), page: 1 })} className="min-h-11 min-w-0 rounded-xl border border-mist-100 bg-white px-3 text-sm font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><option value="">{t('adminInquiriesAllTypes')}</option>{typeOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label className="grid min-w-0 gap-1.5 text-xs font-semibold text-ink-900">{t('adminInquiriesSearchLabel')}<span className="relative"><FontAwesomeIcon icon={faMagnifyingGlass} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><input type="search" value={url.query} placeholder={t('adminInquiriesSearchPlaceholder')} onChange={(event) => url.update({ q: event.target.value, page: 1 })} className="min-h-11 w-full rounded-xl border border-mist-100 bg-white pl-10 pr-3 text-sm font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" /></span></label>
        </div>
      </Card>
      {!matchingRows.length ? <Card><EmptyState headingLevel={2} title={t('adminInquiriesNoResults')} description={t('adminInquiriesNoResults')} /></Card> : <Card className="min-w-0 overflow-hidden p-0"><div className="border-b border-mist-100 px-4 py-3 sm:px-5"><h2 className="font-display text-lg font-semibold text-ink-900">{t('adminInquiriesTitle')}</h2></div>
        <div className="divide-y divide-mist-100 md:hidden">{rows.map((inquiry) => <article key={inquiry.id} className={`grid min-w-0 gap-3 border-l-4 p-4 ${inquiry.status === 'new' ? 'border-l-teal-700 bg-white-50/40' : 'border-l-transparent'}`}><div className="flex flex-wrap items-center justify-between gap-2">{typeChip(inquiry)}<StatusBadge kind="inquiry" status={inquiry.status} /></div>{from(inquiry)}{subject(inquiry)}<div className="flex items-center justify-between gap-3">{received(inquiry)}<Button type="button" variant="ghost" trailingIcon={faArrowRight} onClick={() => open(inquiry.id)}>{t('adminInquiriesOpen').replace('{sender}', inquiry.name)}</Button></div></article>)}</div>
        <div className="hidden md:block"><table className="w-full table-fixed border-collapse text-left text-sm"><caption className="sr-only">{t('adminInquiriesTitle')}</caption><thead className="bg-white-50"><tr>{columns.map((column) => <th key={column.key} scope="col" className="px-3 py-3 font-mono text-[9px] uppercase tracking-wider text-slate-500 lg:px-4">{column.label}</th>)}</tr></thead><tbody className="divide-y divide-mist-100">{rows.map((inquiry) => <tr key={inquiry.id} className={`align-top ${inquiry.status === 'new' ? 'bg-white-50/40' : ''}`}><td className={`border-l-4 px-3 py-3 lg:px-4 ${inquiry.status === 'new' ? 'border-l-teal-700' : 'border-l-transparent'}`}>{typeChip(inquiry)}</td>{columns.slice(1).map((column) => <td key={column.key} className={`break-words px-3 py-3 text-ink-900 lg:px-4 ${column.key === 'status' && inquiry.status === 'new' ? 'font-semibold' : ''}`}>{column.render(inquiry)}</td>)}</tr>)}</tbody></table></div>
        {pageFooter(page, pageCount, matchingRows.length, (next) => url.update({ page: next }))}
      </Card>}
    </>}
    {selected && <InquiryDrawer key={selected.id} inquiry={selected} close={() => url.update({ id: null })} matchingCustomer={matchingCustomer ? { id: matchingCustomer.id, facilityName: matchingCustomer.facilityName, email: matchingCustomer.email, phone: matchingCustomer.phone, city: matchingCustomer.city } : undefined} subscription={subscription} plans={packages} />}
  </div>;
}
