import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useForm, type FieldPath, type UseFormRegisterReturn } from 'react-hook-form';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEye, faEyeSlash } from '@fortawesome/free-solid-svg-icons';
import { faGoogle } from '@fortawesome/free-brands-svg-icons';
import { m, useReducedMotion } from 'motion/react';
import { ApiError, completeGoogleProfile, getGooglePendingProfile, googleSignInUrl } from '../../lib/api';
import { GuestOnly } from '../../routes/AuthGuards';
import { Button } from '../../components/ui/Button';
import { Container } from '../../components/ui/Container';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../lib/auth/AuthProvider';
import { getPostAuthPath, getPreservedAuthSearch, getSafeNextPath } from '../../lib/auth/authRedirect';
import { loginInputSchema, registerFormSchema, type LoginInput, type RegisterFormInput, type RegisterInput } from '@medwaste/shared';
import { t } from '../../lib/i18n';
import { LogoMark } from '../../components/brand/LogoMark';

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
  const reducedMotion = useReducedMotion();
  return <section className="relative isolate grid min-h-[calc(100svh-5rem)] content-center overflow-hidden bg-[radial-gradient(circle_at_15%_20%,rgba(45,131,130,0.18),transparent_35%),radial-gradient(circle_at_85%_75%,rgba(248,199,54,0.17),transparent_34%),linear-gradient(135deg,#f4fbf8_0%,#eaf6f0_54%,#f8faf5_100%)] px-0 py-5 sm:py-7">
    <div aria-hidden="true" className="pointer-events-none absolute -left-20 top-14 h-64 w-64 rounded-full border border-teal-700/15 sm:h-96 sm:w-96" />
    <div aria-hidden="true" className="pointer-events-none absolute -right-20 bottom-0 h-80 w-80 rounded-full border border-teal-700/10" />
    <Container>
      <div className="mx-auto max-w-lg">
        <m.div initial={reducedMotion ? false : { opacity: 0, y: 18, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}>
          <m.div initial={reducedMotion ? false : { opacity: 0.9, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }} className="relative z-10 mx-auto -mb-5 grid h-12 w-12 place-items-center rounded-2xl border-4 border-white bg-teal-900 text-signal-500 shadow-md">
            <LogoMark className="h-7 w-7" />
          </m.div>
          <div className="rounded-3xl border border-teal-700/15 border-t-4 border-t-teal-700 bg-white/95 p-5 pt-8 shadow-[0_24px_70px_rgba(11,56,52,0.13)] backdrop-blur-sm sm:p-7 sm:pt-9">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-teal-900 sm:text-4xl">{title}</h1>
            <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p>
            <div className="mt-5">{children}</div>
          </div>
        </m.div>
        <p className="mt-3 text-center text-sm text-slate-500">{footer}</p>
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

function GoogleSignIn({ search }: { search: string }) {
  if (import.meta.env.VITE_USE_MOCK === 'true') return null;
  return <div className="mt-4 grid gap-3">
    <div className="flex items-center gap-3 text-xs text-slate-500"><span className="h-px flex-1 bg-mist-100" />{t('authOrContinueWith')}<span className="h-px flex-1 bg-mist-100" /></div>
    <a href={googleSignInUrl(getPostAuthPath('customer', search))} className="inline-flex min-h-12 items-center justify-center gap-3 rounded-xl border border-mist-100 bg-white px-4 text-sm font-semibold text-ink-900 transition-colors hover:border-teal-700/40 hover:bg-white-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">
      <FontAwesomeIcon icon={faGoogle} aria-hidden="true" className="text-base text-teal-700" />{t('authGoogleAction')}
    </a>
  </div>;
}

function LoginSuccessOverlay() {
  const reducedMotion = useReducedMotion();
  return <m.div initial={reducedMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reducedMotion ? 0 : 0.22 }} role="status" aria-live="polite" className="fixed inset-0 z-[100] grid place-items-center bg-teal-900/35 px-6 text-center text-white backdrop-blur-[3px]">
    <div className="relative grid justify-items-center overflow-hidden rounded-[2rem] border border-white/40 bg-teal-900/90 px-12 py-9 shadow-2xl backdrop-blur-xl">
      {!reducedMotion && Array.from({ length: 10 }, (_, index) => <m.span key={index} aria-hidden="true" className={`absolute left-1/2 top-1/2 h-2 w-2 rounded-full ${index % 3 === 0 ? 'bg-signal-500' : 'bg-teal-300'}`} initial={{ opacity: 0, x: 0, y: 0, scale: 0.5 }} animate={{ opacity: [0, 1, 0], x: Math.cos(index * Math.PI / 5) * 120, y: Math.sin(index * Math.PI / 5) * 95, scale: [0.5, 1, 0.4] }} transition={{ duration: 0.8, delay: 0.15 }} />)}
      <div className="relative grid h-32 w-32 place-items-center">
        <m.span aria-hidden="true" className="absolute inset-0 rounded-full border border-teal-300/60" animate={reducedMotion ? undefined : { scale: [0.65, 1.35], opacity: [0.6, 0] }} transition={reducedMotion ? undefined : { duration: 1, repeat: 1, ease: 'easeOut' }} />
        <m.div initial={reducedMotion ? false : { scale: 0.9, opacity: 0.9 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: reducedMotion ? 0 : 0.55, ease: [0.22, 1, 0.36, 1] }} className="grid h-24 w-24 place-items-center rounded-[2rem] border border-white/15 bg-teal-700 text-signal-500 shadow-[0_0_70px_rgba(45,131,130,0.35)]">
          <LogoMark className="h-14 w-14" />
        </m.div>
      </div>
      <m.h2 initial={reducedMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reducedMotion ? 0 : 0.35, delay: reducedMotion ? 0 : 0.12 }} className="mt-3 font-display text-3xl font-semibold">{t('authWelcomeBack')}</m.h2>
      <p className="mt-2 text-sm text-teal-100">{t('authLoginSuccessDescription')}</p>
    </div>
  </m.div>;
}

