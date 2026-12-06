import { Navigate, Route, Routes } from 'react-router-dom';
import BooksPage from './pages/BooksPage.jsx';

// The pages of the app. The login page and the route protection come next.
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<BooksPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
