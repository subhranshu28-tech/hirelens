import { useEffect } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import { Header, Footer } from './components/Header';
import { ToastProvider, PageLoader, Logo } from './components/ui';
import { Landing } from './pages/Landing';
import { Jobs } from './pages/Jobs';
import { JobDetail } from './pages/JobDetail';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Dashboard } from './pages/Dashboard';
import { ProfilePage } from './pages/ProfilePage';
import { Recruiter } from './pages/Recruiter';
import { Admin } from './pages/Admin';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

function Guard({ roles, children }: { roles: string[]; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  if (!roles.includes(user.role)) {
    return <Navigate to={user.role === 'admin' ? '/admin' : user.role === 'recruiter' ? '/recruiter' : '/dashboard'} replace />;
  }
  return <>{children}</>;
}

function GuestOnly({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : user.role === 'recruiter' ? '/recruiter' : '/dashboard'} replace />;
  return <>{children}</>;
}

function NotFound() {
  const navigate = useNavigate();
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center text-center">
      <Logo />
      <p className="mt-6 font-display text-6xl italic text-brand">404</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">This page moved on to another role</h1>
      <p className="mt-1 text-sm text-muted">Check the URL, or head back to the job board.</p>
      <div className="mt-6 flex gap-2">
        <button onClick={() => navigate(-1)} className="btn btn-ghost">Go back</button>
        <Link to="/jobs" className="btn btn-primary">Browse roles</Link>
      </div>
    </div>
  );
}

function Shell() {
  const { pathname } = useLocation();
  const isAuth = pathname === '/login' || pathname === '/register';
  return (
    <div className="flex min-h-screen flex-col bg-[radial-gradient(1200px_600px_at_50%_-10%,#ffffff_0%,transparent_60%)]">
      <ScrollToTop />
      <Header />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/jobs" element={<Jobs />} />
          <Route path="/jobs/:id" element={<JobDetail />} />
          <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
          <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />
          <Route path="/dashboard" element={<Guard roles={['student']}><Dashboard /></Guard>} />
          <Route path="/profile" element={<Guard roles={['student', 'recruiter']}><ProfilePage /></Guard>} />
          <Route path="/recruiter" element={<Guard roles={['recruiter']}><Recruiter /></Guard>} />
          <Route path="/admin" element={<Guard roles={['admin']}><Admin /></Guard>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {!isAuth && <Footer />}
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <Shell />
      </ToastProvider>
    </AuthProvider>
  );
}
