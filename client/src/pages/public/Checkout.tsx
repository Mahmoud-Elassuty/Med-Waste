import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faCircleCheck, faCreditCard, faLock, faShieldHalved } from '@fortawesome/free-solid-svg-icons';
import { useForm } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { createGuestOrderInputSchema, createOrderInputSchema, type Order } from '@medwaste/shared';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Container } from '../../components/ui/Container';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Textarea } from '../../components/ui/Textarea';
import { useChooseSubscription, useCreateGuestOrder, useCreateOrder, usePlans, useProfile, useProducts, useSubscription } from '../../hooks';
import { cartStore, useCart } from '../../lib/cart';
import { ProductImage } from '../../components/shop/ShopProductCard';
import { formatShopMoney, calculateCartSubtotal } from '../../lib/shop/logic';
import { t } from '../../lib/i18n';
import { formatMoney } from '../../lib/format';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../lib/auth/AuthProvider';
import { RequireRole } from '../../routes/AuthGuards';
import { createStripeOrder, createStripePlan, getPaymentConfig, getPaymentSessionStatus, redirectToStripe } from '../../lib/payments';

type CheckoutFormValues = { shippingAddress: string; city: string; notes: string; name: string; facility: string; email: string; phone: string };
const checkoutFieldsSchema = createOrderInputSchema.pick({ shippingAddress: true, city: true, notes: true });
const guestContactSchema = createGuestOrderInputSchema.shape.guestContact;

function CheckoutSteps({ plan = false }: { plan?: boolean }) {
  return <ol className="mt-6 grid grid-cols-3 gap-2 rounded-2xl border border-mist-100 bg-white p-2 text-center text-[11px] font-semibold text-slate-500 sm:text-sm" aria-label={t('checkoutStepsLabel')}>
    {[t(plan ? 'checkoutStepPlan' : 'checkoutStepDelivery'), t('checkoutStepReview'), t('checkoutStepPayment')].map((label, index) =>
      <li key={label} className={`flex min-w-0 items-center justify-center gap-2 rounded-xl px-2 py-2.5 ${index === 2 ? 'bg-teal-700 text-white' : 'bg-white-50 text-ink-900'}`}>
        <span className={`grid size-5 shrink-0 place-items-center rounded-full text-[10px] ${index === 2 ? 'bg-signal-500 text-ink-900' : 'bg-mist-100 text-teal-700'}`}>{index + 1}</span>
        <span className="truncate">{label}</span>
      </li>)}
  </ol>;
}

