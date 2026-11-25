import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { Customer, CustomerProfileFormInput } from '@medwaste/shared';
import { customerProfileFormSchema } from '@medwaste/shared';
import { Button } from '../../../components/ui/Button';
import { Drawer } from '../../../components/ui/Modal';
import { useToast } from '../../../components/ui/Toast';
import { useUpdateAdminCustomer } from '../../../hooks/useAdminPickups';
import { t, type TranslationKey } from '../../../lib/i18n';

type Field = keyof CustomerProfileFormInput;
const fields: readonly { name: Field; label: TranslationKey; type?: string; multiline?: boolean }[] = [
  { name: 'facilityName', label: 'adminCustomerFacilityName' },
  { name: 'contactName', label: 'adminCustomerContactPerson' },
  { name: 'phone', label: 'adminCustomerPhone', type: 'tel' },
  { name: 'email', label: 'adminCustomerEmail', type: 'email' },
  { name: 'address', label: 'adminCustomerAddress', multiline: true },
  { name: 'city', label: 'adminCustomerCity' },
];

function valuesFor(customer: Customer): CustomerProfileFormInput {
  return { facilityName: customer.facilityName, contactName: customer.contactName, phone: customer.phone, email: customer.email, address: customer.address ?? '', city: customer.city ?? '' };
}

export function EditCustomerDrawer({ customer, onOpenChange, onSaved }: { customer: Customer; onOpenChange: (open: boolean) => void; onSaved: () => void }) {
  const initialValues = useMemo(() => valuesFor(customer), [customer]);
  const [values, setValues] = useState<CustomerProfileFormInput>(initialValues);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [summaryError, setSummaryError] = useState('');
  const summaryRef = useRef<HTMLParagraphElement>(null);
  const toast = useToast();
  const update = useUpdateAdminCustomer();
  const dirty = fields.some(({ name }) => values[name] !== initialValues[name]);

  useEffect(() => { if (summaryError) summaryRef.current?.focus(); }, [summaryError]);

  const requestClose = (open: boolean) => {
    if (open) { onOpenChange(true); return; }
    if (update.isPending) return;
    if (dirty && !window.confirm(t('adminCustomerEditUnsaved'))) return;
    onOpenChange(false);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrors({}); setSummaryError('');
    const parsed = customerProfileFormSchema.safeParse(values);
    if (!parsed.success) {
      const fieldErrors: Partial<Record<Field, string>> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (typeof field === 'string' && fields.some(({ name }) => name === field)) fieldErrors[field as Field] ??= issue.message;
      }
      setErrors(fieldErrors); setSummaryError(t('adminCustomerValidationSummary'));
      document.getElementById(`admin-customer-edit-${Object.keys(fieldErrors)[0] ?? 'facilityName'}`)?.focus();
      return;
    }
    try {
      await update.mutateAsync({ id: customer.id, input: parsed.data });
      toast.success(t('adminCustomerSavedToast'));
      onSaved();
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'VALIDATION_ERROR') {
        const details = 'details' in error && error.details && typeof error.details === 'object' ? error.details as { field?: unknown } : {};
        if (details.field === 'email') {
          setErrors({ email: t('adminCustomerDuplicateEmail') });
          setSummaryError(t('adminCustomerValidationSummary'));
          document.getElementById('admin-customer-edit-email')?.focus();
          return;
        }
      }
      setSummaryError(t('adminCustomerEditError'));
    }
  };

  return <Drawer open onOpenChange={requestClose} title={t('adminCustomerEditTitle')} className="w-screen p-5 sm:w-[30rem] sm:p-6">
    <form onSubmit={(event) => void submit(event)} className="grid min-w-0 gap-5">
      {summaryError && <p ref={summaryRef} role="alert" tabIndex={-1} className="rounded-xl border border-status-missed/30 bg-status-missed/10 p-3 text-sm text-ink-900">{summaryError}</p>}
      {fields.map(({ name, label, type = 'text', multiline }) => {
        const fieldId = `admin-customer-edit-${name}`;
        const errorId = `${fieldId}-error`;
        return <label key={name} htmlFor={fieldId} className="grid min-w-0 gap-1.5 text-sm font-semibold text-ink-900">
          {t(label)}
          {multiline ? <textarea id={fieldId} value={values[name]} maxLength={name === 'address' ? 300 : 120} rows={3} onChange={(event) => { setValues((current) => ({ ...current, [name]: event.target.value })); setErrors((current) => ({ ...current, [name]: undefined })); }} aria-invalid={Boolean(errors[name]) || undefined} aria-describedby={errors[name] ? errorId : undefined} className="min-w-0 rounded-xl border border-mist-100 px-3 py-2 font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" />
            : <input id={fieldId} type={type} value={values[name]} maxLength={name === 'facilityName' || name === 'contactName' ? 160 : name === 'phone' ? 32 : name === 'email' ? 254 : 120} onChange={(event) => { setValues((current) => ({ ...current, [name]: event.target.value })); setErrors((current) => ({ ...current, [name]: undefined })); }} aria-invalid={Boolean(errors[name]) || undefined} aria-describedby={errors[name] ? errorId : undefined} className="min-h-11 min-w-0 rounded-xl border border-mist-100 px-3 font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" />}
          {errors[name] && <span id={errorId} className="text-xs font-normal text-status-missed">{errors[name]}</span>}
        </label>;
      })}
      <div className="sticky bottom-0 flex flex-wrap justify-end gap-3 border-t border-mist-100 bg-white pt-4"><Button type="button" variant="outline" disabled={update.isPending} onClick={() => requestClose(false)}>{t('modalClose')}</Button><Button type="submit" disabled={!dirty || update.isPending} loading={update.isPending}>{update.isPending ? t('adminCustomerSaving') : t('adminCustomerSaveChanges')}</Button></div>
    </form>
  </Drawer>;
}
