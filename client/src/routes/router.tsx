import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import { createBrowserRouter, useLocation } from 'react-router-dom';
import { Skeleton } from '../components/ui/Skeleton';
import { DashboardLoading } from '../components/ui/DashboardLoading';
import { RouteChunkBoundary } from './RouteChunkBoundary';
import { createDashboardChildRoutes } from './dashboardRoutes';
import { AuthProviderRoute } from './AuthProviderRoute';
import { RequireRole } from './AuthGuards';

const PublicLayout = lazy(() => import('../layouts/PublicLayout').then(({ PublicLayout: Component }) => ({ default: Component })));
const CustomerLayout = lazy(() => import('../layouts/CustomerLayout').then(({ CustomerLayout: Component }) => ({ default: Component })));
const AdminLayout = lazy(() => import('../layouts/AdminLayout').then(({ AdminLayout: Component }) => ({ default: Component })));
const HomePage = lazy(() => import('../pages/public/Home').then(({ HomePage: Component }) => ({ default: Component })));
const PackagesPage = lazy(() => import('../pages/public/Packages').then(({ PackagesPage: Component }) => ({ default: Component })));
const ShopPage = lazy(() => import('../pages/public/Shop').then(({ ShopPage: Component }) => ({ default: Component })));
const ProductDetailPage = lazy(() => import('../pages/public/ProductDetail').then(({ ProductDetailPage: Component }) => ({ default: Component })));
const WasteGuidePage = lazy(() => import('../pages/public/WasteGuidePage').then(({ WasteGuidePage: Component }) => ({ default: Component })));
const WasteTypePage = lazy(() => import('../pages/public/WasteTypePage').then(({ WasteTypePage: Component }) => ({ default: Component })));
const ContactPage = lazy(() => import('../pages/public/Contact').then(({ ContactPage: Component }) => ({ default: Component })));
const AboutPage = lazy(() => import('../pages/public/About').then(({ AboutPage: Component }) => ({ default: Component })));
const VerifyManifestPage = lazy(() => import('../pages/public/VerifyManifest').then(({ VerifyManifestPage: Component }) => ({ default: Component })));
const RoutePlaceholder = lazy(() => import('../pages/public/RoutePlaceholder').then(({ RoutePlaceholder: Component }) => ({ default: Component })));
const NotFoundPage = lazy(() => import('../pages/public/RoutePlaceholder').then(({ NotFoundPage: Component }) => ({ default: Component })));
const Styleguide = lazy(() => import('../pages/public/Styleguide').then(({ Styleguide: Component }) => ({ default: Component })));
const DashboardPage = lazy(() => import('../pages/dashboard/DashboardPage').then(({ DashboardPage: Component }) => ({ default: Component })));
const CustomerOverviewPage = lazy(() => import('../pages/dashboard/customer/OverviewPage').then(({ OverviewPage: Component }) => ({ default: Component })));
const CustomerSubscriptionPage = lazy(() => import('../pages/dashboard/customer/SubscriptionPage').then(({ SubscriptionPage: Component }) => ({ default: Component })));
const CustomerPickupsPage = lazy(() => import('../pages/dashboard/customer/PickupsPage').then(({ PickupsPage: Component }) => ({ default: Component })));
const CustomerPickupDetailPage = lazy(() => import('../pages/dashboard/customer/PickupDetailPage').then(({ PickupDetailPage: Component }) => ({ default: Component })));
const CustomerRequestPickupPage = lazy(() => import('../pages/dashboard/customer/RequestPickupPage').then(({ RequestPickupPage: Component }) => ({ default: Component })));
const CustomerOrdersPage = lazy(() => import('../pages/dashboard/customer/OrdersPage').then(({ OrdersPage: Component }) => ({ default: Component })));
const CustomerReportsPage = lazy(() => import('../pages/dashboard/customer/ReportsPage').then(({ ReportsPage: Component }) => ({ default: Component })));
const CustomerOrderDetailPage = lazy(() => import('../pages/dashboard/customer/OrdersPage').then(({ OrderDetailPage: Component }) => ({ default: Component })));
const CustomerSettingsPage = lazy(() => import('../pages/dashboard/customer/SettingsPage').then(({ SettingsPage: Component }) => ({ default: Component })));
const AdminPickupsPage = lazy(() => import('../pages/dashboard/admin/PickupsPage').then(({ AdminPickupsPage: Component }) => ({ default: Component })));
const AdminOverviewPage = lazy(() => import('../pages/dashboard/admin/OverviewPage').then(({ OverviewPage: Component }) => ({ default: Component })));
const AdminProductsPage = lazy(() => import('../pages/dashboard/admin/shop/ProductsPage').then(({ ProductsPage: Component }) => ({ default: Component })));
const AdminOrdersPage = lazy(() => import('../pages/dashboard/admin/shop/OrdersPage').then(({ AdminOrdersPage: Component }) => ({ default: Component })));
const AdminOrderDetailPage = lazy(() => import('../pages/dashboard/admin/shop/OrderDetailPage').then(({ AdminOrderDetailPage: Component }) => ({ default: Component })));
const AdminCustomersPage = lazy(() => import('../pages/dashboard/admin/CustomersPage').then(({ AdminCustomersPage: Component }) => ({ default: Component })));
const AdminCustomerDetailPage = lazy(() => import('../pages/dashboard/admin/CustomerDetailPage').then(({ CustomerDetailPage: Component }) => ({ default: Component })));
const AdminPickupDetailPage = lazy(() => import('../pages/dashboard/admin/PickupDetailPage').then(({ AdminPickupDetailPage: Component }) => ({ default: Component })));
const AdminPickupManifestsPage = lazy(() => import('../pages/dashboard/admin/PickupManifestsPage').then(({ AdminPickupManifestsPage: Component }) => ({ default: Component })));
const AdminPickupManifestModalRoute = lazy(() => import('../pages/dashboard/admin/PickupManifestModalRoute').then(({ PickupManifestModalRoute: Component }) => ({ default: Component })));
const AdminInquiriesPage = lazy(() => import('../pages/dashboard/admin/InquiriesPage').then(({ InquiriesPage: Component }) => ({ default: Component })));
const AdminPackagesPage = lazy(() => import('../pages/dashboard/admin/PackagesPage').then(({ PackagesPage: Component }) => ({ default: Component })));
const AdminSettingsPage = lazy(() => import('../pages/dashboard/admin/SettingsPage').then(({ AdminSettingsPage: Component }) => ({ default: Component })));
const LoginPage = lazy(() => import('../pages/public/AuthPages').then(({ LoginPage: Component }) => ({ default: Component })));
const RegisterPage = lazy(() => import('../pages/public/AuthPages').then(({ RegisterPage: Component }) => ({ default: Component })));
const GoogleFinishPage = lazy(() => import('../pages/public/AuthPages').then(({ GoogleFinishPage: Component }) => ({ default: Component })));
const CheckoutPage = lazy(() => import('../pages/public/Checkout').then(({ CheckoutPage: Component }) => ({ default: Component })));

