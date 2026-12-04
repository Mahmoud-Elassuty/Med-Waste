import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { m, useReducedMotion } from 'motion/react';
import { Navbar } from '../components/brand/Navbar';
import { Footer } from '../components/brand/Footer';
import { CartDrawer } from '../components/shop/CartDrawer';
import { NotificationBell } from '../components/dashboard/NotificationBell';
import { useProducts } from '../hooks';
import { useAuth } from '../lib/auth/AuthProvider';
import { OPEN_CART_EVENT, useCart, useCartCount } from '../lib/cart';
import type { ProductPublicDTO } from '@medwaste/shared';
import { MotionProvider } from '../lib/motion/MotionProvider';
import { useLocale } from '../lib/i18n/LocaleProvider';

/** Public shell with route-declared hero navigation state and full footer. */
export function PublicLayout() {
  const { user, status, logout } = useAuth();
  const location = useLocation();
  const cartCount = useCartCount();
  const [cartOpen, setCartOpen] = useState(false);
  const reducedMotion = useReducedMotion();
  const { locale } = useLocale();

  useEffect(() => {
    const openSharedCart = () => setCartOpen(true);
    window.addEventListener(OPEN_CART_EVENT, openSharedCart);
    return () => {
      window.removeEventListener(OPEN_CART_EVENT, openSharedCart);
    };
  }, []);

  useEffect(() => {
    setCartOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if ((location.state as { openCart?: boolean } | null)?.openCart) setCartOpen(true);
  }, [location.state]);

  return <>
    <Navbar
      isAuthenticated={Boolean(user)}
      authLoading={status === 'loading'}
      role={user?.role}
      accountName={user?.role === 'admin' ? 'Admin' : user?.name}
      accountEmail={user?.email}
      notificationAction={user?.role === 'customer' ? <NotificationBell variant="public" /> : undefined}
      onSignOut={() => { void logout(); }}
      cartCount={cartCount}
    />
    {location.pathname.startsWith('/shop')
      ? <main key={`${location.pathname}-${locale}`} id="main-content" data-public-shell tabIndex={-1}><Outlet /></main>
      : <MotionProvider><m.main key={`${location.pathname}-${locale}`} id="main-content" data-public-shell tabIndex={-1} initial={reducedMotion ? false : { opacity: 0.96 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}><Outlet /></m.main></MotionProvider>}
    <Footer />
    {cartOpen && <PublicCartDrawer onOpenChange={setCartOpen} />}
  </>;
}

function PublicCartDrawer({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
  const { data, isLoading, isError, refetch } = useProducts();
  const cart = useCart();
  const products = data ?? [];
  const setQuantity = (product: ProductPublicDTO, quantity: number) => cart.setQty(product.sku, quantity);

  return <CartDrawer
    open
    onOpenChange={onOpenChange}
    items={cart.items}
    products={products}
    onAdd={(product) => cart.add(product.sku)}
    onSetQuantity={setQuantity}
    onRemove={(product) => cart.remove(product.sku)}
    onClear={cart.clear}
    loading={isLoading}
    error={isError}
    onRetry={() => { void refetch(); }}
  />;
}