export function LoginPage() {
  return <GuestOnly><LoginForm /></GuestOnly>;
}

function LoginForm() {
  const { login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const summaryRef = useRef<HTMLDivElement>(null);
  const completionTimer = useRef<number | null>(null);
  const [showSummary, setShowSummary] = useState(false);
  const [loginComplete, setLoginComplete] = useState(false);
  const { register, handleSubmit, setError, clearErrors, formState, setValue } = useForm<LoginInput>({ defaultValues: { email: '', password: '' } });

  const fieldErrors = useMemo(() => [formState.errors.email?.message, formState.errors.password?.message].filter((value): value is string => Boolean(value)), [formState.errors]);
  const summaryErrors = [...fieldErrors, formState.errors.root?.server?.message].filter((value): value is string => Boolean(value));
  useEffect(() => { if (showSummary) summaryRef.current?.focus(); }, [showSummary, formState.submitCount]);
  useEffect(() => () => { if (completionTimer.current !== null) window.clearTimeout(completionTimer.current); }, []);

  const finishLogin = (role: 'customer' | 'admin') => {
    setLoginComplete(true);
    completionTimer.current = window.setTimeout(() => {
      navigate(getPostAuthPath(role, location.search), { replace: true });
    }, reducedMotion ? 0 : 900);
  };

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
      finishLogin(user.role);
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
        finishLogin(user.role);
      } catch {
        setError('root.server', { type: 'server', message: t('authIncorrectCredentials') });
        setShowSummary(true);
      }
    })();
  };

  return <>
  <AuthFrame title={t('authLoginTitle')} description={t('authLoginDescription')} footer={<Link className="font-semibold text-teal-700 underline decoration-signal-500 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" to={`/register${getPreservedAuthSearch(location.search)}`}>{t('authNeedAccount')}</Link>}>
    {new URLSearchParams(location.search).has('google_error') && <p role="alert" className="mb-4 rounded-xl border border-waste-infectious/30 bg-waste-infectious/5 p-3 text-sm text-waste-infectious">{t(new URLSearchParams(location.search).get('google_error') === 'rate_limited' ? 'authGoogleRateLimited' : 'authGoogleFailed')}</p>}
    <form noValidate onSubmit={onSubmit} className="grid gap-3 [&_input]:transition-colors [&_input]:hover:border-teal-700/60 [&_input:focus-visible]:ring-teal-700">
      <FormErrorSummary errors={showSummary ? summaryErrors : []} summaryRef={summaryRef} />
      <Input {...register('email')} label={t('authEmail')} type="email" autoComplete="email" required error={formState.errors.email?.message} />
      <PasswordField label={t('authPassword')} autoComplete="current-password" error={formState.errors.password?.message} registerProps={register('password')} />
      <Button type="submit" size="lg" loading={formState.isSubmitting} disabled={formState.isSubmitting} className="mt-1 w-full border-teal-700 bg-gradient-to-r from-teal-700 to-emerald-600 text-white shadow-lg shadow-teal-700/20 hover:from-teal-800 hover:to-emerald-700">{t('authLoginAction')}</Button>
    </form>
    <GoogleSignIn search={location.search} />
    {import.meta.env.VITE_USE_MOCK === 'true' && <div className="mt-6 border-t border-mist-100 pt-5">
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">{t('authDemoHeading')}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" disabled={formState.isSubmitting} onClick={() => quickLogin('admin@medwaste.test')}>{t('authDemoAdmin')}</Button>
        <Button type="button" size="sm" variant="outline" disabled={formState.isSubmitting} onClick={() => quickLogin('mariam@nileclinic.medwaste.test')}>{t('authDemoActiveCustomer')}</Button>
        <Button type="button" size="sm" variant="outline" disabled={formState.isSubmitting} onClick={() => quickLogin('omar@gardencity.medwaste.test')}>{t('authDemoPendingCustomer')}</Button>
      </div>
    </div>}
  </AuthFrame>
  {loginComplete && <LoginSuccessOverlay />}
  </>;
}

