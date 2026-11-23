import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { Skeleton } from '../components/ui/Skeleton';

const PublicLayout = lazy(() => import('../layouts/PublicLayout').then(({ PublicLayout: Component }) => ({ default: Component })));
const CustomerLayout = lazy(() => import('../layouts/CustomerLayout').then(({ CustomerLayout: Component }) => ({ default: Component })));
const DriverLayout = lazy(() => import('../layouts/DriverLayout').then(({ DriverLayout: Component }) => ({ default: Component })));
const AdminLayout = lazy(() => import('../layouts/AdminLayout').then(({ AdminLayout: Component }) => ({ default: Component })));
const HomePage = lazy(() => import('../pages/public/Home').then(({ HomePage: Component }) => ({ default: Component })));
const PackagesPage = lazy(() => import('../pages/public/Packages').then(({ PackagesPage: Component }) => ({ default: Component })));
const ShopPage = lazy(() => import('../pages/public/Shop').then(({ ShopPage: Component }) => ({ default: Component })));
const ProductDetailPage = lazy(() => import('../pages/public/ProductDetail').then(({ ProductDetailPage: Component }) => ({ default: Component })));
const WasteGuidePage = lazy(() => import('../pages/public/WasteGuidePage').then(({ WasteGuidePage: Component }) => ({ default: Component })));
const WasteTypePage = lazy(() => import('../pages/public/WasteTypePage').then(({ WasteTypePage: Component }) => ({ default: Component })));
const RoutePlaceholder = lazy(() => import('../pages/public/RoutePlaceholder').then(({ RoutePlaceholder: Component }) => ({ default: Component })));
const NotFoundPage = lazy(() => import('../pages/public/RoutePlaceholder').then(({ NotFoundPage: Component }) => ({ default: Component })));
const CustomerPlaceholder = lazy(() => import('../pages/public/Placeholders').then(({ CustomerPlaceholder: Component }) => ({ default: Component })));
const DriverPlaceholder = lazy(() => import('../pages/public/Placeholders').then(({ DriverPlaceholder: Component }) => ({ default: Component })));
const AdminPlaceholder = lazy(() => import('../pages/public/Placeholders').then(({ AdminPlaceholder: Component }) => ({ default: Component })));
const Styleguide = lazy(() => import('../pages/public/Styleguide').then(({ Styleguide: Component }) => ({ default: Component })));

function RouteFallback() {
  return <div role="status" aria-label="Loading page" className="min-h-[60vh] bg-white-50 px-5 py-12"><div className="mx-auto grid max-w-6xl gap-5"><Skeleton shape="text" className="w-1/4" /><Skeleton shape="text" className="h-12 w-2/3" /><Skeleton className="h-64 w-full" /></div></div>;
}

const lazyRoute = (Component: LazyExoticComponent<ComponentType>) => <Suspense fallback={<RouteFallback />}><Component /></Suspense>;

export const router = createBrowserRouter([
  { element: lazyRoute(PublicLayout), children: [
    { path: '/', element: lazyRoute(HomePage), handle: { hero: true } },
    { path: '/styleguide', element: lazyRoute(Styleguide) },
    { path: '/packages', element: lazyRoute(PackagesPage), handle: { titleKey: 'navPackages' } },
    { path: '/shop', element: lazyRoute(ShopPage), handle: { titleKey: 'navShop' } },
    { path: '/shop/:slug', element: lazyRoute(ProductDetailPage) },
    { path: '/checkout', element: lazyRoute(RoutePlaceholder), handle: { titleKey: 'shopCheckoutTitle' } },
    { path: '/waste-guide', element: lazyRoute(WasteGuidePage), handle: { titleKey: 'navWasteGuide' } },
    { path: '/waste-guide/:key', element: lazyRoute(WasteTypePage) },
    { path: '/about', element: lazyRoute(RoutePlaceholder), handle: { titleKey: 'navAbout' } },
    { path: '/contact', element: lazyRoute(RoutePlaceholder), handle: { titleKey: 'navContact' } },
    { path: '/login', element: lazyRoute(RoutePlaceholder), handle: { titleKey: 'navLogin' } },
    { path: '/register', element: lazyRoute(RoutePlaceholder), handle: { titleKey: 'navGetStarted' } },
    { path: '/terms', element: lazyRoute(RoutePlaceholder), handle: { titleKey: 'footerTerms' } },
    { path: '/privacy', element: lazyRoute(RoutePlaceholder), handle: { titleKey: 'footerPrivacy' } },
    { path: '/medical-waste-policy', element: lazyRoute(RoutePlaceholder), handle: { titleKey: 'footerPolicy' } },
    { path: '/verify', element: lazyRoute(RoutePlaceholder), handle: { titleKey: 'footerVerify' } },
    { path: '*', element: lazyRoute(NotFoundPage) },
  ] },
  { element: lazyRoute(CustomerLayout), children: [
    // TODO(phase-4): wrap in RoleGuard.
    { path: '/app/dashboard', element: lazyRoute(CustomerPlaceholder) },
  ] },
  {
    // TODO(phase-4): wrap in RoleGuard.
    path: '/driver', element: lazyRoute(DriverLayout), children: [{ index: true, element: lazyRoute(DriverPlaceholder) }],
  },
  { path: '/admin', element: lazyRoute(AdminLayout), children: [
    // TODO(phase-4): wrap in RoleGuard.
    { path: 'overview', element: lazyRoute(AdminPlaceholder) },
    { path: '*', element: lazyRoute(AdminPlaceholder) },
  ] },
]);
