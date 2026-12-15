import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Building2,
  Check,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Pencil,
  Share2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { displayAuthorName } from '../lib/displayAuthor';
import { findRoomForProject, getRoomProjectPath } from '../lib/roomRoutes';
import type { DeveloperRoomProfile } from '../three/developerRooms';
import type { PortfolioProject } from '../types';
import { ResponsiveLivePreviewStage } from './ResponsiveLivePreviewStage';

interface ProjectInspectorModalProps {
  project: PortfolioProject | null;
  developers?: DeveloperRoomProfile[];
  onClose: () => void;
}

export function ProjectInspectorModal({
  project,
  developers = [],
  onClose,
}: ProjectInspectorModalProps) {
  const { user } = useAuth();
  const location = useLocation();
  const routePrefix =
    location.pathname === '/demo' || location.pathname.startsWith('/demo/') ? '/demo' : '';
  const [viewMode, setViewMode] = useState<'live' | 'screenshots'>('live');
  const [activeShot, setActiveShot] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setViewMode('live');
    setActiveShot(0);
    setCopiedLink(false);
  }, [project?.id]);

  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!project) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, [project, onClose]);

  if (!project) return null;

  const iframeSrc = project.liveUrl;
  const screenshots = project.screenshots.length
    ? project.screenshots
    : ['/src/assets/images/project_neural_grid_1797172738089.jpg'];
  const roomMatch = findRoomForProject(developers, project);
  const roomProjectPath = roomMatch
    ? getRoomProjectPath(roomMatch.developer, project, routePrefix)
    : null;

  async function handleCopyShareLink() {
    if (!project) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/projects/${project.id}`);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${project.title} preview`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060913]/88 p-2.5 backdrop-blur-sm sm:p-5"
    >
      <div className="flex max-h-[94svh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#2C3E61] bg-[#10182B] shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#22314F] px-4 py-3.5 sm:items-center sm:gap-4 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#94A3B8] sm:text-xs">
              <span className="text-[#00F0FF]">{project.category}</span>
              <span aria-hidden="true">·</span>
              <span>{displayAuthorName(project.authorName)}</span>
              {project.clientName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#E2E8F0]">For {project.clientName}</span>
                </>
              )}
              {project.impactMetric && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#34D399]">{project.impactMetric}</span>
                </>
              )}
            </div>
            <h2 className="font-display mt-0.5 truncate text-lg font-bold text-[#F8FAFC] sm:text-2xl">
              {project.title}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              className="cyber-btn-secondary hidden items-center gap-1.5 whitespace-nowrap px-3.5 py-2 text-xs font-semibold sm:inline-flex"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#34D399]" />
                  Copied
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5 text-[#38BDF8]" />
                  Copy Link
                </>
              )}
            </button>
            {user && (user.role === 'admin' || user.uid === project.authorUid) && (
              <Link
                to={`/studio?edit=${encodeURIComponent(project.id)}`}
                onClick={onClose}
                className="cyber-btn-secondary inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-2 text-xs font-semibold sm:px-3.5"
              >
                <Pencil className="h-3.5 w-3.5 text-[#38BDF8]" />
                <span className="hidden sm:inline">Edit</span>
              </Link>
            )}
            {roomProjectPath && (
              <Link
                to={roomProjectPath}
                onClick={onClose}
                className="cyber-btn-secondary hidden items-center gap-1.5 whitespace-nowrap px-3.5 py-2 text-xs font-semibold sm:inline-flex"
              >
                <Building2 className="h-3.5 w-3.5 text-[#00F0FF]" />
                3D Floor
              </Link>
            )}
            <Link
              to={`/projects/${project.id}`}
              onClick={onClose}
              className="cyber-btn-secondary hidden whitespace-nowrap px-3.5 py-2 text-xs font-semibold sm:inline-flex"
            >
              Full Details
            </Link>
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="cyber-btn-primary inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-2 text-xs font-bold sm:px-4"
            >
              <span className="hidden sm:inline">Visit Live Site</span>
              <span className="sm:hidden">Live</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="Close project preview"
              className="cyber-icon-btn inline-flex h-9 w-9 items-center justify-center text-[#CBD5E1] hover:text-[#00F0FF]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-6">
          {/* Mobile Quick Action Row */}
          <div className="scrollbar-none mb-3 flex items-center gap-2 overflow-x-auto pb-0.5 sm:hidden">
            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              className="cyber-btn-secondary inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-1.5 text-xs font-semibold"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#34D399]" />
                  Copied
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5 text-[#38BDF8]" />
                  Share
                </>
              )}
            </button>
            {roomProjectPath && (
              <Link
                to={roomProjectPath}
                onClick={onClose}
                className="cyber-btn-secondary inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-1.5 text-xs font-semibold"
              >
                <Building2 className="h-3.5 w-3.5 text-[#00F0FF]" />
                3D Floor
              </Link>
            )}
            <Link
              to={`/projects/${project.id}`}
              onClick={onClose}
              className="cyber-btn-secondary inline-flex shrink-0 items-center whitespace-nowrap px-3 py-1.5 text-xs font-semibold"
            >
              Full Details
            </Link>
          </div>
          {/* Mode Bar */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex gap-1 rounded-xl border border-[#263552] bg-[#0B1220] p-1">
              <button
                type="button"
                onClick={() => setViewMode('live')}
                className={`cyber-tab inline-flex items-center gap-1.5 whitespace-nowrap px-3.5 py-1.5 text-xs font-semibold ${
                  viewMode === 'live'
                    ? 'bg-[#00F0FF] text-[#0B1120]'
                    : 'text-[#CBD5E1] hover:text-white'
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                Live Preview
              </button>
              <button
                type="button"
                onClick={() => setViewMode('screenshots')}
                className={`cyber-tab inline-flex items-center gap-1.5 whitespace-nowrap px-3.5 py-1.5 text-xs font-semibold ${
                  viewMode === 'screenshots'
                    ? 'bg-[#00F0FF] text-[#0B1120]'
                    : 'text-[#CBD5E1] hover:text-white'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5" />
                Photos ({screenshots.length})
              </button>
            </div>

            <span className="truncate font-mono text-xs text-[#94A3B8]">{project.liveUrl}</span>
          </div>

          {/* Interactive Viewport */}
          {viewMode === 'live' ? (
            <ResponsiveLivePreviewStage liveUrl={iframeSrc} title={project.title} />
          ) : (
            <div>
              <div className="aspect-[16/9] w-full overflow-hidden rounded-xl border border-[#2A3B5E] bg-[#0F172A]">
                <img
                  src={screenshots[activeShot]}
                  alt={`${project.title} photo ${activeShot + 1}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              {screenshots.length > 1 && (
                <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
                  {screenshots.map((shot, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveShot(idx)}
                      className={`h-16 w-28 shrink-0 overflow-hidden rounded-lg border transition-colors ${
                        activeShot === idx
                          ? 'border-[#00F0FF]'
                          : 'border-[#2A3B5E] opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={shot}
                        alt={`Photo thumbnail ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Description & Bulletpoints */}
          <div className="mt-8 grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h3 className="font-display text-lg font-semibold text-[#E6EDF7]">
                About This Project
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">{project.description}</p>
            </div>

            <div className="lg:col-span-5">
              <h3 className="font-display text-lg font-semibold text-[#E6EDF7]">
                Main Features
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#CBD5E1]">
                {project.bulletPoints.map((point, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 bg-[#00F0FF]" aria-hidden="true" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6 border-t border-white/10 pt-4">
                <p className="text-xs font-medium text-[#94A3B8]">Built With</p>
                <p className="mt-1.5 font-mono text-xs text-[#00F0FF]">
                  {project.techStack.join(' · ')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
