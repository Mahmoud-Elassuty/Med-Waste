import { useEffect, useMemo, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCircleCheck } from '@fortawesome/free-solid-svg-icons';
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
import { useCart } from '../../lib/cart';
import { ProductImage } from '../../components/shop/ShopProductCard';
import { formatShopMoney, calculateCartSubtotal } from '../../lib/shop/logic';
import { t } from '../../lib/i18n';
import { formatMoney } from '../../lib/format';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../lib/auth/AuthProvider';
import { RequireRole } from '../../routes/AuthGuards';
import { DemoPaymentFields, useDemoPayment } from '../../components/checkout/DemoPaymentFields';

type CheckoutFormValues = { shippingAddress: string; city: string; notes: string; name: string; facility: string; email: string; phone: string };
const checkoutFieldsSchema = createOrderInputSchema.pick({ shippingAddress: true, city: true, notes: true });
const guestContactSchema = createGuestOrderInputSchema.shape.guestContact;

export function CheckoutPage() {
  const [searchParams] = useSearchParams();
  const planCode = searchParams.get('plan');
  return planCode ? <RequireRole role="customer"><SubscriptionCheckout planCode={planCode} /></RequireRole> : <ProductCheckout />;
}

function SubscriptionCheckout({ planCode }: { planCode: string }) {
  const navigate = useNavigate();
  const plansQuery = usePlans();
  const subscriptionQuery = useSubscription();
  const chooseSubscription = useChooseSubscription();
  const toast = useToast();
  const payment = useDemoPayment();
  const plans = plansQuery.data ?? [];
  const plan = plans.find(({ code }) => code === planCode);
  const currentSubscription = subscriptionQuery.data;
  const loading = plansQuery.isLoading || subscriptionQuery.isLoading;
  const error = plansQuery.isError || subscriptionQuery.isError;

  const submitDemoPayment = async () => {
    if (!plan || currentSubscription?.status === 'active' || currentSubscription?.status === 'pending') return;
    if (!payment.validate()) return;
    try {
      await chooseSubscription.mutateAsync({ packageId: plan.code });
      payment.clear();
      toast.success(t('checkoutSubscriptionPaymentSuccess'));
      navigate('/app/subscription', { replace: true });
    } catch {
      toast.error(t('checkoutSubscriptionPaymentFailed'));
    }
  };

  if (loading) return <div role="status" aria-label={t('checkoutLoading')} className="min-h-[60vh] bg-white-50 px-5 py-12"><div className="mx-auto max-w-5xl animate-pulse rounded-3xl bg-mist-100 p-10 motion-reduce:animate-none" /></div>;
  if (error) return <section className="min-h-[60vh] bg-white-50 py-12"><Container><div role="alert" className="mx-auto max-w-3xl rounded-3xl border border-mist-100 bg-white p-6"><h1 className="font-display text-3xl font-semibold text-ink-900">{t('checkoutErrorTitle')}</h1><p className="mt-2 text-sm text-slate-500">{t('checkoutErrorDescription')}</p><Button type="button" variant="outline" onClick={() => { void Promise.all([plansQuery.refetch(), subscriptionQuery.refetch()]); }}>{t('checkoutRetry')}</Button></div></Container></section>;
  if (!plan) return <section className="min-h-[60vh] bg-white-50 py-12"><Container><Card className="mx-auto max-w-3xl"><EmptyState title={t('checkoutPlanUnavailable')} description={t('checkoutPlanUnavailableDescription')} action={<Button to="/app/subscription">{t('customerViewSubscription')}</Button>} /></Card></Container></section>;
  if (currentSubscription?.status === 'pending' || currentSubscription?.status === 'active') return <section className="min-h-[60vh] bg-white-50 py-12"><Container><Card className="mx-auto grid max-w-3xl gap-4 p-6 sm:p-8"><FontAwesomeIcon icon={faCircleCheck} className="text-4xl text-teal-700" aria-hidden="true" /><h1 className="font-display text-3xl font-semibold text-ink-900">{t(currentSubscription.status === 'pending' ? 'checkoutSubscriptionPendingTitle' : 'checkoutSubscriptionActiveTitle')}</h1><p className="text-sm leading-6 text-slate-500">{t(currentSubscription.status === 'pending' ? 'checkoutSubscriptionPendingDescription' : 'checkoutSubscriptionActiveDescription')}</p><Button to="/app/subscription" variant="outline" className="justify-self-start">{t('customerViewSubscription')}</Button></Card></Container></section>;

  return <section className="bg-white-50 py-8 sm:py-12">
    <Container>
      <div className="mx-auto max-w-5xl">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-teal-700">{t('checkoutSubscriptionEyebrow')}</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 sm:text-4xl">{t('checkoutSubscriptionTitle')}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{t('checkoutSubscriptionSubtitle')}</p>

        <div className="mt-6 grid min-w-0 gap-5 lg:grid-cols-[1fr_0.9fr]">
          <Card className="grid content-start gap-5 p-5 sm:p-6">
            <h2 className="font-display text-xl font-semibold text-ink-900">{t('checkoutSubscriptionPlanHeading')}</h2>
            <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-mist-100 bg-white-50 p-4">
              <div><p className="font-semibold text-ink-900">{plan.name}</p><p className="mt-1 text-sm text-slate-500">{t('customerMonth')}</p></div>
              <strong className="font-display text-2xl tabular-nums text-ink-900">{formatMoney(plan.priceMonthly)}</strong>
            </div>
            <p className="text-sm leading-6 text-slate-500">{t('customerActivationReview')}</p>
          </Card>

          <Card className="grid content-start gap-5 p-5 sm:p-6">
            <h2 className="font-display text-xl font-semibold text-ink-900">{t('checkoutSubscriptionPaymentHeading')}</h2>
            <div className="rounded-2xl border border-teal-700/20 bg-mist-100 p-4">
              <p className="font-semibold text-ink-900">{t('checkoutSubscriptionDemoMethod')}</p>
              <p className="mt-2 text-sm leading-6 text-slate-500">{t('checkoutSubscriptionDemoNotice')}</p>
            </div>
            <DemoPaymentFields payment={payment} />
            <Button type="button" size="lg" className="w-full" disabled={chooseSubscription.isPending} loading={chooseSubscription.isPending} onClick={() => void submitDemoPayment()}>{t('checkoutSubscriptionConfirmPayment')}</Button>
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
  const [guestOrderPlaced, setGuestOrderPlaced] = useState<Order | null>(null);
  const payment = useDemoPayment();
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
    if (!payment.validate()) return;
    const items = rows.flatMap(({ item, product }) => product ? [{ productId: item.productId, quantity: item.qty }] : []);
    if (!items.length || missingProducts) {
      setError('root.server', { type: 'server', message: t('checkoutProductsUnavailable') });
      return;
    }
    try {
      const order = isCustomer
        ? await createOrder.mutateAsync({ items, ...parsed.data })
        : await createGuestOrder.mutateAsync({ items, ...parsed.data, guestContact: guestContact!.data });
      cart.clear();
      payment.clear();
      if (isCustomer) navigate(`/app/orders/${encodeURIComponent(order.id)}`, { replace: true, state: { demoPaid: true } });
      else setGuestOrderPlaced(order);
    } catch {
      setError('root.server', { type: 'server', message: t('checkoutCreateFailed') });
    }
  });

  if (guestOrderPlaced) return <section className="min-h-[60vh] bg-white-50 py-12"><Container><Card className="mx-auto grid max-w-3xl gap-4 p-6 sm:p-8"><FontAwesomeIcon icon={faCircleCheck} className="text-5xl text-teal-700" aria-hidden="true" /><p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-teal-700">{t('checkoutEyebrow')}</p><h1 className="font-display text-3xl font-semibold text-ink-900">{t('checkoutGuestSuccessTitle')}</h1><p className="text-sm leading-6 text-slate-500">{t('checkoutDemoComplete')}</p><p className="text-sm leading-6 text-slate-500">{t('checkoutGuestSuccessDescription').replace('{number}', guestOrderPlaced.number)}</p><Button to="/shop" className="justify-self-start">{t('checkoutBrowseShop')}</Button></Card></Container></section>;
  if (productsQuery.isLoading || (isCustomer && profileQuery.isLoading)) {
    return <div role="status" aria-label={t('checkoutLoading')} className="min-h-[60vh] bg-white-50 px-5 py-12"><div className="mx-auto max-w-5xl animate-pulse rounded-3xl bg-mist-100 p-10 motion-reduce:animate-none" /></div>;
  }
  if (productsQuery.isError) {
    return <section className="min-h-[60vh] bg-white-50 py-12"><Container><div role="alert" className="mx-auto max-w-3xl rounded-3xl border border-mist-100 bg-white p-6"><h1 className="font-display text-3xl font-semibold text-ink-900">{t('checkoutErrorTitle')}</h1><p className="mt-2 text-sm text-slate-500">{t('checkoutErrorDescription')}</p><Button type="button" variant="outline" onClick={() => { void productsQuery.refetch(); }}>{t('checkoutRetry')}</Button></div></Container></section>;
  }
  if (cart.items.length === 0) {
    return <section className="min-h-[60vh] bg-white-50 py-12"><Container><h1 className="sr-only">{t('checkoutTitle')}</h1><Card className="mx-auto max-w-3xl"><EmptyState title={t('checkoutEmptyTitle')} description={t('checkoutEmptyDescription')} action={<Button to="/shop">{t('checkoutBrowseShop')}</Button>} /></Card></Container></section>;
  }

  return <section className="bg-white-50 py-8 sm:py-12">
    <Container>
      <div className="mx-auto max-w-5xl">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-teal-700">{t('checkoutEyebrow')}</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 sm:text-4xl">{t('checkoutTitle')}</h1>
        <p className="mt-2 text-sm text-slate-500">{t('checkoutSubtitle')}</p>

        <form noValidate onSubmit={onSubmit} className="mt-6 grid min-w-0 gap-5 lg:grid-cols-[1fr_0.9fr]">
          <Card className="grid content-start gap-4 p-5 sm:p-6">
            <h2 className="font-display text-xl font-semibold text-ink-900">{t('checkoutDeliveryHeading')}</h2>
            {!isCustomer && <>
              <Input label={t('checkoutContactName')} autoComplete="name" required error={formState.errors.name?.message} {...register('name')} />
              <Input label={t('checkoutFacility')} autoComplete="organization" required error={formState.errors.facility?.message} {...register('facility')} />
              <Input label={t('checkoutEmail')} type="email" autoComplete="email" required error={formState.errors.email?.message} {...register('email')} />
              <Input label={t('checkoutPhone')} type="tel" autoComplete="tel" required error={formState.errors.phone?.message} {...register('phone')} />
            </>}
            <Input label={t('checkoutAddress')} autoComplete="street-address" required error={formState.errors.shippingAddress ? t('checkoutAddressInvalid') : undefined} {...register('shippingAddress')} />
            <Input label={t('checkoutCity')} autoComplete="address-level2" required error={formState.errors.city ? t('checkoutCityInvalid') : undefined} {...register('city')} />
            <Textarea label={t('checkoutNotes')} rows={3} error={formState.errors.notes ? t('checkoutNotesInvalid') : undefined} {...register('notes')} />
            <p className="rounded-2xl border border-teal-700/15 bg-mist-100 p-4 text-sm leading-6 text-ink-900">{t('checkoutDemoNotice')}</p>
          </Card>

          <Card className="grid content-start gap-4 p-5 sm:p-6">
            <h2 className="font-display text-xl font-semibold text-ink-900">{t('checkoutReviewHeading')}</h2>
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
              <span className="text-sm font-medium text-slate-500">{t('shopSubtotal')}</span>
              <strong className="font-display text-xl tabular-nums text-ink-900">{formatShopMoney(subtotal)}</strong>
            </div>
            <DemoPaymentFields payment={payment} />
            {formState.errors.root?.server && <p role="alert" className="rounded-xl border border-waste-infectious/30 bg-waste-infectious/5 p-3 text-sm text-ink-900">{formState.errors.root.server.message}</p>}
            <Button type="submit" size="lg" className="w-full" disabled={missingProducts || createOrder.isPending || createGuestOrder.isPending} loading={createOrder.isPending || createGuestOrder.isPending}>{t('checkoutPlaceDemoOrder')}</Button>
          </Card>
        </form>
      </div>
    </Container>
  </section>;
}
