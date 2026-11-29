import { useEffect, useMemo, useRef, useState } from 'react';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type FieldPath } from 'react-hook-form';
import { useLocation } from 'react-router-dom';
import { customerProfileFormSchema, type CustomerProfileFormInput } from '@medwaste/shared';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Input } from '../../../components/ui/Input';
import { Card, CardHeading, ChangePasswordForm, DashboardSkeleton, ErrorState, PageHeader } from '../../../components/dashboard';
import { usePatchProfile, usePlans, useProfile, useSubscription } from '../../../hooks/useCustomerData';
import { ApiError } from '../../../lib/api';
import { t } from '../../../lib/i18n';
import { useToast } from '../../../components/ui/Toast';
import { packageToDto } from '../../../lib/customer/logic';

const profileFields: FieldPath<CustomerProfileFormInput>[] = ['facilityName', 'contactName', 'phone', 'email', 'address', 'city'];

function forcedState(search: string): 'loading' | 'empty' | 'error' | null {
  if (import.meta.env.VITE_USE_MOCK !== 'true') return null;
  const state = new URLSearchParams(search).get('state');
  return state === 'loading' || state === 'empty' || state === 'error' ? state : null;
}

function profileValues(profile: NonNullable<ReturnType<typeof useProfile>['data']>): CustomerProfileFormInput {
  return {
    facilityName: profile.facilityName,
    contactName: profile.contactName,
    email: profile.email,
    phone: profile.phone,
    address: profile.address ?? '',
    city: profile.city ?? '',
  };
}

function initials(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'M';
}

function issueMessage(field: string, code: string, value: unknown, original = '') {
  if (field === 'phone') return t('settingsPhoneLength');
  if (field === 'email') return typeof value === 'string' && !value.trim() ? t('settingsEmailRequired') : t('settingsEmailInvalid');
  if (field === 'facilityName') return t('settingsFacilityRequired');
  if (field === 'contactName') return t('settingsContactRequired');
  if (field === 'address' && code === 'too_big') return t('settingsAddressTooLong');
  if (field === 'city' && code === 'too_big') return t('settingsCityTooLong');
  return original || t('settingsFieldInvalid');
}

