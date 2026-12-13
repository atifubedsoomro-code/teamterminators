import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Code2, FolderKanban } from 'lucide-react';
import { ProjectCard } from '../components/ProjectCard';
import { TypewriterText } from '../components/TypewriterText';
import { useAuth } from '../context/AuthContext';
import { findRoomForProject, getRoomProjectPath } from '../lib/roomRoutes';
import type { DeveloperRoomProfile } from '../three/developerRooms';
import { PROJECT_CATEGORIES, type PortfolioProject, type ProjectCategory } from '../types';

interface ProjectsPageProps {
  developers: DeveloperRoomProfile[];
  onSelectProjectForBreach: (project: PortfolioProject) => void;
}

export function ProjectsPage({ developers, onSelectProjectForBreach }: ProjectsPageProps) {
  const { user } = useAuth();
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<'All' | ProjectCategory>('All');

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
      <div className="flex flex-col justify-between gap-6 border-b border-[#263552] pb-8 lg:flex-row lg:items-end">
        <div>
          <p className="font-mono text-xs text-[#00F0FF] uppercase">Portfolio Archive</p>
          <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-4xl">
            <TypewriterText text="Team Terminator Projects" speedMs={24} triggerOnView />
          </h1>
        </div>

        {user && (
          <Link
            to="/studio"
            className="cyber-btn-primary inline-flex items-center gap-2 self-start whitespace-nowrap px-5 py-2.5 text-xs font-bold"
          >
            <Code2 className="h-4 w-4" />
            Post Project
          </Link>
        )}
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
                  ? 'border-[#00F0FF] bg-[#00F0FF] text-[#0B1120]'
                  : 'border-[#314468] bg-[#151E31] text-[#CBD5E1] hover:border-[#00F0FF] hover:text-white'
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
            <div key={n} className="h-96 rounded-2xl border border-[#314468] bg-[#151E31] p-6">
              <div className="h-48 rounded-xl bg-[#1E2B45]" />
              <div className="mt-6 h-5 w-1/2 rounded-lg bg-[#1E2B45]" />
              <div className="mt-3 h-4 w-4/5 rounded-lg bg-[#1E2B45]" />
            </div>
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-[#314468] bg-[#151E31] p-12 text-center shadow-lg">
          <FolderKanban className="mx-auto h-10 w-10 text-[#00F0FF]" />
          <h2 className="font-display mt-4 text-xl font-bold text-[#F8FAFC]">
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
            <Link
              to="/register"
              className="cyber-btn-secondary px-5 py-2.5 text-xs font-semibold"
            >
              Register
            </Link>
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