function PaymentMethodPanel({ mode }: { mode: 'test' | 'live' | 'unconfigured' }) {
  const connected = mode !== 'unconfigured';
  return <div className="overflow-hidden rounded-2xl border border-mist-100 bg-white">
    <div className="flex items-center gap-3 p-4 sm:p-5">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-mist-100 text-teal-700"><FontAwesomeIcon icon={faCreditCard} aria-hidden="true" /></span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink-900">{t(connected ? 'checkoutStripeMethod' : 'checkoutSubscriptionDemoMethod')}</p>
        <p className="mt-0.5 text-xs text-slate-500">{t(connected ? 'checkoutStripeHosted' : 'checkoutDemoHosted')}</p>
      </div>
      <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${mode === 'live' ? 'bg-teal-700 text-white' : 'bg-signal-500/25 text-ink-900'}`}>{t(mode === 'live' ? 'checkoutLiveBadge' : mode === 'test' ? 'checkoutTestBadge' : 'checkoutDemoBadge')}</span>
    </div>
    <p className="border-t border-mist-100 bg-white-50 px-4 py-3 text-xs leading-5 text-slate-500 sm:px-5">{t(mode === 'test' ? 'checkoutStripeTestNotice' : mode === 'live' ? 'checkoutStripeLiveNotice' : 'checkoutDemoNotice')}</p>
  </div>;
}

export function CheckoutPage() {
  const [searchParams] = useSearchParams();
  const planCode = searchParams.get('plan');
  const sessionId = searchParams.get('session_id');
  if (searchParams.get('payment') === 'success' && sessionId) return <PaymentReturn sessionId={sessionId} />;
  return planCode ? <RequireRole role="customer"><SubscriptionCheckout planCode={planCode} /></RequireRole> : <ProductCheckout />;
}

function PaymentReturn({ sessionId }: { sessionId: string }) {
  const { status, user } = useAuth();
  const cleared = useRef(false);
  const session = useQuery({ queryKey: ['payment-session', sessionId], queryFn: () => getPaymentSessionStatus(sessionId),
    refetchInterval: (query) => query.state.data?.status === 'pending' || query.state.data?.status === 'refund_pending' ? 2000 : false });
  useEffect(() => {
    if (session.data?.status !== 'paid' || session.data.kind !== 'order' || cleared.current) return;
    const key = `medwaste-checkout-cart:${sessionId}`;
    let savedOwner: string | null = null;
    try { savedOwner = sessionStorage.getItem(key); } catch { /* Storage can be disabled. */ }
    if (savedOwner === 'cleared') { cleared.current = true; return; }
    if (savedOwner === null && status === 'loading') return;
    const checkoutOwner = savedOwner === null ? user?.id ?? null : savedOwner === 'guest' ? null : savedOwner;
    cartStore.clearForOwner(checkoutOwner);
    try { sessionStorage.setItem(key, 'cleared'); } catch { /* The in-memory cart is already clear. */ }
    cleared.current = true;
  }, [session.data?.kind, session.data?.status, sessionId, status, user?.id]);
  const paid = session.data?.status === 'paid';
  const failed = session.isError || session.data?.status === 'failed' || session.data?.status === 'refunded';
  return <section className="min-h-[60vh] bg-white-50 py-12"><Container><Card className="mx-auto grid max-w-3xl gap-4 p-6 sm:p-8">
    {paid && <FontAwesomeIcon icon={faCircleCheck} className="text-5xl text-teal-700" aria-hidden="true" />}
    <h1 className="font-display text-3xl font-semibold text-ink-900">{t(paid ? 'checkoutStripePaidTitle' : failed ? 'checkoutStripeFailedTitle' : 'checkoutStripePendingTitle')}</h1>
    <p role="status" className="text-sm leading-6 text-slate-500">{t(paid ? session.data?.kind === 'plan' ? 'checkoutStripePlanPaid' : 'checkoutStripeOrderPaid'
      : failed ? 'checkoutStripeFailed' : 'checkoutStripePending')}</p>
    {paid && session.data?.orderNumber && <p className="font-mono text-sm font-semibold text-teal-700">{session.data.orderNumber}</p>}
    <Button to={session.data?.kind === 'plan' ? '/app/subscription' : '/shop'} variant="outline" className="justify-self-start">{t(session.data?.kind === 'plan' ? 'checkoutBackToSubscription' : 'checkoutBrowseShop')}</Button>
  </Card></Container></section>;
}

function SubscriptionCheckout({ planCode }: { planCode: string }) {
  const navigate = useNavigate();
  const plansQuery = usePlans();
  const subscriptionQuery = useSubscription();
  const chooseSubscription = useChooseSubscription();
  const stripeConfig = useQuery({ queryKey: ['payment-config'], queryFn: getPaymentConfig, staleTime: 60_000 });
  const toast = useToast();
  const [redirecting, setRedirecting] = useState(false);
  const plans = plansQuery.data ?? [];
  const plan = plans.find(({ code }) => code === planCode);
  const currentSubscription = subscriptionQuery.data;
  const loading = plansQuery.isLoading || subscriptionQuery.isLoading;
  const error = plansQuery.isError || subscriptionQuery.isError || stripeConfig.isError || (stripeConfig.data?.mode !== 'unconfigured' && stripeConfig.data?.enabled === false);

  const submitDemoPayment = async () => {
    if (!plan || currentSubscription?.status === 'active' || currentSubscription?.status === 'pending') return;
    if (stripeConfig.data?.enabled) {
      setRedirecting(true);
      try { redirectToStripe((await createStripePlan(plan.code)).url); }
      catch { setRedirecting(false); toast.error(t('checkoutStripeStartFailed')); }
      return;
    }
    try {
      await chooseSubscription.mutateAsync({ packageId: plan.code });
      toast.success(t('checkoutSubscriptionPaymentSuccess'));
      navigate('/app/subscription', { replace: true });
    } catch {
      toast.error(t('checkoutSubscriptionPaymentFailed'));
    }
  };

  if (loading || stripeConfig.isLoading) return <div role="status" aria-label={t('checkoutLoading')} className="min-h-[60vh] bg-white-50 px-5 py-12"><div className="mx-auto max-w-5xl animate-pulse rounded-3xl bg-mist-100 p-10 motion-reduce:animate-none" /></div>;
  if (error) return <section className="min-h-[60vh] bg-white-50 py-12"><Container><div role="alert" className="mx-auto max-w-3xl rounded-3xl border border-mist-100 bg-white p-6"><h1 className="font-display text-3xl font-semibold text-ink-900">{t('checkoutErrorTitle')}</h1><p className="mt-2 text-sm text-slate-500">{t('checkoutErrorDescription')}</p><Button type="button" variant="outline" onClick={() => { void Promise.all([plansQuery.refetch(), subscriptionQuery.refetch()]); }}>{t('checkoutRetry')}</Button></div></Container></section>;
  if (!plan) return <section className="min-h-[60vh] bg-white-50 py-12"><Container><Card className="mx-auto max-w-3xl"><EmptyState title={t('checkoutPlanUnavailable')} description={t('checkoutPlanUnavailableDescription')} action={<Button to="/app/subscription">{t('customerViewSubscription')}</Button>} /></Card></Container></section>;
  if (currentSubscription?.status === 'pending' || currentSubscription?.status === 'active') return <section className="min-h-[60vh] bg-white-50 py-12"><Container><Card className="mx-auto grid max-w-3xl gap-4 p-6 sm:p-8"><FontAwesomeIcon icon={faCircleCheck} className="text-4xl text-teal-700" aria-hidden="true" /><h1 className="font-display text-3xl font-semibold text-ink-900">{t(currentSubscription.status === 'pending' ? 'checkoutSubscriptionPendingTitle' : 'checkoutSubscriptionActiveTitle')}</h1><p className="text-sm leading-6 text-slate-500">{t(currentSubscription.status === 'pending' ? 'checkoutSubscriptionPendingDescription' : 'checkoutSubscriptionActiveDescription')}</p><Button to="/app/subscription" variant="outline" className="justify-self-start">{t('customerViewSubscription')}</Button></Card></Container></section>;

  return <section className="bg-white-50 py-8 sm:py-12">
    <Container>
      <div className="mx-auto max-w-5xl">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-teal-700">{t(stripeConfig.data?.enabled ? 'checkoutStripeEyebrow' : 'checkoutSubscriptionEyebrow')}</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 sm:text-4xl">{t('checkoutSubscriptionTitle')}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{t(stripeConfig.data?.enabled ? 'checkoutStripePlanSubtitle' : 'checkoutSubscriptionSubtitle')}</p>
        <CheckoutSteps plan />

        <div className="mt-5 grid min-w-0 gap-5 lg:grid-cols-[1fr_0.9fr] lg:items-start">
          <Card className="grid content-start gap-5 p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-ink-900"><span className="grid size-8 place-items-center rounded-lg bg-mist-100 font-sans text-xs text-teal-700">01</span>{t('checkoutSubscriptionPlanHeading')}</h2>
            <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-mist-100 bg-white-50 p-4">
              <div><p className="font-semibold text-ink-900">{plan.name}</p><p className="mt-1 text-sm text-slate-500">{t('customerMonth')}</p></div>
              <strong className="font-display text-2xl tabular-nums text-ink-900">{formatMoney(plan.priceMonthly)}</strong>
            </div>
            <p className="text-sm leading-6 text-slate-500">{t('customerActivationReview')}</p>
          </Card>

          <Card className="grid content-start gap-5 border-t-4 border-t-signal-500 p-5 sm:p-6 lg:sticky lg:top-24">
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-ink-900"><span className="grid size-8 place-items-center rounded-lg bg-mist-100 font-sans text-xs text-teal-700">02</span>{t('checkoutSubscriptionPaymentHeading')}</h2>
            {new URLSearchParams(window.location.search).get('payment') === 'cancelled' && <p role="status" className="rounded-xl border border-mist-100 bg-white p-3 text-sm text-ink-900">{t('checkoutStripeCancelled')}</p>}
            <PaymentMethodPanel mode={stripeConfig.data?.mode ?? 'unconfigured'} />
            <div className="flex items-center justify-between gap-3 border-t border-mist-100 pt-4"><span className="text-sm text-slate-500">{t('checkoutTotalDue')}</span><strong className="font-display text-2xl tabular-nums text-ink-900">{formatMoney(plan.priceMonthly)}</strong></div>
            <Button type="button" size="lg" className="w-full" trailingIcon={faArrowRight} disabled={chooseSubscription.isPending || redirecting} loading={chooseSubscription.isPending || redirecting} onClick={() => void submitDemoPayment()}>{t(stripeConfig.data?.enabled ? stripeConfig.data.mode === 'test' ? 'checkoutStripeTestPay' : 'checkoutStripePay' : 'checkoutSubscriptionConfirmPayment')}</Button>
            {stripeConfig.data?.enabled && <p className="flex items-start gap-2 text-xs leading-5 text-slate-500"><FontAwesomeIcon icon={faLock} className="mt-0.5 text-teal-700" aria-hidden="true" />{t('checkoutStripeSecurity')}</p>}
            <Button to="/app/subscription" variant="outline" className="w-full">{t('checkoutBackToSubscription')}</Button>
          </Card>
        </div>
      </div>
    </Container>
  </section>;
}

function ProductCheckout() {
  const navigate = useNavigate();
  const { user, status } = useAuth();
  const isCustomer = status === 'authenticated' && user?.role === 'customer';
  const cart = useCart();
  const productsQuery = useProducts();
  const profileQuery = useProfile(isCustomer);
  const createOrder = useCreateOrder();
  const createGuestOrder = useCreateGuestOrder();
  const stripeConfig = useQuery({ queryKey: ['payment-config'], queryFn: getPaymentConfig, staleTime: 60_000 });
  const [guestOrderPlaced, setGuestOrderPlaced] = useState<Order | null>(null);
  const [redirecting, setRedirecting] = useState(false);
  const { register, handleSubmit, reset, setError, formState } = useForm<CheckoutFormValues>({
    defaultValues: { shippingAddress: '', city: '', notes: '', name: '', facility: '', email: '', phone: '' },
  });
  const products = productsQuery.data ?? [];
  const rows = useMemo(() => cart.items.map((item) => ({
    item,
    product: products.find(({ sku }) => sku === item.productId),
  })), [cart.items, products]);
  const missingProducts = rows.some(({ product }) => !product);
  const subtotal = calculateCartSubtotal(cart.items, products);

  useEffect(() => {
    const profile = profileQuery.data;
    if (!profile || formState.isDirty) return;
    reset({ shippingAddress: profile.address ?? '', city: profile.city ?? '', notes: '' });
  }, [formState.isDirty, profileQuery.data, reset]);

  const onSubmit = handleSubmit(async (values) => {
    const parsed = checkoutFieldsSchema.safeParse({ shippingAddress: values.shippingAddress, city: values.city, notes: values.notes });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === 'shippingAddress' || field === 'city' || field === 'notes') {
          setError(field, { type: 'schema', message: field === 'city' ? t('checkoutCityInvalid') : field === 'shippingAddress' ? t('checkoutAddressInvalid') : t('checkoutNotesInvalid') });
        }
      }
      return;
    }
    const guestContact = isCustomer ? null : guestContactSchema.safeParse({ name: values.name, facility: values.facility, email: values.email, phone: values.phone });
    if (guestContact && !guestContact.success) {
      for (const issue of guestContact.error.issues) {
        const field = issue.path[0];
        if (field === 'name' || field === 'facility' || field === 'email' || field === 'phone') {
          const message = field === 'name' ? t('checkoutNameInvalid') : field === 'facility' ? t('checkoutFacilityInvalid') : field === 'email' ? t('checkoutEmailInvalid') : t('checkoutPhoneInvalid');
          setError(field, { type: 'schema', message });
        }
      }
      return;
    }
    const items = rows.flatMap(({ item, product }) => product ? [{ productId: item.productId, quantity: item.qty }] : []);
    if (!items.length || missingProducts) {
      setError('root.server', { type: 'server', message: t('checkoutProductsUnavailable') });
      return;
    }
    try {
      if (stripeConfig.data?.enabled) {
        setRedirecting(true);
        const session = isCustomer
          ? await createStripeOrder({ items, ...parsed.data }, true)
          : await createStripeOrder({ items, ...parsed.data, guestContact: guestContact!.data }, false);
        try { sessionStorage.setItem(`medwaste-checkout-cart:${session.sessionId}`, isCustomer && user ? user.id : 'guest'); }
        catch { /* Checkout still works without session storage. */ }
        redirectToStripe(session.url);
        return;
      }
      const order = isCustomer
        ? await createOrder.mutateAsync({ items, ...parsed.data })
        : await createGuestOrder.mutateAsync({ items, ...parsed.data, guestContact: guestContact!.data });
      cart.clear();
      if (isCustomer) navigate(`/app/orders/${encodeURIComponent(order.id)}`, { replace: true, state: { demoPaid: true } });
      else setGuestOrderPlaced(order);
    } catch {
      setRedirecting(false);
      setError('root.server', { type: 'server', message: t('checkoutCreateFailed') });
    }
  });

  if (guestOrderPlaced) return <section className="min-h-[60vh] bg-white-50 py-12"><Container><Card className="mx-auto grid max-w-3xl gap-4 p-6 sm:p-8"><FontAwesomeIcon icon={faCircleCheck} className="text-5xl text-teal-700" aria-hidden="true" /><p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-teal-700">{t('checkoutEyebrow')}</p><h1 className="font-display text-3xl font-semibold text-ink-900">{t('checkoutGuestSuccessTitle')}</h1><p className="text-sm leading-6 text-slate-500">{t('checkoutDemoComplete')}</p><p className="text-sm leading-6 text-slate-500">{t('checkoutGuestSuccessDescription').replace('{number}', guestOrderPlaced.number)}</p><Button to="/shop" className="justify-self-start">{t('checkoutBrowseShop')}</Button></Card></Container></section>;
  if (productsQuery.isLoading || stripeConfig.isLoading || (isCustomer && profileQuery.isLoading)) {
    return <div role="status" aria-label={t('checkoutLoading')} className="min-h-[60vh] bg-white-50 px-5 py-12"><div className="mx-auto max-w-5xl animate-pulse rounded-3xl bg-mist-100 p-10 motion-reduce:animate-none" /></div>;
  }
  if (productsQuery.isError || stripeConfig.isError || (stripeConfig.data?.mode !== 'unconfigured' && stripeConfig.data?.enabled === false)) {
    return <section className="min-h-[60vh] bg-white-50 py-12"><Container><div role="alert" className="mx-auto max-w-3xl rounded-3xl border border-mist-100 bg-white p-6"><h1 className="font-display text-3xl font-semibold text-ink-900">{t('checkoutErrorTitle')}</h1><p className="mt-2 text-sm text-slate-500">{t('checkoutErrorDescription')}</p><Button type="button" variant="outline" onClick={() => { void productsQuery.refetch(); }}>{t('checkoutRetry')}</Button></div></Container></section>;
  }
  if (cart.items.length === 0) {
    return <section className="min-h-[60vh] bg-white-50 py-12"><Container><h1 className="sr-only">{t('checkoutTitle')}</h1><Card className="mx-auto max-w-3xl"><EmptyState title={t('checkoutEmptyTitle')} description={t('checkoutEmptyDescription')} action={<Button to="/shop">{t('checkoutBrowseShop')}</Button>} /></Card></Container></section>;
  }

  return <section className="bg-white-50 py-8 sm:py-12">
    <Container>
      <div className="mx-auto max-w-5xl">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-teal-700">{t(stripeConfig.data?.enabled ? 'checkoutStripeEyebrow' : 'checkoutEyebrow')}</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 sm:text-4xl">{t('checkoutTitle')}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">{t(stripeConfig.data?.enabled ? 'checkoutStripeOrderSubtitle' : 'checkoutSubtitle')}</p>
        <CheckoutSteps />

        <form noValidate onSubmit={onSubmit} className="mt-5 grid min-w-0 gap-5 lg:grid-cols-[1fr_0.9fr] lg:items-start">
          <Card className="grid content-start gap-4 p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-ink-900"><span className="grid size-8 place-items-center rounded-lg bg-mist-100 font-sans text-xs text-teal-700">01</span>{t('checkoutDeliveryHeading')}</h2>
            {new URLSearchParams(window.location.search).get('payment') === 'cancelled' && <p role="status" className="rounded-xl border border-mist-100 bg-white p-3 text-sm text-ink-900">{t('checkoutStripeCancelled')}</p>}
            {!isCustomer && <>
              <Input label={t('checkoutContactName')} autoComplete="name" required error={formState.errors.name?.message} {...register('name')} />
              <Input label={t('checkoutFacility')} autoComplete="organization" required error={formState.errors.facility?.message} {...register('facility')} />
              <Input label={t('checkoutEmail')} type="email" autoComplete="email" required error={formState.errors.email?.message} {...register('email')} />
              <Input label={t('checkoutPhone')} type="tel" autoComplete="tel" required error={formState.errors.phone?.message} {...register('phone')} />
            </>}
            <Input label={t('checkoutAddress')} autoComplete="street-address" required error={formState.errors.shippingAddress ? t('checkoutAddressInvalid') : undefined} {...register('shippingAddress')} />
            <Input label={t('checkoutCity')} autoComplete="address-level2" required error={formState.errors.city ? t('checkoutCityInvalid') : undefined} {...register('city')} />
            <Textarea label={t('checkoutNotes')} rows={3} error={formState.errors.notes ? t('checkoutNotesInvalid') : undefined} {...register('notes')} />
          </Card>

          <Card className="grid content-start gap-4 border-t-4 border-t-signal-500 p-5 sm:p-6 lg:sticky lg:top-24">
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-ink-900"><span className="grid size-8 place-items-center rounded-lg bg-mist-100 font-sans text-xs text-teal-700">02</span>{t('checkoutReviewHeading')}</h2>
            <ul className="divide-y divide-mist-100">
              {rows.map(({ item, product }) => <li key={item.productId} className="flex min-w-0 items-start justify-between gap-3 py-3 first:pt-0">
                <div className="flex min-w-0 items-start gap-3">
                  {product && <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-mist-100 bg-white-50"><ProductImage product={product} decorative fit="contain" /></div>}
                  <div className="min-w-0"><p className="font-semibold text-ink-900">{product?.name ?? t('checkoutProductMissing')}</p><p className="mt-1 text-xs text-slate-500">{t('checkoutQuantity').replace('{count}', String(item.qty))}</p></div>
                </div>
                <span className="shrink-0 font-mono text-sm tabular-nums text-ink-900">{product ? formatShopMoney(product.price * item.qty) : '—'}</span>
              </li>)}
            </ul>
            <div className="flex items-center justify-between gap-4 border-t border-mist-100 pt-4">
              <span className="text-sm font-medium text-slate-500">{t('checkoutTotalDue')}</span>
              <strong className="font-display text-2xl tabular-nums text-ink-900">{formatShopMoney(subtotal)}</strong>
            </div>
            <PaymentMethodPanel mode={stripeConfig.data?.mode ?? 'unconfigured'} />
            {formState.errors.root?.server && <p role="alert" className="rounded-xl border border-waste-infectious/30 bg-waste-infectious/5 p-3 text-sm text-ink-900">{formState.errors.root.server.message}</p>}
            <Button type="submit" size="lg" className="w-full" trailingIcon={faArrowRight} disabled={missingProducts || createOrder.isPending || createGuestOrder.isPending || redirecting} loading={createOrder.isPending || createGuestOrder.isPending || redirecting}>{t(stripeConfig.data?.enabled ? stripeConfig.data.mode === 'test' ? 'checkoutStripeTestPay' : 'checkoutStripePay' : 'checkoutPlaceDemoOrder')}</Button>
            {stripeConfig.data?.enabled && <p className="flex items-start gap-2 text-xs leading-5 text-slate-500"><FontAwesomeIcon icon={faShieldHalved} className="mt-0.5 text-teal-700" aria-hidden="true" />{t('checkoutStripeSecurity')}</p>}
          </Card>
        </form>
      </div>
    </Container>
  </section>;
}
