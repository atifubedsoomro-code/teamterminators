import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { TeamTerminatorsLogo } from './TeamTerminatorsLogo';
import { useAuth } from '../context/AuthContext';

export function TopNav() {
  const { user } = useAuth();
  const location = useLocation();
  const headerRef = useRef<HTMLElement>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    const mq = window.matchMedia('(min-width: 768px)');
    const onMq = () => {
      if (mq.matches) setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    mq.addEventListener('change', onMq);
    return () => {
      window.removeEventListener('keydown', onKey);
      mq.removeEventListener('change', onMq);
    };
  }, [mobileOpen]);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const publish = () => {
      document.documentElement.style.setProperty('--nav-h', `${Math.round(el.offsetHeight)}px`);
    };
    publish();
    const ro = new ResizeObserver(publish);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isSecondaryRoute =
    location.pathname === '/projects' ||
    location.pathname.startsWith('/projects/') ||
    location.pathname === '/team' ||
    location.pathname === '/register' ||
    location.pathname === '/login' ||
    location.pathname === '/admin' ||
    location.pathname === '/studio';

  const navLinkClass = (active: boolean) =>
    `whitespace-nowrap shrink-0 text-[13px] font-medium transition-colors duration-150 ${
      active
        ? 'text-[#38BDF8] underline decoration-[#38BDF8] underline-offset-8'
        : 'text-[#9FB0CA] hover:text-[#F8FAFC] hover:underline hover:decoration-[#38BDF8]/60 hover:underline-offset-8'
    }`;

  const mobileLinkClass = (active: boolean) =>
    `flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors ${
      active
        ? 'bg-white/10 text-[#38BDF8]'
        : 'text-[#CBD5E1] hover:bg-white/[0.06] hover:text-[#38BDF8]'
    }`;

  const accountPath = user ? (user.role === 'admin' ? '/admin' : '/studio') : '/login';
  const accountLabel = user ? (user.role === 'admin' ? 'Admin' : user.fullName) : 'Sign In';

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#060A13]/72 pt-[env(safe-area-inset-top)] backdrop-blur-xl"
    >
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:gap-8 lg:px-10">
        {/* Zone 1: Single Brand Mark + Single Wordmark */}
        <Link
          to="/"
          className="group inline-flex min-w-0 items-center gap-2.5 whitespace-nowrap"
          aria-label="Team Terminators — home"
        >
          <TeamTerminatorsLogo
            size={26}
            className="shrink-0 transition-transform duration-200 group-hover:scale-105"
          />
          <span className="font-display truncate text-[15px] font-bold tracking-tight text-[#F8FAFC] transition-colors group-hover:text-[#38BDF8] sm:text-base">
            Team Terminators
          </span>
        </Link>

        {/* Zone 2: Minimal Portfolio Navigation */}
        <nav className="hidden items-center gap-7 md:flex" aria-label="Primary navigation">
          <Link to="/" className={navLinkClass(!isSecondaryRoute)}>
            Studio
          </Link>
          <Link
            to="/projects"
            className={navLinkClass(location.pathname.startsWith('/projects'))}
          >
            Projects
          </Link>
          <Link to="/team" className={navLinkClass(location.pathname === '/team')}>
            Team
          </Link>
          <Link to="/register" className={navLinkClass(location.pathname === '/register')}>
            Apply
          </Link>
          {user && (
            <Link to="/studio" className={navLinkClass(location.pathname === '/studio')}>
              Publish
            </Link>
          )}
          {user?.role === 'admin' && (
            <Link to="/admin" className={navLinkClass(location.pathname === '/admin')}>
              Admin
            </Link>
          )}
        </nav>

        {/* Zone 3: Single Account Action + Mobile Menu Trigger */}
        <div className="flex shrink-0 items-center gap-2">
          <Link
            to={accountPath}
            className={`hidden whitespace-nowrap shrink-0 items-center gap-2 text-xs font-semibold md:inline-flex ${
              user
                ? 'cyber-btn-secondary h-8 px-3'
                : 'cyber-btn-primary h-8 px-4 font-bold'
            }`}
          >
            {user?.photoURL && (
              <img
                src={user.photoURL}
                alt={user.fullName}
                referrerPolicy="no-referrer"
                className="h-4.5 w-4.5 rounded object-cover"
              />
            )}
            <span className="max-w-[130px] truncate">{accountLabel}</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-panel"
            className="cyber-icon-btn inline-flex h-9 w-9 items-center justify-center text-[#E6EDF7] md:hidden"
          >
            {mobileOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <>
          <button
            type="button"
            aria-label="Close navigation menu"
            tabIndex={-1}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-x-0 bottom-0 top-[var(--nav-h)] z-[-1] cursor-default bg-[#06070B]/70 md:hidden"
          />
          <div
            id="mobile-nav-panel"
            className="absolute inset-x-0 top-full max-h-[calc(100svh-var(--nav-h))] overflow-y-auto overscroll-contain border-b border-t border-[#1D2B44] bg-[#0D1526] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl md:hidden"
          >
            <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
              <Link to="/" className={mobileLinkClass(!isSecondaryRoute)}>
                Studio
              </Link>
              <Link
                to="/projects"
                className={mobileLinkClass(location.pathname.startsWith('/projects'))}
              >
                Projects
              </Link>
              <Link to="/team" className={mobileLinkClass(location.pathname === '/team')}>
                Team
              </Link>
              <Link to="/register" className={mobileLinkClass(location.pathname === '/register')}>
                Apply
              </Link>
              {user && (
                <Link to="/studio" className={mobileLinkClass(location.pathname === '/studio')}>
                  Publish &amp; Profile
                </Link>
              )}
              {user?.role === 'admin' && (
                <Link to="/admin" className={mobileLinkClass(location.pathname === '/admin')}>
                  Admin Console
                </Link>
              )}
              <Link
                to={accountPath}
                className="cyber-btn-primary mt-2 inline-flex min-h-11 items-center justify-center px-4 py-2.5 text-sm font-semibold"
              >
                {user ? `Account (${user.fullName})` : 'Sign In'}
              </Link>
            </nav>
          </div>
        </>
      )}
    </header>
  );
}
