import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from '../components/brand/Navbar';
import { Footer } from '../components/brand/Footer';
import { CartDrawer } from '../components/shop/CartDrawer';
import { useProducts } from '../hooks';
import { useCurrentUser } from '../lib/auth/useCurrentUser';
import { useCart, useCartCount } from '../lib/cart';
import type { ProductPublicDTO } from '@medwaste/shared';

/** Public shell with route-declared hero navigation state and full footer. */
export function PublicLayout() {
  const currentUser = useCurrentUser();
  const cartCount = useCartCount();
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    const openNavbarCart = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      if (!event.target.closest('header[data-nav-state] a[href="/app/cart"]')) return;
      event.preventDefault();
      setCartOpen(true);
    };
    document.addEventListener('click', openNavbarCart, true);
    return () => document.removeEventListener('click', openNavbarCart, true);
  }, []);

  return <>
    <Navbar isAuthenticated={Boolean(currentUser)} role={currentUser?.role} cartCount={cartCount} />
    <main id="main-content" tabIndex={-1}><Outlet /></main>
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
    loading={isLoading}
    error={isError}
    onRetry={() => { void refetch(); }}
  />;
}
