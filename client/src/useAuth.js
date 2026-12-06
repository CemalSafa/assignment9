import { createContext, useContext } from 'react';

// Filled by <AuthProvider> in AuthContext.jsx. It lives in this file, apart from
// the provider component, because Fast Refresh needs component files to export
// only components (eslint rule react-refresh/only-export-components).
export const AuthContext = createContext(null);

// Returns { user, token, sessionExpired, login, register, logout }.
export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return auth;
}
