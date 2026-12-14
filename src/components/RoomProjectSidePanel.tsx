import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  Globe,
  Image as ImageIcon,
} from 'lucide-react';
import { TypewriterText } from './TypewriterText';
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
}: RoomProjectSidePanelProps) {
  const [previewMode, setPreviewMode] = useState<'live' | 'screenshot'>('live');
  const [imgFailed, setImgFailed] = useState(false);
  // Phones get a bottom sheet that can be tucked away so the 3D room stays visible.
  const [collapsed, setCollapsed] = useState(false);

  const projects = developer.projects;
  const project = projects[activeProjectIndex] ?? projects[0] ?? null;
  const firstShot = project?.screenshots[0] ?? '';

  useEffect(() => {
    // Embedding a live third-party site is heavy on phones; start with the screenshot there.
    const isPhone = window.matchMedia('(max-width: 767px)').matches;
    setPreviewMode(isPhone && firstShot ? 'screenshot' : 'live');
    setImgFailed(false);
  }, [project?.id, firstShot]);

  const roomHeading = developer.role === 'admin' ? developer.roomLabel : developer.fullName;
  const hasPrevRoom = roomIndex > 0;
  const hasNextRoom = roomIndex < totalRooms - 1;

  return (
    <aside
      aria-label={`${roomHeading} project details`}
      className={`pointer-events-auto fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 flex flex-col overflow-y-auto overscroll-contain rounded-2xl border border-[#314468] bg-[#151E31]/95 p-4 shadow-2xl backdrop-blur-md md:inset-x-auto md:right-6 md:top-[calc(var(--nav-h)+4rem)] md:bottom-6 md:max-h-none md:w-[min(390px,calc(100vw-3rem))] md:justify-between md:p-5 ${
        collapsed ? 'max-h-[30svh]' : 'max-h-[54svh]'
      }`}
    >
      <div>
        {/* Room Header + Prev / Next Room Switch */}
        <div
          className={`flex items-center justify-between gap-2 border-[#263552] ${
            collapsed ? 'md:border-b md:pb-3.5' : 'border-b pb-3.5'
          }`}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-[11px] text-[#94A3B8]">
              <span
                className="h-2 w-2 shrink-0 rounded-sm"
                style={{ backgroundColor: developer.accentHex }}
                aria-hidden="true"
              />
              <span style={{ color: developer.accentHex }}>
                Room 0{roomIndex + 1} / 0{totalRooms}
              </span>
            </div>
            <h2 className="font-display mt-0.5 truncate text-lg font-bold text-[#F8FAFC]">
              {roomHeading}
            </h2>
            <p className="truncate font-mono text-[10px] text-[#64748B]">
              {project ? getRoomProjectPath(developer, project) : getRoomPath(developer)}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? 'Show project details' : 'Hide project details'}
              aria-expanded={!collapsed}
              className="cyber-icon-btn inline-flex h-8 w-8 items-center justify-center text-[#CBD5E1] hover:text-[#00F0FF] md:hidden"
            >
              {collapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {hasPrevRoom && (
              <button
                type="button"
                onClick={onPrevRoom}
                aria-label="Previous developer room"
                className="cyber-icon-btn inline-flex h-8 w-8 items-center justify-center text-[#CBD5E1] hover:text-[#00F0FF]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}
            {hasNextRoom && (
              <button
                type="button"
                onClick={onNextRoom}
                className="cyber-btn-secondary inline-flex items-center gap-1 whitespace-nowrap px-3 py-1.5 text-[11px] font-semibold"
              >
                Next Room
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {project ? (
          <div className={`mt-4 ${collapsed ? 'max-md:hidden' : ''}`}>
            {/* Project Meta + Index Switcher */}
            <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
              <div className="truncate">
                <span className="font-mono text-[#00F0FF]">{project.category}</span>
                <span className="mx-1.5" aria-hidden="true">
                  ·
                </span>
                <span>{displayAuthorName(project.authorName)}</span>
              </div>
              {projects.length > 1 && (
                <span className="font-mono text-[11px] text-[#CBD5E1] shrink-0">
                  0{activeProjectIndex + 1} / 0{projects.length}
                </span>
              )}
            </div>

            <h3 className="font-display mt-1.5 text-xl font-bold tracking-tight text-[#F8FAFC]">
              <TypewriterText key={`t-${project.id}`} text={project.title} speedMs={18} />
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
              <TypewriterText
                key={`g-${project.id}`}
                text={project.tagline}
                speedMs={11}
                delayMs={120}
                sound={false}
              />
            </p>

            {/* Live Preview Viewport Inside Side Details Panel */}
            <div className="relative mt-3.5 aspect-[16/8] w-full overflow-hidden rounded-xl border border-[#2A3B5E] bg-[#0F172A] md:aspect-[16/9]">
              {previewMode === 'live' ? (
                <iframe
                  src={project.liveUrl}
                  title={`Live preview of ${project.title}`}
                  loading="lazy"
                  sandbox="allow-scripts allow-same-origin"
                  className="pointer-events-none h-[200%] w-[200%] origin-top-left scale-50 border-0 bg-[#0F172A]"
                />
              ) : project.screenshots[0] && !imgFailed ? (
                <img
                  src={project.screenshots[0]}
                  alt={`${project.title} screenshot`}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xs text-[#94A3B8]">
                  Preview unavailable
                </div>
              )}

              <div className="absolute top-2 right-2 flex items-center gap-1 rounded-lg border border-[#314468] bg-[#151E31]/95 p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewMode('live')}
                  aria-label="Show live app preview"
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold ${
                    previewMode === 'live'
                      ? 'bg-[#00F0FF] text-[#0B1120]'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  <Globe className="h-3 w-3" />
                  Live
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('screenshot')}
                  aria-label="Show screenshot preview"
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold ${
                    previewMode === 'screenshot'
                      ? 'bg-[#00F0FF] text-[#0B1120]'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  <ImageIcon className="h-3 w-3" />
                  Shot
                </button>
              </div>
            </div>

            {/* Project Description & Key Points */}
            <p className="mt-3.5 line-clamp-3 text-xs leading-relaxed text-[#CBD5E1] md:line-clamp-none">
              <TypewriterText
                key={`d-${project.id}`}
                text={project.description}
                speedMs={7}
                delayMs={200}
                sound={false}
              />
            </p>

            {project.bulletPoints.length > 0 && (
              <ul className="mt-3 space-y-1.5 text-xs text-[#E2E8F0] max-md:hidden">
                {project.bulletPoints.slice(0, 3).map((point, idx) => (
                  <li key={`${project.id}-bp-${idx}`} className="flex items-start gap-2">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-sm bg-[#00F0FF]"
                      aria-hidden="true"
                    />
                    <TypewriterText
                      text={point}
                      speedMs={10}
                      delayMs={320 + idx * 140}
                      sound={false}
                    />
                  </li>
                ))}
              </ul>
            )}

            {project.techStack.length > 0 && (
              <p className="mt-3 truncate font-mono text-[11px] text-[#00F0FF]">
                {project.techStack.slice(0, 4).join(' · ')}
              </p>
            )}
          </div>
        ) : (
          <div className={`mt-5 border-t border-[#263552] pt-4 ${collapsed ? 'max-md:hidden' : ''}`}>
            <p className="font-mono text-xs text-[#00F0FF]">
              <TypewriterText key={`sp-${developer.id}`} text={developer.specialty} speedMs={16} />
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
              No projects have been posted in this developer&apos;s room yet.
            </p>
          </div>
        )}
      </div>

      {/* Bottom Controls: Actions & Project Step Buttons */}
      <div className={`mt-4 border-t border-[#263552] pt-3.5 ${collapsed ? 'max-md:hidden' : ''}`}>
        {projects.length > 1 && (
          <div className="mb-3 flex items-center gap-1.5">
            {projects.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProjectIndex(idx)}
                className={`flex-1 rounded-lg border py-1 font-mono text-[11px] font-semibold transition-colors ${
                  idx === activeProjectIndex
                    ? 'border-[#00F0FF] bg-[#00F0FF]/15 text-[#00F0FF]'
                    : 'border-[#2A3B5E] bg-[#0F172A] text-[#94A3B8] hover:text-white'
                }`}
              >
                0{idx + 1}
              </button>
            ))}
          </div>
        )}

        {project && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onBreachSelect(project)}
              className="cyber-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-4 py-2 text-xs font-bold"
            >
              <Eye className="h-3.5 w-3.5" />
              Inspect Project
            </button>
            <Link
              to={`/projects/${project.id}`}
              className="cyber-btn-secondary inline-flex items-center whitespace-nowrap px-3 py-2 text-xs font-semibold"
            >
              Details
            </Link>
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${project.title} live site`}
              className="cyber-btn-secondary inline-flex items-center gap-1 whitespace-nowrap px-3 py-2 text-xs font-semibold"
            >
              Live
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        )}
      </div>
    </aside>
  );
}
