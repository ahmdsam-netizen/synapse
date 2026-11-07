import { Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import ProtectedRoute from './components/layout/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import HomePage from './pages/HomePage';
import DropPage from './pages/DropPage';
import BoardPage from './pages/BoardPage';
import ProfilePage from './pages/ProfilePage';
import ConnectionsPage from './pages/ConnectionsPage';
import RequestsPage from './pages/RequestsPage';
import PrivacyPolicyPage from './pages/PrivacyPolicyPage';
import TermsAndConditionsPage from './pages/TermsAndConditionsPage';
import NotFoundPage from './pages/NotFoundPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />

      {/* Public Pages with Standard Layout */}
      <Route element={<AppLayout />}>
        <Route path="/privacy" element={<PrivacyPolicyPage />} />
        <Route path="/terms" element={<TermsAndConditionsPage />} />
      </Route>

      {/* Protected Routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/boards" element={<BoardPage />} />
          <Route path="/drop" element={<DropPage />} />
          <Route path="/drops" element={<Navigate to="/drop" replace />} />
          <Route path="/explore" element={<Navigate to="/drop" replace />} />
          <Route path="/recommendations" element={<Navigate to="/connections?tab=recommendations" replace />} />
          <Route path="/connections" element={<ConnectionsPage />} />
          <Route path="/peers" element={<Navigate to="/connections" replace />} />
          <Route path="/requests" element={<RequestsPage />} />
          <Route path="/profile/me" element={<ProfilePage />} />
          <Route path="/profile/:id" element={<ProfilePage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
