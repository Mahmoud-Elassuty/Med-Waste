import { Outlet, useMatches } from 'react-router-dom';
import { Navbar } from '../components/brand/Navbar';
import { Footer } from '../components/brand/Footer';

/** Public shell with route-declared hero navigation state and full footer. */
export function PublicLayout() {
  const hasHero = useMatches().some((match) => Boolean((match.handle as { hero?: boolean } | undefined)?.hero));
  return <><Navbar variant="public" hasHero={hasHero} /><main id="main-content" tabIndex={-1}><Outlet /></main><Footer /></>;
}