export function RegisterPage() {
  return <GuestOnly><RegisterForm /></GuestOnly>;
}

export function GoogleFinishPage() {
  const { status, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const next = getSafeNextPath(new URLSearchParams(location.search).get('next')) ?? '/app';
  const pending = useQuery({ queryKey: ['auth', 'google', 'pending'], queryFn: getGooglePendingProfile, enabled: status === 'unauthenticated', retry: false });
  const { register, handleSubmit, setValue, formState } = useForm<{ facilityName: string; contactName: string; phone: string }>({ defaultValues: { facilityName: '', contactName: '', phone: '' } });
  const [submitError, setSubmitError] = useState(false);
  useEffect(() => { if (status === 'authenticated' && user) navigate(next, { replace: true }); }, [status, user, next, navigate]);
  useEffect(() => { if (pending.data?.contactName) setValue('contactName', pending.data.contactName); }, [pending.data?.contactName, setValue]);
  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(false);
    try {
      await completeGoogleProfile(values);
      window.location.replace(next);
    } catch { setSubmitError(true); }
  });
  return <AuthFrame title={t('authGoogleSetupTitle')} description={t('authGoogleSetupDescription')} footer={<Link to="/login" className="font-semibold text-teal-700 underline underline-offset-4">{t('authBackToLogin')}</Link>}>
    {status === 'loading' || status === 'authenticated' || pending.isPending ? <p role="status" className="text-sm text-slate-500">{t('authLoading')}</p>
      : pending.isError ? <p role="alert" className="rounded-xl border border-waste-infectious/30 bg-waste-infectious/5 p-3 text-sm text-waste-infectious">{t('authGoogleFailed')}</p>
        : <form noValidate onSubmit={onSubmit} className="grid gap-3">
          <p className="break-all rounded-xl bg-white-50 p-3 text-sm text-slate-500">{pending.data.email}</p>
          <Input {...register('facilityName', { required: t('authErrorRequired') })} label={t('authFacilityName')} autoComplete="organization" required error={formState.errors.facilityName?.message} />
          <Input {...register('contactName', { required: t('authErrorRequired') })} label={t('authContactName')} autoComplete="name" required error={formState.errors.contactName?.message} />
          <Input {...register('phone', { required: t('authErrorRequired'), minLength: { value: 5, message: t('authErrorPhoneInvalid') } })} label={t('authPhone')} type="tel" autoComplete="tel" required error={formState.errors.phone?.message} />
          {submitError && <p role="alert" className="text-sm text-waste-infectious">{t('authGoogleSetupFailed')}</p>}
          <Button type="submit" size="lg" loading={formState.isSubmitting} disabled={formState.isSubmitting} className="w-full">{t('authGoogleComplete')}</Button>
        </form>}
  </AuthFrame>;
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
    <form noValidate onSubmit={onSubmit} className="grid gap-3 [&_input]:transition-colors [&_input]:hover:border-teal-700/60 [&_input:focus-visible]:ring-teal-700">
      <FormErrorSummary errors={showSummary ? summaryErrors : []} summaryRef={summaryRef} />
      <Input {...register('facilityName')} label={t('authFacilityName')} autoComplete="organization" required error={formState.errors.facilityName?.message} />
      <Input {...register('contactName')} label={t('authContactName')} autoComplete="name" required error={formState.errors.contactName?.message} />
      <Input {...register('email')} label={t('authEmail')} type="email" autoComplete="email" required error={formState.errors.email?.message} />
      <Input {...register('phone')} label={t('authPhone')} type="tel" autoComplete="tel" required error={formState.errors.phone?.message} />
      <PasswordField label={t('authPassword')} autoComplete="new-password" error={formState.errors.password?.message} registerProps={register('password')} />
      <PasswordField label={t('authConfirmPassword')} autoComplete="new-password" error={formState.errors.confirmPassword?.message} registerProps={register('confirmPassword')} />
      <Button type="submit" size="lg" loading={formState.isSubmitting} disabled={formState.isSubmitting} className="mt-1 w-full border-teal-700 bg-gradient-to-r from-teal-700 to-emerald-600 text-white shadow-lg shadow-teal-700/20 hover:from-teal-800 hover:to-emerald-700">{t('authRegisterAction')}</Button>
    </form>
    <GoogleSignIn search={location.search} />
  </AuthFrame>;
}
