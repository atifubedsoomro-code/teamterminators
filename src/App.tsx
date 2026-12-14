import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { BreachOverlay } from './components/BreachOverlay';
import { CustomCursor } from './components/CustomCursor';
import { CyberWorld3D } from './components/CyberWorld3D';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProjectInspectorModal } from './components/ProjectInspectorModal';
import { TopNav } from './components/TopNav';
import { AuthProvider } from './context/AuthContext';
import { GuideTourProvider } from './context/GuideTourContext';
import { cyberAudio } from './lib/cyberAudio';
import { findRoomForProject, getRoomPath, getRoomProjectPath, resolveRoomAndProjectFromSlugs } from './lib/roomRoutes';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { PublishStudioPage } from './pages/PublishStudioPage';
import { RegisterPage } from './pages/RegisterPage';
import { TeamPage } from './pages/TeamPage';
import { buildDeveloperProfile, type DeveloperRoomProfile } from './three/developerRooms';
import { buildDemoTeam, parseDemoCount } from './lib/demoTeam';
import type { PortfolioProject, PublicProfile } from './types';

// Team members shown in the 3D building. Real data comes from Firestore profiles;
// `/?demo=N` swaps in preview data (see lib/demoTeam.ts).
type TeamMemberSummary = Pick<PublicProfile, 'id' | 'fullName' | 'codename' | 'specialty' | 'role'> &
  Partial<PublicProfile>;

