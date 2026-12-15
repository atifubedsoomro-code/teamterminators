import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUp,
  Briefcase,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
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
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ContactModalDefaults } from '../components/ContactTeamModal';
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
import { applyRouteSeo } from '../lib/seo';
import {
  buildRoomScrollSegments,
  evaluateTourScroll,
  getRooftopStartProgress,
  INTRO_VH,
  ROOFTOP_VH,
  roomHeightVh,
} from '../lib/worldScrollTour';
import type { DeveloperRoomProfile } from '../three/developerRooms';
import type { PortfolioProject } from '../types';

interface HomePageProps {
  developers: DeveloperRoomProfile[];
  totalProjects: number;
  worldDataReady: boolean;
  onSelectProjectForBreach: (project: PortfolioProject) => void;
  onOpenDeveloperBio?: (developer: DeveloperRoomProfile) => void;
  onRequestProject?: (defaults?: ContactModalDefaults) => void;
  cameraPreset: StudioCameraPreset;
  onChangeCameraPreset: (preset: StudioCameraPreset) => void;
  wallDisplayMode: WallDisplayMode;
  onChangeWallDisplayMode: (mode: WallDisplayMode) => void;
  interactiveProjectId: string | null;
  onChangeInteractiveProjectId: (projectId: string | null) => void;
  hoverTarget: StudioHoverTarget | null;
  isDemoMode?: boolean;
  routePrefix?: string;
}

