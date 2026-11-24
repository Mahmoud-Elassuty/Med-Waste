import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm, type FieldPath, type UseFormRegisterReturn } from 'react-hook-form';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEye, faEyeSlash } from '@fortawesome/free-solid-svg-icons';
import { ApiError } from '../../lib/api';
import { GuestOnly } from '../../routes/AuthGuards';
import { Button } from '../../components/ui/Button';
import { Container } from '../../components/ui/Container';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../lib/auth/AuthProvider';
import { getPostAuthPath, getPreservedAuthSearch } from '../../lib/auth/authRedirect';
import { loginInputSchema, registerFormSchema, type LoginInput, type RegisterFormInput, type RegisterInput } from '@medwaste/shared';
import { t } from '../../lib/i18n';

function issueMessage(field: string, code: string, message: string, value: unknown): string {
  if (typeof value === 'string' && !value.trim()) return t('authErrorRequired');
  if (field === 'email') return code === 'invalid_string' || code === 'invalid_format' ? t('authErrorEmailInvalid') : t('authErrorRequired');
  if (field === 'phone') return t('authErrorPhoneInvalid');
  if (field === 'password') return code === 'too_small' ? t('authErrorPasswordShort') : t('authErrorRequired');
  if (field === 'confirmPassword') return message === 'Passwords do not match.' ? t('authErrorPasswordMismatch') : t('authErrorRequired');
  return t('authErrorRequired');
}

function isDuplicateEmail(error: unknown): boolean {
  if (!(error instanceof ApiError) || error.code !== 'VALIDATION_ERROR') return false;
  if (error.status === 409) return true;
  return Boolean(error.details && typeof error.details === 'object' && 'field' in error.details && error.details.field === 'email');
}

function AuthFrame({ title, description, children, footer }: { title: string; description: string; children: ReactNode; footer: ReactNode }) {
  return <section className="bg-white-50 py-14 sm:py-20">
    <Container>
      <div className="mx-auto max-w-xl">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-teal-700">{t('authEyebrow')}</p>
        <h1 className="mt-3 font-display text-4xl text-ink-900 sm:text-5xl">{title}</h1>
        <p className="mt-3 text-base leading-7 text-slate-500">{description}</p>
        <div className="mt-8 rounded-3xl border border-mist-100 bg-white p-5 shadow-sm sm:p-8">{children}</div>
        <p className="mt-6 text-center text-sm text-slate-500">{footer}</p>
      </div>
    </Container>
  </section>;
}

function FormErrorSummary({ errors, summaryRef }: { errors: string[]; summaryRef: React.RefObject<HTMLDivElement | null> }) {
  if (!errors.length) return null;
  return <div ref={summaryRef} role="alert" tabIndex={-1} aria-label={t('authErrorSummary')} className="mb-5 rounded-xl border border-waste-infectious/40 bg-waste-infectious/5 p-4 text-sm text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
    <p className="font-semibold">{t('authErrorSummary')}</p>
    <ul className="mt-2 list-inside list-disc">{errors.map((error, index) => <li key={`${error}-${index}`}>{error}</li>)}</ul>
  </div>;
}

function PasswordField({ label, autoComplete, error, registerProps }: {
  label: string;
  autoComplete: 'current-password' | 'new-password';
  error?: string;
  registerProps: UseFormRegisterReturn;
}) {
  const [visible, setVisible] = useState(false);
  return <div className="relative">
    <Input {...registerProps} label={label} error={error} type={visible ? 'text' : 'password'} autoComplete={autoComplete} required className="pr-14" />
    <button type="button" onClick={() => setVisible((value) => !value)} aria-label={t(visible ? 'authHidePassword' : 'authShowPassword')} aria-pressed={visible} className="absolute bottom-0 right-1 grid h-11 w-11 place-items-center rounded-full text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
      <FontAwesomeIcon aria-hidden="true" icon={visible ? faEyeSlash : faEye} />
    </button>
  </div>;
}

export function LoginPage() {
  return <GuestOnly><LoginForm /></GuestOnly>;
}

