import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ExternalLink,
  Github,
  Globe,
  Linkedin,
  MapPin,
  Send,
  Share2,
  X,
} from 'lucide-react';
import { getRoomPath } from '../lib/roomRoutes';
import type { DeveloperRoomProfile } from '../three/developerRooms';
import type { PortfolioProject } from '../types';

interface DeveloperProfileModalProps {
  developer: DeveloperRoomProfile | null;
  onClose: () => void;
  onVisitFloor?: (developerId: string) => void;
  onInspectProject?: (project: PortfolioProject) => void;
  onHireDeveloper?: (developer: DeveloperRoomProfile) => void;
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export function DeveloperProfileModal({
  developer,
  onClose,
  onVisitFloor,
  onInspectProject,
  onHireDeveloper,
}: DeveloperProfileModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setCopiedLink(false);
  }, [developer?.id]);

  useEffect(() => {
    if (!developer) return;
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
  }, [developer, onClose]);

  if (!developer) return null;

  const skills = developer.skills?.length ? developer.skills : [developer.specialty];

  async function handleCopyShareLink() {
    if (!developer) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${getRoomPath(developer)}`);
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
      aria-label={`${developer.fullName} profile`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060913]/85 p-2.5 backdrop-blur-sm sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92svh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#2C3E61] bg-[#10182B] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#22314F] px-4 py-4 sm:gap-4 sm:px-6 sm:py-5">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#2C3E61] bg-[#0B1220] sm:h-16 sm:w-16">
              {developer.photoURL ? (
                <img
                  src={developer.photoURL}
                  alt={developer.fullName}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-display text-lg font-bold text-[#00F0FF]">
                  {getInitials(developer.fullName)}
                </div>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                <span className="font-mono font-semibold text-[#00F0FF]">
                  Floor {String(developer.floorNumber).padStart(2, '0')}
                </span>
                <span aria-hidden="true">·</span>
                <span>{developer.specialty}</span>
              </div>
              <h2 className="font-display mt-0.5 truncate text-xl font-bold text-[#F8FAFC] sm:text-2xl">
                {developer.fullName}
              </h2>
              {developer.location && (
                <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#94A3B8]">
                  <MapPin className="h-3 w-3 text-[#00F0FF]" />
                  {developer.location}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              aria-label="Copy profile link"
              title="Copy floor link"
              className="cyber-btn-secondary inline-flex h-9 items-center gap-1.5 px-3 text-xs font-semibold"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#34D399]" />
                  <span className="hidden sm:inline">Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5 text-[#38BDF8]" />
                  <span className="hidden sm:inline">Share</span>
                </>
              )}
            </button>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="Close developer profile"
              className="cyber-icon-btn inline-flex h-9 w-9 shrink-0 items-center justify-center text-[#CBD5E1]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:space-y-6 sm:px-6 sm:py-5">
          {developer.tagline && (
            <p className="text-sm font-medium leading-relaxed text-[#E2E8F0]">
              {developer.tagline}
            </p>
          )}

          {developer.bio && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                About
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">{developer.bio}</p>
            </div>
          )}

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
              Skills
            </h3>
            <p className="mt-2 font-mono text-xs leading-relaxed text-[#00F0FF]">
              {skills.join(' · ')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {onHireDeveloper && (
              <button
                type="button"
                onClick={() => onHireDeveloper(developer)}
                className="cyber-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold"
              >
                <Send className="h-3.5 w-3.5" />
                Work Together
              </button>
            )}
            {developer.github && (
              <a
                href={developer.github}
                target="_blank"
                rel="noopener noreferrer"
                className="cyber-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
              >
                <Github className="h-3.5 w-3.5 text-[#00F0FF]" />
                GitHub
                <ExternalLink className="h-3 w-3 opacity-70" />
              </a>
            )}
            {developer.linkedin && (
              <a
                href={developer.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="cyber-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
              >
                <Linkedin className="h-3.5 w-3.5 text-[#00F0FF]" />
                LinkedIn
                <ExternalLink className="h-3 w-3 opacity-70" />
              </a>
            )}
            {developer.website && (
              <a
                href={developer.website}
                target="_blank"
                rel="noopener noreferrer"
                className="cyber-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
              >
                <Globe className="h-3.5 w-3.5 text-[#00F0FF]" />
                Website
                <ExternalLink className="h-3 w-3 opacity-70" />
              </a>
            )}
          </div>

          {/* Projects on This Floor */}
          <div className="border-t border-[#22314F] pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                Projects ({developer.projects.length})
              </h3>
              {onVisitFloor && (
                <button
                  type="button"
                  onClick={() => {
                    onVisitFloor(developer.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#00F0FF] hover:underline"
                >
                  Visit Floor {String(developer.floorNumber).padStart(2, '0')}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {developer.projects.length === 0 ? (
              <p className="mt-3 rounded-xl border border-[#22314F] bg-[#0B1220] p-4 text-xs text-[#94A3B8]">
                No projects added yet.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {developer.projects.map((proj) => (
                  <div
                    key={proj.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-[#243554] bg-[#0D1526] p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-semibold text-[#F8FAFC]">
                        {proj.title}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[#94A3B8]">
                        {proj.category} · {proj.tagline}
                      </p>
                    </div>
                    {onInspectProject && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onInspectProject(proj);
                        }}
                        className="cyber-btn-primary shrink-0 px-3 py-1.5 text-xs font-bold"
                      >
                        View App
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
