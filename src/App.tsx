import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Shell } from './components/Shell';
import ActivitiesPage from './pages/ActivitiesPage';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import GuidedPage from './pages/GuidedPage';
import LandingPage from './pages/LandingPage';
import ProfilePage from './pages/ProfilePage';
import ReferralPage from './pages/ReferralPage';
import WithdrawalPage from './pages/WithdrawalPage';

const AdminPage = lazy(() => import('./pages/AdminPage'));
const protectedPage = (node: React.ReactNode) => <ProtectedRoute>{node}</ProtectedRoute>;

export default function App() {
  return <Routes>
    <Route element={<Shell />}>
      <Route index element={<LandingPage />} />
      <Route path="login" element={<AuthPage mode="login" />} />
      <Route path="register" element={<AuthPage mode="register" />} />
      <Route path="dashboard" element={protectedPage(<DashboardPage />)} />
      <Route path="guide" element={protectedPage(<GuidedPage />)} />
      <Route path="activities" element={protectedPage(<ActivitiesPage />)} />
      <Route path="referrals" element={protectedPage(<ReferralPage />)} />
      <Route path="withdraw" element={protectedPage(<WithdrawalPage />)} />
      <Route path="profile" element={protectedPage(<ProfilePage />)} />
      <Route path="admin" element={<ProtectedRoute admin><Suspense fallback={<div className="page-center"><div className="spinner" /></div>}><AdminPage /></Suspense></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>
  </Routes>;
}
