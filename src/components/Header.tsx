import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Menu, X, LayoutDashboard, User as UserIcon, Briefcase, Sparkles } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { Avatar, Logo } from './ui';

function navLinksFor(role?: string) {
  if (role === 'student') {
    return [
      { to: '/dashboard', label: 'Dashboard' },
      { to: '/jobs', label: 'Find roles' },
      { to: '/profile', label: 'My profile' },
    ];
  }
  if (role === 'recruiter') {
    return [
      { to: '/recruiter', label: 'Dashboard' },
      { to: '/recruiter?tab=post', label: 'Post a role' },
      { to: '/jobs?mine=1', label: 'My postings' },
    ];
  }
  if (role === 'admin') {
    return [
      { to: '/admin', label: 'Overview' },
      { to: '/admin?tab=jobs', label: 'Postings' },
      { to: '/admin?tab=users', label: 'People' },
    ];
  }
  return [
    { to: '/jobs', label: 'Jobs' },
    { to: '/jobs?type=internship', label: 'Internships' },
    { to: '/#ai', label: 'AI tools' },
  ];
}

export function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setUserOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const links = navLinksFor(user?.role);

  const handleLogout = async () => {
    await logout();
    setUserOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/85 backdrop-blur-xl">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Link to="/" className="shrink-0" onClick={() => setMenuOpen(false)}>
          <Logo />
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                  isActive && !l.to.includes('?') && !l.to.includes('#') ? 'bg-white text-ink shadow-soft' : 'text-muted hover:text-ink'
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {!user && (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm hidden sm:inline-flex">
                Sign in
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Get started
              </Link>
            </>
          )}

          {user && (
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setUserOpen((v) => !v)}
                className="flex items-center gap-2 rounded-full border border-line bg-white py-1 pl-1 pr-2.5 transition hover:shadow-soft"
              >
                <Avatar name={user.name} size={30} />
                <span className="hidden text-sm font-medium sm:inline">{user.name.split(' ')[0]}</span>
                <ChevronDown size={14} className="text-muted" />
              </button>
              {userOpen && (
                <div className="absolute right-0 top-[calc(100%+8px)] w-60 overflow-hidden rounded-2xl border border-line bg-white shadow-lift animate-rise">
                  <div className="border-b border-line px-4 py-3">
                    <p className="truncate text-sm font-semibold">{user.name}</p>
                    <p className="truncate text-xs text-muted">{user.email}</p>
                    <span className="badge mt-1.5 bg-brand-soft text-brand">{user.role}</span>
                  </div>
                  <div className="p-1.5">
                    <MenuItem to={user.role === 'admin' ? '/admin' : user.role === 'recruiter' ? '/recruiter' : '/dashboard'} icon={<LayoutDashboard size={15} />} onClick={() => setUserOpen(false)}>
                      Dashboard
                    </MenuItem>
                    {user.role !== 'admin' && (
                      <MenuItem to="/profile" icon={<UserIcon size={15} />} onClick={() => setUserOpen(false)}>
                        Profile settings
                      </MenuItem>
                    )}
                    <button
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-rose-600 transition hover:bg-rose-50"
                    >
                      <LogOut size={15} /> Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="rounded-full border border-line bg-white p-2 md:hidden"
            aria-label="Menu"
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-line bg-paper px-4 py-3 md:hidden">
          <div className="flex flex-col">
            {links.map((l) => (
              <Link key={l.to} to={l.to} onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-white">
                {l.label}
              </Link>
            ))}
            {!user && (
              <Link to="/login" onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-white">
                Sign in
              </Link>
            )}
            {user && (
              <button onClick={handleLogout} className="mt-1 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-rose-600 hover:bg-white">
                Sign out
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

function MenuItem({ to, icon, children, onClick }: { to: string; icon: React.ReactNode; children: React.ReactNode; onClick: () => void }) {
  return (
    <Link to={to} onClick={onClick} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition hover:bg-paper">
      <span className="text-muted">{icon}</span>
      {children}
    </Link>
  );
}

export function Footer() {
  return (
    <footer className="mt-20 border-t border-line bg-white">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">
            AI-powered hiring for students, recruiters and placement cells. Match with roles on evidence, not keywords alone.
          </p>
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-muted">For students</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link to="/jobs" className="link-underline">Browse jobs</Link></li>
            <li><Link to="/jobs?type=internship" className="link-underline">Internships</Link></li>
            <li><Link to="/dashboard" className="link-underline">Application tracker</Link></li>
            <li><Link to="/profile" className="link-underline">Resume review</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-muted">For teams</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link to="/register?role=recruiter" className="link-underline">Post a role</Link></li>
            <li><Link to="/recruiter" className="link-underline">Recruiter dashboard</Link></li>
            <li><Link to="/login" className="link-underline">Sign in</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-muted">Demo</p>
          <p className="mt-3 text-sm text-muted">Sign in with any demo account on the login page. Reset demo data with <code className="rounded bg-paper-deep px-1 py-0.5 text-[12px]">pnpm seed -- --force</code>.</p>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="container-page flex flex-col items-start justify-between gap-2 py-5 text-xs text-muted sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} HireLens. A portfolio project — not a real job board.</p>
          <p className="inline-flex items-center gap-1.5">
            <Sparkles size={12} /> Matching runs locally by default
          </p>
        </div>
      </div>
    </footer>
  );
}