function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const isSecondaryRoute =
    location.pathname === '/projects' ||
    location.pathname.startsWith('/projects/') ||
    location.pathname === '/team' ||
    location.pathname === '/register' ||
    location.pathname === '/login' ||
    location.pathname === '/admin' ||
    location.pathname === '/studio';
  const isHome = !isSecondaryRoute;
  const prevIsSecondaryRef = useRef(isSecondaryRoute);

  const [teamMembers, setTeamMembers] = useState<TeamMemberSummary[]>([]);
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [worldDataReady, setWorldDataReady] = useState(false);
  const [demoAdmin, setDemoAdmin] = useState<PublicProfile | null>(null);

  const [breachingProject, setBreachingProject] = useState<PortfolioProject | null>(null);
  const [inspectedProject, setInspectedProject] = useState<PortfolioProject | null>(null);

  useEffect(() => {
    // Only reset scroll to top when entering secondary pages or returning directly to '/' from them
    if (isSecondaryRoute || (prevIsSecondaryRef.current && location.pathname === '/')) {
      window.scrollTo({ top: 0 });
    }
    prevIsSecondaryRef.current = isSecondaryRoute;
  }, [isSecondaryRoute, location.pathname]);

  // Global functional click, hover, and audio unlock across the entire website
  useEffect(() => {
    const unlockAudio = () => cyberAudio.unlock();
    let lastHoveredEl: Element | null = null;

    const onGlobalClick = (e: MouseEvent) => {
      cyberAudio.unlock();
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-sfx-handled="true"]')) return;

      const interactive = target.closest(
        'button:not(:disabled), a[href], [role="button"], [role="tab"], select, input[type="checkbox"], input[type="radio"], input[type="submit"], summary',
      );
      if (interactive) {
        cyberAudio.playClick();
      }
    };

    const onGlobalMouseOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest(
        'button:not(:disabled), a[href], [role="button"], [role="tab"], select, summary, [data-cursor="target"]',
      );
      if (interactive && interactive !== lastHoveredEl) {
        lastHoveredEl = interactive;
        cyberAudio.playHover();
      } else if (!interactive) {
        lastHoveredEl = null;
      }
    };

    window.addEventListener('pointerdown', unlockAudio, { passive: true, capture: true });
    window.addEventListener('keydown', unlockAudio, { passive: true, capture: true });
    window.addEventListener('wheel', unlockAudio, { passive: true, capture: true });
    document.addEventListener('click', onGlobalClick, true);
    document.addEventListener('mouseover', onGlobalMouseOver, true);
    return () => {
      window.removeEventListener('pointerdown', unlockAudio, true);
      window.removeEventListener('keydown', unlockAudio, true);
      window.removeEventListener('wheel', unlockAudio, true);
      document.removeEventListener('click', onGlobalClick, true);
      document.removeEventListener('mouseover', onGlobalMouseOver, true);
    };
  }, []);

  // Load live projects and active squad members from backend (refreshes cleanly when returning from /studio or /admin)
  const dataFetchBucket = isHome ? 'world' : location.pathname;
  useEffect(() => {
    let active = true;
    async function loadWorldData() {
      const demoCount = parseDemoCount(window.location.search);
      if (demoCount > 0) {
        const demo = buildDemoTeam(demoCount);
        setTeamMembers(demo.profiles.filter((p) => p.role !== 'admin'));
        setProjects(demo.projects);
        setDemoAdmin(demo.profiles.find((p) => p.role === 'admin') ?? null);
        setWorldDataReady(true);
        return;
      }
      try {
        const [projRes, teamRes] = await Promise.all([fetch('/api/projects'), fetch('/api/team')]);
        if (active && projRes.ok) {
          const pData = (await projRes.json()) as { projects: PortfolioProject[] };
          setProjects(pData.projects || []);
        }
        if (active && teamRes.ok) {
          const tData = (await teamRes.json()) as { members: TeamMemberSummary[] };
          setTeamMembers(tData.members || []);
        }
      } catch {
        // Ignore transient startup network errors
      } finally {
        if (active) setWorldDataReady(true);
      }
    }
    void loadWorldData();
    return () => {
      active = false;
    };
  }, [dataFetchBucket]);

  // Build unique architectural 3D suite profiles with each developer's projects mounted on their walls
  const developerProfiles: DeveloperRoomProfile[] = useMemo(() => {
    const baseList: TeamMemberSummary[] = [
      demoAdmin ?? {
        id: 'lead-architect',
        fullName: 'Atif Ubed',
        codename: 'Team Lead',
        specialty: 'Systems & 3D Security Lead',
        role: 'admin',
      },
      ...teamMembers,
    ];
    return baseList.map((m, idx) => {
      const devProjects = projects.filter(
        (p) =>
          p.authorUid === m.id ||
          p.authorName.toLowerCase() === m.fullName.toLowerCase() ||
          (m.role === 'admin' &&
            (p.authorUid === 'lead-atif-ubed' || p.authorName.toLowerCase().includes('atif'))),
      );
      return buildDeveloperProfile(m, idx, devProjects);
    });
  }, [teamMembers, projects, demoAdmin]);

  // Redirect legacy /?room=<id> query URLs cleanly to dedicated /room-slug routes
  useEffect(() => {
    if (!isHome || !worldDataReady) return;
    const params = new URLSearchParams(location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      const resolved = resolveRoomAndProjectFromSlugs(developerProfiles, roomParam);
      if (resolved && developerProfiles[resolved.roomIndex]) {
        navigate(getRoomPath(developerProfiles[resolved.roomIndex]), { replace: true });
      }
    }
  }, [isHome, worldDataReady, location.search, developerProfiles, navigate]);

  // Clicking the 3D gate scrolls smoothly into the gate opening / entry point
  const handleEnterGate = useCallback(() => {
    cyberAudio.playGateOpen();
    window.scrollTo({ top: Math.round(window.innerHeight * 2.2), behavior: 'smooth' });
  }, []);

  const handleSelectDeveloper = useCallback(
    (devId: string) => {
      cyberAudio.playRoomSelect();
      const target = developerProfiles.find((d) => d.id === devId);
      if (target) {
        navigate(getRoomPath(target));
      }
    },
    [developerProfiles, navigate],
  );

  const handleBreachSelect = useCallback((project: PortfolioProject) => {
    setInspectedProject(null);
    setBreachingProject(project);
  }, []);

  const handleSelectWallFrame = useCallback(
    (projectId: string) => {
      const found = projects.find((p) => p.id === projectId);
      if (found) {
        cyberAudio.playClick();
        const match = findRoomForProject(developerProfiles, found);
        if (match) {
          navigate(getRoomProjectPath(match.developer, found));
        }
        setInspectedProject(null);
        setBreachingProject(found);
      }
    },
    [projects, developerProfiles, navigate],
  );

  const handleBreachComplete = useCallback((project: PortfolioProject) => {
    cyberAudio.playClick();
    setBreachingProject(null);
    setInspectedProject(project);
  }, []);

  const handleBreachCancel = useCallback(() => {
    setBreachingProject(null);
  }, []);

  return (
    <GuideTourProvider developers={developerProfiles}>
      <div className="relative min-h-screen bg-[#0B1120] text-[#F1F5F9]">
        <CyberWorld3D
          isHomeTour={isHome}
          onEnterGate={handleEnterGate}
          developers={developerProfiles}
          onSelectDeveloper={handleSelectDeveloper}
          onSelectProjectWallFrame={handleSelectWallFrame}
          breachActive={Boolean(breachingProject)}
        />
        <CustomCursor breachActive={Boolean(breachingProject)} />
        <TopNav />

        <main className={isHome ? 'pointer-events-none' : undefined}>
          <Routes>
            <Route
              path="/"
              element={
                <HomePage
                  developers={developerProfiles}
                  worldDataReady={worldDataReady}
                  onSelectProjectForBreach={handleBreachSelect}
                />
              }
            />
            <Route
              path="/rooms/:roomSlug/:projectSlug"
              element={
                <HomePage
                  developers={developerProfiles}
                  worldDataReady={worldDataReady}
                  onSelectProjectForBreach={handleBreachSelect}
                />
              }
            />
            <Route
              path="/rooms/:roomSlug"
              element={
                <HomePage
                  developers={developerProfiles}
                  worldDataReady={worldDataReady}
                  onSelectProjectForBreach={handleBreachSelect}
                />
              }
            />
            <Route
              path="/projects"
              element={
                <ProjectsPage
                  developers={developerProfiles}
                  onSelectProjectForBreach={handleBreachSelect}
                />
              }
            />
            <Route
              path="/projects/:id"
              element={<ProjectDetailPage developers={developerProfiles} />}
            />
            <Route path="/team" element={<TeamPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/studio" element={<PublishStudioPage />} />
            <Route
              path="/:roomSlug/:projectSlug"
              element={
                <HomePage
                  developers={developerProfiles}
                  worldDataReady={worldDataReady}
                  onSelectProjectForBreach={handleBreachSelect}
                />
              }
            />
            <Route
              path="/:roomSlug"
              element={
                <HomePage
                  developers={developerProfiles}
                  worldDataReady={worldDataReady}
                  onSelectProjectForBreach={handleBreachSelect}
                />
              }
            />
            <Route
              path="*"
              element={
                <HomePage
                  developers={developerProfiles}
                  worldDataReady={worldDataReady}
                  onSelectProjectForBreach={handleBreachSelect}
                />
              }
            />
          </Routes>
        </main>

        <BreachOverlay
          project={breachingProject}
          onComplete={handleBreachComplete}
          onCancel={handleBreachCancel}
        />

        <ProjectInspectorModal
          project={inspectedProject}
          developers={developerProfiles}
          onClose={() => setInspectedProject(null)}
        />
      </div>
    </GuideTourProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
