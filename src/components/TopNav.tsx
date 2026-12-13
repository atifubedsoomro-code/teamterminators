import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, Play, Square, Volume2, VolumeX, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGuideTour } from '../context/GuideTourContext';
import { cyberAudio } from '../lib/cyberAudio';

export function TopNav() {
  const { user } = useAuth();
  const { isPlaying, toggleTour } = useGuideTour();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [muted, setMuted] = useState(() => cyberAudio.isMuted());

  useEffect(() => {
    return cyberAudio.subscribe((nextMuted) => setMuted(nextMuted));
  }, []);

  const navLinkClass = (active: boolean) =>
    `whitespace-nowrap shrink-0 text-sm font-medium transition-colors duration-150 ${
      active
        ? 'text-[#00F0FF] underline decoration-[#00F0FF] underline-offset-8'
        : 'text-[#A8B3C7] hover:text-[#E6EDF7] hover:underline hover:decoration-[#00F0FF]/60 hover:underline-offset-8'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-[#263552] bg-[#10182B]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-6 py-4 lg:px-10">
        {/* Zone 1: Brand Wordmark */}
        <Link
          to="/"
          className="group inline-flex items-baseline gap-2 whitespace-nowrap shrink-0"
        >
          <span className="font-display text-base font-bold tracking-tight text-[#F8FAFC] transition-colors group-hover:text-[#00F0FF] sm:text-lg">
            Team Terminators
          </span>
          <span className="font-mono text-[11px] font-medium tracking-wider text-[#94A3B8] transition-colors group-hover:text-[#00F0FF]">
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
        <div className="flex items-center gap-2.5 shrink-0">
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
            className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap shrink-0 px-3 text-xs font-semibold ${
              isPlaying ? 'cyber-btn-primary' : 'cyber-btn-secondary text-[#00F0FF]'
            }`}
          >
            {isPlaying ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Stop Tour</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Guide Tour</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-sfx-handled="true"
            onClick={() => cyberAudio.toggleMute()}
            aria-label={muted ? 'Enable sound effects' : 'Mute sound effects'}
            title={muted ? 'Sound effects muted — click to enable' : 'Sound effects active — click to mute'}
            className={`cyber-icon-btn inline-flex h-9 w-9 items-center justify-center ${
              muted ? 'text-[#94A3B8] hover:text-white' : 'text-[#00F0FF]'
            }`}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          {user ? (
            <Link
              to={user.role === 'admin' ? '/admin' : '/studio'}
              className="cyber-btn-secondary hidden whitespace-nowrap shrink-0 px-4 py-2 text-xs font-semibold md:inline-flex"
            >
              {user.role === 'admin' ? 'Admin Console' : user.codename}
            </Link>
          ) : (
            <Link
              to="/login"
              className="cyber-btn-primary hidden whitespace-nowrap shrink-0 px-5 py-2 text-xs font-bold md:inline-flex"
            >
              Sign In
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="cyber-icon-btn inline-flex h-10 w-10 items-center justify-center text-[#E6EDF7] md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#263552] bg-[#151E31] px-6 py-4 md:hidden">
          <nav className="flex flex-col gap-3" aria-label="Mobile navigation">
            <Link
              to="/projects"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 text-sm text-[#CBD5E1] hover:text-[#00F0FF]"
            >
              Projects
            </Link>
            <Link
              to="/team"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 text-sm text-[#CBD5E1] hover:text-[#00F0FF]"
            >
              Team
            </Link>
            <Link
              to="/register"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 text-sm text-[#CBD5E1] hover:text-[#00F0FF]"
            >
              Register
            </Link>
            {user && (
              <Link
                to="/studio"
                onClick={() => setMobileOpen(false)}
                className="py-1.5 text-sm text-[#CBD5E1] hover:text-[#00F0FF]"
              >
                Post Project
              </Link>
            )}
            {user?.role === 'admin' && (
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="py-1.5 text-sm text-[#00F0FF]"
              >
                Admin
              </Link>
            )}
            <Link
              to={user ? (user.role === 'admin' ? '/admin' : '/studio') : '/login'}
              onClick={() => setMobileOpen(false)}
              className="cyber-btn-primary mt-2 inline-flex justify-center px-4 py-2.5 text-xs font-semibold"
            >
              {user ? (user.role === 'admin' ? 'Admin Console' : user.codename) : 'Sign In'}
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
