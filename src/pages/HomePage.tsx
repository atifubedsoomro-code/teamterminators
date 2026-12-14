import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { RoomProjectSidePanel } from '../components/RoomProjectSidePanel';
import { TopRightRoomSelector } from '../components/TopRightRoomSelector';
import { TypewriterText } from '../components/TypewriterText';
import { useGuideTour } from '../context/GuideTourContext';
import { cyberAudio } from '../lib/cyberAudio';
import {
  getRoomPath,
  getRoomProjectPath,
  resolveRoomAndProjectFromSlugs,
} from '../lib/roomRoutes';
import { buildRoomScrollSegments, evaluateTourScroll } from '../lib/worldScrollTour';
import type { DeveloperRoomProfile } from '../three/developerRooms';
import type { PortfolioProject } from '../types';

interface HomePageProps {
  developers: DeveloperRoomProfile[];
  worldDataReady: boolean;
  onSelectProjectForBreach: (project: PortfolioProject) => void;
}

export function HomePage({
  developers,
  worldDataReady,
  onSelectProjectForBreach,
}: HomePageProps) {
  const { roomSlug, projectSlug } = useParams<{ roomSlug?: string; projectSlug?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { isPlaying: isTourPlaying, activeCaption } = useGuideTour();

  const [scrollProgress, setScrollProgress] = useState(0);
  const prevGateOpenRef = useRef(false);
  const prevRoomIdxRef = useRef(-1);
  const prevProjectKeyRef = useRef('');
  const prevScrollYRef = useRef(0);

  const programmaticScrollUntilRef = useRef(0);
  const lastAppliedRouteRef = useRef<string | null>(null);
  const isTourPlayingRef = useRef(isTourPlaying);

  useEffect(() => {
    isTourPlayingRef.current = isTourPlaying;
  }, [isTourPlaying]);

  useEffect(() => {
    let rafId = 0;
    const measure = () => {
      rafId = 0;
      const currY = window.scrollY;
      if (Math.abs(currY - prevScrollYRef.current) > 48) {
        prevScrollYRef.current = currY;
        cyberAudio.playScrollPulse();
      }
      const maxScroll = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1,
      );
      setScrollProgress(Math.min(Math.max(currY / maxScroll, 0), 1));
    };
    // Coalesce bursts of scroll/resize events (very frequent on touch devices) into one update per frame.
    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [developers.length]);

  const tour = useMemo(
    () => evaluateTourScroll(scrollProgress, developers),
    [scrollProgress, developers],
  );

  // Sound cues synchronized cleanly with scroll milestones
  useEffect(() => {
    if (tour.gateOpen !== prevGateOpenRef.current) {
      if (tour.gateOpen) {
        cyberAudio.playGateOpen();
      } else {
        cyberAudio.playGateClose();
      }
      prevGateOpenRef.current = tour.gateOpen;
    }
  }, [tour.gateOpen]);

  useEffect(() => {
    if (tour.phase === 'room' && tour.activeRoomIndex !== prevRoomIdxRef.current) {
      if (prevRoomIdxRef.current !== -1) {
        cyberAudio.playRoomSelect();
      }
      prevRoomIdxRef.current = tour.activeRoomIndex;
    } else if (tour.phase !== 'room') {
      prevRoomIdxRef.current = -1;
    }
  }, [tour.phase, tour.activeRoomIndex]);

  useEffect(() => {
    if (tour.phase !== 'room') {
      prevProjectKeyRef.current = '';
      return;
    }
    const key = `${tour.activeRoomIndex}:${tour.activeProjectIndex}`;
    if (prevProjectKeyRef.current && prevProjectKeyRef.current !== key) {
      cyberAudio.playProjectZoom();
    }
    prevProjectKeyRef.current = key;
  }, [tour.phase, tour.activeRoomIndex, tour.activeProjectIndex]);

  const scrollToProgress = useCallback((targetProgress: number, behavior: ScrollBehavior = 'smooth') => {
    programmaticScrollUntilRef.current = Date.now() + (behavior === 'auto' ? 120 : 950);
    const maxScroll = Math.max(
      document.documentElement.scrollHeight - window.innerHeight,
      1,
    );
    window.scrollTo({
      top: Math.round(Math.min(Math.max(targetProgress, 0), 1) * maxScroll),
      behavior,
    });
  }, []);

  const getProgressForRoomProject = useCallback(
    (roomIndex: number, projectIndex = 0) => {
      const segments = buildRoomScrollSegments(developers);
      const clampedRoom = Math.min(Math.max(roomIndex, 0), Math.max(segments.length - 1, 0));
      const seg = segments[clampedRoom];
      if (!seg) return 0;

      const dev = developers[clampedRoom];
      const projCount = dev ? dev.projects.length : 0;

      let roomProg = 0.45;
      if (projCount > 0) {
        const focusProg = (Math.min(Math.max(projectIndex, 0), projCount - 1) + 0.42) / projCount;
        roomProg = 0.14 + focusProg * (0.92 - 0.14);
      }

      return seg.start + roomProg * (seg.end - seg.start);
    },
    [developers],
  );

  const jumpToRoom = useCallback(
    (roomIndex: number, projectIndex = 0, syncUrl = true) => {
      const targetP = getProgressForRoomProject(roomIndex, projectIndex);
      const dev = developers[roomIndex];
      if (syncUrl && dev) {
        const proj = dev.projects[projectIndex] ?? dev.projects[0];
        const nextPath = proj ? getRoomProjectPath(dev, proj) : getRoomPath(dev);
        lastAppliedRouteRef.current = nextPath;
        if (location.pathname !== nextPath) {
          navigate(nextPath);
        }
      }
      scrollToProgress(targetP, 'smooth');
    },
    [developers, getProgressForRoomProject, location.pathname, navigate, scrollToProgress],
  );

  const jumpToDrone = useCallback(() => {
    lastAppliedRouteRef.current = '/';
    if (location.pathname !== '/') {
      navigate('/');
    }
    scrollToProgress(0, 'smooth');
  }, [location.pathname, navigate, scrollToProgress]);

  // 1. Handle direct URL entry (/room-slug or /room-slug/project-slug) and browser history navigation
  useEffect(() => {
    if (!worldDataReady || developers.length === 0) return;
    if (lastAppliedRouteRef.current === location.pathname) return;

    if (roomSlug) {
      const resolved = resolveRoomAndProjectFromSlugs(developers, roomSlug, projectSlug);
      if (resolved) {
        lastAppliedRouteRef.current = location.pathname;
        const targetP = getProgressForRoomProject(resolved.roomIndex, resolved.projectIndex);
        scrollToProgress(targetP, 'smooth');
      } else {
        lastAppliedRouteRef.current = '/';
        navigate('/', { replace: true });
        scrollToProgress(0, 'smooth');
      }
      return;
    }

    lastAppliedRouteRef.current = location.pathname;
    if (location.pathname === '/' && window.scrollY > 40 && !isTourPlayingRef.current) {
      scrollToProgress(0, 'smooth');
    }
  }, [
    worldDataReady,
    roomSlug,
    projectSlug,
    location.pathname,
    developers,
    getProgressForRoomProject,
    navigate,
    scrollToProgress,
  ]);

  // 2. Keep the browser URL bar synchronized live as scrolling moves between rooms & projects
  useEffect(() => {
    if (!worldDataReady || developers.length === 0) return;
    if (Date.now() < programmaticScrollUntilRef.current) return;

    let expectedPath = '/';
    if (tour.phase === 'room') {
      const dev = developers[tour.activeRoomIndex];
      if (dev) {
        const proj = dev.projects[tour.activeProjectIndex];
        expectedPath = proj ? getRoomProjectPath(dev, proj) : getRoomPath(dev);
      }
    }

    if (location.pathname !== expectedPath) {
      lastAppliedRouteRef.current = expectedPath;
      navigate(expectedPath, { replace: true });
    }
  }, [
    worldDataReady,
    tour.phase,
    tour.activeRoomIndex,
    tour.activeProjectIndex,
    developers,
    location.pathname,
    navigate,
  ]);

  const activeDeveloper = developers[tour.activeRoomIndex] ?? developers[0] ?? null;

  const captionLine = useMemo(() => {
    if (isTourPlaying && activeCaption) return activeCaption;
    if (!isTourPlaying && scrollProgress > 0.04 && tour.phase !== 'room') {
      if (tour.phase === 'drone') return 'Approaching Team Terminators Office Gate...';
      if (tour.phase === 'gate') return 'Unlocking Security Gate...';
      if (tour.phase === 'atrium') return 'Entering Headquarters Atrium...';
    }
    return '';
  }, [isTourPlaying, activeCaption, scrollProgress, tour.phase]);

  return (
    <div className="pointer-events-none relative z-10">
      {/* Top-Right Manual Room Selector */}
      <TopRightRoomSelector
        developers={developers}
        activePhase={tour.phase}
        activeRoomIndex={tour.activeRoomIndex}
        onJumpToDrone={jumpToDrone}
        onJumpToRoom={(idx) => jumpToRoom(idx, 0)}
      />

      {/* Initial Landing Cue: Pure Animated Scroll Indicator Over Drone View (Zero Buttons or Boxes) */}
      {scrollProgress < 0.06 && !isTourPlaying && !roomSlug && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed bottom-[max(2rem,env(safe-area-inset-bottom))] left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2"
        >
          <div className="flex h-10 w-6 justify-center rounded-full border-2 border-[#00F0FF]/80 bg-[#0B1120]/35 pt-2 backdrop-blur-xs">
            <span className="scroll-wheel-dot h-2 w-1 rounded-full bg-[#00F0FF]" />
          </div>
          <div className="flex flex-col items-center -space-y-2 text-[#00F0FF]/85">
            <ChevronDown className="h-4 w-4 animate-bounce" />
            <ChevronDown className="h-4 w-4 opacity-55 animate-bounce" />
          </div>
          <span className="font-mono text-[11px] font-semibold tracking-widest text-[#E2E8F0] uppercase drop-shadow">
            <span className="pointer-coarse:hidden">Scroll</span>
            <span className="hidden pointer-coarse:inline">Swipe up</span>
          </span>
        </div>
      )}

      {/* Unboxed Floating Typewriter Narration / Scroll Phase Line */}
      {captionLine && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-4 top-[calc(var(--nav-h)+4rem)] z-20 font-mono text-xs leading-relaxed text-[#E2E8F0] drop-shadow-[0_2px_10px_rgba(0,0,0,0.92)] md:inset-x-auto md:top-auto md:bottom-6 md:left-6 md:max-w-lg md:text-sm"
        >
          <TypewriterText
            key={captionLine}
            text={captionLine}
            speedMs={isTourPlaying ? 24 : 20}
            sound={!isTourPlaying}
            showCursor
          />
        </div>
      )}

      {/* Side Details Panel Shown Automatically While Scrolling or Navigating Room Routes */}
      {tour.phase === 'room' && activeDeveloper && (
        <RoomProjectSidePanel
          developer={activeDeveloper}
          roomIndex={tour.activeRoomIndex}
          totalRooms={developers.length}
          activeProjectIndex={tour.activeProjectIndex}
          onSelectProjectIndex={(pIdx) => jumpToRoom(tour.activeRoomIndex, pIdx)}
          onPrevRoom={() => jumpToRoom(tour.activeRoomIndex - 1, 0)}
          onNextRoom={() => jumpToRoom(tour.activeRoomIndex + 1, 0)}
          onBreachSelect={onSelectProjectForBreach}
        />
      )}

      {/* Clean Scroll Runway Driving Drone -> Gate -> Atrium -> Room-by-Room Wall Frame Tours */}
      <div className="h-[260vh]" aria-hidden="true" />
      {developers.map((dev) => (
        <div key={dev.id} aria-hidden="true">
          <div className="h-[170vh]" />
          {Array.from({ length: Math.max(dev.projects.length, 1) }).map((_, pIdx) => (
            <div key={pIdx} className="h-[135vh]" />
          ))}
        </div>
      ))}
    </div>
  );
}