export function HomePage({
  developers,
  totalProjects,
  worldDataReady,
  onSelectProjectForBreach,
  onOpenDeveloperBio,
  onRequestProject,
  cameraPreset,
  onChangeCameraPreset,
  wallDisplayMode,
  onChangeWallDisplayMode,
  interactiveProjectId,
  onChangeInteractiveProjectId,
  hoverTarget,
  isDemoMode = false,
  routePrefix = '',
}: HomePageProps) {
  const { roomSlug, projectSlug } = useParams<{ roomSlug?: string; projectSlug?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { isPlaying: isTourPlaying, activeCaption, toggleTour } = useGuideTour();

  const homeRoot = routePrefix || '/';

  const [scrollProgress, setScrollProgress] = useState(0);
  const [muted, setMuted] = useState(() => cyberAudio.isMuted());
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [mobileCamOpen, setMobileCamOpen] = useState(false);
  const [desktopPanelOpen, setDesktopPanelOpen] = useState(true);
  const [floorBanner, setFloorBanner] = useState<{
    key: string;
    floorNumber: number;
    fullName: string;
    specialty: string;
    accentHex: string;
    fading: boolean;
  } | null>(null);
  const floorBannerTimerRef = useRef<number[]>([]);

  const prevGateOpenRef = useRef(false);
  const prevRoomIdxRef = useRef(-1);
  const prevProjectKeyRef = useRef('');
  const prevScrollYRef = useRef(0);
  const prevTourPhaseRef = useRef<string>('drone');
  const prevMoonLockedRef = useRef(false);
  const prevLiftingRef = useRef(false);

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

      floorBannerTimerRef.current.forEach((id) => window.clearTimeout(id));
      floorBannerTimerRef.current = [];

      const dev = developers[tour.activeRoomIndex];
      if (dev) {
        const bannerKey = `${dev.id}:${tour.activeRoomIndex}:${Date.now()}`;
        setFloorBanner({
          key: bannerKey,
          floorNumber: dev.floorNumber,
          fullName: dev.fullName,
          specialty: dev.specialty,
          accentHex: dev.accentHex,
          fading: false,
        });
        const fadeTimer = window.setTimeout(() => {
          setFloorBanner((prev) => (prev?.key === bannerKey ? { ...prev, fading: true } : prev));
        }, 2150);
        const clearTimer = window.setTimeout(() => {
          setFloorBanner((prev) => (prev?.key === bannerKey ? null : prev));
        }, 2550);
        floorBannerTimerRef.current.push(fadeTimer, clearTimer);
      }
    } else if (tour.phase !== 'room') {
      prevRoomIdxRef.current = -1;
      setMobileCamOpen(false);
      setFloorBanner(null);
      floorBannerTimerRef.current.forEach((id) => window.clearTimeout(id));
      floorBannerTimerRef.current = [];
      onChangeInteractiveProjectId(null);
      if (cameraPreset !== 'auto') onChangeCameraPreset('auto');
    }
  }, [
    tour.phase,
    tour.activeRoomIndex,
    developers,
    cameraPreset,
    onChangeCameraPreset,
    onChangeInteractiveProjectId,
  ]);

  useEffect(() => {
    return () => {
      floorBannerTimerRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const rooftopStage = useMemo(() => {
    if (tour.phase !== 'rooftop') return 'none' as const;
    const rp = tour.rooftopProgress;
    if (rp < 0.24) return 'lift' as const;
    if (rp < 0.46) return 'party' as const;
    if (rp < 0.67) return 'entering' as const;
    if (rp < 0.85) return 'focusing' as const;
    return 'locked' as const;
  }, [tour.phase, tour.rooftopProgress]);

  const isRidingGlassLift = useMemo(() => {
    if (rooftopStage === 'lift') return true;
    if (tour.phase !== 'room') return false;
    return (tour.activeRoomIndex > 0 && tour.roomProgress < 0.16) || tour.roomProgress >= 0.88;
  }, [rooftopStage, tour.phase, tour.activeRoomIndex, tour.roomProgress]);

  useEffect(() => {
    if (tour.phase === 'rooftop' && prevTourPhaseRef.current !== 'rooftop') {
      cyberAudio.playRooftopArrive();
    }
    prevTourPhaseRef.current = tour.phase;

    if (isRidingGlassLift && !prevLiftingRef.current) {
      cyberAudio.playLiftHum();
    }
    prevLiftingRef.current = isRidingGlassLift;

    const isLocked = rooftopStage === 'locked';
    if (isLocked && !prevMoonLockedRef.current) {
      cyberAudio.playAutoFocusLock();
    }
    prevMoonLockedRef.current = isLocked;
  }, [tour.phase, rooftopStage, isRidingGlassLift]);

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
        roomProg = 0.18 + focusProg * (0.86 - 0.18);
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
        const nextPath = proj
          ? getRoomProjectPath(dev, proj, routePrefix)
          : getRoomPath(dev, routePrefix);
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
      routePrefix,
      scrollToProgress,
    ],
  );

  const jumpToDrone = useCallback(() => {
    onChangeCameraPreset('auto');
    onChangeInteractiveProjectId(null);
    lastAppliedRouteRef.current = homeRoot;
    if (location.pathname !== homeRoot) {
      navigate(homeRoot);
    }
    scrollToProgress(0, 'smooth');
  }, [
    homeRoot,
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
      if (targetProgress <= 0.02 && location.pathname !== homeRoot) {
        lastAppliedRouteRef.current = homeRoot;
        navigate(homeRoot);
      }
      scrollToProgress(targetProgress, 'smooth');
    },
    [
      homeRoot,
      location.pathname,
      navigate,
      onChangeCameraPreset,
      onChangeInteractiveProjectId,
      scrollToProgress,
    ],
  );

  const jumpToRooftop = useCallback(() => {
    const start = getRooftopStartProgress(developers);
    const span = Math.max(1 - start, 0.0001);
    jumpToRailProgress(start + span * 0.34);
  }, [developers, jumpToRailProgress]);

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
        lastAppliedRouteRef.current = homeRoot;
        navigate(homeRoot, { replace: true });
        scrollToProgress(0, 'smooth');
      }
      return;
    }

    lastAppliedRouteRef.current = location.pathname;
    if (location.pathname === homeRoot && window.scrollY > 40 && !isTourPlayingRef.current) {
      scrollToProgress(0, 'smooth');
    }
  }, [
    worldDataReady,
    roomSlug,
    projectSlug,
    location.pathname,
    homeRoot,
    developers,
    getProgressForRoomProject,
    navigate,
    scrollToProgress,
  ]);

  useEffect(() => {
    if (!worldDataReady || developers.length === 0) return;
    if (Date.now() < programmaticScrollUntilRef.current) return;

    let expectedPath = homeRoot;
    if (tour.phase === 'room') {
      const dev = developers[tour.activeRoomIndex];
      if (dev) {
        const proj = dev.projects[tour.activeProjectIndex];
        expectedPath = proj
          ? getRoomProjectPath(dev, proj, routePrefix)
          : getRoomPath(dev, routePrefix);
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
    homeRoot,
    routePrefix,
    location.pathname,
    navigate,
  ]);

  const activeDeveloper = developers[tour.activeRoomIndex] ?? developers[0] ?? null;
  const activeProject =
    tour.phase === 'room' && activeDeveloper
      ? (activeDeveloper.projects[tour.activeProjectIndex] ?? activeDeveloper.projects[0] ?? null)
      : null;

  const stepActiveProject = useCallback(
    (direction: -1 | 1, targetDeveloperId?: string) => {
      const targetRoomIdx = targetDeveloperId
        ? Math.max(
            0,
            developers.findIndex((d) => d.id === targetDeveloperId),
          )
        : tour.activeRoomIndex;
      const dev = developers[targetRoomIdx];
      if (!dev || dev.projects.length <= 1) return;
      const baseIdx = targetRoomIdx === tour.activeRoomIndex ? tour.activeProjectIndex : 0;
      const nextIdx = (baseIdx + direction + dev.projects.length) % dev.projects.length;
      cyberAudio.playProjectZoom();
      jumpToRoom(targetRoomIdx, nextIdx);
    },
    [developers, tour.activeRoomIndex, tour.activeProjectIndex, jumpToRoom],
  );

  useEffect(() => {
    const onStepEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ direction?: -1 | 1; developerId?: string }>).detail;
      if (!detail?.direction) return;
      stepActiveProject(detail.direction, detail.developerId);
    };
    const onArrowKeys = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && /INPUT|TEXTAREA|SELECT/.test(target.tagName)) return;
      if (tour.phase !== 'room') return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepActiveProject(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepActiveProject(1);
      }
    };
    window.addEventListener('tt:step-project', onStepEvent);
    window.addEventListener('keydown', onArrowKeys);
    return () => {
      window.removeEventListener('tt:step-project', onStepEvent);
      window.removeEventListener('keydown', onArrowKeys);
    };
  }, [stepActiveProject, tour.phase]);

  useEffect(() => {
    if (tour.phase === 'room' && activeDeveloper) {
      if (activeProject) {
        applyRouteSeo({
          title: `${activeProject.title} · ${activeDeveloper.fullName} — Team Terminators`,
          description: `${activeProject.tagline} Built by ${activeDeveloper.fullName} (${activeDeveloper.specialty}).`,
          path: getRoomProjectPath(activeDeveloper, activeProject, routePrefix),
        });
      } else {
        applyRouteSeo({
          title: `${activeDeveloper.fullName} · 3D Studio Floor — Team Terminators`,
          description: `${activeDeveloper.specialty}. Explore ${activeDeveloper.fullName}'s 3D engineering floor and live applications.`,
          path: getRoomPath(activeDeveloper, routePrefix),
        });
      }
      return;
    }

    if (isDemoMode) {
      applyRouteSeo({
        title: 'Team Terminators — 3D Web & App Studio',
        description:
          'Explore our 3D yacht studio, try live websites on phone and desktop views, meet our builders, and start a project with Team Terminators.',
        path: '/demo',
      });
      return;
    }

    applyRouteSeo({
      title: 'Team Terminators — 3D Web & App Studio',
      description:
        'Explore our 3D yacht studio, try live websites on phone and desktop views, meet our builders, and start a project with Team Terminators.',
      path: '/',
    });
  }, [tour.phase, activeDeveloper, activeProject, isDemoMode, routePrefix]);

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
    if (!isTourPlaying && scrollProgress > 0.04) {
      if (tour.phase === 'drone') return 'Sailing toward Team Terminators...';
      if (tour.phase === 'gate') return 'Opening the front doors...';
      if (tour.phase === 'atrium') return 'Stepping inside the studio...';
      if (tour.phase === 'room' && tour.activeRoomIndex > 0 && tour.roomProgress < 0.16) {
        return `Riding the glass lift to Floor ${String(tour.activeRoomIndex + 1).padStart(2, '0')}...`;
      }
      if (tour.phase === 'room' && tour.roomProgress >= 0.88) {
        return tour.activeRoomIndex >= Math.max(developers.length - 1, 0)
          ? 'Stepping into the glass lift to the Rooftop Terrace...'
          : `Stepping into the glass lift to Floor ${String(tour.activeRoomIndex + 2).padStart(2, '0')}...`;
      }
      if (tour.phase === 'rooftop') {
        if (rooftopStage === 'lift') return 'Taking the glass lift up to the Rooftop Terrace...';
        if (rooftopStage === 'party') return 'Rooftop celebration — scroll to look through the telescope...';
        if (rooftopStage === 'entering') return 'Looking through the observatory telescope...';
        if (rooftopStage === 'focusing') return 'Auto-focusing on the Full Moon...';
      }
    }
    return '';
  }, [
    isTourPlaying,
    activeCaption,
    scrollProgress,
    tour.phase,
    tour.activeRoomIndex,
    tour.roomProgress,
    developers.length,
    rooftopStage,
  ]);

  const glassLiftRouteLabel = useMemo(() => {
    if (!isRidingGlassLift) return '';
    if (rooftopStage === 'lift') {
      const fromNum = String(Math.max(developers.length, 1)).padStart(2, '0');
      return `F${fromNum} -> ROOFTOP`;
    }
    if (tour.phase === 'room' && tour.roomProgress < 0.16 && tour.activeRoomIndex > 0) {
      const fromNum = String(tour.activeRoomIndex).padStart(2, '0');
      const toNum = String(tour.activeRoomIndex + 1).padStart(2, '0');
      return `F${fromNum} -> F${toNum}`;
    }
    if (tour.phase === 'room' && tour.roomProgress >= 0.88) {
      const fromNum = String(tour.activeRoomIndex + 1).padStart(2, '0');
      if (tour.activeRoomIndex >= Math.max(developers.length - 1, 0)) {
        return `F${fromNum} -> ROOFTOP`;
      }
      const toNum = String(tour.activeRoomIndex + 2).padStart(2, '0');
      return `F${fromNum} -> F${toNum}`;
    }
    return '';
  }, [isRidingGlassLift, rooftopStage, developers.length, tour.phase, tour.activeRoomIndex, tour.roomProgress]);

  const showLandingHero = scrollProgress < 0.06 && !isTourPlaying && !roomSlug;
  const dimLeftRailForTelescope = rooftopStage === 'focusing' || rooftopStage === 'locked';

  return (
    <div className="pointer-events-none relative z-10">
      {/* Top-Right Floor / Developer Selector */}
      <TopRightRoomSelector
        developers={developers}
        activePhase={tour.phase}
        activeRoomIndex={tour.activeRoomIndex}
        onJumpToDrone={jumpToDrone}
        onJumpToRoom={(idx) => jumpToRoom(idx, 0)}
        onJumpToRooftop={jumpToRooftop}
      />

      {/* Left-Side Live Editorial Scroll Progress Rail */}
      <div
        className={`transition-opacity duration-300 ${
          dimLeftRailForTelescope ? 'opacity-35 hover:opacity-100' : 'opacity-100'
        }`}
      >
        <LeftScrollRail
          developers={developers}
          tour={tour}
          scrollProgress={scrollProgress}
          showLandingHero={showLandingHero}
          onJumpToProgress={jumpToRailProgress}
          onJumpToRoomProject={(roomIdx, projIdx = 0) => jumpToRoom(roomIdx, projIdx)}
        />
      </div>

      {/* Sleek Glass Lift Deck HUD Indicator (clears dock + selector on mobile) */}
      {glassLiftRouteLabel && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed left-1/2 top-[calc(var(--nav-h)+3.45rem)] z-20 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-md border border-[#E2B96F]/40 bg-[#07090D]/86 px-3.5 py-1 font-mono text-[10.5px] font-semibold tracking-[0.16em] text-[#F5F1E8] uppercase shadow-[0_10px_28px_rgba(0,0,0,0.55)] backdrop-blur-md md:top-[calc(var(--nav-h)+0.65rem)] md:text-[11px]"
        >
          <span className="h-1.5 w-1.5 bg-[#E2B96F]" aria-hidden="true" />
          <span>Glass Lift</span>
          <span className="text-[#F3D396]">{glassLiftRouteLabel}</span>
          <ArrowUp className="h-3 w-3 text-[#3EB489]" aria-hidden="true" />
        </div>
      )}

      {/* Unboxed Architectural Observatory Intro (bottom-safe on mobile, top-left on desktop) */}
      {showLandingHero && (
        <section
          aria-label="Team Terminators Portfolio"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-20 max-md:bg-gradient-to-t max-md:from-[#07090D]/95 max-md:via-[#07090D]/62 max-md:to-transparent max-md:px-4 max-md:pt-12 max-md:pb-[max(1rem,env(safe-area-inset-bottom))] md:inset-x-auto md:bottom-auto md:left-10 md:top-[calc(var(--nav-h)+1.25rem)] md:max-w-md"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[10.5px] font-semibold tracking-[0.18em] text-[#E2B96F] uppercase drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
              24.86° N · {developers.length} {developers.length === 1 ? 'Deck' : 'Decks'} · {totalProjects}{' '}
              {totalProjects === 1 ? 'Work' : 'Works'}
            </p>
            <span className="font-mono text-[10px] tracking-wider text-[#C8C3B8]/85 uppercase md:hidden">
              Scroll ↓
            </span>
          </div>
          <h1 className="font-display mt-1.5 text-2xl font-extrabold tracking-tight text-[#F5F1E8] drop-shadow-[0_3px_14px_rgba(0,0,0,0.92)] sm:text-4xl">
            Team Terminators
          </h1>
          <p className="mt-1.5 hidden max-w-sm text-xs leading-relaxed text-[#C8C3B8] drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] sm:block sm:text-sm">
            An architectural yacht observatory crafted for interactive software. Scroll to ride
            the glass lift and swipe through every engineer&apos;s live workstation screen.
          </p>
          <div className="pointer-events-auto mt-3 flex flex-wrap items-center gap-2.5 sm:mt-4">
            <button
              type="button"
              onClick={() => jumpToRoom(0, 0)}
              className="cyber-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold"
            >
              Step Inside 3D
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <Link
              to="/projects"
              className="cyber-btn-secondary inline-flex items-center px-3.5 py-2 text-xs font-semibold"
            >
              See All Work
            </Link>
            {onRequestProject && (
              <button
                type="button"
                onClick={() => onRequestProject()}
                className="cyber-btn-secondary inline-flex items-center px-3.5 py-2 text-xs font-semibold"
              >
                Hire Us
              </button>
            )}
          </div>
        </section>
      )}

      {/* Initial Landing Scroll Cue */}
      {showLandingHero && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed bottom-20 left-1/2 z-20 hidden -translate-x-1/2 flex-col items-center gap-1.5 md:flex"
        >
          <div className="flex h-8 w-5 justify-center rounded-full border border-[#E2B96F]/65 bg-[#07090D]/60 pt-1.5 backdrop-blur-md">
            <span className="scroll-wheel-dot h-1.5 w-1 rounded-full bg-[#F3D396]" />
          </div>
          <span className="font-mono text-[10px] font-semibold tracking-widest text-[#C8C3B8] uppercase drop-shadow">
            Scroll to Explore
          </span>
        </div>
      )}

      {/* Unboxed Floating Narration / Scroll Phase Caption */}
      {captionLine && (
        <div
          aria-live="polite"
          className={`pointer-events-none fixed inset-x-4 z-20 font-mono text-xs leading-relaxed text-[#F5F1E8] drop-shadow-[0_2px_10px_rgba(0,0,0,0.92)] md:inset-x-auto md:top-auto md:bottom-20 md:left-1/2 md:max-w-lg md:-translate-x-1/2 md:text-center md:text-sm ${
            glassLiftRouteLabel
              ? 'top-[calc(var(--nav-h)+5.45rem)]'
              : 'top-[calc(var(--nav-h)+3.75rem)]'
          }`}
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

      {/* Centered Typewriter Developer Name Overlay While Scrolling Onto Each Floor */}
      {floorBanner && !interactiveProjectId && (
        <div
          aria-live="polite"
          className={`pointer-events-none fixed inset-0 z-30 flex items-center justify-center px-4 transition-opacity duration-300 ${
            floorBanner.fading ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div className="rounded-lg border border-[#E2B96F]/30 bg-[#07090D]/80 px-6 py-4 text-center shadow-[0_24px_64px_rgba(0,0,0,0.72)] backdrop-blur-md sm:px-10 sm:py-5">
            <p
              className="font-mono text-[11px] font-semibold tracking-[0.2em] uppercase"
              style={{ color: floorBanner.accentHex }}
            >
              Deck {String(floorBanner.floorNumber).padStart(2, '0')} · {floorBanner.specialty}
            </p>
            <h2 className="font-display mt-1.5 text-2xl font-extrabold tracking-tight text-[#F5F1E8] drop-shadow-[0_4px_18px_rgba(0,0,0,0.9)] sm:text-4xl md:text-5xl">
              <TypewriterText
                key={floorBanner.key}
                text={floorBanner.fullName}
                speedMs={56}
                sound
                soundMode="typewriter"
                soundEveryChar
                showCursor
              />
            </h2>
          </div>
        </div>
      )}

      {/* Lightweight Architectural 3D Hover Hint */}
      {hoverTarget && (
        <div
          aria-live="polite"
          className="glass-studio-card pointer-events-none fixed bottom-20 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-2 rounded-md px-3.5 py-1.5 text-xs md:flex"
        >
          <span className="font-semibold text-[#F5F1E8]">{hoverTarget.label}</span>
          <span className="text-[#6E6B65]" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-[11px] text-[#E2B96F]">{hoverTarget.hint}</span>
        </div>
      )}

      {/* Collapsible Architectural Studio Dock */}
      <div className="pointer-events-auto fixed left-3 top-[calc(var(--nav-h)+0.5rem)] z-30 flex flex-col items-start gap-1.5 md:top-auto md:bottom-4 md:left-1/2 md:-translate-x-1/2 md:items-center">
        {dockCollapsed ? (
          <button
            type="button"
            onClick={() => setDockCollapsed(false)}
            aria-label="Show 3D studio controls"
            className="glass-studio-card inline-flex h-9 items-center gap-2 rounded-md px-3 text-xs font-semibold text-[#F5F1E8] transition-colors hover:border-[#E2B96F]/60 hover:text-[#F3D396]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#E2B96F]" />
            <span className="hidden sm:inline">Studio Controls</span>
          </button>
        ) : (
          <div className="glass-studio-card flex items-center gap-1 rounded-lg p-1">
            {tour.phase === 'room' && (
              <>
                {/* Desktop inline camera presets */}
                <div className="hidden items-center gap-0.5 border-r border-[#F5F1E8]/[0.1] pr-1.5 md:flex">
                  {(
                    [
                      { id: 'auto', label: 'Auto', icon: Compass },
                      { id: 'gallery', label: 'Room', icon: Monitor },
                      { id: 'screen', label: 'PC Screen', icon: Globe },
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
                        className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-semibold transition-colors ${
                          active
                            ? 'bg-gradient-to-r from-[#E2B96F] to-[#F3D396] text-[#07090D]'
                            : 'text-[#C8C3B8] hover:bg-white/[0.08] hover:text-[#F5F1E8]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Inline PC Screen Swipe Controls inside Studio Dock */}
                {activeDeveloper && activeDeveloper.projects.length > 1 && (
                  <div className="flex items-center gap-0.5 border-r border-[#F5F1E8]/[0.1] pr-1.5">
                    <button
                      type="button"
                      onClick={() => stepActiveProject(-1)}
                      aria-label="Previous project on PC screen"
                      title="Previous project (Left arrow)"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#C8C3B8] transition-colors hover:bg-white/[0.08] hover:text-[#F3D396]"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <span className="hidden px-1 font-mono text-[10px] font-semibold text-[#E2B96F] sm:inline">
                      {String(tour.activeProjectIndex + 1).padStart(2, '0')}/
                      {String(activeDeveloper.projects.length).padStart(2, '0')}
                    </span>
                    <button
                      type="button"
                      onClick={() => stepActiveProject(1)}
                      aria-label="Next project on PC screen"
                      title="Next project (Right arrow)"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#C8C3B8] transition-colors hover:bg-white/[0.08] hover:text-[#F3D396]"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {/* Mobile compact camera angle popover trigger */}
                <button
                  type="button"
                  onClick={() => setMobileCamOpen((prev) => !prev)}
                  aria-label="Camera angles and PC screen options"
                  aria-expanded={mobileCamOpen}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-md transition-colors md:hidden ${
                    mobileCamOpen || cameraPreset !== 'auto'
                      ? 'bg-gradient-to-r from-[#E2B96F] to-[#F3D396] text-[#07090D]'
                      : 'text-[#C8C3B8] hover:bg-white/[0.08] hover:text-[#F5F1E8]'
                  }`}
                >
                  <Compass className="h-4 w-4" />
                </button>

                <div className="hidden items-center gap-0.5 border-r border-[#F5F1E8]/[0.1] pr-1.5 md:flex">
                  <button
                    type="button"
                    onClick={() => {
                      cyberAudio.playClick();
                      onChangeWallDisplayMode(wallDisplayMode === 'live' ? 'thumbnail' : 'live');
                      if (wallDisplayMode === 'live') onChangeInteractiveProjectId(null);
                    }}
                    title="Switch PC screen between Live Site and Snapshot"
                    className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-semibold text-[#C8C3B8] transition-colors hover:bg-white/[0.08] hover:text-[#F3D396]"
                  >
                    {wallDisplayMode === 'live' ? (
                      <>
                        <Globe className="h-3.5 w-3.5 text-[#E2B96F]" />
                        <span>Screen: Live</span>
                      </>
                    ) : (
                      <>
                        <ImageIcon className="h-3.5 w-3.5 text-[#E2B96F]" />
                        <span>Screen: Photo</span>
                      </>
                    )}
                  </button>

                  {activeProject && (
                    <button
                      type="button"
                      onClick={toggleWallInteractive}
                      title="Use and click directly inside the 3D PC screen (press Esc to stop)"
                      className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-semibold transition-colors ${
                        isWallInteractive
                          ? 'bg-gradient-to-r from-[#3EB489] to-[#76B5C5] text-[#07090D]'
                          : 'text-[#C8C3B8] hover:bg-white/[0.08] hover:text-[#F3D396]'
                      }`}
                    >
                      <MousePointerClick className="h-3.5 w-3.5" />
                      <span>{isWallInteractive ? 'Stop Using' : 'Use PC'}</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    cyberAudio.playClick();
                    setDesktopPanelOpen((prev) => !prev);
                  }}
                  title={desktopPanelOpen ? 'Hide side info' : 'Show side info'}
                  className={`hidden h-8 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-semibold transition-colors md:inline-flex ${
                    desktopPanelOpen
                      ? 'bg-[#E2B96F]/16 text-[#F3D396]'
                      : 'text-[#C8C3B8] hover:bg-white/[0.08] hover:text-[#F5F1E8]'
                  }`}
                >
                  <PanelRight className="h-3.5 w-3.5" />
                  <span>Info</span>
                </button>
              </>
            )}

            <button
              type="button"
              data-sfx-handled="true"
              onClick={toggleTour}
              aria-label={isTourPlaying ? 'Stop guided portfolio tour' : 'Play guided portfolio tour'}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-semibold transition-colors ${
                isTourPlaying
                  ? 'bg-gradient-to-r from-[#E2B96F] to-[#F3D396] text-[#07090D]'
                  : 'text-[#F3D396] hover:bg-white/[0.08]'
              }`}
            >
              {isTourPlaying ? (
                <>
                  <Square className="h-3 w-3 fill-current" />
                  <span>Stop</span>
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
              className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors hover:bg-white/[0.08] ${
                muted ? 'text-[#8C8982] hover:text-[#F5F1E8]' : 'text-[#E2B96F]'
              }`}
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setDockCollapsed(true)}
              aria-label="Hide studio controls"
              title="Collapse controls (H)"
              className="hidden h-8 w-8 items-center justify-center rounded-md text-[#8C8982] transition-colors hover:bg-white/[0.08] hover:text-[#F5F1E8] md:inline-flex"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Mobile camera angle & PC display popover */}
        {tour.phase === 'room' && mobileCamOpen && !dockCollapsed && (
          <div className="glass-studio-card flex max-w-[calc(100vw-1.5rem)] flex-wrap items-center gap-1 rounded-lg p-1.5 md:hidden">
            {(
              [
                { id: 'auto', label: 'Auto', icon: Compass },
                { id: 'gallery', label: 'Room', icon: Monitor },
                { id: 'screen', label: 'PC Screen', icon: Globe },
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
                    setMobileCamOpen(false);
                  }}
                  className={`inline-flex h-9 items-center gap-1 rounded-md px-2.5 text-[11px] font-semibold transition-colors ${
                    active
                      ? 'bg-gradient-to-r from-[#E2B96F] to-[#F3D396] text-[#07090D]'
                      : 'text-[#C8C3B8] hover:bg-white/[0.08] hover:text-[#F5F1E8]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                cyberAudio.playClick();
                onChangeWallDisplayMode(wallDisplayMode === 'live' ? 'thumbnail' : 'live');
                if (wallDisplayMode === 'live') onChangeInteractiveProjectId(null);
                setMobileCamOpen(false);
              }}
              className="inline-flex h-9 items-center gap-1 rounded-md border border-[#F5F1E8]/10 bg-white/[0.05] px-2.5 text-[11px] font-semibold text-[#E2B96F]"
            >
              {wallDisplayMode === 'live' ? (
                <>
                  <Globe className="h-3.5 w-3.5" />
                  <span>Live</span>
                </>
              ) : (
                <>
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>Photo</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Side Workstation Details Card Shown Inside Developer Floors */}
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
          routePrefix={routePrefix}
        />
      )}

      {/* Circular Optical Observatory Eyepiece & Autofocus Reticle */}
      {(rooftopStage === 'entering' ||
        rooftopStage === 'focusing' ||
        rooftopStage === 'locked') && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center transition-opacity duration-500"
          style={{
            background:
              'radial-gradient(circle at center, transparent 32%, rgba(7, 9, 13, 0.45) 54%, rgba(7, 9, 13, 0.92) 76%)',
          }}
        >
          <div className="relative flex h-[min(74vw,74vh)] w-[min(74vw,74vh)] items-center justify-center rounded-full border border-[#E2B96F]/30 shadow-[0_0_50px_rgba(226,185,111,0.1)_inset]">
            <span className="h-full w-px bg-[#E2B96F]/15" />
            <span className="absolute h-px w-full bg-[#E2B96F]/15" />
            <div
              className={`absolute h-[54%] w-[54%] rounded-full border transition-all duration-300 ${
                rooftopStage === 'locked'
                  ? 'border-[#3EB489]/70 shadow-[0_0_24px_rgba(62,180,137,0.2)]'
                  : rooftopStage === 'focusing'
                    ? 'border-[#E2B96F]/70'
                    : 'border-[#F5F1E8]/25'
              }`}
            />
            <span className="absolute -top-7 rounded-md border border-[#E2B96F]/30 bg-[#07090D]/86 px-3 py-1 font-mono text-[10px] font-semibold tracking-[0.18em] text-[#F5F1E8] uppercase backdrop-blur-md">
              {rooftopStage === 'locked'
                ? 'Focus Locked · Lunar Tribute'
                : rooftopStage === 'focusing'
                  ? 'Auto-Focusing Optics…'
                  : 'Observatory · Lunar Track'}
            </span>
          </div>
        </div>
      )}

      {/* Unobtrusive Finale Action Bar When Locked Onto the Full Moon */}
      {rooftopStage === 'locked' && (
        <div className="pointer-events-auto fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-30 grid w-[calc(100vw-1.5rem)] max-w-md -translate-x-1/2 grid-cols-2 gap-2 rounded-lg border border-[#E2B96F]/25 bg-[#07090D]/88 p-2.5 shadow-[0_18px_48px_rgba(0,0,0,0.7)] backdrop-blur-xl sm:bottom-16 sm:flex sm:w-max sm:max-w-[calc(100vw-2rem)] sm:flex-wrap sm:items-center sm:justify-center sm:px-3.5">
          {onRequestProject && (
            <button
              type="button"
              onClick={() => onRequestProject()}
              className="cyber-btn-primary inline-flex min-h-10 items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-bold sm:min-h-8"
            >
              <Briefcase className="h-3.5 w-3.5" />
              <span>Hire Us</span>
            </button>
          )}
          <Link
            to="/projects"
            className="cyber-btn-secondary inline-flex min-h-10 items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold sm:min-h-8"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>See All Work</span>
          </Link>
          <Link
            to="/team"
            className="cyber-btn-secondary inline-flex min-h-10 items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold sm:min-h-8"
          >
            <Users className="h-3.5 w-3.5" />
            <span>Meet Team</span>
          </Link>
          <button
            type="button"
            onClick={jumpToDrone}
            className="cyber-btn-secondary inline-flex min-h-10 items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold sm:min-h-8"
          >
            <ArrowUp className="h-3.5 w-3.5 text-[#E2B96F]" />
            <span>Back to Top</span>
          </button>
        </div>
      )}

      {/* Synchronized Scroll Runway Matching worldScrollTour.ts 1:1 */}
      <div style={{ height: `${INTRO_VH}vh` }} aria-hidden="true" />
      {developers.map((dev) => (
        <div
          key={dev.id}
          style={{ height: `${roomHeightVh(dev)}vh` }}
          aria-hidden="true"
        />
      ))}
      <div style={{ height: `${ROOFTOP_VH}vh` }} aria-hidden="true" />
    </div>
  );
}