export function SettingsPage() {
  const location = useLocation();
  const toast = useToast();
  const profileQuery = useProfile();
  const subscriptionQuery = useSubscription();
  const plansQuery = usePlans();
  const patchProfile = usePatchProfile();
  const [showProfileErrors, setShowProfileErrors] = useState(false);
  const profileSummary = useRef<HTMLDivElement>(null);
  const forced = forcedState(location.search);

  const profileForm = useForm<CustomerProfileFormInput>({
    resolver: zodResolver(customerProfileFormSchema),
    mode: 'onSubmit',
    defaultValues: { facilityName: '', contactName: '', email: '', phone: '', address: '', city: '' },
  });

  useEffect(() => {
    if (!profileQuery.data || profileForm.formState.isDirty) return;
    profileForm.reset(profileValues(profileQuery.data));
  }, [profileForm, profileForm.formState.isDirty, profileQuery.data]);
  useEffect(() => { if (showProfileErrors) profileSummary.current?.focus(); }, [showProfileErrors, profileForm.formState.submitCount]);
  const profileMessages = useMemo(() => profileFields.map((field) => profileForm.formState.errors[field]?.message).filter((message): message is string => Boolean(message)), [profileForm.formState.errors]);
  const profile = profileQuery.data;
  const subscription = subscriptionQuery.data;
  const plan = plansQuery.data?.find(({ code }) => code === subscription?.packageId) ?? (subscription?.currentPackage ? packageToDto(subscription.currentPackage) : undefined);
  const retry = () => { void Promise.all([profileQuery.refetch(), subscriptionQuery.refetch(), plansQuery.refetch()]); };

  if (forced === 'loading' || (forced !== 'error' && forced !== 'empty' && (profileQuery.isLoading || subscriptionQuery.isLoading || plansQuery.isLoading))) {
    return <DashboardSkeleton variant="overview" label={t('settingsLoading')} />;
  }
  if (forced === 'error' || profileQuery.isError || subscriptionQuery.isError || plansQuery.isError) {
    return <div className="grid min-w-0 gap-6"><PageHeader title={t('settingsTitle')} subtitle={t('settingsSubtitle')} showTitle={false} /><ErrorState title={t('settingsErrorTitle')} description={t('settingsErrorDescription')} onRetry={retry} /></div>;
  }
  if (forced === 'empty' || !profile) {
    return <div className="grid min-w-0 gap-6"><PageHeader title={t('settingsTitle')} subtitle={t('settingsSubtitle')} showTitle={false} /><Card><EmptyState headingLevel={2} title={t('settingsEmptyTitle')} description={t('settingsEmptyDescription')} /></Card></div>;
  }

  const submitProfile = profileForm.handleSubmit(async (values) => {
    setShowProfileErrors(false);
    try {
      const parsed = customerProfileFormSchema.parse(values);
      const updated = await patchProfile.mutateAsync(parsed);
      profileForm.reset(profileValues(updated));
      toast.success(t('settingsProfileSaved'));
    } catch (error) {
      if (error instanceof z.ZodError) {
        for (const issue of error.issues) {
          const field = issue.path[0];
          if (typeof field === 'string' && profileFields.includes(field as FieldPath<CustomerProfileFormInput>)) {
            profileForm.setError(field as FieldPath<CustomerProfileFormInput>, { type: 'schema', message: issueMessage(field, issue.code, values[field as FieldPath<CustomerProfileFormInput>], issue.message) });
          }
        }
      } else if (error instanceof ApiError) {
        const details = error.details;
        const field = details && typeof details === 'object' && 'field' in details && typeof details.field === 'string' ? details.field
          : details && typeof details === 'object' && 'fieldErrors' in details && details.fieldErrors && typeof details.fieldErrors === 'object' ? Object.keys(details.fieldErrors)[0] : undefined;
        if (field && profileFields.includes(field as FieldPath<CustomerProfileFormInput>)) {
          profileForm.setError(field as FieldPath<CustomerProfileFormInput>, { type: 'server', message: field === 'email' && error.status === 409 ? t('settingsEmailTaken') : issueMessage(field, 'custom', profileForm.getValues(field as FieldPath<CustomerProfileFormInput>), error.message) });
        } else profileForm.setError('root.server', { type: 'server', message: t('settingsSaveFailed') });
      } else profileForm.setError('root.server', { type: 'server', message: t('settingsSaveFailed') });
      setShowProfileErrors(true);
    }
  }, (errors) => {
    for (const field of profileFields) {
      const error = errors[field];
      if (error) profileForm.setError(field, { type: 'schema', message: issueMessage(field, String(error.type), profileForm.getValues(field), error.message) });
    }
    setShowProfileErrors(true);
  });

  const initialsText = initials(profile.facilityName);
  const rootProfileMessage = profileForm.formState.errors.root?.server?.message;

  return <div className="grid min-w-0 gap-6 sm:gap-7">
    <PageHeader title={t('settingsTitle')} subtitle={t('settingsSubtitle')} showTitle={false} />
    <section aria-label={t('settingsAccountHeader')} className="flex min-w-0 flex-wrap items-center gap-4 rounded-2xl border border-mist-100 bg-white p-4 shadow-sm sm:p-5">
      <span aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-teal-700 font-display text-xl font-semibold text-white">{initialsText}</span>
      <div className="min-w-0 flex-1"><p className="break-words font-display text-xl font-semibold text-ink-900">{profile.facilityName}</p><p className="mt-1 text-sm text-slate-500">{plan?.name ?? t('customerNoActivePlan')}</p></div>
      <Button to="/app/subscription" variant="outline">{t('settingsViewPlan')}</Button>
    </section>

    <Card className="grid min-w-0 gap-5">
      <CardHeading level={2} eyebrow={t('settingsProfileEyebrow')} title={t('settingsFacilityProfile')} />
      {showProfileErrors && (profileMessages.length > 0 || rootProfileMessage) && <div ref={profileSummary} role="alert" tabIndex={-1} aria-label={t('settingsErrorSummary')} className="rounded-xl border border-status-missed/25 bg-white-50 p-4 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><p className="font-semibold text-ink-900">{t('settingsErrorSummary')}</p><ul className="mt-2 list-disc pl-5 text-slate-500">{profileMessages.map((message, index) => <li key={`${index}-${message}`}>{message}</li>)}{rootProfileMessage && <li>{rootProfileMessage}</li>}</ul></div>}
      <form noValidate onSubmit={submitProfile} className="grid min-w-0 gap-5">
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <Input label={t('settingsFacilityName')} required autoComplete="organization" error={profileForm.formState.errors.facilityName?.message} {...profileForm.register('facilityName')} />
          <Input label={t('settingsContactPerson')} required autoComplete="name" error={profileForm.formState.errors.contactName?.message} {...profileForm.register('contactName')} />
          <Input label={t('settingsPhone')} required autoComplete="tel" type="tel" error={profileForm.formState.errors.phone?.message} {...profileForm.register('phone')} />
          <Input label={t('settingsEmail')} required autoComplete="email" type="email" error={profileForm.formState.errors.email?.message} {...profileForm.register('email')} />
          <Input label={t('settingsAddress')} autoComplete="street-address" error={profileForm.formState.errors.address?.message} {...profileForm.register('address')} />
          <Input label={t('settingsCity')} autoComplete="address-level2" error={profileForm.formState.errors.city?.message} {...profileForm.register('city')} />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-mist-100 pt-4">
          {rootProfileMessage && <p className="mr-auto text-sm text-waste-infectious">{rootProfileMessage}</p>}
          <Button type="submit" variant="primary" disabled={!profileForm.formState.isDirty || patchProfile.isPending} loading={patchProfile.isPending}>{t('settingsSaveChanges')}</Button>
        </div>
      </form>
    </Card>

    <Card className="grid min-w-0 gap-5"><CardHeading level={2} eyebrow={t('settingsSecurityEyebrow')} title={t('settingsChangePassword')} /><ChangePasswordForm /></Card>
  </div>;
}
