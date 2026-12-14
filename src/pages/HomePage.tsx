import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  Compass,
  Globe,
  Image as ImageIcon,
  Monitor,
  MousePointerClick,
  PanelRight,
  Play,
  SlidersHorizontal,
  Square,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  StudioCameraPreset,
  StudioHoverTarget,
  WallDisplayMode,
} from '../components/CyberWorld3D';
import { LeftScrollRail } from '../components/LeftScrollRail';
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
  totalProjects: number;
  worldDataReady: boolean;
  onSelectProjectForBreach: (project: PortfolioProject) => void;
  onOpenDeveloperBio?: (developer: DeveloperRoomProfile) => void;
  cameraPreset: StudioCameraPreset;
  onChangeCameraPreset: (preset: StudioCameraPreset) => void;
  wallDisplayMode: WallDisplayMode;
  onChangeWallDisplayMode: (mode: WallDisplayMode) => void;
  interactiveProjectId: string | null;
  onChangeInteractiveProjectId: (projectId: string | null) => void;
  hoverTarget: StudioHoverTarget | null;
}

export function HomePage({
  developers,
  totalProjects,
  worldDataReady,
  onSelectProjectForBreach,
  onOpenDeveloperBio,
  cameraPreset,
  onChangeCameraPreset,
  wallDisplayMode,
  onChangeWallDisplayMode,
  interactiveProjectId,
  onChangeInteractiveProjectId,
  hoverTarget,
}: HomePageProps) {
  const { roomSlug, projectSlug } = useParams<{ roomSlug?: string; projectSlug?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { isPlaying: isTourPlaying, activeCaption, toggleTour } = useGuideTour();

  const [scrollProgress, setScrollProgress] = useState(0);
  const [muted, setMuted] = useState(() => cyberAudio.isMuted());
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [desktopPanelOpen, setDesktopPanelOpen] = useState(true);

  const prevGateOpenRef = useRef(false);
  const prevRoomIdxRef = useRef(-1);
  const prevProjectKeyRef = useRef('');
  const prevScrollYRef = useRef(0);

  const programmaticScrollUntilRef = useRef(0);
  const lastAppliedRouteRef = useRef<string | null>(null);
  const isTourPlayingRef = useRef(isTourPlaying);

  useEffect(() => {
    return cyberAudio.subscribe((nextMuted) => setMuted(nextMuted));
  }, []);

  useEffect(() => {
    isTourPlayingRef.current = isTourPlaying;
  }, [isTourPlaying]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && /INPUT|TEXTAREA|SELECT/.test(target.tagName)) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
      if (e.key === 'Escape' && interactiveProjectId) {
        onChangeInteractiveProjectId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [interactiveProjectId, onChangeInteractiveProjectId]);

  useEffect(() => {
    let rafId = 0;
    const measure = () => {
      rafId = 0;
      const currY = window.scrollY;
      if (Math.abs(currY - prevScrollYRef.current) > 48) {
        prevScrollYRef.current = currY;
        cyberAudio.playScrollPulse();
        if (Date.now() > programmaticScrollUntilRef.current) {
          onChangeCameraPreset('auto');
          onChangeInteractiveProjectId(null);
        }
      }
      const maxScroll = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1,
      );
      setScrollProgress(Math.min(Math.max(currY / maxScroll, 0), 1));
    };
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
  }, [developers.length, onChangeCameraPreset, onChangeInteractiveProjectId]);

  const tour = useMemo(
    () => evaluateTourScroll(scrollProgress, developers),
    [scrollProgress, developers],
  );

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
      onChangeInteractiveProjectId(null);
    } else if (tour.phase !== 'room') {
      prevRoomIdxRef.current = -1;
      onChangeInteractiveProjectId(null);
      if (cameraPreset !== 'auto') onChangeCameraPreset('auto');
    }
  }, [
    tour.phase,
    tour.activeRoomIndex,
    cameraPreset,
    onChangeCameraPreset,
    onChangeInteractiveProjectId,
  ]);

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
      onChangeCameraPreset('auto');
      onChangeInteractiveProjectId(null);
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
    [
      developers,
      getProgressForRoomProject,
      location.pathname,
      navigate,
      onChangeCameraPreset,
      onChangeInteractiveProjectId,
      scrollToProgress,
    ],
  );

  const jumpToDrone = useCallback(() => {
    onChangeCameraPreset('auto');
    onChangeInteractiveProjectId(null);
    lastAppliedRouteRef.current = '/';
    if (location.pathname !== '/') {
      navigate('/');
    }
    scrollToProgress(0, 'smooth');
  }, [
    location.pathname,
    navigate,
    onChangeCameraPreset,
    onChangeInteractiveProjectId,
    scrollToProgress,
  ]);

  const jumpToRailProgress = useCallback(
    (targetProgress: number) => {
      onChangeCameraPreset('auto');
      onChangeInteractiveProjectId(null);
      if (targetProgress <= 0.02 && location.pathname !== '/') {
        lastAppliedRouteRef.current = '/';
        navigate('/');
      }
      scrollToProgress(targetProgress, 'smooth');
    },
    [location.pathname, navigate, onChangeCameraPreset, onChangeInteractiveProjectId, scrollToProgress],
  );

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
  const activeProject =
    tour.phase === 'room' && activeDeveloper
      ? (activeDeveloper.projects[tour.activeProjectIndex] ?? activeDeveloper.projects[0] ?? null)
      : null;

  const isWallInteractive = Boolean(
    activeProject && interactiveProjectId === activeProject.id && wallDisplayMode === 'live',
  );

  const toggleWallInteractive = () => {
    if (!activeProject) return;
    cyberAudio.playClick();
    if (isWallInteractive) {
      onChangeInteractiveProjectId(null);
      onChangeCameraPreset('auto');
    } else {
      onChangeWallDisplayMode('live');
      onChangeCameraPreset('screen');
      onChangeInteractiveProjectId(activeProject.id);
    }
  };

  const captionLine = useMemo(() => {
    if (isTourPlaying && activeCaption) return activeCaption;
    if (!isTourPlaying && scrollProgress > 0.04 && tour.phase !== 'room') {
      if (tour.phase === 'drone') return 'Approaching Team Terminators Studio...';
      if (tour.phase === 'gate') return 'Opening Lobby Entrance...';
      if (tour.phase === 'atrium') return 'Entering Engineering Atrium...';
    }
    return '';
  }, [isTourPlaying, activeCaption, scrollProgress, tour.phase]);

  const showLandingHero = scrollProgress < 0.06 && !isTourPlaying && !roomSlug;

  return (
    <div className="pointer-events-none relative z-10">
      {/* Top-Right Floor / Developer Selector */}
      <TopRightRoomSelector
        developers={developers}
        activePhase={tour.phase}
        activeRoomIndex={tour.activeRoomIndex}
        onJumpToDrone={jumpToDrone}
        onJumpToRoom={(idx) => jumpToRoom(idx, 0)}
      />

      {/* Left-Side Live Editorial Scroll Progress Rail */}
      <LeftScrollRail
        developers={developers}
        tour={tour}
        scrollProgress={scrollProgress}
        showLandingHero={showLandingHero}
        onJumpToProgress={jumpToRailProgress}
        onJumpToRoomProject={(roomIdx, projIdx = 0) => jumpToRoom(roomIdx, projIdx)}
      />

      {/* Unboxed Editorial Portfolio Intro (leaves 3D building unobstructed) */}
      {showLandingHero && (
        <section
          aria-label="Team Terminators Engineering Portfolio"
          className="pointer-events-none fixed left-4 top-[calc(var(--nav-h)+1.25rem)] z-20 max-w-md sm:left-6 lg:left-10"
        >
          <p className="font-mono text-[11px] font-semibold tracking-wider text-[#7DD3FC] uppercase drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
            {developers.length} {developers.length === 1 ? 'Floor' : 'Floors'} · {totalProjects}{' '}
            Live {totalProjects === 1 ? 'App' : 'Apps'}
          </p>
          <h1 className="font-display mt-1.5 text-3xl font-bold tracking-tight text-white drop-shadow-[0_3px_14px_rgba(3,7,18,0.92)] sm:text-4xl">
            Team Terminators
          </h1>
          <p className="mt-2 max-w-sm text-xs leading-relaxed text-[#E2E8F0] drop-shadow-[0_2px_10px_rgba(3,7,18,0.95)] sm:text-sm">
            Multi-floor architectural engineering studio showcasing live web apps across desktop and
            mobile viewports.
          </p>
          <div className="pointer-events-auto mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => jumpToRoom(0, 0)}
              className="cyber-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold"
            >
              Enter 3D Studio
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <Link
              to="/projects"
              className="cyber-btn-secondary inline-flex items-center px-3.5 py-2 text-xs font-semibold"
            >
              All Projects
            </Link>
          </div>
        </section>
      )}

      {/* Initial Landing Scroll Cue */}
      {showLandingHero && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed bottom-20 left-1/2 z-20 hidden -translate-x-1/2 flex-col items-center gap-1.5 md:flex"
        >
          <div className="flex h-8 w-5 justify-center rounded-full border border-[#38BDF8]/70 bg-[#060A13]/55 pt-1.5 backdrop-blur-md">
            <span className="scroll-wheel-dot h-1.5 w-1 rounded-full bg-[#7DD3FC]" />
          </div>
          <span className="font-mono text-[10px] font-semibold tracking-widest text-[#CBD5E1] uppercase drop-shadow">
            Scroll to Tour
          </span>
        </div>
      )}

      {/* Unboxed Floating Narration / Scroll Phase Caption */}
      {captionLine && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-4 top-[calc(var(--nav-h)+3.75rem)] z-20 font-mono text-xs leading-relaxed text-[#E2E8F0] drop-shadow-[0_2px_10px_rgba(0,0,0,0.92)] md:inset-x-auto md:top-auto md:bottom-20 md:left-1/2 md:max-w-lg md:-translate-x-1/2 md:text-center md:text-sm"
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

      {/* Lightweight Translucent 3D Hover Hint */}
      {hoverTarget && (
        <div
          aria-live="polite"
          className="glass-studio-card pointer-events-none fixed bottom-20 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs md:flex"
        >
          <span className="font-semibold text-white">{hoverTarget.label}</span>
          <span className="text-[#64748B]" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-[11px] text-[#7DD3FC]">{hoverTarget.hint}</span>
        </div>
      )}

      {/* Collapsible Translucent Bottom Studio Dock */}
      <div className="pointer-events-auto fixed left-3 top-[calc(var(--nav-h)+0.75rem)] z-30 md:top-auto md:bottom-4 md:left-1/2 md:-translate-x-1/2">
        {dockCollapsed ? (
          <button
            type="button"
            onClick={() => setDockCollapsed(false)}
            aria-label="Show 3D studio controls"
            className="glass-studio-card inline-flex h-9 items-center gap-2 rounded-xl px-3.5 text-xs font-semibold text-[#E2E8F0] transition-colors hover:border-[#38BDF8]/60 hover:text-[#7DD3FC]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span>Studio Controls</span>
          </button>
        ) : (
          <div className="glass-studio-card flex max-w-[calc(100vw-1.5rem)] flex-wrap items-center gap-1 rounded-xl p-1.5">
            {tour.phase === 'room' && (
              <>
                <div className="flex items-center gap-0.5 border-r border-white/[0.1] pr-1.5">
                  {(
                    [
                      { id: 'auto', label: 'Auto', icon: Compass },
                      { id: 'gallery', label: 'Room', icon: Monitor },
                      { id: 'screen', label: 'Screen', icon: Globe },
                      { id: 'desk', label: 'Desk', icon: User },
                    ] as const
                  ).map(({ id, label, icon: Icon }) => {
                    const active = cameraPreset === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          cyberAudio.playClick();
                          onChangeCameraPreset(id);
                          if (id !== 'screen') onChangeInteractiveProjectId(null);
                        }}
                        title={`Camera: ${label}`}
                        className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold transition-colors ${
                          active
                            ? 'bg-gradient-to-r from-[#38BDF8] to-[#818CF8] text-[#050811]'
                            : 'text-[#CBD5E1] hover:bg-white/[0.08] hover:text-white'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">{label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="hidden items-center gap-0.5 border-r border-white/[0.1] pr-1.5 sm:flex">
                  <button
                    type="button"
                    onClick={() => {
                      cyberAudio.playClick();
                      onChangeWallDisplayMode(wallDisplayMode === 'live' ? 'thumbnail' : 'live');
                      if (wallDisplayMode === 'live') onChangeInteractiveProjectId(null);
                    }}
                    title="Switch 3D wall frame between Live Web App and Thumbnail"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold text-[#CBD5E1] transition-colors hover:bg-white/[0.08] hover:text-[#7DD3FC]"
                  >
                    {wallDisplayMode === 'live' ? (
                      <>
                        <Globe className="h-3.5 w-3.5 text-[#38BDF8]" />
                        <span>Wall: Live</span>
                      </>
                    ) : (
                      <>
                        <ImageIcon className="h-3.5 w-3.5 text-[#38BDF8]" />
                        <span>Wall: Photo</span>
                      </>
                    )}
                  </button>

                  {activeProject && (
                    <button
                      type="button"
                      onClick={toggleWallInteractive}
                      title="Scroll and click directly inside the live 3D wall preview (Esc to exit)"
                      className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold transition-colors ${
                        isWallInteractive
                          ? 'bg-gradient-to-r from-[#34D399] to-[#38BDF8] text-[#050811]'
                          : 'text-[#CBD5E1] hover:bg-white/[0.08] hover:text-[#7DD3FC]'
                      }`}
                    >
                      <MousePointerClick className="h-3.5 w-3.5" />
                      <span>{isWallInteractive ? 'Exit Live' : 'Interact'}</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    cyberAudio.playClick();
                    setDesktopPanelOpen((prev) => !prev);
                  }}
                  title={desktopPanelOpen ? 'Hide side dossier' : 'Show side dossier'}
                  className={`hidden h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold transition-colors md:inline-flex ${
                    desktopPanelOpen
                      ? 'bg-white/12 text-[#7DD3FC]'
                      : 'text-[#CBD5E1] hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  <PanelRight className="h-3.5 w-3.5" />
                  <span>Details</span>
                </button>
              </>
            )}

            <button
              type="button"
              data-sfx-handled="true"
              onClick={toggleTour}
              aria-label={isTourPlaying ? 'Stop guided portfolio tour' : 'Play guided portfolio tour'}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold transition-colors ${
                isTourPlaying
                  ? 'bg-gradient-to-r from-[#38BDF8] to-[#818CF8] text-[#050811]'
                  : 'text-[#7DD3FC] hover:bg-white/[0.08]'
              }`}
            >
              {isTourPlaying ? (
                <>
                  <Square className="h-3 w-3 fill-current" />
                  <span>Stop Tour</span>
                </>
              ) : (
                <>
                  <Play className="h-3 w-3 fill-current" />
                  <span>Tour</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-sfx-handled="true"
              onClick={() => cyberAudio.toggleMute()}
              aria-label={muted ? 'Enable sound effects' : 'Mute sound effects'}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-white/[0.08] ${
                muted ? 'text-[#94A3B8] hover:text-white' : 'text-[#38BDF8]'
              }`}
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setDockCollapsed(true)}
              aria-label="Hide studio controls"
              title="Collapse controls (H)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#94A3B8] transition-colors hover:bg-white/[0.08] hover:text-white"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Side Translucent Glass Details Card Shown Inside Developer Floors */}
      {tour.phase === 'room' && activeDeveloper && desktopPanelOpen && (
        <RoomProjectSidePanel
          developer={activeDeveloper}
          roomIndex={tour.activeRoomIndex}
          totalRooms={developers.length}
          activeProjectIndex={tour.activeProjectIndex}
          onSelectProjectIndex={(pIdx) => jumpToRoom(tour.activeRoomIndex, pIdx)}
          onPrevRoom={() => jumpToRoom(tour.activeRoomIndex - 1, 0)}
          onNextRoom={() => jumpToRoom(tour.activeRoomIndex + 1, 0)}
          onBreachSelect={onSelectProjectForBreach}
          onOpenDeveloperBio={onOpenDeveloperBio}
          onCloseDesktop={() => setDesktopPanelOpen(false)}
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
