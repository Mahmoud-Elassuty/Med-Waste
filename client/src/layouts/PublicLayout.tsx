import { Outlet } from 'react-router-dom';
import { Navbar } from '../components/brand/Navbar';
import { Footer } from '../components/brand/Footer';
import { useCurrentUser } from '../lib/auth/useCurrentUser';
import { useCartCount } from '../lib/cart';

/** Public shell with route-declared hero navigation state and full footer. */
export function PublicLayout() {
  const currentUser = useCurrentUser();
  const cartCount = useCartCount();
  return <><Navbar isAuthenticated={Boolean(currentUser)} role={currentUser?.role} cartCount={cartCount} /><main id="main-content" tabIndex={-1}><Outlet /></main><Footer /></>;
}
