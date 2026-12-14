import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Code2, FolderKanban, Send } from 'lucide-react';
import type { ContactModalDefaults } from '../components/ContactTeamModal';
import { ProjectCard } from '../components/ProjectCard';
import { TypewriterText } from '../components/TypewriterText';
import { useAuth } from '../context/AuthContext';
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

  useEffect(() => {
    applyRouteSeo({
      title: 'Projects & Live Apps — Team Terminators Portfolio',
      description:
        'Browse production web applications, 3D spatial experiences, AI tools, and cybersecurity systems built by Team Terminators.',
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

  const filteredProjects = useMemo(() => {
    if (activeCategory === 'All') return projects;
    return projects.filter((p) => p.category === activeCategory);
  }, [projects, activeCategory]);

  return (
    <div className="relative z-10 mx-auto max-w-[1440px] px-6 py-14 lg:px-10">
      <div className="flex flex-col justify-between gap-6 border-b border-white/[0.08] pb-8 lg:flex-row lg:items-end">
        <div>
          <p className="font-mono text-xs text-[#38BDF8] uppercase">Portfolio Archive</p>
          <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            <TypewriterText text="Team Terminators Projects" speedMs={24} triggerOnView />
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start">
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
              Post Project
            </Link>
          )}
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div
        className="mt-6 flex flex-wrap items-center gap-2.5"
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
              className={`cyber-tab whitespace-nowrap shrink-0 border px-4 py-2 text-xs font-semibold ${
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
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {[1, 2].map((n) => (
            <div key={n} className="glass-studio-card h-96 rounded-2xl p-6">
              <div className="h-48 rounded-xl bg-white/[0.06]" />
              <div className="mt-6 h-5 w-1/2 rounded-lg bg-white/[0.06]" />
              <div className="mt-3 h-4 w-4/5 rounded-lg bg-white/[0.06]" />
            </div>
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="glass-studio-card mt-10 rounded-2xl p-12 text-center">
          <FolderKanban className="mx-auto h-10 w-10 text-[#38BDF8]" />
          <h2 className="font-display mt-4 text-xl font-bold text-white">
            {activeCategory === 'All'
              ? 'No Projects Published Yet'
              : `No Projects in ${activeCategory}`}
          </h2>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {user ? (
              <Link
                to="/studio"
                className="cyber-btn-primary px-5 py-2.5 text-xs font-bold"
              >
                Open Project Studio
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
        <div className="mt-8 grid gap-6 md:grid-cols-2">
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
