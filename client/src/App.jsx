import React, { Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuthStore } from './stores/useAuth.js';
import { Toaster } from 'react-hot-toast';
import { AnimatePresence, motion } from 'framer-motion';

const LoginPage = React.lazy(() => import('./pages/LoginPage.jsx'));
const UserDashboard = React.lazy(() => import('./pages/UserDashboard.jsx'));
const AdminDashboard = React.lazy(() => import('./pages/AdminDashboard.jsx'));
const ConsentsPage = React.lazy(() => import('./pages/ConsentsPage.jsx'));
const ConsentFormPage = React.lazy(() => import('./pages/ConsentFormPage.jsx'));
const NotFound = React.lazy(() => import('./pages/NotFound.jsx'));

function LayoutMotion({ children }) {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.2 }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

function RouteGuard({ children, roles }) {
  const { user, loading } = useAuthStore();
  const location = useLocation();

  if (loading) return <div className="p-6 text-slate-600">Loading...</div>;
  if (!user) return <Navigate to="/" replace state={{ from: location }} />;
  if (roles && roles.length && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const { user, loading, fetchMe } = useAuthStore();

  useEffect(() => {
    const storedTheme = localStorage.getItem('dcm_theme');
    if (storedTheme === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');

    fetchMe().catch(() => {});
  }, [fetchMe]);

  return (
    <Routes>
      <Route
        path="/"
        element={
          <Suspense fallback={<div className="p-6 text-slate-600">Loading...</div>}>
            <LoginPage />
          </Suspense>
        }
      />

      <Route
        path="/dashboard"
        element={
          <RouteGuard roles={['USER']}>
            <Suspense fallback={<div className="p-6 text-slate-600">Loading...</div>}>
              <UserDashboard />
            </Suspense>
          </RouteGuard>
        }
      />

      <Route
        path="/admin"
        element={
          <RouteGuard roles={['ADMIN']}>
            <Suspense fallback={<div className="p-6 text-slate-600">Loading...</div>}>
              <AdminDashboard />
            </Suspense>
          </RouteGuard>
        }
      />

      <Route
        path="/consents"
        element={
          <RouteGuard>
            <Suspense fallback={<div className="p-6 text-slate-600">Loading...</div>}>
              <ConsentsPage />
            </Suspense>
          </RouteGuard>
        }
      />

      <Route
        path="/consents/new"
        element={
          <RouteGuard roles={['USER']}>
            <Suspense fallback={<div className="p-6 text-slate-600">Loading...</div>}>
              <ConsentFormPage mode="create" />
            </Suspense>
          </RouteGuard>
        }
      />

      <Route
        path="/consents/:id/edit"
        element={
          <RouteGuard roles={['USER', 'ADMIN']}>
            <Suspense fallback={<div className="p-6 text-slate-600">Loading...</div>}>
              <ConsentFormPage mode="edit" />
            </Suspense>
          </RouteGuard>
        }
      />

      <Route
        path="*"
        element={
          <Suspense fallback={<div className="p-6 text-slate-600">Loading...</div>}>
            <NotFound />
          </Suspense>
        }
      />
    </Routes>
  );
}

