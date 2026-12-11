import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SiteDataProvider } from './context/SiteDataContext';
import { AdminPopupProvider } from './context/AdminPopupContext';
import { LotusMark } from './components/OrnamentMotifs';
import { authApi } from './lib/api';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminLogin } from './pages/admin/AdminLogin';
import type { AdminUser } from './types';

function ProtectedAdminRoute({
  admin,
  checking,
  children,
}: {
  admin: AdminUser | null;
  checking: boolean;
  children: React.ReactNode;
}) {
  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFF8E5]">
        <LotusMark className="h-10 w-10 animate-pulse text-[#00843D]" />
      </div>
    );
  }

  if (!admin) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

/**
 * Standalone Admin Portal application (separate from the public website bundle/domain).
 * Enforces session verification on mount and redirects unauthenticated visitors to `/login`.
 */
export function AdminApp() {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  const verifySession = useCallback(async () => {
    try {
      const res = await authApi.me();
      setAdmin(res.admin);
    } catch {
      setAdmin(null);
    } finally {
      setAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    void verifySession();
  }, [verifySession]);

  useEffect(() => {
    const handleUnauthorized = () => setAdmin(null);
    window.addEventListener('agilam:admin-unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('agilam:admin-unauthorized', handleUnauthorized);
    };
  }, []);

  const handleLogout = useCallback(async () => {
    await authApi.logout().catch(() => undefined);
    setAdmin(null);
  }, []);

  return (
    <BrowserRouter>
      <SiteDataProvider>
        <AdminPopupProvider>
          <Routes>
            <Route
              path="/login"
              element={
                authChecking ? (
                  <div className="flex min-h-screen items-center justify-center bg-[#FFF8E5]">
                    <LotusMark className="h-10 w-10 animate-pulse text-[#00843D]" />
                  </div>
                ) : admin ? (
                  <Navigate to="/" replace />
                ) : (
                  <AdminLogin onSuccess={(loggedInAdmin) => setAdmin(loggedInAdmin)} />
                )
              }
            />
            <Route
              path="/"
              element={
                <ProtectedAdminRoute admin={admin} checking={authChecking}>
                  <AdminDashboardPage admin={admin ?? undefined} onLogout={handleLogout} />
                </ProtectedAdminRoute>
              }
            />
            <Route path="*" element={<Navigate to={admin ? '/' : '/login'} replace />} />
          </Routes>
        </AdminPopupProvider>
      </SiteDataProvider>
    </BrowserRouter>
  );
}

export default AdminApp;
