import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './useAuth.js';

// Shows the page only to a logged-in user. Anyone else goes to /login, which
// sends them back to this page after logging in. When a 401 ends the session,
// the user becomes null and the same redirect happens.
export default function ProtectedRoute({ children }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return children;
}