function LoginForm() {
  const { login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const summaryRef = useRef<HTMLDivElement>(null);
  const [showSummary, setShowSummary] = useState(false);
  const { register, handleSubmit, setError, clearErrors, formState, setValue } = useForm<LoginInput>({ defaultValues: { email: '', password: '' } });

  const fieldErrors = useMemo(() => [formState.errors.email?.message, formState.errors.password?.message].filter((value): value is string => Boolean(value)), [formState.errors]);
  const summaryErrors = [...fieldErrors, formState.errors.root?.server?.message].filter((value): value is string => Boolean(value));
  useEffect(() => { if (showSummary) summaryRef.current?.focus(); }, [showSummary, formState.submitCount]);

  const onSubmit = handleSubmit(async (values) => {
    clearErrors();
    setShowSummary(false);
    const parsed = loginInputSchema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === 'email' || field === 'password') setError(field, { type: 'schema', message: issueMessage(field, issue.code, issue.message, values[field]) });
      }
      setShowSummary(true);
      return;
    }
    try {
      const user = await login(parsed.data, location.search);
      navigate(getPostAuthPath(user.role, location.search), { replace: true });
    } catch {
      // Keep login failures indistinguishable so the form does not reveal account existence.
      setError('root.server', { type: 'server', message: t('authIncorrectCredentials') });
      setShowSummary(true);
    }
  });

  const quickLogin = (email: string) => {
    const password = email === 'admin@medwaste.test' ? 'DemoAdmin123!' : 'DemoCustomer123!';
    setValue('email', email, { shouldDirty: true });
    setValue('password', password, { shouldDirty: true });
    void handleSubmit(async () => {
      clearErrors();
      setShowSummary(false);
      try {
        const user = await login({ email, password }, location.search);
        navigate(getPostAuthPath(user.role, location.search), { replace: true });
      } catch {
        setError('root.server', { type: 'server', message: t('authIncorrectCredentials') });
        setShowSummary(true);
      }
    })();
  };

  return <AuthFrame title={t('authLoginTitle')} description={t('authLoginDescription')} footer={<Link className="font-semibold text-teal-700 underline decoration-signal-500 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" to={`/register${getPreservedAuthSearch(location.search)}`}>{t('authNeedAccount')}</Link>}>
    <form noValidate onSubmit={onSubmit} className="grid gap-5">
      <FormErrorSummary errors={showSummary ? summaryErrors : []} summaryRef={summaryRef} />
      <Input {...register('email')} label={t('authEmail')} type="email" autoComplete="email" required error={formState.errors.email?.message} />
      <PasswordField label={t('authPassword')} autoComplete="current-password" error={formState.errors.password?.message} registerProps={register('password')} />
      <Button type="submit" size="lg" loading={formState.isSubmitting} disabled={formState.isSubmitting} className="mt-1 w-full">{t('authLoginAction')}</Button>
    </form>
    {import.meta.env.DEV && <div className="mt-6 border-t border-mist-100 pt-5">
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">{t('authDemoHeading')}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" disabled={formState.isSubmitting} onClick={() => quickLogin('admin@medwaste.test')}>{t('authDemoAdmin')}</Button>
        <Button type="button" size="sm" variant="outline" disabled={formState.isSubmitting} onClick={() => quickLogin('mariam@nileclinic.medwaste.test')}>{t('authDemoActiveCustomer')}</Button>
        <Button type="button" size="sm" variant="outline" disabled={formState.isSubmitting} onClick={() => quickLogin('omar@gardencity.medwaste.test')}>{t('authDemoPendingCustomer')}</Button>
      </div>
    </div>}
  </AuthFrame>;
}

export function RegisterPage() {
  return <GuestOnly><RegisterForm /></GuestOnly>;
}

function RegisterForm() {
  const { register: createAccount } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const summaryRef = useRef<HTMLDivElement>(null);
  const [showSummary, setShowSummary] = useState(false);
  const { register, handleSubmit, setError, clearErrors, formState } = useForm<RegisterFormInput>({
    defaultValues: { facilityName: '', contactName: '', email: '', phone: '', password: '', confirmPassword: '' },
  });

  const fieldKeys: FieldPath<RegisterFormInput>[] = ['facilityName', 'contactName', 'email', 'phone', 'password', 'confirmPassword'];
  const fieldErrors = fieldKeys.map((field) => formState.errors[field]?.message).filter((value): value is string => Boolean(value));
  const summaryErrors = [...fieldErrors, formState.errors.root?.server?.message].filter((value): value is string => Boolean(value));
  useEffect(() => { if (showSummary) summaryRef.current?.focus(); }, [showSummary, formState.submitCount]);

  const onSubmit = handleSubmit(async (values) => {
    clearErrors();
    setShowSummary(false);
    const parsed = registerFormSchema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (typeof field === 'string' && fieldKeys.includes(field as FieldPath<RegisterFormInput>)) {
          setError(field as FieldPath<RegisterFormInput>, { type: 'schema', message: issueMessage(field, issue.code, issue.message, values[field as keyof RegisterFormInput]) });
        }
      }
      setShowSummary(true);
      return;
    }
    const apiInput: RegisterInput = {
      facilityName: parsed.data.facilityName,
      contactName: parsed.data.contactName,
      email: parsed.data.email,
      phone: parsed.data.phone,
      password: parsed.data.password,
    };
    try {
      const user = await createAccount(apiInput, location.search);
      navigate(getPostAuthPath(user.role, location.search), { replace: true });
    } catch (error) {
      if (isDuplicateEmail(error)) setError('email', { type: 'server', message: t('authDuplicateEmail') });
      else setError('root.server', { type: 'server', message: error instanceof ApiError && error.code === 'VALIDATION_ERROR' ? t('authValidationFailed') : t('authRegisterFailed') });
      setShowSummary(true);
    }
  });

  return <AuthFrame title={t('authRegisterTitle')} description={t('authRegisterDescription')} footer={<Link className="font-semibold text-teal-700 underline decoration-signal-500 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" to={`/login${getPreservedAuthSearch(location.search)}`}>{t('authAlreadyAccount')}</Link>}>
    <form noValidate onSubmit={onSubmit} className="grid gap-5">
      <FormErrorSummary errors={showSummary ? summaryErrors : []} summaryRef={summaryRef} />
      <Input {...register('facilityName')} label={t('authFacilityName')} autoComplete="organization" required error={formState.errors.facilityName?.message} />
      <Input {...register('contactName')} label={t('authContactName')} autoComplete="name" required error={formState.errors.contactName?.message} />
      <Input {...register('email')} label={t('authEmail')} type="email" autoComplete="email" required error={formState.errors.email?.message} />
      <Input {...register('phone')} label={t('authPhone')} type="tel" autoComplete="tel" required error={formState.errors.phone?.message} />
      <PasswordField label={t('authPassword')} autoComplete="new-password" error={formState.errors.password?.message} registerProps={register('password')} />
      <PasswordField label={t('authConfirmPassword')} autoComplete="new-password" error={formState.errors.confirmPassword?.message} registerProps={register('confirmPassword')} />
      <Button type="submit" size="lg" loading={formState.isSubmitting} disabled={formState.isSubmitting} className="mt-1 w-full">{t('authRegisterAction')}</Button>
    </form>
  </AuthFrame>;
}
