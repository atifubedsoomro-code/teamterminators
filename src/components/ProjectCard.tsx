import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, DoorOpen, Eye, MonitorPlay, Pencil } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { displayAuthorName } from '../lib/displayAuthor';
import type { PortfolioProject } from '../types';

interface ProjectCardProps {
  project: PortfolioProject;
  onBreachSelect: (project: PortfolioProject) => void;
  roomProjectPath?: string;
  compact?: boolean;
}

export function ProjectCard({
  project,
  onBreachSelect,
  roomProjectPath,
  compact = false,
}: ProjectCardProps) {
  const { user } = useAuth();
  const [previewMode, setPreviewMode] = useState<'live' | 'screenshot'>('live');
  const [imgFailed, setImgFailed] = useState(false);

  const primaryScreenshot = project.screenshots[0];

  return (
    <article
      data-cursor="target"
      className="cyber-gallery-frame group flex flex-col justify-between p-4 sm:p-5"
    >
      {/* Clean Translucent Preview Viewport */}
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-white/[0.12] bg-[#060B16]/70">
        {previewMode === 'live' ? (
          <div className="relative h-full w-full overflow-hidden">
            <iframe
              src={project.liveUrl}
              title={`Live preview of ${project.title}`}
              loading="lazy"
              sandbox="allow-scripts allow-same-origin"
              className="pointer-events-none h-[200%] w-[200%] max-w-none origin-top-left scale-50 border-0 bg-[#060B16]"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060A13]/80 via-transparent to-transparent" />
          </div>
        ) : primaryScreenshot && !imgFailed ? (
          <div className="relative h-full w-full">
            <img
              src={primaryScreenshot}
              alt={`${project.title} screenshot`}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060A13]/80 via-transparent to-transparent" />
          </div>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#121D36]/80 to-[#060B16]/90 p-6 text-center">
            <MonitorPlay className="h-8 w-8 text-[#38BDF8]" />
            <span className="mt-2 font-display text-sm font-semibold text-[#F8FAFC]">
              {project.title}
            </span>
          </div>
        )}

        {/* Frosted Mode Toggle */}
        <div className="glass-studio-card absolute top-3 right-3 z-10 flex items-center gap-1 rounded-xl p-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPreviewMode('live');
            }}
            className={`cyber-tab whitespace-nowrap px-2.5 py-1 text-[11px] font-semibold ${
              previewMode === 'live'
                ? 'bg-gradient-to-r from-[#38BDF8] to-[#818CF8] text-[#050811]'
                : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            Live
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPreviewMode('screenshot');
            }}
            className={`cyber-tab whitespace-nowrap px-2.5 py-1 text-[11px] font-semibold ${
              previewMode === 'screenshot'
                ? 'bg-gradient-to-r from-[#38BDF8] to-[#818CF8] text-[#050811]'
                : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            Photo
          </button>
        </div>

        <button
          type="button"
          onClick={() => onBreachSelect(project)}
          aria-label={`Inspect ${project.title} live desktop and mobile previews`}
          className="absolute inset-0 z-0 flex items-end justify-start p-3.5 text-left focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
        >
          <span className="glass-studio-card rounded-lg px-2.5 py-1 font-mono text-[11px] font-medium text-[#7DD3FC] opacity-0 transition-opacity duration-150 group-hover:opacity-100">
            Inspect Desktop &amp; Mobile
          </span>
        </button>
      </div>

      {/* Simplified Card Footer Info */}
      <div className={`flex flex-1 flex-col justify-between ${compact ? 'pt-3' : 'pt-4'}`}>
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
            <span className="font-mono text-[#38BDF8]">{project.category}</span>
            <span aria-hidden="true">·</span>
            <span>{displayAuthorName(project.authorName)}</span>
            {project.featured && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[#34D399]">Featured</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => onBreachSelect(project)}
            className="mt-1.5 block text-left"
          >
            <h3 className="font-display text-lg font-bold tracking-tight text-white transition-colors group-hover:text-[#7DD3FC] sm:text-xl">
              {project.title}
            </h3>
          </button>

          <p className="mt-1 line-clamp-2 text-sm text-[#CBD5E1]">{project.tagline}</p>
          {(project.impactMetric || project.clientName) && (
            <p className="mt-2 truncate font-mono text-[11px] text-[#34D399]">
              {[project.clientName, project.impactMetric].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[0.08] pt-3.5">
          <div className="truncate font-mono text-[11px] text-[#94A3B8]">
            {project.techStack.slice(0, 3).join(' · ')}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onBreachSelect(project)}
              className="cyber-btn-primary inline-flex items-center gap-1.5 whitespace-nowrap px-3.5 py-1.5 text-xs font-bold"
            >
              <Eye className="h-3.5 w-3.5" />
              Inspect
            </button>
            {user && (user.role === 'admin' || user.uid === project.authorUid) && (
              <Link
                to={`/studio?edit=${encodeURIComponent(project.id)}`}
                onClick={(e) => e.stopPropagation()}
                title={`Edit ${project.title}`}
                aria-label={`Edit ${project.title}`}
                className="cyber-icon-btn inline-flex h-8 w-8 items-center justify-center text-[#CBD5E1] hover:text-[#38BDF8]"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Link>
            )}
            {roomProjectPath && (
              <Link
                to={roomProjectPath}
                onClick={(e) => e.stopPropagation()}
                title={`Open ${project.title} on 3D Floor (${roomProjectPath})`}
                aria-label={`Open ${project.title} in 3D floor`}
                className="cyber-icon-btn inline-flex h-8 w-8 items-center justify-center text-[#CBD5E1] hover:text-[#38BDF8]"
              >
                <DoorOpen className="h-4 w-4" />
              </Link>
            )}
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              aria-label={`Open ${project.title} live URL`}
              className="cyber-icon-btn inline-flex h-8 w-8 items-center justify-center text-[#CBD5E1] hover:text-[#38BDF8]"
            >
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
