import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  ContactTeamModal,
  type ContactModalDefaults,
} from './components/ContactTeamModal';
import { CustomCursor } from './components/CustomCursor';
import {
  CyberWorld3D,
  type StudioCameraPreset,
  type StudioHoverTarget,
  type WallDisplayMode,
} from './components/CyberWorld3D';
import { DeveloperProfileModal } from './components/DeveloperProfileModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProjectInspectorModal } from './components/ProjectInspectorModal';
import { TopNav } from './components/TopNav';
import { AuthProvider } from './context/AuthContext';
import { GuideTourProvider } from './context/GuideTourContext';
import { cyberAudio } from './lib/cyberAudio';
import {
  buildDemoTeam,
  DEMO_PROJECTS_PER_DEVELOPER,
  DEMO_STORY_COUNT,
  parseDemoCount,
} from './lib/demoTeam';
import {
  fetchPublicFirestoreProfiles,
  fetchPublicFirestoreProjects,
} from './lib/firestoreStore';
import {
  findRoomForProject,
  getRoomPath,
  getRoomProjectPath,
  resolveRoomAndProjectFromSlugs,
} from './lib/roomRoutes';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { PublishStudioPage } from './pages/PublishStudioPage';
import { RegisterPage } from './pages/RegisterPage';
import { TeamPage } from './pages/TeamPage';
import { buildDeveloperProfile, type DeveloperRoomProfile } from './three/developerRooms';
import type { PortfolioProject, PublicProfile } from './types';

type TeamMemberSummary = Pick<PublicProfile, 'id' | 'fullName' | 'codename' | 'specialty' | 'role'> &
  Partial<PublicProfile>;

const FALLBACK_LEAD: TeamMemberSummary = {
  id: 'lead-atif-ubed',
  fullName: 'Atif Ubed',
  codename: 'Atif Ubed',
  specialty: 'Lead Systems & 3D Security Architect',
  role: 'admin',
  tagline: 'Architecting interactive web engineering, 3D spatial systems, and resilient applications.',
  bio: 'Lead full-stack engineer and security architect at Team Terminators, crafting high-precision web applications, WebGL spatial experiences, and developer tooling.',
  skills: ['TypeScript', 'React', 'Three.js', 'Node.js', 'Security', 'Firebase'],
  location: 'Pakistan',
  photoURL: '/src/assets/images/avatar_atif_ubed_1797172737914.jpg',
  accent: '#E2B96F',
};

