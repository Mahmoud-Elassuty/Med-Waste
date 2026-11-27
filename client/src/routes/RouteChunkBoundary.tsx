import { Component, type ReactNode } from 'react';
import { Button } from '../components/ui/Button';
import { t } from '../lib/i18n';

interface RouteChunkBoundaryProps { children: ReactNode }
interface RouteChunkBoundaryState { hasError: boolean }

/** Keeps a failed lazy route chunk inside the app and gives the user a reload action. */
export class RouteChunkBoundary extends Component<RouteChunkBoundaryProps, RouteChunkBoundaryState> {
  override state: RouteChunkBoundaryState = { hasError: false };

  static getDerivedStateFromError(): RouteChunkBoundaryState {
    return { hasError: true };
  }

  override render() {
    if (this.state.hasError) {
      return <section role="alert" className="grid min-h-[60vh] place-items-center bg-white-50 px-5 py-12 text-center">
        <div className="grid max-w-xl justify-items-center gap-4">
          <h1 className="font-display text-3xl text-ink-900">{t('routeChunkErrorTitle')}</h1>
          <p className="text-slate-500">{t('routeChunkErrorBody')}</p>
          <Button onClick={() => window.location.reload()}>{t('routeChunkReload')}</Button>
        </div>
      </section>;
    }

    return this.props.children;
  }
}
