import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, DoorOpen, Eye, MonitorPlay } from 'lucide-react';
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
  const [previewMode, setPreviewMode] = useState<'live' | 'screenshot'>('live');
  const [imgFailed, setImgFailed] = useState(false);

  const primaryScreenshot = project.screenshots[0];

  return (
    <article
      data-cursor="target"
      className="cyber-gallery-frame group flex flex-col justify-between p-4 sm:p-5"
    >
      {/* Clean Rounded Slate Preview Viewport */}
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-[#2A3B5E] bg-[#0F172A]">
        {previewMode === 'live' ? (
          <div className="relative h-full w-full overflow-hidden">
            <iframe
              src={project.liveUrl}
              title={`Live preview of ${project.title}`}
              loading="lazy"
              sandbox="allow-scripts allow-same-origin"
              className="pointer-events-none h-[200%] w-[200%] origin-top-left scale-50 border-0 bg-[#0F172A]"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0F172A]/75 via-transparent to-transparent" />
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
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0F172A]/75 via-transparent to-transparent" />
          </div>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#19243B] to-[#0F172A] p-6 text-center">
            <MonitorPlay className="h-8 w-8 text-[#00F0FF]" />
            <span className="mt-2 font-display text-sm font-semibold text-[#F1F5F9]">
              {project.title}
            </span>
          </div>
        )}

        {/* Mode Toggle */}
        <div className="absolute top-3 right-3 z-10 flex items-center gap-1 rounded-xl border border-[#314468] bg-[#151E31] p-1 shadow-md">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPreviewMode('live');
            }}
            className={`cyber-tab whitespace-nowrap px-2.5 py-1 text-[11px] font-semibold ${
              previewMode === 'live'
                ? 'bg-[#00F0FF] text-[#0B1120]'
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
                ? 'bg-[#00F0FF] text-[#0B1120]'
                : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            Photo
          </button>
        </div>

        {/* Click Overlay to Trigger Simulated System Breach */}
        <button
          type="button"
          onClick={() => onBreachSelect(project)}
          aria-label={`Inspect ${project.title} and trigger breach preview`}
          className="absolute inset-0 z-0 flex items-end justify-start p-3.5 text-left focus-visible:outline-2 focus-visible:outline-[#00F0FF]"
        >
          <span className="rounded-lg border border-[#00F0FF]/60 bg-[#151E31]/95 px-2.5 py-1 font-mono text-[11px] font-medium text-[#00F0FF] opacity-0 transition-opacity duration-150 group-hover:opacity-100">
            Click to Breach
          </span>
        </button>
      </div>

      {/* Simplified Card Footer Info */}
      <div className={`flex flex-1 flex-col justify-between ${compact ? 'pt-3' : 'pt-4'}`}>
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
            <span className="font-mono text-[#00F0FF]">{project.category}</span>
            <span aria-hidden="true">·</span>
            <span>{displayAuthorName(project.authorName)}</span>
            {project.featured && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[#B8FF00]">Featured</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => onBreachSelect(project)}
            className="mt-1.5 block text-left"
          >
            <h3
              className="cyber-glitch font-display text-lg font-bold tracking-tight text-[#F8FAFC] transition-colors group-hover:text-[#00F0FF] sm:text-xl"
              data-text={project.title}
            >
              {project.title}
            </h3>
          </button>

          <p className="mt-1 line-clamp-2 text-sm text-[#CBD5E1]">{project.tagline}</p>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#263552] pt-3.5">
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
            {roomProjectPath && (
              <Link
                to={roomProjectPath}
                onClick={(e) => e.stopPropagation()}
                title={`Visit ${project.title} inside 3D Room (${roomProjectPath})`}
                aria-label={`Open ${project.title} in 3D room`}
                className="cyber-icon-btn inline-flex h-8 w-8 items-center justify-center text-[#CBD5E1] hover:text-[#00F0FF]"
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
              className="cyber-icon-btn inline-flex h-8 w-8 items-center justify-center text-[#CBD5E1] hover:text-[#00F0FF]"
            >
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
