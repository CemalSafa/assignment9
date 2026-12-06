import { Navigate, Route, Routes } from 'react-router-dom';
import BooksPage from './pages/BooksPage.jsx';
import LoginPage from './pages/LoginPage.jsx';

// The pages of the app. Route protection comes next.
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<BooksPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
