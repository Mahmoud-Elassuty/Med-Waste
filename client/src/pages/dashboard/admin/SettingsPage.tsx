import { useEffect, useMemo, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router-dom';
import { adminAccountPatchInputSchema, adminSettingsInputSchema, DEFAULT_ADMIN_SETTINGS, type AdminSettingsInput } from '@medwaste/shared';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { useToast } from '../../../components/ui/Toast';
import { Card, CardHeading, ChangePasswordForm, DashboardSkeleton, ErrorState, PageHeader } from '../../../components/dashboard';
import { useAdminSettings, useUpdateAdminAccount, useUpdateAdminSettings } from '../../../hooks/useAdminPickups';
import { useAuth } from '../../../lib/auth/AuthProvider';
import { t } from '../../../lib/i18n';

export function AdminSettingsPage() {
  const [searchParams] = useSearchParams();
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const settingsQuery = useAdminSettings();
  const saveAccount = useUpdateAdminAccount();
  const saveSettings = useUpdateAdminSettings();
  const [showAccountErrors, setShowAccountErrors] = useState(false);
  const [showOperationsErrors, setShowOperationsErrors] = useState(false);
  const accountSummaryRef = useRef<HTMLDivElement>(null);
  const operationsSummaryRef = useRef<HTMLDivElement>(null);
  const accountForm = useForm<{ name: string }>({ resolver: zodResolver(adminAccountPatchInputSchema), defaultValues: { name: '' }, mode: 'onSubmit' });
  const operationsForm = useForm<AdminSettingsInput>({ resolver: zodResolver(adminSettingsInputSchema), defaultValues: { lowStockThreshold: DEFAULT_ADMIN_SETTINGS.lowStockThreshold, renewalWindowDays: DEFAULT_ADMIN_SETTINGS.renewalWindowDays }, mode: 'onSubmit' });

  useEffect(() => { if (user && !accountForm.formState.isDirty) accountForm.reset({ name: user.name }); }, [user, accountForm, accountForm.formState.isDirty]);
  useEffect(() => { if (settingsQuery.data && !operationsForm.formState.isDirty) operationsForm.reset({ lowStockThreshold: settingsQuery.data.lowStockThreshold, renewalWindowDays: settingsQuery.data.renewalWindowDays }); }, [settingsQuery.data, operationsForm, operationsForm.formState.isDirty]);
  useEffect(() => { if (showAccountErrors) accountSummaryRef.current?.focus(); }, [showAccountErrors, accountForm.formState.submitCount]);
  useEffect(() => { if (showOperationsErrors) operationsSummaryRef.current?.focus(); }, [showOperationsErrors, operationsForm.formState.submitCount]);

  const accountMessages = useMemo(() => accountForm.formState.errors.name ? [t('adminSettingsNameInvalid')] : [], [accountForm.formState.errors.name]);
  const operationsMessages = useMemo(() => [
    operationsForm.formState.errors.lowStockThreshold && t('adminSettingsThresholdInvalid'),
    operationsForm.formState.errors.renewalWindowDays && t('adminSettingsRenewalInvalid'),
  ].filter((message): message is string => Boolean(message)), [operationsForm.formState.errors.lowStockThreshold, operationsForm.formState.errors.renewalWindowDays]);
  const forced = import.meta.env.DEV ? searchParams.get('state') : null;
  if (forced === 'loading' || (forced !== 'error' && settingsQuery.isLoading)) return <DashboardSkeleton variant="overview" label={t('adminSettingsLoading')} />;
  if (forced === 'error' || settingsQuery.isError || !settingsQuery.data || !user) return <div className="grid min-w-0 gap-6"><PageHeader title={t('adminSettingsTitle')} subtitle={t('adminSettingsSubtitle')} showTitle={false} /><ErrorState title={t('adminSettingsError')} description={t('adminSettingsErrorDescription')} retryLabel={t('customerRetry')} onRetry={() => void settingsQuery.refetch()} /></div>;

  const accountSubmit = accountForm.handleSubmit(async (value) => {
    setShowAccountErrors(false);
    try { const updated = await saveAccount.mutateAsync(adminAccountPatchInputSchema.parse(value)); updateUser(updated); accountForm.reset({ name: updated.name }); toast.success(t('adminSettingsAccountSaved')); }
    catch { accountForm.setError('root.server', { type: 'server', message: t('adminSettingsAccountError') }); setShowAccountErrors(true); }
  }, () => setShowAccountErrors(true));
  const operationsSubmit = operationsForm.handleSubmit(async (value) => {
    setShowOperationsErrors(false);
    try { const updated = await saveSettings.mutateAsync(adminSettingsInputSchema.parse(value)); operationsForm.reset({ lowStockThreshold: updated.lowStockThreshold, renewalWindowDays: updated.renewalWindowDays }); toast.success(t('adminSettingsSaved')); }
    catch { operationsForm.setError('root.server', { type: 'server', message: t('adminSettingsSaveError') }); setShowOperationsErrors(true); }
  }, () => setShowOperationsErrors(true));
  const accountRootError = accountForm.formState.errors.root?.server?.message;
  const operationsRootError = operationsForm.formState.errors.root?.server?.message;

  return <div className="mx-auto grid w-full max-w-[1120px] min-w-0 gap-5 sm:gap-6">
    <PageHeader title={t('adminSettingsTitle')} subtitle={t('adminSettingsSubtitle')} showTitle={false} />
    <Card className="grid min-w-0 gap-5">
      <CardHeading level={2} title={t('adminSettingsAccount')} />
      {showAccountErrors && (accountMessages.length > 0 || accountRootError) && <div ref={accountSummaryRef} tabIndex={-1} role="alert" aria-label={t('settingsErrorSummary')} className="rounded-xl border border-status-missed/25 bg-white-50 p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><p className="font-semibold text-ink-900">{t('settingsErrorSummary')}</p><ul className="mt-2 list-disc pl-5 text-sm text-slate-500">{accountMessages.map((message) => <li key={message}>{message}</li>)}{accountRootError && <li>{accountRootError}</li>}</ul></div>}
      <form noValidate onSubmit={accountSubmit} className="grid min-w-0 gap-4 sm:grid-cols-2">
        <Input label={t('adminSettingsAdminName')} autoComplete="name" error={accountForm.formState.errors.name ? t('adminSettingsNameInvalid') : undefined} {...accountForm.register('name')} />
        <Input label={t('adminSettingsEmail')} type="email" value={user.email} readOnly />
        <div className="flex justify-end border-t border-mist-100 pt-4 sm:col-span-2"><Button type="submit" disabled={!accountForm.formState.isDirty || saveAccount.isPending} loading={saveAccount.isPending}>{t('adminSettingsSaveAccount')}</Button></div>
      </form>
      <div className="grid min-w-0 gap-4 border-t border-mist-100 pt-5"><h3 className="font-display text-xl font-semibold text-ink-900">{t('settingsChangePassword')}</h3><ChangePasswordForm /></div>
    </Card>
    <Card className="grid min-w-0 gap-5">
      <CardHeading level={2} title={t('adminSettingsOperations')} />
      {showOperationsErrors && (operationsMessages.length > 0 || operationsRootError) && <div ref={operationsSummaryRef} tabIndex={-1} role="alert" aria-label={t('settingsErrorSummary')} className="rounded-xl border border-status-missed/25 bg-white-50 p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><p className="font-semibold text-ink-900">{t('settingsErrorSummary')}</p><ul className="mt-2 list-disc pl-5 text-sm text-slate-500">{operationsMessages.map((message) => <li key={message}>{message}</li>)}{operationsRootError && <li>{operationsRootError}</li>}</ul></div>}
      <form noValidate onSubmit={operationsSubmit} className="grid min-w-0 gap-4 sm:grid-cols-2">
        <Input type="number" min={0} max={1000} step={1} label={t('adminSettingsLowStock')} error={operationsForm.formState.errors.lowStockThreshold ? t('adminSettingsThresholdInvalid') : undefined} {...operationsForm.register('lowStockThreshold', { valueAsNumber: true })} />
        <Input type="number" min={1} max={60} step={1} label={t('adminSettingsRenewalWindow')} error={operationsForm.formState.errors.renewalWindowDays ? t('adminSettingsRenewalInvalid') : undefined} {...operationsForm.register('renewalWindowDays', { valueAsNumber: true })} />
        <div className="flex justify-end border-t border-mist-100 pt-4 sm:col-span-2"><Button type="submit" disabled={!operationsForm.formState.isDirty || saveSettings.isPending} loading={saveSettings.isPending}>{t('adminSettingsSaveOperations')}</Button></div>
      </form>
    </Card>
  </div>;
}
