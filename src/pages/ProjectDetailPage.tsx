import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Check,
  Download,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Pencil,
  Send,
  Share2,
} from 'lucide-react';
import type { ContactModalDefaults } from '../components/ContactTeamModal';
import { ResponsiveLivePreviewStage } from '../components/ResponsiveLivePreviewStage';
import { TypewriterText } from '../components/TypewriterText';
import { useAuth } from '../context/AuthContext';
import { buildDemoTeam } from '../lib/demoTeam';
import { displayAuthorName } from '../lib/displayAuthor';
import { downloadPortfolioBookPdf } from '../lib/portfolioBookPdf';
import { findRoomForProject, getRoomProjectPath } from '../lib/roomRoutes';
import { applyRouteSeo } from '../lib/seo';
import type { DeveloperRoomProfile } from '../three/developerRooms';
import type { PortfolioProject } from '../types';

export function ProjectDetailPage({
  developers = [],
  onRequestProject,
}: {
  developers?: DeveloperRoomProfile[];
  onRequestProject?: (defaults?: ContactModalDefaults) => void;
}) {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [project, setProject] = useState<PortfolioProject | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'live' | 'screenshots'>('live');
  const [activeShot, setActiveShot] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!id) return;
      try {
        const res = await fetch(`/api/projects/${encodeURIComponent(id)}`);
        if (active && res.ok) {
          const data = (await res.json()) as { project: PortfolioProject };
          setProject(data.project);
          return;
        }
        const fromLoadedDevs = developers.flatMap((d) => d.projects).find((p) => p.id === id);
        if (active && fromLoadedDevs) {
          setProject(fromLoadedDevs);
          return;
        }
        if (active && id.startsWith('demo-project-')) {
          const demoProj = buildDemoTeam(5, 5).projects.find((p) => p.id === id) ?? null;
          if (demoProj) setProject(demoProj);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id, developers]);

  useEffect(() => {
    if (!project) return;
    applyRouteSeo({
      title: `${project.title} — Team Terminators`,
      description: `${project.tagline} Made by ${displayAuthorName(project.authorName)}.`,
      path: `/projects/${project.id}`,
    });
  }, [project]);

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

  async function handleDownloadBook() {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      const devProjects = developers.flatMap((d) => d.projects);
      const merged = new Map<string, PortfolioProject>();
      for (const p of devProjects) merged.set(p.id, p);
      if (project && !merged.has(project.id)) merged.set(project.id, project);
      await downloadPortfolioBookPdf({
        developers,
        projects: Array.from(merged.values()),
      });
    } finally {
      setExportingPdf(false);
    }
  }

  if (loading) {
    return (
      <div className="relative z-10 mx-auto max-w-5xl px-6 py-16">
        <div className="h-96 rounded-2xl border border-[#314468] bg-[#151E31]" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="relative z-10 mx-auto max-w-2xl px-6 py-20">
        <div className="rounded-2xl border border-[#314468] bg-[#151E31] p-8 shadow-xl">
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">Project Not Found</h1>
          <p className="mt-2 text-sm text-[#94A3B8]">
            The requested project record does not exist or has been removed.
          </p>
          <Link
            to="/projects"
            className="cyber-btn-primary mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Projects
          </Link>
        </div>
      </div>
    );
  }

  const screenshots = project.screenshots;
  const roomMatch = findRoomForProject(developers, project);
  const roomProjectPath = roomMatch ? getRoomProjectPath(roomMatch.developer, project) : null;
  const hasCaseStudyExtras = Boolean(
    project.clientName ||
      project.impactMetric ||
      project.architectureSummary ||
      project.testimonialQuote,
  );

  return (
    <div className="relative z-10 mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-10">
      <Link
        to="/projects"
        className="inline-flex items-center gap-2 text-xs font-medium text-[#CBD5E1] hover:text-[#00F0FF]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Projects
      </Link>

      <div className="glass-studio-card mt-5 rounded-2xl p-4 sm:mt-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
              <span className="text-[#38BDF8]">{project.category}</span>
              <span aria-hidden="true">·</span>
              <span>{displayAuthorName(project.authorName)}</span>
              <span aria-hidden="true">·</span>
              <span>{project.authorRole}</span>
              {project.clientName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#E2E8F0]">For: {project.clientName}</span>
                </>
              )}
            </div>
            <h1 className="font-display mt-2 text-2xl font-bold text-white sm:text-3xl">
              <TypewriterText text={project.title} speedMs={24} />
            </h1>
            <p className="mt-2 text-sm text-[#CBD5E1]">
              <TypewriterText text={project.tagline} speedMs={14} delayMs={180} showCursor={false} />
            </p>
            {project.impactMetric && (
              <p className="mt-2 font-mono text-xs font-semibold text-[#34D399]">
                Result: {project.impactMetric}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:gap-2.5">
            <button
              type="button"
              disabled={exportingPdf}
              onClick={() => void handleDownloadBook()}
              className="cyber-btn-lime inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2.5 text-xs font-bold disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              {exportingPdf ? 'Building PDF...' : 'Portfolio Book PDF'}
            </button>
            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              className="cyber-btn-secondary inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2.5 text-xs font-semibold"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#34D399]" />
                  Link Copied
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5 text-[#38BDF8]" />
                  Share
                </>
              )}
            </button>
            {user && (user.role === 'admin' || user.uid === project.authorUid) && (
              <Link
                to={`/studio?edit=${encodeURIComponent(project.id)}`}
                className="cyber-btn-secondary inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 text-xs font-semibold"
              >
                <Pencil className="h-3.5 w-3.5 text-[#38BDF8]" />
                Edit
              </Link>
            )}
            {roomProjectPath && (
              <Link
                to={roomProjectPath}
                className="cyber-btn-secondary inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 text-xs font-semibold"
              >
                <Building2 className="h-3.5 w-3.5 text-[#38BDF8]" />
                See in 3D
              </Link>
            )}
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="cyber-btn-primary inline-flex items-center gap-2 whitespace-nowrap rounded-full px-5 py-2.5 text-xs font-bold"
            >
              Visit Live Site
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Preview Toggle */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex gap-1 rounded-xl border border-white/[0.12] bg-[#060B16]/70 p-1">
            <button
              type="button"
              onClick={() => setViewMode('live')}
              className={`cyber-tab inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold ${
                viewMode === 'live'
                  ? 'bg-gradient-to-r from-[#38BDF8] to-[#818CF8] text-[#050811]'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              Live Preview
            </button>
            <button
              type="button"
              onClick={() => setViewMode('screenshots')}
              className={`cyber-tab inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold ${
                viewMode === 'screenshots'
                  ? 'bg-gradient-to-r from-[#38BDF8] to-[#818CF8] text-[#050811]'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Photos ({screenshots.length})
            </button>
          </div>
          <span className="font-mono text-xs text-[#94A3B8]">{project.liveUrl}</span>
        </div>

        <div className="mt-4">
          {viewMode === 'live' ? (
            <ResponsiveLivePreviewStage liveUrl={project.liveUrl} title={project.title} />
          ) : screenshots.length > 0 ? (
            <div>
              <div className="aspect-[16/9] w-full overflow-hidden rounded-xl border border-[#2A3B5E] bg-[#0F172A]">
                <img
                  src={screenshots[activeShot]}
                  alt={`${project.title} screenshot`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              {screenshots.length > 1 && (
                <div className="mt-3 flex gap-3 overflow-x-auto">
                  {screenshots.map((shot, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveShot(idx)}
                      className={`h-16 w-28 shrink-0 overflow-hidden rounded-lg border ${
                        activeShot === idx ? 'border-[#00F0FF]' : 'border-[#2A3B5E] opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={shot}
                        alt={`Thumbnail ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-[#2A3B5E] bg-[#0F172A] p-10 text-center text-xs text-[#94A3B8]">
              No screenshots uploaded for this project.
            </div>
          )}
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
                About This Project
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">
                <TypewriterText
                  text={project.description}
                  speedMs={8}
                  sound={false}
                  showCursor={false}
                  triggerOnView
                />
              </p>
            </div>

            {project.architectureSummary && (
              <div className="border-t border-white/[0.08] pt-5">
                <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
                  How It Was Built
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#CBD5E1]">
                  {project.architectureSummary}
                </p>
              </div>
            )}

            {hasCaseStudyExtras && project.testimonialQuote && (
              <blockquote className="rounded-2xl border border-white/[0.1] bg-white/[0.03] p-5">
                <p className="text-sm leading-relaxed text-[#E2E8F0]">
                  &ldquo;{project.testimonialQuote}&rdquo;
                </p>
                {(project.testimonialAuthor || project.clientName) && (
                  <footer className="mt-2.5 font-mono text-xs text-[#38BDF8]">
                    {[project.testimonialAuthor, project.clientName].filter(Boolean).join(' · ')}
                  </footer>
                )}
              </blockquote>
            )}
          </div>

          <div className="lg:col-span-5">
            <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
              Main Features
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[#CBD5E1]">
              {project.bulletPoints.map((bp, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-sm bg-[#00F0FF]" aria-hidden="true" />
                  <span>{bp}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 border-t border-[#263552] pt-4">
              <p className="text-xs text-[#94A3B8]">Built With</p>
              <p className="mt-1 font-mono text-xs text-[#00F0FF]">
                {project.techStack.join(' · ')}
              </p>
            </div>

            {onRequestProject && (
              <div className="mt-6 rounded-2xl border border-white/[0.1] bg-white/[0.03] p-5">
                <p className="font-display text-base font-bold text-white">
                  Want something like this?
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#9FB0CA]">
                  Ask {displayAuthorName(project.authorName)} or our team to build a custom project
                  for you.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onRequestProject({
                      serviceScope: project.category,
                      preferredDeveloperId: project.authorUid,
                      preferredDeveloperName: displayAuthorName(project.authorName),
                      contextLabel: project.title,
                    })
                  }
                  className="cyber-btn-primary mt-4 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold"
                >
                  <Send className="h-3.5 w-3.5" />
                  Ask Us to Build This
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
