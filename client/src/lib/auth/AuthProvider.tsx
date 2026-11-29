import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faRightFromBracket } from '@fortawesome/free-solid-svg-icons';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import type { LoginInput, RegisterInput, User } from '@medwaste/shared';
import { AUTH_EXPIRED_EVENT, getCurrentUser, login as apiLogin, logout as apiLogout, register as apiRegister, setAuthToken } from '../api';
import { getPostAuthPath } from './authRedirect';
import { cartStore } from '../cart';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';
export interface AuthContextValue {
  user: User | null;
  role: User['role'] | null;
  status: AuthStatus;
  postAuthRedirect: string | null;
  login: (input: LoginInput, search?: string) => Promise<User>;
  register: (input: RegisterInput, search?: string) => Promise<User>;
  logout: () => Promise<void>;
  updateUser: (user: User) => void;
}

const unauthenticatedValue: AuthContextValue = {
  user: null,
  role: null,
  status: 'unauthenticated',
  postAuthRedirect: null,
  login: async () => { throw new Error('AuthProvider is not mounted.'); },
  register: async () => { throw new Error('AuthProvider is not mounted.'); },
  logout: async () => undefined,
  updateUser: () => undefined,
};

const AuthContext = createContext<AuthContextValue>(unauthenticatedValue);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [postAuthRedirect, setPostAuthRedirect] = useState<string | null>(null);
  const [logoutPending, setLogoutPending] = useState(false);
  const [showLogout, setShowLogout] = useState(false);
  const logoutTimer = useRef<number | null>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => () => { if (logoutTimer.current !== null) window.clearTimeout(logoutTimer.current); }, []);

  useEffect(() => {
    let current = true;
    // Restore from the HttpOnly refresh cookie; access tokens stay in memory only.
    void getCurrentUser().then((currentUser) => {
      if (!current) return;
      cartStore.setOwner(currentUser.id);
      setUser(currentUser);
      setStatus('authenticated');
    }).catch(() => {
      setAuthToken(null);
      if (!current) return;
      cartStore.setOwner(null);
      setUser(null);
      setStatus('unauthenticated');
    });
    return () => { current = false; };
  }, []);

  useEffect(() => {
    const handleExpiredSession = () => {
      const next = `${location.pathname}${location.search}${location.hash}`;
      setAuthToken(null);
      queryClient.clear();
      cartStore.setOwner(null);
      setUser(null);
      setStatus('unauthenticated');
      setPostAuthRedirect(null);
      navigate(`/login?${new URLSearchParams({ next }).toString()}`, { replace: true });
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpiredSession);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpiredSession);
  }, [location.hash, location.pathname, location.search, navigate, queryClient]);

  useEffect(() => {
    if (user && location.pathname !== '/login' && location.pathname !== '/register') setPostAuthRedirect(null);
  }, [location.pathname, user]);

  useEffect(() => {
    if (!logoutPending || location.pathname !== '/') return;
    cartStore.setOwner(null);
    setUser(null);
    setStatus('unauthenticated');
    setPostAuthRedirect(null);
    setLogoutPending(false);
  }, [location.pathname, logoutPending]);

  const acceptUser = useCallback((nextUser: User) => {
    queryClient.clear();
    cartStore.setOwner(nextUser.id);
    setUser(nextUser);
    setStatus('authenticated');
  }, [queryClient]);

  const login = useCallback(async (input: LoginInput, search = '') => {
    const session = await apiLogin(input);
    acceptUser(session.user);
    setPostAuthRedirect(getPostAuthPath(session.user.role, search));
    return session.user;
  }, [acceptUser]);

  const register = useCallback(async (input: RegisterInput, search = '') => {
    const session = await apiRegister(input);
    acceptUser(session.user);
    setPostAuthRedirect(getPostAuthPath(session.user.role, search));
    return session.user;
  }, [acceptUser]);

  const logout = useCallback(async () => {
    setShowLogout(true);
    try {
      await apiLogout();
    } catch {
      // Local state is cleared even when the endpoint is unavailable.
    } finally {
      setAuthToken(null);
      queryClient.clear();
      setLogoutPending(true);
      navigate('/', { replace: true });
      if (logoutTimer.current !== null) window.clearTimeout(logoutTimer.current);
      logoutTimer.current = window.setTimeout(() => setShowLogout(false), reducedMotion ? 300 : 850);
    }
  }, [navigate, queryClient, reducedMotion]);

  const updateUser = useCallback((nextUser: User) => setUser(nextUser), []);

  const value = useMemo<AuthContextValue>(() => ({ user, role: user?.role ?? null, status, postAuthRedirect, login, register, logout, updateUser }), [user, status, postAuthRedirect, login, register, logout, updateUser]);
  return <AuthContext.Provider value={value}>{children}<AnimatePresence>{showLogout && <motion.div role="status" aria-live="polite" initial={reducedMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[120] grid place-items-center bg-rose-950/30 px-6 text-center backdrop-blur-[3px]"><motion.div initial={reducedMotion ? false : { y: 12, scale: 0.95 }} animate={{ y: 0, scale: 1 }} className="rounded-[2rem] border border-white/50 bg-white/90 px-12 py-9 shadow-2xl backdrop-blur-xl"><span className="mx-auto grid h-20 w-20 place-items-center rounded-full border border-red-200 bg-red-50 text-3xl text-red-600"><FontAwesomeIcon icon={faRightFromBracket} aria-hidden="true" /></span><p className="mt-5 font-display text-2xl font-semibold text-red-700">Signed out</p></motion.div></motion.div>}</AnimatePresence></AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
