import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, Play, Square, Volume2, VolumeX, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGuideTour } from '../context/GuideTourContext';
import { cyberAudio } from '../lib/cyberAudio';

export function TopNav() {
  const { user } = useAuth();
  const { isPlaying, toggleTour } = useGuideTour();
  const location = useLocation();
  const headerRef = useRef<HTMLElement>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [muted, setMuted] = useState(() => cyberAudio.isMuted());

  useEffect(() => {
    return cyberAudio.subscribe((nextMuted) => setMuted(nextMuted));
  }, []);

  // Close the phone menu whenever the route changes, on Escape, or when the viewport grows past phone size.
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

  // Publish the real header height so floating panels sit exactly under it on every device.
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

  const navLinkClass = (active: boolean) =>
    `whitespace-nowrap shrink-0 text-sm font-medium transition-colors duration-150 ${
      active
        ? 'text-[#00F0FF] underline decoration-[#00F0FF] underline-offset-8'
        : 'text-[#A8B3C7] hover:text-[#E6EDF7] hover:underline hover:decoration-[#00F0FF]/60 hover:underline-offset-8'
    }`;

  const mobileLinkClass = (active: boolean) =>
    `flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors ${
      active
        ? 'bg-[#1E2E4D] text-[#00F0FF]'
        : 'text-[#CBD5E1] hover:bg-[#1C2842] hover:text-[#00F0FF]'
    }`;

  const accountPath = user ? (user.role === 'admin' ? '/admin' : '/studio') : '/login';
  const accountLabel = user ? (user.role === 'admin' ? 'Admin Console' : user.codename) : 'Sign In';

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 border-b border-[#263552] bg-[#10182B]/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm"
    >
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4 lg:gap-8 lg:px-10">
        {/* Zone 1: Brand Wordmark */}
        <Link
          to="/"
          className="group inline-flex min-w-0 items-baseline gap-2 whitespace-nowrap"
          aria-label="Team Terminators — home"
        >
          <span className="font-display truncate text-base font-bold tracking-tight text-[#F8FAFC] transition-colors group-hover:text-[#00F0FF] sm:text-lg">
            Team Terminators
          </span>
          <span className="hidden font-mono text-[11px] font-medium tracking-wider text-[#94A3B8] transition-colors group-hover:text-[#00F0FF] sm:inline">
            Portfolio
          </span>
        </Link>

        {/* Zone 2: Clean Dedicated Page Routes */}
        <nav className="hidden items-center gap-7 md:flex" aria-label="Primary navigation">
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
            Register
          </Link>
          {user && (
            <Link to="/studio" className={navLinkClass(location.pathname === '/studio')}>
              Post Project
            </Link>
          )}
          {user?.role === 'admin' && (
            <Link to="/admin" className={navLinkClass(location.pathname === '/admin')}>
              Admin
            </Link>
          )}
        </nav>

        {/* Zone 3: Guide Tour Play Button + Sound Control + Single Primary Action */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            data-sfx-handled="true"
            onClick={toggleTour}
            aria-label={isPlaying ? 'Stop guided office tour' : 'Play guided office tour'}
            title={
              isPlaying
                ? 'Stop guided office tour with voiceover'
                : 'Play guided office tour with male voiceover'
            }
            className={`inline-flex h-10 min-w-10 items-center justify-center gap-1.5 whitespace-nowrap shrink-0 px-2.5 text-xs font-semibold sm:h-9 sm:px-3 ${
              isPlaying ? 'cyber-btn-primary' : 'cyber-btn-secondary text-[#00F0FF]'
            }`}
          >
            {isPlaying ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" />
                <span className="hidden sm:inline">Stop Tour</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                <span className="hidden sm:inline">Guide Tour</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-sfx-handled="true"
            onClick={() => cyberAudio.toggleMute()}
            aria-label={muted ? 'Enable sound effects' : 'Mute sound effects'}
            title={muted ? 'Sound effects muted — click to enable' : 'Sound effects active — click to mute'}
            className={`cyber-icon-btn inline-flex h-10 w-10 items-center justify-center sm:h-9 sm:w-9 ${
              muted ? 'text-[#94A3B8] hover:text-white' : 'text-[#00F0FF]'
            }`}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <Link
            to={accountPath}
            className={`hidden whitespace-nowrap shrink-0 px-4 py-2 text-xs font-semibold md:inline-flex ${
              user ? 'cyber-btn-secondary' : 'cyber-btn-primary px-5 font-bold'
            }`}
          >
            {accountLabel}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-panel"
            className="cyber-icon-btn inline-flex h-10 w-10 items-center justify-center text-[#E6EDF7] md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <>
          {/* Tap-outside scrim */}
          <button
            type="button"
            aria-label="Close navigation menu"
            tabIndex={-1}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-x-0 bottom-0 top-[var(--nav-h)] z-[-1] cursor-default bg-[#06070B]/60 backdrop-blur-[2px] md:hidden"
          />
          <div
            id="mobile-nav-panel"
            className="absolute inset-x-0 top-full max-h-[calc(100svh-var(--nav-h))] overflow-y-auto overscroll-contain border-b border-t border-[#263552] bg-[#151E31] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl md:hidden"
          >
            <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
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
                Register
              </Link>
              {user && (
                <Link to="/studio" className={mobileLinkClass(location.pathname === '/studio')}>
                  Post Project
                </Link>
              )}
              {user?.role === 'admin' && (
                <Link to="/admin" className={mobileLinkClass(location.pathname === '/admin')}>
                  Admin
                </Link>
              )}
              <Link
                to={accountPath}
                className="cyber-btn-primary mt-2 inline-flex min-h-11 items-center justify-center px-4 py-2.5 text-sm font-semibold"
              >
                {accountLabel}
              </Link>
            </nav>
          </div>
        </>
      )}
    </header>
  );
}
