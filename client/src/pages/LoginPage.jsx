import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../useAuth.js';

// One form with two modes: log in to an existing account or register a new one.
export default function LoginPage() {
  const { user, login, register, sessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // ProtectedRoute puts the page the user wanted in the state; go back there afterwards.
  const from = location.state?.from?.pathname || '/';

  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);

  if (user && !pending) {
    return <Navigate to={from} replace />;
  }

  const isLogin = mode === 'login';

  async function handleSubmit(e) {
    e.preventDefault();
    if (pending) return;

    setPending(true);
    setError(null);
    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await register(email, password);
      }
      navigate(from, { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setPending(false);
    }
  }

  function switchMode() {
    setMode(isLogin ? 'register' : 'login');
    setError(null);
  }

  return (
    <main>
      <h1>Reading List</h1>
      <section aria-label={isLogin ? 'Log in' : 'Register'}>
        <h2>{isLogin ? 'Log in' : 'Create an account'}</h2>

        {sessionExpired && isLogin && !error && (
          <p role="status">Your session has expired. Please log in again.</p>
        )}

        {error && (
          <div role="alert">
            <strong>Error:</strong> {error.message}
            {error.details?.length > 0 && (
              <ul>
                {error.details.map((d, i) => (
                  <li key={`${i}-${d}`}>{d}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div>
            <label htmlFor="auth-email">Email: </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={pending}
              required
            />
          </div>
          <div>
            <label htmlFor="auth-password">Password: </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={pending}
              required
            />
            {!isLogin && <p>At least 8 characters.</p>}
          </div>
          <button type="submit" disabled={pending}>
            {pending ? 'Please wait...' : isLogin ? 'Log in' : 'Register'}
          </button>
        </form>

        <p>
          {isLogin ? 'No account yet?' : 'Already have an account?'}{' '}
          <button type="button" onClick={switchMode} disabled={pending}>
            {isLogin ? 'Register' : 'Log in'}
          </button>
        </p>
      </section>
    </main>
  );
}
