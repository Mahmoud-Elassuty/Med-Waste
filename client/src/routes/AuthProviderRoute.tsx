import { Outlet } from 'react-router-dom';
import { AuthProvider, useAuth } from '../lib/auth/AuthProvider';
import { ChatWidget } from '../components/assistant/ChatWidget';
import { LocaleProvider } from '../lib/i18n/LocaleProvider';

function SessionChatWidget() {
  const { status, user } = useAuth();
  if (status === 'loading') return null;
  const storageKey = `medwaste.support.chat.v1.${user?.id ?? 'guest'}`;
  return <ChatWidget key={storageKey} storageKey={storageKey} />;
}

/** Gives every route access to the session while keeping navigation inside the router. */
export function AuthProviderRoute() {
  return <LocaleProvider><AuthProvider><Outlet /><SessionChatWidget /></AuthProvider></LocaleProvider>;
}
