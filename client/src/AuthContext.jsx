import { useCallback, useEffect, useMemo, useState } from 'react';
import { loginApi, registerApi } from './api/auth.js';
import { setAuthToken, setUnauthorizedHandler } from './api/request.js';
import { AuthContext } from './useAuth.js';

const STORAGE_KEY = 'readinglist-session';

// Only the token and the public user object are stored, never the password.
function loadSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved.token === 'string' && saved.user && typeof saved.user.email === 'string') {
      return { token: saved.token, user: saved.user };
    }
  } catch {
    // Unreadable or blocked storage: start logged out.
  }
  return null;
}

function saveSession(session) {
  try {
    if (session) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Blocked storage: the session still works until the tab is closed.
  }
}

// Read once when this module loads, before any component renders, so the very
// first request already carries the saved token.
const initialSession = loadSession();
setAuthToken(initialSession?.token);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(initialSession);
  const [sessionExpired, setSessionExpired] = useState(false);

  // request.js gets the new token at once, before React re-renders and the
  // components start new requests.
  const applySession = useCallback((next) => {
    setAuthToken(next?.token);
    saveSession(next);
    setSession(next);
  }, []);

  const login = useCallback(
    async (email, password) => {
      const { token, user } = await loginApi(email, password);
      applySession({ token, user });
      setSessionExpired(false);
      return user;
    },
    [applySession]
  );

  const register = useCallback(
    async (email, password) => {
      await registerApi(email, password);
      return login(email, password);
    },
    [login]
  );

  const logout = useCallback(() => {
    applySession(null);
    setSessionExpired(false);
  }, [applySession]);

  // A request that carried the token got a 401: the token expired or is no longer valid.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      applySession(null);
      setSessionExpired(true);
    });
    return () => setUnauthorizedHandler(null);
  }, [applySession]);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      sessionExpired,
      login,
      register,
      logout,
    }),
    [session, sessionExpired, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
