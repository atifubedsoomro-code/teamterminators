import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Check, Code2, Download, FolderKanban, Send } from 'lucide-react';
import type { ContactModalDefaults } from '../components/ContactTeamModal';
import { ProjectCard } from '../components/ProjectCard';
import { TypewriterText } from '../components/TypewriterText';
import { useAuth } from '../context/AuthContext';
import { downloadPortfolioBookPdf } from '../lib/portfolioBookPdf';
import { findRoomForProject, getRoomProjectPath } from '../lib/roomRoutes';
import { applyRouteSeo } from '../lib/seo';
import type { DeveloperRoomProfile } from '../three/developerRooms';
import { PROJECT_CATEGORIES, type PortfolioProject, type ProjectCategory } from '../types';

interface ProjectsPageProps {
  developers: DeveloperRoomProfile[];
  onSelectProjectForBreach: (project: PortfolioProject) => void;
  onRequestProject?: (defaults?: ContactModalDefaults) => void;
}

export function ProjectsPage({
  developers,
  onSelectProjectForBreach,
  onRequestProject,
}: ProjectsPageProps) {
  const { user } = useAuth();
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<'All' | ProjectCategory>('All');
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportedPdf, setExportedPdf] = useState(false);

  useEffect(() => {
    applyRouteSeo({
      title: 'Projects — Team Terminators',
      description:
        'See all websites, 3D apps, AI tools, and security systems made by Team Terminators.',
      path: '/projects',
    });
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch('/api/projects');
        if (active && res.ok) {
          const data = (await res.json()) as { projects: PortfolioProject[] };
          setProjects(data.projects || []);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  // Merge API projects + developer floor projects (including Firestore / live studios) so the page & PDF book never miss any project
  const allProjects = useMemo(() => {
    const map = new Map<string, PortfolioProject>();
    for (const p of projects) map.set(p.id, p);
    for (const dev of developers) {
      for (const p of dev.projects) {
        if (!map.has(p.id)) map.set(p.id, p);
      }
    }
    return Array.from(map.values());
  }, [projects, developers]);

  const filteredProjects = useMemo(() => {
    if (activeCategory === 'All') return allProjects;
    return allProjects.filter((p) => p.category === activeCategory);
  }, [allProjects, activeCategory]);

  async function handleDownloadPortfolioBook() {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      await downloadPortfolioBookPdf({
        developers,
        projects: allProjects,
      });
      setExportedPdf(true);
      window.setTimeout(() => setExportedPdf(false), 2600);
    } finally {
      setExportingPdf(false);
    }
  }

  return (
    <div className="relative z-10 mx-auto max-w-[1440px] px-4 py-8 sm:px-6 sm:py-12 lg:px-10">
      <div className="flex flex-col justify-between gap-5 border-b border-white/[0.08] pb-6 sm:gap-6 sm:pb-8 lg:flex-row lg:items-end">
        <div>
          <p className="font-mono text-xs text-[#38BDF8] uppercase">Our Work</p>
          <h1 className="font-display mt-2 text-2xl font-bold tracking-tight text-white sm:text-4xl">
            <TypewriterText text="All Projects" speedMs={24} triggerOnView />
          </h1>
          <p className="mt-1.5 text-xs text-[#94A3B8] sm:text-sm">
            Explore live builds or download the complete studio &amp; project book as PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start">
          <button
            type="button"
            disabled={exportingPdf || loading}
            onClick={() => void handleDownloadPortfolioBook()}
            className="cyber-btn-lime inline-flex items-center gap-2 whitespace-nowrap px-4 py-2.5 text-xs font-bold disabled:opacity-60"
            title="Download full Team Terminators documentation & all projects as a printable PDF book"
          >
            {exportedPdf ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Book Downloaded</span>
              </>
            ) : exportingPdf ? (
              <>
                <BookOpen className="h-3.5 w-3.5 animate-pulse" />
                <span>Building PDF Book...</span>
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" />
                <span>Download Portfolio Book (PDF)</span>
              </>
            )}
          </button>

          {onRequestProject && (
            <button
              type="button"
              onClick={() =>
                onRequestProject({
                  serviceScope: activeCategory === 'All' ? 'Full Team Retainer' : activeCategory,
                })
              }
              className="cyber-btn-secondary inline-flex items-center gap-2 whitespace-nowrap px-4 py-2.5 text-xs font-semibold"
            >
              <Send className="h-3.5 w-3.5 text-[#38BDF8]" />
              Start a Project
            </button>
          )}
          {user && (
            <Link
              to="/studio"
              className="cyber-btn-primary inline-flex items-center gap-2 whitespace-nowrap px-5 py-2.5 text-xs font-bold"
            >
              <Code2 className="h-4 w-4" />
              Add Project
            </Link>
          )}
        </div>
      </div>

      {/* Category Filter Tabs (clean horizontal swipe strip on mobile, wrap on desktop) */}
      <div
        className="scrollbar-none -mx-4 mt-5 flex flex-nowrap items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:mt-6 sm:flex-wrap sm:gap-2.5 sm:px-0"
        role="tablist"
        aria-label="Filter projects by category"
      >
        {(['All', ...PROJECT_CATEGORIES] as const).map((cat) => {
          const active = activeCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveCategory(cat)}
              className={`cyber-tab whitespace-nowrap shrink-0 border px-3.5 py-2 text-xs font-semibold sm:px-4 ${
                active
                  ? 'border-[#7DD3FC]/60 bg-gradient-to-r from-[#38BDF8] to-[#818CF8] text-[#050811]'
                  : 'border-white/[0.12] bg-[#0B1222]/55 text-[#CBD5E1] backdrop-blur-md hover:border-[#38BDF8]/60 hover:text-white'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="mt-6 grid gap-5 sm:mt-8 sm:gap-6 md:grid-cols-2">
          {[1, 2].map((n) => (
            <div key={n} className="glass-studio-card h-80 rounded-2xl p-5 sm:h-96 sm:p-6">
              <div className="h-44 rounded-xl bg-white/[0.06] sm:h-48" />
              <div className="mt-5 h-5 w-1/2 rounded-lg bg-white/[0.06] sm:mt-6" />
              <div className="mt-3 h-4 w-4/5 rounded-lg bg-white/[0.06]" />
            </div>
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="glass-studio-card mt-8 rounded-2xl p-8 text-center sm:mt-10 sm:p-12">
          <FolderKanban className="mx-auto h-10 w-10 text-[#38BDF8]" />
          <h2 className="font-display mt-4 text-xl font-bold text-white">
            {activeCategory === 'All'
              ? 'No Projects Added Yet'
              : `No Projects in ${activeCategory}`}
          </h2>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {user ? (
              <Link
                to="/studio"
                className="cyber-btn-primary px-5 py-2.5 text-xs font-bold"
              >
                Add a Project
              </Link>
            ) : (
              <Link
                to="/login"
                className="cyber-btn-primary px-5 py-2.5 text-xs font-bold"
              >
                Member Sign In
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:mt-8 sm:gap-6 md:grid-cols-2">
          {filteredProjects.map((project) => {
            const roomMatch = findRoomForProject(developers, project);
            const roomProjectPath = roomMatch
              ? getRoomProjectPath(roomMatch.developer, project)
              : undefined;
            return (
              <ProjectCard
                key={project.id}
                project={project}
                roomProjectPath={roomProjectPath}
                onBreachSelect={onSelectProjectForBreach}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
