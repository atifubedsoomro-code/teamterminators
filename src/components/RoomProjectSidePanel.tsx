import { useEffect, useRef, useState, type TouchEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  PanelRightClose,
  Pencil,
  Share2,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { cyberAudio } from '../lib/cyberAudio';
import { getRoomProjectPath } from '../lib/roomRoutes';
import type { DeveloperRoomProfile } from '../three/developerRooms';
import type { PortfolioProject } from '../types';

interface RoomProjectSidePanelProps {
  developer: DeveloperRoomProfile;
  roomIndex: number;
  totalRooms: number;
  activeProjectIndex: number;
  onSelectProjectIndex: (index: number) => void;
  onPrevRoom: () => void;
  onNextRoom: () => void;
  onBreachSelect: (project: PortfolioProject) => void;
  onOpenDeveloperBio?: (developer: DeveloperRoomProfile) => void;
  onCloseDesktop?: () => void;
  routePrefix?: string;
}

function getDisplayDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return url.replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  }
}

export function RoomProjectSidePanel({
  developer,
  roomIndex,
  totalRooms,
  activeProjectIndex,
  onSelectProjectIndex,
  onPrevRoom,
  onNextRoom,
  onBreachSelect,
  onOpenDeveloperBio,
  onCloseDesktop,
  routePrefix = '',
}: RoomProjectSidePanelProps) {
  const { user } = useAuth();
  const [copiedLink, setCopiedLink] = useState(false);
  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false,
  );
  const touchStartXRef = useRef<number | null>(null);
  const activeTabRef = useRef<HTMLButtonElement | null>(null);

  const projects = developer.projects;
  const project = projects[activeProjectIndex] ?? projects[0] ?? null;

  useEffect(() => {
    setCopiedLink(false);
  }, [project?.id]);

  useEffect(() => {
    activeTabRef.current?.scrollIntoView({
      inline: 'nearest',
      block: 'nearest',
      behavior: 'smooth',
    });
  }, [activeProjectIndex]);

  async function handleCopyShareLink() {
    if (!project) return;
    try {
      const sharePath = getRoomProjectPath(developer, project, routePrefix);
      await navigator.clipboard.writeText(`${window.location.origin}${sharePath}`);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  }

  function stepProject(delta: -1 | 1) {
    if (projects.length <= 1) return;
    cyberAudio.playProjectZoom();
    const nextIdx = (activeProjectIndex + delta + projects.length) % projects.length;
    onSelectProjectIndex(nextIdx);
  }

  function onTouchStart(e: TouchEvent<HTMLElement>) {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  }

  function onTouchEnd(e: TouchEvent<HTMLElement>) {
    if (touchStartXRef.current === null || projects.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const dx = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(dx) > 42) {
      stepProject(dx < 0 ? 1 : -1);
    }
  }

  const hasPrevRoom = roomIndex > 0;
  const hasNextRoom = roomIndex < totalRooms - 1;
  const progressPct =
    projects.length > 0 ? Math.round(((activeProjectIndex + 1) / projects.length) * 100) : 0;

  return (
    <aside
      aria-label={`${developer.fullName} workstation card`}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      className="glass-studio-card pointer-events-auto fixed inset-x-3 bottom-[max(0.625rem,env(safe-area-inset-bottom))] z-20 flex flex-col overflow-hidden rounded-lg md:inset-x-auto md:right-5 md:bottom-16 md:w-[316px]"
    >
      {/* Subtle Top Brass Hairline */}
      <div
        className="h-[2px] w-full shrink-0"
        style={{
          background: `linear-gradient(90deg, ${developer.accentHex}, #E2B96F 60%, transparent)`,
        }}
        aria-hidden="true"
      />

      {/* Compact Developer Header */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#A3A09A]">
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-[1px]"
              style={{ backgroundColor: developer.accentHex }}
              aria-hidden="true"
            />
            <span className="font-semibold text-[#E2B96F]">
              F{String(roomIndex + 1).padStart(2, '0')}/{String(totalRooms).padStart(2, '0')}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate font-sans text-xs font-semibold text-[#F5F1E8]">
              {developer.fullName}
            </span>
          </div>
          {collapsed && project && (
            <p className="mt-0.5 truncate text-[11px] font-medium text-[#C8C3B8] md:hidden">
              {String(activeProjectIndex + 1).padStart(2, '0')}/{String(projects.length).padStart(2, '0')} · {project.title}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {onOpenDeveloperBio && (
            <button
              type="button"
              onClick={() => onOpenDeveloperBio(developer)}
              title="Architect profile"
              aria-label={`About ${developer.fullName}`}
              className="cyber-icon-btn inline-flex h-9 w-9 items-center justify-center text-[#C8C3B8] hover:text-[#F3D396] md:h-7 md:w-7"
            >
              <User className="h-3.5 w-3.5" />
            </button>
          )}
          {hasPrevRoom && (
            <button
              type="button"
              onClick={onPrevRoom}
              title="Previous floor"
              aria-label="Previous floor"
              className="cyber-icon-btn inline-flex h-9 w-9 items-center justify-center text-[#C8C3B8] hover:text-[#F3D396] md:h-7 md:w-7"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          )}
          {hasNextRoom && (
            <button
              type="button"
              onClick={onNextRoom}
              title="Next floor"
              aria-label="Next floor"
              className="cyber-icon-btn inline-flex h-9 w-9 items-center justify-center text-[#C8C3B8] hover:text-[#F3D396] md:h-7 md:w-7"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? 'Expand card' : 'Minimize card'}
            aria-expanded={!collapsed}
            className="cyber-icon-btn inline-flex h-9 w-9 items-center justify-center text-[#C8C3B8] hover:text-[#F3D396] md:hidden"
          >
            {collapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          {onCloseDesktop && (
            <button
              type="button"
              onClick={onCloseDesktop}
              aria-label="Hide card"
              title="Hide card (toggle via Info)"
              className="cyber-icon-btn hidden h-7 w-7 items-center justify-center text-[#A3A09A] hover:text-[#F3D396] md:inline-flex"
            >
              <PanelRightClose className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Workstation PC Screen Body & Unlimited Project Swipe Controls */}
      <div
        className={`border-t border-[#F5F1E8]/[0.08] px-3.5 py-2.5 ${
          collapsed ? 'max-md:hidden' : ''
        }`}
      >
        {project ? (
          <>
            {projects.length > 1 && (
              <div className="mb-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => stepProject(-1)}
                    aria-label="Previous project on PC screen"
                    className="cyber-icon-btn inline-flex h-7 items-center gap-1 px-2 font-mono text-[10px] font-semibold text-[#C8C3B8] hover:text-[#F3D396]"
                  >
                    <ChevronLeft className="h-3 w-3" />
                    <span>Prev</span>
                  </button>

                  <span className="font-mono text-[10.5px] font-semibold tracking-wider text-[#E2B96F]">
                    PC SCREEN {String(activeProjectIndex + 1).padStart(2, '0')} /{' '}
                    {String(projects.length).padStart(2, '0')}
                  </span>

                  <button
                    type="button"
                    onClick={() => stepProject(1)}
                    aria-label="Next project on PC screen"
                    className="cyber-icon-btn inline-flex h-7 items-center gap-1 px-2 font-mono text-[10px] font-semibold text-[#C8C3B8] hover:text-[#F3D396]"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3 w-3" />
                  </button>
                </div>

                {/* Hairline carousel progress bar */}
                <div className="h-[2px] w-full overflow-hidden bg-[#F5F1E8]/10">
                  <div
                    className="h-full bg-[#E2B96F] transition-[width] duration-200"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                {/* Compact horizontally scrollable index tabs (supports 10, 20, 50+ projects) */}
                <div
                  className="scrollbar-none flex items-center gap-1 overflow-x-auto pb-0.5"
                  role="tablist"
                  aria-label="Floor projects on PC screen"
                >
                  {projects.map((p, idx) => {
                    const selected = idx === activeProjectIndex;
                    return (
                      <button
                        key={p.id}
                        ref={selected ? activeTabRef : undefined}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => {
                          cyberAudio.playProjectZoom();
                          onSelectProjectIndex(idx);
                        }}
                        className={`cyber-tab shrink-0 px-2 py-1 font-mono text-[10px] font-semibold ${
                          selected
                            ? 'bg-gradient-to-r from-[#E2B96F] to-[#F3D396] text-[#07090D]'
                            : 'border border-[#F5F1E8]/10 bg-white/[0.03] text-[#A3A09A] hover:text-[#F5F1E8]'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#A3A09A]">
              <span className="truncate text-[#E2B96F]">{project.category}</span>
              <span className="truncate text-[#C8C3B8]">{getDisplayDomain(project.liveUrl)}</span>
            </div>

            <h3 className="font-display mt-1 truncate text-base font-bold tracking-tight text-[#F5F1E8]">
              {project.title}
            </h3>
            <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-[#A3A09A]">
              {project.tagline}
            </p>

            {/* Compact Single-Row Actions */}
            <div className="mt-3 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onBreachSelect(project)}
                className="cyber-btn-primary inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-3 py-1.5 text-xs font-bold md:min-h-8 md:text-[11px]"
              >
                <Eye className="h-3.5 w-3.5" />
                Full View
              </button>
              <Link
                to={`/projects/${project.id}`}
                className="cyber-btn-secondary inline-flex min-h-10 items-center whitespace-nowrap px-3 py-1.5 text-xs font-semibold md:min-h-8 md:px-2.5 md:text-[11px]"
              >
                Details
              </Link>
              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                aria-label={`Copy link to ${project.title}`}
                title={copiedLink ? 'Copied!' : 'Share'}
                className="cyber-icon-btn inline-flex h-8 w-8 shrink-0 items-center justify-center text-[#C8C3B8] hover:text-[#F3D396]"
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5 text-[#3EB489]" />
                ) : (
                  <Share2 className="h-3.5 w-3.5" />
                )}
              </button>
              {user && (user.role === 'admin' || user.uid === project.authorUid) && (
                <Link
                  to={`/studio?edit=${encodeURIComponent(project.id)}`}
                  aria-label={`Edit ${project.title}`}
                  title="Edit"
                  className="cyber-icon-btn inline-flex h-8 w-8 shrink-0 items-center justify-center text-[#C8C3B8] hover:text-[#F3D396]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Link>
              )}
              <a
                href={project.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open ${project.title} live website`}
                title="Open live website"
                className="cyber-icon-btn inline-flex h-8 w-8 shrink-0 items-center justify-center text-[#C8C3B8] hover:text-[#F3D396]"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </>
        ) : (
          <p className="text-xs text-[#A3A09A]">No projects published on this deck yet.</p>
        )}
      </div>
    </aside>
  );
}
