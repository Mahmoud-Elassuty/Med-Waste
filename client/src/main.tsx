import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import '@fontsource/fraunces/600.css';
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/500.css';
import '@fontsource/manrope/600.css';
import '@fontsource/ibm-plex-mono/500.css';
import './styles/index.css';
import { router } from './routes/router';
import { ToastProvider } from './components/ui/Toast';

const queryClient = new QueryClient();

async function startApp() {
  if (import.meta.env.VITE_USE_MOCK === 'true' || (import.meta.env.DEV && import.meta.env.VITE_USE_MOCK !== 'false')) {
    const { worker } = await import('./mocks/browser');
    await worker.start({ onUnhandledRequest: 'bypass' });
    if (import.meta.env.DEV) {
      const { resetMockDb } = await import('./mocks/db');
      Object.assign(window, { resetMedwasteMockDb: resetMockDb });
    }
  }

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <QueryClientProvider client={queryClient}><ToastProvider><RouterProvider router={router} /></ToastProvider></QueryClientProvider>
    </React.StrictMode>,
  );
}

void startApp();