function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const isDemoRoute =
    location.pathname === '/demo' || location.pathname.startsWith('/demo/');
  const routePrefix = isDemoRoute ? '/demo' : '';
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

  const [leadProfile, setLeadProfile] = useState<TeamMemberSummary>(FALLBACK_LEAD);
  const [teamMembers, setTeamMembers] = useState<TeamMemberSummary[]>([]);
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [worldDataReady, setWorldDataReady] = useState(false);
  const [demoAdmin, setDemoAdmin] = useState<PublicProfile | null>(null);
  const [worldRefreshKey, setWorldRefreshKey] = useState(0);

  const [inspectedProject, setInspectedProject] = useState<PortfolioProject | null>(null);
  const [inspectedDeveloperId, setInspectedDeveloperId] = useState<string | null>(null);
  const [contactRequest, setContactRequest] = useState<ContactModalDefaults | null>(null);
  const [cameraPreset, setCameraPreset] = useState<StudioCameraPreset>('auto');
  const [wallDisplayMode, setWallDisplayMode] = useState<WallDisplayMode>('live');
  const [interactiveProjectId, setInteractiveProjectId] = useState<string | null>(null);
  const [hoverTarget, setHoverTarget] = useState<StudioHoverTarget | null>(null);

  const triggerWorldRefresh = useCallback(() => {
    setWorldRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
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

  // Load live projects and active developers from backend + public Firestore store (or 5x5x5 /demo data)
  const demoCountFromSearch = parseDemoCount(location.search);
  const isDemoMode = isDemoRoute || demoCountFromSearch > 0;
  const dataFetchBucket = isDemoMode
    ? `demo:${isDemoRoute ? '5x5' : demoCountFromSearch}`
    : isHome
      ? 'world'
      : location.pathname;

  useEffect(() => {
    let active = true;
    async function loadWorldData() {
      if (isDemoMode) {
        const count = isDemoRoute ? DEMO_STORY_COUNT : demoCountFromSearch;
        const demo = buildDemoTeam(count, DEMO_PROJECTS_PER_DEVELOPER);
        if (active) {
          setTeamMembers(demo.profiles.filter((p) => p.role !== 'admin'));
          setProjects(demo.projects);
          setDemoAdmin(demo.profiles.find((p) => p.role === 'admin') ?? null);
          setWorldDataReady(true);
        }
        return;
      }

      setDemoAdmin(null);

      try {
        const [projRes, teamRes, fsProjects, fsProfiles] = await Promise.all([
          fetch('/api/projects').catch(() => null),
          fetch('/api/team').catch(() => null),
          fetchPublicFirestoreProjects(),
          fetchPublicFirestoreProfiles(),
        ]);

        let apiProjects: PortfolioProject[] = [];
        if (projRes && projRes.ok) {
          const pData = (await projRes.json()) as { projects?: PortfolioProject[] };
          apiProjects = pData.projects || [];
        }

        const mergedProjectsMap = new Map<string, PortfolioProject>();
        for (const p of fsProjects) mergedProjectsMap.set(p.id, p);
        for (const p of apiProjects) mergedProjectsMap.set(p.id, p);

        let apiLead: TeamMemberSummary | null = null;
        let apiMembers: TeamMemberSummary[] = [];
        if (teamRes && teamRes.ok) {
          const tData = (await teamRes.json()) as {
            lead?: PublicProfile;
            members?: TeamMemberSummary[];
          };
          apiLead = tData.lead ?? null;
          apiMembers = tData.members || [];
        }

        const mergedMembersMap = new Map<string, TeamMemberSummary>();
        for (const fp of fsProfiles) {
          if (fp.role === 'admin') {
            if (!apiLead) apiLead = fp;
          } else {
            mergedMembersMap.set(fp.id, fp);
          }
        }
        for (const am of apiMembers) {
          mergedMembersMap.set(am.id, am);
        }

        if (active) {
          setProjects(Array.from(mergedProjectsMap.values()));
          if (apiLead) setLeadProfile(apiLead);
          setTeamMembers(Array.from(mergedMembersMap.values()));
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
  }, [dataFetchBucket, worldRefreshKey, isDemoMode, isDemoRoute, demoCountFromSearch]);

  // Build per-floor developer profiles with authored projects mounted on their walls
  const developerProfiles: DeveloperRoomProfile[] = useMemo(() => {
    const baseList: TeamMemberSummary[] = [demoAdmin ?? leadProfile, ...teamMembers];
    return baseList.map((m, idx) => {
      const devProjects = projects.filter(
        (p) =>
          p.authorUid === m.id ||
          p.authorName.toLowerCase() === m.fullName.toLowerCase() ||
          (m.role === 'admin' &&
            (p.authorUid === 'lead-atif-ubed' ||
              p.authorUid === 'lead-architect' ||
              p.authorName.toLowerCase() === leadProfile.fullName.toLowerCase())),
      );
      return buildDeveloperProfile(m, idx, devProjects);
    });
  }, [teamMembers, projects, demoAdmin, leadProfile]);

  const inspectedDeveloper = useMemo(
    () => developerProfiles.find((d) => d.id === inspectedDeveloperId) ?? null,
    [developerProfiles, inspectedDeveloperId],
  );

  // Redirect legacy /?room=<id> query URLs cleanly to dedicated /developer-slug routes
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

  const handleEnterGate = useCallback(() => {
    cyberAudio.playGateOpen();
    window.scrollTo({ top: Math.round(window.innerHeight * 2.2), behavior: 'smooth' });
  }, []);

  const handleSelectDeveloper = useCallback(
    (devId: string) => {
      cyberAudio.playRoomSelect();
      const target = developerProfiles.find((d) => d.id === devId);
      if (target) {
        navigate(getRoomPath(target, routePrefix));
      }
    },
    [developerProfiles, navigate, routePrefix],
  );

  const handleInspectProject = useCallback((project: PortfolioProject) => {
    cyberAudio.playClick();
    setInspectedDeveloperId(null);
    setInspectedProject(project);
  }, []);

  const handleSelectWallFrame = useCallback(
    (projectId: string) => {
      const found = projects.find((p) => p.id === projectId);
      if (found) {
        cyberAudio.playClick();
        const match = findRoomForProject(developerProfiles, found);
        if (match) {
          navigate(getRoomProjectPath(match.developer, found, routePrefix));
        }
        setInspectedDeveloperId(null);
        setInspectedProject(found);
      }
    },
    [projects, developerProfiles, navigate, routePrefix],
  );

  const handleOpenDeveloperBio = useCallback((developerOrId: DeveloperRoomProfile | string) => {
    cyberAudio.playClick();
    setInspectedProject(null);
    setInspectedDeveloperId(
      typeof developerOrId === 'string' ? developerOrId : developerOrId.id,
    );
  }, []);

  const handleSelectLounge = useCallback(() => {
    cyberAudio.playClick();
    setInteractiveProjectId(null);
    setCameraPreset((prev) => (prev === 'lounge' ? 'gallery' : 'lounge'));
  }, []);

  const openContactModal = useCallback((defaults?: ContactModalDefaults) => {
    cyberAudio.playClick();
    setContactRequest(defaults ?? {});
  }, []);

  const homePageElement = (
    <HomePage
      developers={developerProfiles}
      totalProjects={projects.length}
      worldDataReady={worldDataReady}
      onSelectProjectForBreach={handleInspectProject}
      onOpenDeveloperBio={handleOpenDeveloperBio}
      onRequestProject={openContactModal}
      cameraPreset={cameraPreset}
      onChangeCameraPreset={setCameraPreset}
      wallDisplayMode={wallDisplayMode}
      onChangeWallDisplayMode={setWallDisplayMode}
      interactiveProjectId={interactiveProjectId}
      onChangeInteractiveProjectId={setInteractiveProjectId}
      hoverTarget={hoverTarget}
      isDemoMode={isDemoMode}
      routePrefix={routePrefix}
    />
  );

  const handleStepProject = useCallback(
    (direction: -1 | 1, developerId?: string) => {
      window.dispatchEvent(
        new CustomEvent('tt:step-project', {
          detail: { direction, developerId },
        }),
      );
    },
    [],
  );

  return (
    <GuideTourProvider developers={developerProfiles}>
      <div className="relative min-h-screen bg-[#07090D] text-[#F5F1E8]">
        <CyberWorld3D
          isHomeTour={isHome}
          onEnterGate={handleEnterGate}
          developers={developerProfiles}
          onSelectDeveloper={handleSelectDeveloper}
          onSelectDeveloperBio={handleOpenDeveloperBio}
          onSelectProjectWallFrame={handleSelectWallFrame}
          onStepProject={handleStepProject}
          onSelectLounge={handleSelectLounge}
          onHoverTarget={setHoverTarget}
          cameraPreset={cameraPreset}
          wallDisplayMode={wallDisplayMode}
          interactiveProjectId={interactiveProjectId}
          breachActive={false}
          paused={Boolean(inspectedProject || inspectedDeveloperId || contactRequest)}
        />
        <CustomCursor />
        <TopNav />

        <main className={isHome ? 'pointer-events-none' : undefined}>
          <Routes>
            <Route path="/" element={homePageElement} />
            <Route path="/demo" element={homePageElement} />
            <Route path="/demo/:roomSlug/:projectSlug" element={homePageElement} />
            <Route path="/demo/:roomSlug" element={homePageElement} />
            <Route path="/rooms/:roomSlug/:projectSlug" element={homePageElement} />
            <Route path="/rooms/:roomSlug" element={homePageElement} />
            <Route
              path="/projects"
              element={
                <ProjectsPage
                  developers={developerProfiles}
                  onSelectProjectForBreach={handleInspectProject}
                  onRequestProject={openContactModal}
                />
              }
            />
            <Route
              path="/projects/:id"
              element={
                <ProjectDetailPage
                  developers={developerProfiles}
                  onRequestProject={openContactModal}
                />
              }
            />
            <Route
              path="/team"
              element={
                <TeamPage
                  onInspectDeveloper={handleOpenDeveloperBio}
                  onRequestProject={openContactModal}
                />
              }
            />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/admin"
              element={<AdminDashboardPage onDataUpdated={triggerWorldRefresh} />}
            />
            <Route
              path="/studio"
              element={<PublishStudioPage onDataUpdated={triggerWorldRefresh} />}
            />
            <Route path="/:roomSlug/:projectSlug" element={homePageElement} />
            <Route path="/:roomSlug" element={homePageElement} />
            <Route path="*" element={homePageElement} />
          </Routes>
        </main>

        <ProjectInspectorModal
          project={inspectedProject}
          developers={developerProfiles}
          onClose={() => setInspectedProject(null)}
        />

        <DeveloperProfileModal
          developer={inspectedDeveloper}
          onClose={() => setInspectedDeveloperId(null)}
          onVisitFloor={handleSelectDeveloper}
          onInspectProject={handleInspectProject}
          onHireDeveloper={(dev) => {
            setInspectedDeveloperId(null);
            openContactModal({
              preferredDeveloperId: dev.id,
              preferredDeveloperName: dev.fullName,
              contextLabel: `Working with ${dev.fullName}`,
            });
          }}
        />

        <ContactTeamModal
          open={Boolean(contactRequest)}
          defaults={contactRequest}
          developers={developerProfiles}
          onClose={() => setContactRequest(null)}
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
