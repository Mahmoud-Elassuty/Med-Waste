import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar } from '../components/brand/Navbar';
import { Footer } from '../components/brand/Footer';
import { CartDrawer } from '../components/shop/CartDrawer';
import { useProducts, useProfile } from '../hooks';
import { useAuth } from '../lib/auth/AuthProvider';
import { OPEN_CART_EVENT, useCart, useCartCount } from '../lib/cart';
import type { ProductPublicDTO } from '@medwaste/shared';

/** Public shell with route-declared hero navigation state and full footer. */
export function PublicLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const customerProfile = useProfile(user?.role === 'customer');
  const cartCount = useCartCount();
  const [cartOpen, setCartOpen] = useState(false);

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

  usePublicScrollMotion(location.pathname);

  return <>
    <Navbar
      isAuthenticated={Boolean(user)}
      role={user?.role}
      accountName={user?.role === 'admin' ? 'Admin' : customerProfile.data?.facilityName ?? user?.name}
      accountEmail={user?.email}
      onSignOut={() => { void logout(); }}
      cartCount={cartCount}
    />
    <main id="main-content" data-public-shell tabIndex={-1}><Outlet /></main>
    <Footer />
    {cartOpen && <PublicCartDrawer onOpenChange={setCartOpen} />}
  </>;
}

/** Public page section reveals; dashboard layouts never mount this observer. */
function usePublicScrollMotion(pathname: string) {
  useEffect(() => {
    const main = document.getElementById('main-content');
    const motionPreference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!main || motionPreference?.matches || typeof IntersectionObserver === 'undefined') return;

    const sections = new WeakSet<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.removeAttribute('data-public-motion-pending');
        entry.target.setAttribute('data-public-motion-visible', '');
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.04, rootMargin: '0px 0px 120px 0px' });

    const decorateSections = () => {
      const sectionsOnPage = Array.from(main.querySelectorAll('section')).filter((section) => (
        !section.parentElement?.closest('section') && section.id !== 'top' && !section.hasAttribute('data-reserves-space')
      ));
      sectionsOnPage.forEach((section, index) => {
        if (sections.has(section)) return;
        sections.add(section);
        section.setAttribute('data-public-motion', index % 2 === 0 ? 'from-left' : 'from-right');
        if (section.getBoundingClientRect().top > window.innerHeight + 80) {
          section.setAttribute('data-public-motion-pending', '');
          observer.observe(section);
        } else {
          section.setAttribute('data-public-motion-visible', '');
        }
      });
    };

    decorateSections();
    const mutations = new MutationObserver(decorateSections);
    mutations.observe(main, { childList: true, subtree: true });
    const revealFocusedSection = (event: FocusEvent) => {
      const target = event.target;
      if (target instanceof Element) {
        const section = target.closest('section[data-public-motion]');
        section?.removeAttribute('data-public-motion-pending');
        section?.setAttribute('data-public-motion-visible', '');
      }
    };
    main.addEventListener('focusin', revealFocusedSection);

    return () => {
      mutations.disconnect();
      observer.disconnect();
      main.removeEventListener('focusin', revealFocusedSection);
    };
  }, [pathname]);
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
