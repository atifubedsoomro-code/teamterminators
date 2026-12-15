import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { TeamTerminatorsLogo } from './TeamTerminatorsLogo';
import { useAuth } from '../context/AuthContext';

export function TopNav() {
  const { user, authReady } = useAuth();
  const location = useLocation();
  const wrapperRef = useRef<HTMLElement>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.search]);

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
    const el = wrapperRef.current;
    if (!el) return;
    const publish = () => {
      const bottom = Math.max(56, Math.round(el.offsetTop + el.offsetHeight));
      document.documentElement.style.setProperty('--nav-h', `${bottom}px`);
    };
    publish();
    const ro = new ResizeObserver(publish);
    ro.observe(el);
    window.addEventListener('resize', publish);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', publish);
    };
  }, []);

  const isDemoRoute =
    location.pathname === '/demo' || location.pathname.startsWith('/demo/');

  const isSecondaryRoute =
    location.pathname === '/projects' ||
    location.pathname.startsWith('/projects/') ||
    location.pathname === '/team' ||
    location.pathname === '/register' ||
    location.pathname === '/login' ||
    location.pathname === '/admin' ||
    location.pathname === '/studio';

  const navLinkClass = (active: boolean) =>
    `whitespace-nowrap shrink-0 px-2.5 py-1 text-[13px] font-medium transition-colors duration-150 ${
      active
        ? 'text-[#38BDF8] underline decoration-[#38BDF8] decoration-2 underline-offset-8'
        : 'text-[#A6B6CF] hover:text-[#F8FAFC]'
    }`;

  const mobileLinkClass = (active: boolean) =>
    `flex min-h-11 items-center rounded-xl px-3.5 text-sm font-medium transition-colors ${
      active
        ? 'bg-white/[0.08] text-[#38BDF8]'
        : 'text-[#CBD5E1] hover:bg-white/[0.05] hover:text-[#F8FAFC]'
    }`;

  const accountPath = user ? (user.role === 'admin' ? '/admin' : '/studio') : '/login';
  const accountLabel = user ? (user.role === 'admin' ? 'Admin' : user.fullName) : 'Sign In';

  return (
    <header
      ref={wrapperRef}
      className="pointer-events-none sticky top-0 z-40 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6"
    >
      <div className="pointer-events-auto relative mx-auto flex h-12 max-w-[1160px] items-center justify-between gap-3 rounded-full border border-white/[0.14] bg-[#070C18]/52 px-3 shadow-[0_14px_40px_rgba(2,6,18,0.42),inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-2xl sm:gap-6 sm:px-5 lg:gap-8">
        {/* Zone 1: Single Brand Wordmark */}
        <Link
          to="/"
          className="group inline-flex min-w-0 items-center gap-2 whitespace-nowrap pl-0.5 md:shrink-0"
          aria-label="Team Terminators — home"
        >
          <TeamTerminatorsLogo
            size={22}
            className="shrink-0 transition-transform duration-200 group-hover:scale-105"
          />
          <span className="font-display truncate text-sm font-bold tracking-tight text-[#F8FAFC] transition-colors group-hover:text-[#7DD3FC]">
            Team Terminators
          </span>
        </Link>

        {/* Zone 2: Minimal Single-Line Navigation */}
        <nav className="hidden items-center gap-4 md:flex lg:gap-6" aria-label="Primary navigation">
          <Link to="/" className={navLinkClass(!isSecondaryRoute && !isDemoRoute)}>
            Studio
          </Link>
          <Link to="/demo" className={navLinkClass(isDemoRoute)}>
            Demo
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

        {/* Zone 3: Single Rounded Action + Mobile Menu Trigger */}
        <div className="flex shrink-0 items-center gap-2">
          {authReady ? (
            <Link
              to={accountPath}
              className={`hidden whitespace-nowrap shrink-0 items-center gap-2 rounded-full text-xs font-semibold transition-all duration-150 md:inline-flex ${
                user
                  ? 'h-8 border border-white/[0.14] bg-white/[0.06] px-3 text-[#E6EDF7] hover:border-[#38BDF8]/50 hover:bg-white/[0.1] hover:text-white'
                  : 'h-8 bg-gradient-to-r from-[#38BDF8] to-[#818CF8] px-4 font-bold text-[#050814] shadow-[0_4px_16px_rgba(56,189,248,0.28)] hover:brightness-110'
              }`}
            >
              {user?.photoURL && (
                <img
                  src={user.photoURL}
                  alt={user.fullName}
                  referrerPolicy="no-referrer"
                  className="h-4.5 w-4.5 rounded-full object-cover"
                />
              )}
              <span className="max-w-[120px] truncate">{accountLabel}</span>
            </Link>
          ) : (
            <div
              aria-hidden="true"
              className="hidden h-8 w-20 animate-pulse rounded-full border border-white/10 bg-white/[0.05] md:block"
            />
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-panel"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.14] bg-white/[0.06] text-[#E6EDF7] transition-colors hover:border-[#38BDF8]/50 hover:text-white md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {mobileOpen && (
          <>
            <button
              type="button"
              aria-label="Close navigation menu"
              tabIndex={-1}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-[-1] cursor-default bg-[#040710]/65 backdrop-blur-xs md:hidden"
            />
            <div
              id="mobile-nav-panel"
              className="absolute inset-x-0 top-[calc(100%+0.625rem)] max-h-[calc(100svh-var(--nav-h)-1.5rem)] overflow-y-auto overscroll-contain rounded-3xl border border-white/[0.14] bg-[#080F1E]/86 p-3 shadow-[0_24px_64px_rgba(2,6,18,0.68)] backdrop-blur-2xl md:hidden"
            >
              <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
                <Link to="/" className={mobileLinkClass(!isSecondaryRoute && !isDemoRoute)}>
                  Studio
                </Link>
                <Link to="/demo" className={mobileLinkClass(isDemoRoute)}>
                  Demo (5 Floors)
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
                {user && (
                  <Link to="/studio" className={mobileLinkClass(location.pathname === '/studio')}>
                    Publish &amp; Profile
                  </Link>
                )}
                {user?.role === 'admin' && (
                  <Link to="/admin" className={mobileLinkClass(location.pathname === '/admin')}>
                    Admin Panel
                  </Link>
                )}
                <Link
                  to={accountPath}
                  className="mt-2 inline-flex min-h-11 items-center justify-center rounded-full bg-gradient-to-r from-[#38BDF8] to-[#818CF8] px-4 py-2.5 text-sm font-bold text-[#050814]"
                >
                  {user ? `Account (${user.fullName})` : 'Sign In'}
                </Link>
              </nav>
            </div>
          </>
        )}
      </div>
    </header>
  );
}