function RouteFallback() {
  const { pathname } = useLocation();
  if (pathname.startsWith('/app') || pathname.startsWith('/admin')) return <DashboardLoading />;
  return <div role="status" aria-label="Loading page" className="min-h-[60vh] bg-white-50 px-5 py-12"><div className="mx-auto grid max-w-6xl gap-5"><Skeleton shape="text" className="w-1/4" /><Skeleton shape="text" className="h-12 w-2/3" /><Skeleton className="h-64 w-full" /></div></div>;
}

function LazyRoute({ Component }: { Component: LazyExoticComponent<ComponentType> }) {
  const location = useLocation();
  return <RouteChunkBoundary key={location.pathname}><Suspense fallback={<RouteFallback />}><Component /></Suspense></RouteChunkBoundary>;
}

const lazyRoute = (Component: LazyExoticComponent<ComponentType>) => <LazyRoute Component={Component} />;

export const router = createBrowserRouter([
  { element: <AuthProviderRoute />, children: [
  { element: lazyRoute(PublicLayout), children: [
    { path: '/', element: lazyRoute(HomePage), handle: { hero: true } },
    { path: '/styleguide', element: lazyRoute(Styleguide) },
    { path: '/packages', element: lazyRoute(PackagesPage), handle: { titleKey: 'navPackages' } },
    { path: '/shop', element: lazyRoute(ShopPage), handle: { titleKey: 'navShop' } },
    { path: '/shop/:slug', element: lazyRoute(ProductDetailPage) },
    { path: '/checkout', element: lazyRoute(CheckoutPage), handle: { titleKey: 'shopCheckoutTitle' } },
    { path: '/waste-guide', element: lazyRoute(WasteGuidePage), handle: { titleKey: 'navWasteGuide' } },
    { path: '/waste-guide/:key', element: lazyRoute(WasteTypePage) },
    { path: '/about', element: lazyRoute(AboutPage), handle: { titleKey: 'navAbout' } },
    { path: '/contact', element: lazyRoute(ContactPage), handle: { titleKey: 'navContact' } },
    { path: '/login', element: lazyRoute(LoginPage), handle: { titleKey: 'navLogin' } },
    { path: '/register', element: lazyRoute(RegisterPage), handle: { titleKey: 'navGetStarted' } },
    { path: '/auth/google/finish', element: lazyRoute(GoogleFinishPage), handle: { titleKey: 'navLogin' } },
    { path: '/terms', element: lazyRoute(RoutePlaceholder), handle: { titleKey: 'footerTerms' } },
    { path: '/privacy', element: lazyRoute(RoutePlaceholder), handle: { titleKey: 'footerPrivacy' } },
    { path: '/medical-waste-policy', element: lazyRoute(RoutePlaceholder), handle: { titleKey: 'footerPolicy' } },
    { path: '/verify', element: lazyRoute(VerifyManifestPage), handle: { titleKey: 'footerVerify' } },
    { path: '/verify/:code', element: lazyRoute(VerifyManifestPage), handle: { titleKey: 'footerVerify' } },
    { path: '*', element: lazyRoute(NotFoundPage) },
  ] },
  { path: '/app', element: <RequireRole role="customer"><CustomerLayout /></RequireRole>, children: createDashboardChildRoutes('customer', lazyRoute(DashboardPage), {
    overview: lazyRoute(CustomerOverviewPage),
    subscription: lazyRoute(CustomerSubscriptionPage),
    pickups: lazyRoute(CustomerPickupsPage),
    pickupDetail: lazyRoute(CustomerPickupDetailPage),
    requestPickup: lazyRoute(CustomerRequestPickupPage),
    orders: lazyRoute(CustomerOrdersPage),
    reports: lazyRoute(CustomerReportsPage),
    orderDetail: lazyRoute(CustomerOrderDetailPage),
    settings: lazyRoute(CustomerSettingsPage),
  }) },
  { path: '/admin', element: <RequireRole role="admin"><AdminLayout /></RequireRole>, children: createDashboardChildRoutes('admin', lazyRoute(DashboardPage), {}, {
    overview: lazyRoute(AdminOverviewPage),
    products: lazyRoute(AdminProductsPage),
    orders: lazyRoute(AdminOrdersPage),
    orderDetail: lazyRoute(AdminOrderDetailPage),
    customers: lazyRoute(AdminCustomersPage),
    customerDetail: lazyRoute(AdminCustomerDetailPage),
    pickups: lazyRoute(AdminPickupsPage),
    pickupDetail: lazyRoute(AdminPickupDetailPage),
    pickupManifests: lazyRoute(AdminPickupManifestsPage),
    pickupManifestModal: lazyRoute(AdminPickupManifestModalRoute),
    inquiries: lazyRoute(AdminInquiriesPage),
    packages: lazyRoute(AdminPackagesPage),
    settings: lazyRoute(AdminSettingsPage),
  }) },
  ] },
]);
