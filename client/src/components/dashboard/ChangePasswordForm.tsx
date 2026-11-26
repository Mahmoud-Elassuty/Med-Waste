import { useEffect, useMemo, useRef, useState } from 'react';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type FieldPath } from 'react-hook-form';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEye, faEyeSlash } from '@fortawesome/free-solid-svg-icons';
import { changePasswordSchema } from '@medwaste/shared';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { useToast } from '../ui/Toast';
import { useChangePassword } from '../../hooks/useCustomerData';
import { ApiError } from '../../lib/api';
import { t } from '../../lib/i18n';

const formSchema = changePasswordSchema.extend({
  newPassword: z.string().min(8, t('settingsPasswordMinimum')),
  confirmPassword: z.string().min(1, t('settingsConfirmPasswordRequired')),
}).superRefine(({ newPassword, confirmPassword }, context) => {
  if (newPassword !== confirmPassword) context.addIssue({ code: z.ZodIssueCode.custom, path: ['confirmPassword'], message: t('settingsPasswordMismatch') });
});
type FormValues = z.infer<typeof formSchema>;
const fields: FieldPath<FormValues>[] = ['currentPassword', 'newPassword', 'confirmPassword'];

function PasswordInput({ label, name, register, error, autoComplete }: {
  label: string; name: FieldPath<FormValues>; register: ReturnType<typeof useForm<FormValues>>['register']; error?: string;
  autoComplete: 'current-password' | 'new-password';
}) {
  const [visible, setVisible] = useState(false);
  return <div className="relative">
    <Input {...register(name)} label={label} type={visible ? 'text' : 'password'} autoComplete={autoComplete} required error={error} className="pr-14" />
    <button type="button" aria-label={t(visible ? 'authHidePassword' : 'authShowPassword')} aria-pressed={visible} onClick={() => setVisible((value) => !value)} className="absolute bottom-0 right-1 grid h-11 w-11 place-items-center rounded-full text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
      <FontAwesomeIcon aria-hidden="true" icon={visible ? faEyeSlash : faEye} />
    </button>
  </div>;
}

/** Shared customer/admin mock password form, backed by the F2 mock change-password endpoint. */
export function ChangePasswordForm() {
  const toast = useToast();
  const mutation = useChangePassword();
  const summary = useRef<HTMLDivElement>(null);
  const [showErrors, setShowErrors] = useState(false);
  const form = useForm<FormValues>({ resolver: zodResolver(formSchema), mode: 'onSubmit', defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' } });
  const messages = useMemo(() => fields.map((field) => form.formState.errors[field]?.message).filter((message): message is string => Boolean(message)), [form.formState.errors]);
  useEffect(() => { if (showErrors) summary.current?.focus(); }, [showErrors, form.formState.submitCount]);

  const submit = form.handleSubmit(async (values) => {
    setShowErrors(false);
    try {
      const parsed = formSchema.parse(values);
      await mutation.mutateAsync({ currentPassword: parsed.currentPassword, newPassword: parsed.newPassword });
      form.reset({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success(t('settingsPasswordUpdated'));
    } catch (error) {
      if (error instanceof z.ZodError) for (const issue of error.issues) {
        const field = issue.path[0];
        if (typeof field === 'string' && fields.includes(field as FieldPath<FormValues>)) form.setError(field as FieldPath<FormValues>, { type: 'schema', message: issue.message });
      } else if (error instanceof ApiError && error.code === 'INVALID_CREDENTIALS') form.setError('currentPassword', { type: 'server', message: t('settingsCurrentPasswordIncorrect') });
      else form.setError('root.server', { type: 'server', message: t('settingsPasswordFailed') });
      setShowErrors(true);
    }
  }, (errors) => {
    for (const field of fields) if (errors[field]) form.setError(field, { type: 'schema', message: errors[field]?.message });
    setShowErrors(true);
  });
  const rootError = form.formState.errors.root?.server?.message;

  return <div className="grid min-w-0 gap-4">
    {showErrors && (messages.length > 0 || rootError) && <div ref={summary} role="alert" tabIndex={-1} aria-label={t('settingsErrorSummary')} className="rounded-xl border border-status-missed/25 bg-white-50 p-4 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><p className="font-semibold text-ink-900">{t('settingsErrorSummary')}</p><ul className="mt-2 list-disc pl-5 text-slate-500">{messages.map((message, index) => <li key={`${index}-${message}`}>{message}</li>)}{rootError && <li>{rootError}</li>}</ul></div>}
    <form noValidate onSubmit={submit} className="grid min-w-0 gap-4 sm:grid-cols-2">
      <PasswordInput label={t('settingsCurrentPassword')} name="currentPassword" register={form.register} error={form.formState.errors.currentPassword?.message} autoComplete="current-password" />
      <span className="hidden sm:block" aria-hidden="true" />
      <PasswordInput label={t('settingsNewPassword')} name="newPassword" register={form.register} error={form.formState.errors.newPassword?.message} autoComplete="new-password" />
      <PasswordInput label={t('settingsConfirmPassword')} name="confirmPassword" register={form.register} error={form.formState.errors.confirmPassword?.message} autoComplete="new-password" />
      <div className="flex justify-end border-t border-mist-100 pt-4 sm:col-span-2"><Button type="submit" variant="primary" disabled={mutation.isPending} loading={mutation.isPending}>{t('settingsUpdatePassword')}</Button></div>
    </form>
  </div>;
}
