import { useEffect, useState } from 'react';
import { Building2, ExternalLink, Eye, Layers, User, X } from 'lucide-react';
import type { DeveloperRoomProfile } from '../three/developerRooms';
import type { PortfolioProject } from '../types';

interface DemoShowcaseDrawerProps {
  open: boolean;
  developers: DeveloperRoomProfile[];
  onClose: () => void;
  onJumpToFloorProject: (roomIndex: number, projectIndex?: number) => void;
  onPreviewProject: (project: PortfolioProject) => void;
  onInspectDeveloper: (developer: DeveloperRoomProfile) => void;
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return url.replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  }
}

export function DemoShowcaseDrawer({
  open,
  developers,
  onClose,
  onJumpToFloorProject,
  onPreviewProject,
  onInspectDeveloper,
}: DemoShowcaseDrawerProps) {
  const [selectedFloor, setSelectedFloor] = useState<'all' | number>('all');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const visibleDevelopers =
    selectedFloor === 'all'
      ? developers.map((dev, idx) => ({ dev, idx }))
      : developers
          .map((dev, idx) => ({ dev, idx }))
          .filter((entry) => entry.idx === selectedFloor);

  const totalProjects = developers.reduce((sum, dev) => sum + dev.projects.length, 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="5-Story Demo Showcase"
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#040710]/78 p-3 backdrop-blur-md sm:p-6"
    >
      <div className="glass-studio-card flex max-h-[92svh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-xs text-[#7DD3FC]">
              <Layers className="h-3.5 w-3.5 shrink-0" />
              <span>
                {developers.length} Stories · {developers.length} Developers · {totalProjects} Live
                Projects
              </span>
            </div>
            <h2 className="font-display mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
              5-Story Demo Directory
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close demo directory"
            className="cyber-icon-btn inline-flex h-10 w-10 shrink-0 items-center justify-center text-[#CBD5E1] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Floor Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-white/[0.08] bg-white/[0.02] px-5 py-2.5 sm:px-7">
          <button
            type="button"
            onClick={() => setSelectedFloor('all')}
            className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              selectedFloor === 'all'
                ? 'bg-gradient-to-r from-[#38BDF8] to-[#818CF8] text-[#050811]'
                : 'text-[#CBD5E1] hover:bg-white/[0.07] hover:text-white'
            }`}
          >
            All {developers.length} Stories
          </button>
          {developers.map((dev, idx) => (
            <button
              key={dev.id}
              type="button"
              onClick={() => setSelectedFloor(idx)}
              className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedFloor === idx
                  ? 'bg-gradient-to-r from-[#38BDF8] to-[#818CF8] text-[#050811]'
                  : 'text-[#CBD5E1] hover:bg-white/[0.07] hover:text-white'
              }`}
            >
              Floor 0{idx + 1} · {dev.fullName.split(' ')[0]}
            </button>
          ))}
        </div>

        {/* Stories List */}
        <div className="min-h-0 flex-1 space-y-7 overflow-y-auto overscroll-contain p-5 sm:p-7">
          {visibleDevelopers.map(({ dev, idx }) => (
            <section
              key={dev.id}
              aria-label={`Story ${idx + 1}: ${dev.fullName}`}
              className="border-b border-white/[0.08] pb-7 last:border-b-0 last:pb-0"
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#94A3B8]">
                    <span className="font-semibold" style={{ color: dev.accentHex }}>
                      Story 0{idx + 1}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{dev.specialty}</span>
                    {dev.location && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{dev.location}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{dev.projects.length} Live Apps</span>
                  </div>
                  <h3 className="font-display mt-1 text-lg font-bold text-white sm:text-xl">
                    {dev.fullName}
                  </h3>
                  {dev.tagline && (
                    <p className="mt-0.5 text-xs text-[#CBD5E1] sm:text-sm">{dev.tagline}</p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onInspectDeveloper(dev);
                    }}
                    className="cyber-btn-secondary inline-flex items-center gap-1.5 whitespace-nowrap px-3.5 py-2 text-xs font-semibold"
                  >
                    <User className="h-3.5 w-3.5 text-[#38BDF8]" />
                    <span>Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpToFloorProject(idx, 0);
                    }}
                    className="cyber-btn-primary inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-2 text-xs font-bold"
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    <span>Visit Floor 0{idx + 1}</span>
                  </button>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {dev.projects.map((proj, pIdx) => (
                  <article
                    key={proj.id}
                    className="flex flex-col justify-between rounded-xl border border-white/[0.1] bg-white/[0.03] p-3.5 transition-colors hover:border-[#38BDF8]/45"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#94A3B8]">
                        <span style={{ color: dev.accentHex }}>0{pIdx + 1}</span>
                        <span className="truncate">{proj.category}</span>
                      </div>
                      <h4 className="font-display mt-1.5 line-clamp-1 text-sm font-bold text-white">
                        {proj.title}
                      </h4>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#CBD5E1]">
                        {proj.tagline}
                      </p>
                      <p className="mt-2 truncate font-mono text-[11px] text-[#7DD3FC]">
                        {getHostname(proj.liveUrl)}
                      </p>
                    </div>

                    <div className="mt-3.5 flex items-center gap-1.5 border-t border-white/[0.07] pt-3">
                      <button
                        type="button"
                        onClick={() => onPreviewProject(proj)}
                        className="cyber-btn-primary inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap px-2.5 py-1.5 text-[11px] font-bold"
                      >
                        <Eye className="h-3 w-3" />
                        <span>Live Demo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onJumpToFloorProject(idx, pIdx);
                        }}
                        title="Look at this screen in 3D"
                        className="cyber-btn-secondary inline-flex items-center whitespace-nowrap px-2.5 py-1.5 text-[11px] font-semibold"
                      >
                        3D
                      </button>
                      <a
                        href={proj.liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${proj.title} live site`}
                        title="Open live site in new tab"
                        className="cyber-icon-btn inline-flex h-7 w-7 shrink-0 items-center justify-center text-[#CBD5E1] hover:text-[#38BDF8]"
                      >
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
