import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  Globe,
  Image as ImageIcon,
  PanelRightClose,
  Pencil,
  Share2,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { displayAuthorName } from '../lib/displayAuthor';
import { getRoomPath, getRoomProjectPath } from '../lib/roomRoutes';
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
  const [previewMode, setPreviewMode] = useState<'live' | 'screenshot'>('live');
  const [imgFailed, setImgFailed] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false,
  );

  const projects = developer.projects;
  const project = projects[activeProjectIndex] ?? projects[0] ?? null;
  const firstShot = project?.screenshots[0] ?? '';

  useEffect(() => {
    const isPhone = window.matchMedia('(max-width: 767px)').matches;
    setPreviewMode(isPhone && firstShot ? 'screenshot' : 'live');
    setImgFailed(false);
    setDescExpanded(false);
    setCopiedLink(false);
  }, [project?.id, firstShot]);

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

  const roomHeading = developer.fullName;
  const hasPrevRoom = roomIndex > 0;
  const hasNextRoom = roomIndex < totalRooms - 1;
  const isLongDescription = Boolean(project && project.description.length > 155);

  return (
    <aside
      aria-label={`${roomHeading} floor details`}
      className={`glass-studio-card pointer-events-auto fixed inset-x-3 bottom-[max(0.625rem,env(safe-area-inset-bottom))] z-20 flex flex-col overflow-hidden rounded-2xl md:inset-x-auto md:right-6 md:top-[calc(var(--nav-h)+4rem)] md:bottom-20 md:max-h-none md:w-[min(392px,calc(100vw-3rem))] ${
        collapsed ? 'max-h-[20svh]' : 'max-h-[44svh]'
      }`}
    >
      {/* Accent Top Bar */}
      <div
        className="h-[2px] w-full shrink-0 opacity-90"
        style={{
          background: `linear-gradient(90deg, ${developer.accentHex}, #818CF8 55%, transparent)`,
        }}
        aria-hidden="true"
      />

      {/* Header */}
      <div
        className={`shrink-0 bg-white/[0.02] px-3.5 py-2.5 md:px-5 md:pt-3.5 md:pb-3 ${
          collapsed ? 'md:border-b md:border-white/[0.08]' : 'border-b border-white/[0.08]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 md:items-start md:gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#94A3B8] md:gap-2 md:text-[10.5px]">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: developer.accentHex }}
                aria-hidden="true"
              />
              <span className="font-semibold text-[#7DD3FC]">
                F{String(roomIndex + 1).padStart(2, '0')}/{String(totalRooms).padStart(2, '0')}
              </span>
              {collapsed && project && (
                <span className="truncate font-sans text-xs font-semibold text-white md:hidden">
                  · {project.title}
                </span>
              )}
              {onOpenDeveloperBio && (
                <span
                  className={
                    collapsed
                      ? 'hidden md:inline-flex md:items-center md:gap-2'
                      : 'inline-flex items-center gap-1.5'
                  }
                >
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onOpenDeveloperBio(developer)}
                    className="inline-flex items-center gap-1 font-sans text-[11px] font-medium text-[#E2E8F0] transition-colors hover:text-[#38BDF8]"
                  >
                    <User className="h-3 w-3 text-[#38BDF8]" />
                    <span>About</span>
                  </button>
                </span>
              )}
            </div>

            <h2
              className={`font-display mt-0.5 truncate font-bold tracking-tight text-white ${
                collapsed ? 'text-sm md:text-lg' : 'text-base md:text-lg'
              }`}
            >
              {roomHeading}
            </h2>
            <p
              className={`truncate font-mono text-[10px] text-[#94A3B8] ${
                collapsed ? 'hidden md:block' : ''
              }`}
            >
              {developer.specialty} ·{' '}
              {project
                ? getRoomProjectPath(developer, project, routePrefix)
                : getRoomPath(developer, routePrefix)}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {collapsed && project && (
              <button
                type="button"
                onClick={() => onBreachSelect(project)}
                aria-label={`Open ${project.title}`}
                className="cyber-btn-primary inline-flex h-8 items-center gap-1 whitespace-nowrap px-2.5 text-[11px] font-bold md:hidden"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Open</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? 'Show more details' : 'Show less'}
              aria-expanded={!collapsed}
              className="cyber-icon-btn inline-flex h-8 w-8 items-center justify-center text-[#CBD5E1] hover:text-[#38BDF8] md:hidden"
            >
              {collapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {hasPrevRoom && (
              <button
                type="button"
                onClick={onPrevRoom}
                aria-label="Previous floor"
                className="cyber-icon-btn inline-flex h-8 w-8 items-center justify-center text-[#CBD5E1] hover:text-[#38BDF8]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}
            {hasNextRoom && (
              <button
                type="button"
                onClick={onNextRoom}
                aria-label="Next floor"
                className={`cyber-btn-secondary inline-flex h-8 items-center gap-1 whitespace-nowrap px-2.5 text-[11px] font-semibold ${
                  collapsed ? 'max-md:w-8 max-md:justify-center max-md:px-0' : ''
                }`}
              >
                <span className={collapsed ? 'max-md:hidden' : ''}>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
            {onCloseDesktop && (
              <button
                type="button"
                onClick={onCloseDesktop}
                aria-label="Hide side panel"
                title="Hide panel to see full 3D room"
                className="cyber-icon-btn hidden h-8 w-8 items-center justify-center text-[#94A3B8] hover:text-[#38BDF8] md:inline-flex"
              >
                <PanelRightClose className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable Body */}
      <div
        className={`min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-4 py-3.5 md:px-5 ${
          collapsed ? 'max-md:hidden' : ''
        }`}
      >
        {project ? (
          <>
            <div>
              <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
                <div className="min-w-0 truncate">
                  <span className="font-mono text-[#38BDF8]">{project.category}</span>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#CBD5E1]">{displayAuthorName(project.authorName)}</span>
                </div>

                {projects.length > 1 && (
                  <div className="flex shrink-0 items-center gap-1" role="tablist" aria-label="Floor projects">
                    {projects.map((p, idx) => (
                      <button
                        key={p.id}
                        type="button"
                        role="tab"
                        aria-selected={idx === activeProjectIndex}
                        onClick={() => onSelectProjectIndex(idx)}
                        className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                          idx === activeProjectIndex
                            ? 'bg-gradient-to-r from-[#38BDF8] to-[#818CF8] text-[#050811]'
                            : 'border border-white/[0.12] bg-white/[0.04] text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        0{idx + 1}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <h3 className="font-display mt-1 text-xl font-bold tracking-tight text-white">
                {project.title}
              </h3>
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#CBD5E1]">
                {project.tagline}
              </p>
            </div>

            {/* Desktop Viewport Frame */}
            <div className="hidden overflow-hidden rounded-xl border border-white/[0.12] bg-[#060B16]/65 shadow-inner md:block">
              <div className="flex h-8 items-center justify-between gap-2 border-b border-white/[0.08] bg-white/[0.03] px-2.5">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#34D399]" aria-hidden="true" />
                  <span className="truncate font-mono text-[10px] text-[#CBD5E1]">
                    {getDisplayDomain(project.liveUrl)}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-white/[0.1] bg-[#050914]/70 p-0.5">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('live')}
                    aria-label="Show live site"
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                      previewMode === 'live'
                        ? 'bg-gradient-to-r from-[#38BDF8] to-[#818CF8] text-[#050811]'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <Globe className="h-2.5 w-2.5" />
                    Live
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('screenshot')}
                    aria-label="Show photo"
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                      previewMode === 'screenshot'
                        ? 'bg-gradient-to-r from-[#38BDF8] to-[#818CF8] text-[#050811]'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <ImageIcon className="h-2.5 w-2.5" />
                    Photo
                  </button>
                </div>
              </div>

              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#060B16]">
                {previewMode === 'live' ? (
                  <iframe
                    src={project.liveUrl}
                    title={`Live preview of ${project.title}`}
                    loading="lazy"
                    sandbox="allow-scripts allow-same-origin"
                    className="pointer-events-none h-[200%] w-[200%] max-w-none origin-top-left scale-50 border-0 bg-[#060B16]"
                  />
                ) : firstShot && !imgFailed ? (
                  <img
                    src={firstShot}
                    alt={`${project.title} photo`}
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[#080E1C]/80 px-4 text-center">
                    <ImageIcon className="h-5 w-5 text-[#64748B]" />
                    <span className="text-xs text-[#94A3B8]">No photo yet</span>
                  </div>
                )}
              </div>
            </div>

            {/* Project Summary & Features */}
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
              <p
                className={`text-xs leading-relaxed text-[#CBD5E1] ${
                  descExpanded ? '' : 'line-clamp-3'
                }`}
              >
                {project.description}
              </p>
              {isLongDescription && (
                <button
                  type="button"
                  onClick={() => setDescExpanded((prev) => !prev)}
                  className="mt-1 font-mono text-[11px] font-medium text-[#38BDF8] hover:text-[#7DD3FC] hover:underline"
                >
                  {descExpanded ? 'Show less' : 'Read more'}
                </button>
              )}

              {project.bulletPoints.length > 0 && (
                <ul className="mt-2.5 space-y-1.5 border-t border-white/[0.08] pt-2.5 text-xs text-[#E2E8F0] max-md:hidden">
                  {project.bulletPoints.slice(0, 3).map((point, idx) => (
                    <li key={`${project.id}-bp-${idx}`} className="flex items-start gap-2">
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#38BDF8]"
                        aria-hidden="true"
                      />
                      <span className="line-clamp-2 leading-snug text-[#CBD5E1]">{point}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {project.techStack.length > 0 && (
              <p className="truncate font-mono text-[11px] text-[#7DD3FC]">
                {project.techStack.slice(0, 5).join(' · ')}
              </p>
            )}
          </>
        ) : (
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
            <p className="font-mono text-xs text-[#38BDF8]">{developer.specialty}</p>
            <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
              No projects added on this floor yet.
            </p>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      {project && (
        <div
          className={`shrink-0 border-t border-white/[0.08] bg-[#060B17]/45 px-4 py-3 md:px-5 ${
            collapsed ? 'max-md:hidden' : ''
          }`}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onBreachSelect(project)}
              className="cyber-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-4 py-2 text-xs font-bold"
            >
              <Eye className="h-3.5 w-3.5" />
              Full View
            </button>
            <Link
              to={`/projects/${project.id}`}
              className="cyber-btn-secondary inline-flex items-center whitespace-nowrap px-3.5 py-2 text-xs font-semibold"
            >
              More Info
            </Link>
            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              aria-label={`Copy link to ${project.title}`}
              title={copiedLink ? 'Link copied!' : 'Copy share link'}
              className="cyber-icon-btn inline-flex h-9 w-9 shrink-0 items-center justify-center text-[#CBD5E1] hover:text-[#38BDF8]"
            >
              {copiedLink ? (
                <Check className="h-4 w-4 text-[#34D399]" />
              ) : (
                <Share2 className="h-4 w-4" />
              )}
            </button>
            {user && (user.role === 'admin' || user.uid === project.authorUid) && (
              <Link
                to={`/studio?edit=${encodeURIComponent(project.id)}`}
                aria-label={`Edit ${project.title}`}
                title="Edit project"
                className="cyber-icon-btn inline-flex h-9 w-9 shrink-0 items-center justify-center text-[#CBD5E1] hover:text-[#38BDF8]"
              >
                <Pencil className="h-4 w-4" />
              </Link>
            )}
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${project.title} live website`}
              title="Open live website"
              className="cyber-icon-btn inline-flex h-9 w-9 shrink-0 items-center justify-center text-[#CBD5E1] hover:text-[#38BDF8]"
            >
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      )}
    </aside>
  );
}
