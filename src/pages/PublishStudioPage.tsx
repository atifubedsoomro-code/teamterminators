import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronDown,
  FolderPlus,
  ImagePlus,
  LogOut,
  Pencil,
  Plus,
  Save,
  Star,
  Trash2,
  UploadCloud,
  UserCog,
  X,
} from 'lucide-react';
import { ProfileSettingsPanel } from '../components/ProfileSettingsPanel';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/apiClient';
import { fetchPublicFirestoreProjects } from '../lib/firestoreStore';
import { compressProjectThumbnail } from '../lib/imageUpload';
import {
  PROJECT_CATEGORIES,
  type PortfolioProject,
  type ProfileResponse,
  type ProjectCategory,
} from '../types';

const PRESET_SCREENSHOTS = [
  {
    label: 'NeuralGrid Telemetry',
    url: '/src/assets/images/project_neural_grid_1797172738089.jpg',
  },
  {
    label: 'Aegis Threat Matrix',
    url: '/src/assets/images/project_aegis_vault_1797172737798.jpg',
  },
  {
    label: 'Hyperion 3D Engine',
    url: '/src/assets/images/project_hyperion_3d_1797172739534.jpg',
  },
  {
    label: 'Cyber Reactor Core',
    url: '/src/assets/images/hero_cyber_core_1797172739162.jpg',
  },
];

const DEFAULT_SCREENSHOTS = ['/src/assets/images/project_neural_grid_1797172738089.jpg'];
const DEFAULT_BULLETS = ['Real-time interactive live web preview architecture'];
const DEFAULT_TECH = 'TypeScript, React, Tailwind CSS';

interface PublishStudioPageProps {
  onDataUpdated?: () => void;
}

export function PublishStudioPage({ onDataUpdated }: PublishStudioPageProps) {
  const { user, authReady, logout } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'profile' ? 'profile' : 'publish';
  const editQueryId = searchParams.get('edit');

  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [completionPercent, setCompletionPercent] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ProjectCategory>('Web Application');
  const [tagline, setTagline] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [description, setDescription] = useState('');
  const [screenshotInput, setScreenshotInput] = useState('');
  const [screenshots, setScreenshots] = useState<string[]>(DEFAULT_SCREENSHOTS);
  const [bulletInput, setBulletInput] = useState('');
  const [bulletPoints, setBulletPoints] = useState<string[]>(DEFAULT_BULLETS);
  const [techInput, setTechInput] = useState(DEFAULT_TECH);
  const [clientName, setClientName] = useState('');
  const [impactMetric, setImpactMetric] = useState('');
  const [architectureSummary, setArchitectureSummary] = useState('');
  const [testimonialQuote, setTestimonialQuote] = useState('');
  const [testimonialAuthor, setTestimonialAuthor] = useState('');
  const [caseStudyOpen, setCaseStudyOpen] = useState(false);
  const [featured, setFeatured] = useState(false);
  const [uploadingShots, setUploadingShots] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [myProjects, setMyProjects] = useState<PortfolioProject[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState<{
    id?: string;
    title: string;
    mode: 'created' | 'updated';
  } | null>(null);

  const resetForm = useCallback(() => {
    setEditingProjectId(null);
    setTitle('');
    setCategory('Web Application');
    setTagline('');
    setLiveUrl('');
    setDescription('');
    setScreenshots(DEFAULT_SCREENSHOTS);
    setBulletPoints(DEFAULT_BULLETS);
    setTechInput(DEFAULT_TECH);
    setClientName('');
    setImpactMetric('');
    setArchitectureSummary('');
    setTestimonialQuote('');
    setTestimonialAuthor('');
    setCaseStudyOpen(false);
    setFeatured(false);
    setError('');
  }, []);

  const populateFormForProject = useCallback((proj: PortfolioProject) => {
    setEditingProjectId(proj.id);
    setTitle(proj.title);
    setCategory(proj.category);
    setTagline(proj.tagline);
    setLiveUrl(proj.liveUrl);
    setDescription(proj.description);
    setScreenshots(proj.screenshots.length > 0 ? proj.screenshots : []);
    setBulletPoints(proj.bulletPoints.length > 0 ? proj.bulletPoints : DEFAULT_BULLETS);
    setTechInput((proj.techStack || []).join(', '));
    setClientName(proj.clientName || '');
    setImpactMetric(proj.impactMetric || '');
    setArchitectureSummary(proj.architectureSummary || '');
    setTestimonialQuote(proj.testimonialQuote || '');
    setTestimonialAuthor(proj.testimonialAuthor || '');
    setCaseStudyOpen(
      Boolean(
        proj.clientName ||
          proj.impactMetric ||
          proj.architectureSummary ||
          proj.testimonialQuote ||
          proj.testimonialAuthor,
      ),
    );
    setFeatured(Boolean(proj.featured));
    setError('');
    setSavedNotice(null);
  }, []);

  const loadProjects = useCallback(async () => {
    const [resp, fsProjects] = await Promise.all([
      apiFetch('/api/projects'),
      fetchPublicFirestoreProjects(),
    ]);
    const mergedMap = new Map<string, PortfolioProject>();
    for (const p of fsProjects) mergedMap.set(p.id, p);
    if (resp.ok) {
      const data = (await resp.json()) as { projects: PortfolioProject[] };
      for (const p of data.projects || []) mergedMap.set(p.id, p);
    }
    const merged = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    const filtered = merged.filter(
      (p) => user?.role === 'admin' || p.authorUid === user?.uid,
    );
    setMyProjects(filtered);
    return filtered;
  }, [user]);

  const loadCompletion = useCallback(async () => {
    if (!user) return;
    const resp = await apiFetch('/api/profile');
    if (resp.ok) {
      const data = (await resp.json()) as ProfileResponse;
      setCompletionPercent(data.completionPercent);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    void (async () => {
      const list = await loadProjects();
      if (editQueryId) {
        const match = list.find((p) => p.id === editQueryId);
        if (match) {
          populateFormForProject(match);
        } else {
          // Fallback: fetch directly in case admin edits an authored record
          const singleRes = await apiFetch(`/api/projects/${encodeURIComponent(editQueryId)}`);
          if (singleRes.ok) {
            const singleData = (await singleRes.json()) as { project?: PortfolioProject };
            if (singleData.project) {
              populateFormForProject(singleData.project);
            }
          }
        }
      }
    })();
    void loadCompletion();
  }, [user, editQueryId, loadProjects, loadCompletion, populateFormForProject]);

  function startEditingProject(proj: PortfolioProject) {
    populateFormForProject(proj);
    setSearchParams({ edit: proj.id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEditingProject() {
    resetForm();
    if (editQueryId) {
      setSearchParams({});
    }
  }

  function addScreenshot(urlToAdd?: string) {
    const val = (urlToAdd ?? screenshotInput).trim();
    if (!val || screenshots.length >= 6 || screenshots.includes(val)) return;
    setScreenshots((prev) => [...prev, val]);
    if (!urlToAdd) setScreenshotInput('');
  }

  async function handleThumbnailFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const remainingSlots = Math.max(0, 6 - screenshots.length);
    if (remainingSlots === 0) {
      setError('Maximum 6 thumbnails allowed per project. Remove one before uploading another.');
      return;
    }

    setError('');
    setUploadingShots(true);
    try {
      const selected = Array.from(files).slice(0, remainingSlots);
      const encoded: string[] = [];
      for (const file of selected) {
        const compressed = await compressProjectThumbnail(file);
        encoded.push(compressed);
      }
      setScreenshots((prev) => {
        const merged = [...encoded, ...prev];
        const unique = Array.from(new Set(merged));
        return unique.slice(0, 6);
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process selected thumbnail image.');
    } finally {
      setUploadingShots(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  function makePrimaryScreenshot(index: number) {
    if (index <= 0 || index >= screenshots.length) return;
    setScreenshots((prev) => {
      const chosen = prev[index];
      if (!chosen) return prev;
      return [chosen, ...prev.filter((_, i) => i !== index)];
    });
  }

  function addBullet() {
    const val = bulletInput.trim();
    if (!val || bulletPoints.length >= 8) return;
    setBulletPoints((prev) => [...prev, val]);
    setBulletInput('');
  }

  async function handleSubmitProject(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError('');
    setSavedNotice(null);
    setSubmitting(true);

    const techStack = techInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 8);

    const payload = {
      title,
      category,
      tagline,
      liveUrl,
      description,
      screenshots,
      bulletPoints,
      techStack,
      clientName,
      impactMetric,
      architectureSummary,
      testimonialQuote,
      testimonialAuthor,
      featured: user.role === 'admin' ? featured : false,
    };

    try {
      const isEditing = Boolean(editingProjectId);
      const resp = await apiFetch(
        isEditing ? `/api/projects/${encodeURIComponent(editingProjectId!)}` : '/api/projects',
        {
          method: isEditing ? 'PATCH' : 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        },
      );
      const data = (await resp.json()) as { project?: PortfolioProject; error?: string };
      if (!resp.ok) {
        setError(data.error || (isEditing ? 'Could not update project.' : 'Could not publish project.'));
        return;
      }

      const saved = data.project;
      setSavedNotice({
        id: saved?.id,
        title: saved?.title || title,
        mode: isEditing ? 'updated' : 'created',
      });

      if (isEditing) {
        setEditingProjectId(null);
        setSearchParams({});
      }
      resetForm();
      await loadProjects();
      onDataUpdated?.();
    } catch {
      setError('Network error saving project.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(projectId: string) {
    if (!user) return;
    const resp = await apiFetch(`/api/projects/${encodeURIComponent(projectId)}`, {
      method: 'DELETE',
    });
    if (resp.ok) {
      if (editingProjectId === projectId) {
        cancelEditingProject();
      }
      await loadProjects();
      onDataUpdated?.();
    }
  }

  if (!authReady) {
    return (
      <div className="relative z-10 mx-auto max-w-2xl px-6 py-20">
        <div className="glass-studio-card rounded-3xl p-8 text-sm text-[#9FB0CA] sm:p-10">
          Restoring your session...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="relative z-10 mx-auto max-w-2xl px-6 py-20">
        <div className="glass-studio-card rounded-3xl p-8 sm:p-10">
          <p className="font-mono text-xs text-[#38BDF8] uppercase">Developer Studio</p>
          <h1 className="font-display mt-2 text-3xl font-bold text-[#F8FAFC]">
            Member Sign In Required
          </h1>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/login" className="cyber-btn-primary rounded-full px-5 py-2.5 text-xs font-bold">
              Sign In
            </Link>
            <Link to="/register" className="cyber-btn-secondary rounded-full px-5 py-2.5 text-xs font-semibold">
              Register New Developer
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative z-10 mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="glass-studio-card flex flex-col justify-between gap-4 rounded-3xl px-6 py-5 sm:flex-row sm:items-center sm:px-8">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#9FB0CA]">
            <span className="text-[#38BDF8]">Developer Studio</span>
            <span aria-hidden="true">·</span>
            <span>{user.specialty}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#F8FAFC]">{user.fullName}</span>
          </div>
          <h1 className="font-display mt-1 text-2xl font-bold text-[#F8FAFC] sm:text-3xl">
            {activeTab === 'profile'
              ? 'Profile & Password Settings'
              : editingProjectId
                ? 'Edit Project'
                : 'Post a Project'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {user.role === 'admin' && (
            <Link
              to="/admin"
              className="inline-flex h-9 items-center rounded-full border border-white/[0.14] bg-white/[0.05] px-4 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#38BDF8]/50 hover:text-white"
            >
              Admin Console
            </Link>
          )}
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#F43F5E]/35 bg-[#F43F5E]/10 px-4 text-xs font-medium text-[#FDA4AF] transition-colors hover:bg-[#F43F5E]/20 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Minimal Floating Studio Mode Tabs */}
      <div
        className="mt-5 inline-flex items-center gap-1 rounded-full border border-white/[0.12] bg-[#070C18]/50 p-1 backdrop-blur-xl"
        role="tablist"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'publish'}
          onClick={() => setSearchParams(editingProjectId ? { edit: editingProjectId } : {})}
          className={`inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-full px-4 text-xs font-semibold transition-all ${
            activeTab === 'publish'
              ? 'bg-white/[0.14] text-[#F8FAFC] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
              : 'text-[#9FB0CA] hover:text-[#F8FAFC]'
          }`}
        >
          <FolderPlus className="h-3.5 w-3.5 text-[#38BDF8]" />
          {editingProjectId ? 'Edit Project' : 'Publish Project'}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'profile'}
          onClick={() => setSearchParams({ tab: 'profile' })}
          className={`inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-full px-4 text-xs font-semibold transition-all ${
            activeTab === 'profile'
              ? 'bg-white/[0.14] text-[#F8FAFC] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
              : 'text-[#9FB0CA] hover:text-[#F8FAFC]'
          }`}
        >
          <UserCog className="h-3.5 w-3.5 text-[#38BDF8]" />
          <span>Profile &amp; Password</span>
          {completionPercent !== null && (
            <span className="font-mono text-[11px] tabular-nums text-[#38BDF8]">
              {completionPercent}%
            </span>
          )}
        </button>
      </div>

      {activeTab === 'profile' ? (
        <div className="mt-6">
          <ProfileSettingsPanel
            onProfileSaved={() => {
              void loadProjects();
              void loadCompletion();
              onDataUpdated?.();
            }}
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          {/* Publish / Edit Form */}
          <div className="glass-studio-card rounded-3xl p-6 sm:p-8 lg:col-span-8">
            {editingProjectId && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-4 py-3 text-xs">
                <div className="flex items-center gap-2 text-[#E2E8F0]">
                  <Pencil className="h-3.5 w-3.5 text-[#38BDF8]" />
                  <span>
                    Editing <strong className="text-white">{title || 'project'}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={cancelEditingProject}
                  className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-medium text-[#CBD5E1] hover:text-white"
                >
                  <X className="h-3 w-3" />
                  Cancel Edit
                </button>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mb-6 rounded-2xl border border-[#F43F5E]/50 bg-[#F43F5E]/15 px-4 py-3 text-xs font-medium text-[#FDA4AF]"
              >
                {error}
              </div>
            )}

            {savedNotice && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#34D399]/50 bg-[#34D399]/10 px-4 py-3 text-xs text-[#34D399]">
                <div className="flex items-center gap-2 font-medium">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {savedNotice.mode === 'updated' ? 'Updated' : 'Published'} &ldquo;
                    {savedNotice.title}&rdquo;
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  {savedNotice.id && (
                    <Link to={`/projects/${savedNotice.id}`} className="font-semibold underline">
                      Open Project
                    </Link>
                  )}
                  <Link to="/" className="font-semibold underline">
                    View 3D Yacht
                  </Link>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmitProject} className="space-y-6">
              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <label htmlFor="projTitle" className="block text-xs font-medium text-[#CBD5E1]">
                    Project Title
                  </label>
                  <input
                    id="projTitle"
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Obsidian Mesh Firewall"
                    className="mt-2 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-4 py-2.5 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="projCat" className="block text-xs font-medium text-[#CBD5E1]">
                    Category
                  </label>
                  <select
                    id="projCat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ProjectCategory)}
                    className="mt-2 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-4 py-2.5 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  >
                    {PROJECT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="projTagline" className="block text-xs font-medium text-[#CBD5E1]">
                  One-Line Tagline
                </label>
                <input
                  id="projTagline"
                  type="text"
                  required
                  minLength={4}
                  maxLength={200}
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="Short summary for the project card"
                  className="mt-2 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-4 py-2.5 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="projLiveUrl" className="block text-xs font-medium text-[#CBD5E1]">
                  Live Web App URL (https://...)
                </label>
                <input
                  id="projLiveUrl"
                  type="url"
                  required
                  value={liveUrl}
                  onChange={(e) => setLiveUrl(e.target.value)}
                  placeholder="https://your-live-project.app"
                  className="mt-2 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-4 py-2.5 font-mono text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="projDesc" className="block text-xs font-medium text-[#CBD5E1]">
                  Technical Description
                </label>
                <textarea
                  id="projDesc"
                  required
                  minLength={10}
                  maxLength={4000}
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Explain the system architecture and interactive features..."
                  className="mt-2 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-4 py-2.5 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                />
              </div>

              {/* Bulletpoints Builder */}
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1]">
                  Key Highlights ({bulletPoints.length}/8)
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={bulletInput}
                    onChange={(e) => setBulletInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addBullet();
                      }
                    }}
                    placeholder="Add a key highlight"
                    className="flex-1 rounded-xl border border-white/15 bg-[#060A13]/65 px-4 py-2 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addBullet}
                    className="cyber-btn-secondary inline-flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>
                <ul className="mt-3 space-y-2">
                  {bulletPoints.map((bp, i) => (
                    <li
                      key={i}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#060A13]/50 px-3 py-2 text-xs text-[#CBD5E1]"
                    >
                      <span>{bp}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setBulletPoints((prev) => prev.filter((_, idx) => idx !== i))
                        }
                        aria-label="Remove bulletpoint"
                        className="text-[#94A3B8] hover:text-[#FB7185]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Thumbnail & Screenshots Manager */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-[#CBD5E1]">
                    Project Thumbnails &amp; Screenshots ({screenshots.length}/6)
                  </label>
                  <span className="font-mono text-[11px] text-[#7D90AD]">
                    First image appears on 3D frame &amp; card cover
                  </span>
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    void handleThumbnailFiles(e.dataTransfer.files);
                  }}
                  className={`mt-2 flex flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-5 text-center transition-colors ${
                    dragActive
                      ? 'border-[#38BDF8] bg-[#38BDF8]/10'
                      : 'border-white/20 bg-[#060A13]/50 hover:border-[#38BDF8]/55'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    disabled={uploadingShots || screenshots.length >= 6}
                    onChange={(e) => void handleThumbnailFiles(e.target.files)}
                    className="sr-only"
                    id="thumbnailFileUpload"
                  />
                  <ImagePlus className="h-6 w-6 text-[#38BDF8]" />
                  <p className="mt-2 text-xs font-medium text-[#E2E8F0]">
                    {uploadingShots
                      ? 'Optimizing thumbnail...'
                      : 'Drop PNG, JPEG, or WebP thumbnails here, or upload directly'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#7D90AD]">
                    Automatically cropped &amp; compressed for crisp 3D wall frames
                  </p>
                  <label
                    htmlFor="thumbnailFileUpload"
                    className={`cyber-btn-secondary mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold ${
                      uploadingShots || screenshots.length >= 6
                        ? 'pointer-events-none opacity-50'
                        : ''
                    }`}
                  >
                    <UploadCloud className="h-3.5 w-3.5 text-[#38BDF8]" />
                    {uploadingShots ? 'Processing...' : 'Upload Thumbnail Image'}
                  </label>
                </div>

                <div className="mt-3 flex gap-2">
                  <input
                    type="url"
                    value={screenshotInput}
                    onChange={(e) => setScreenshotInput(e.target.value)}
                    placeholder="Or paste image URL (https://example.com/preview.png)"
                    className="flex-1 rounded-xl border border-white/15 bg-[#060A13]/65 px-4 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => addScreenshot()}
                    disabled={screenshots.length >= 6}
                    className="cyber-btn-secondary rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
                  >
                    Add URL
                  </button>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#9FB0CA]">
                  <span>Quick Presets:</span>
                  {PRESET_SCREENSHOTS.map((p) => (
                    <button
                      key={p.url}
                      type="button"
                      onClick={() => addScreenshot(p.url)}
                      className="rounded-full border border-white/12 bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:border-[#38BDF8]/50 hover:text-[#38BDF8]"
                    >
                      + {p.label}
                    </button>
                  ))}
                </div>

                {screenshots.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {screenshots.map((shot, idx) => (
                      <div
                        key={`${idx}-${shot.slice(0, 32)}`}
                        className={`group relative aspect-[16/10] overflow-hidden rounded-xl border bg-[#060A13]/70 ${
                          idx === 0 ? 'border-[#38BDF8]' : 'border-white/15'
                        }`}
                      >
                        <img
                          src={shot}
                          alt={`Thumbnail ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-[#060913]/90 via-[#060913]/60 to-transparent px-2 py-1.5">
                          {idx === 0 ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#38BDF8]">
                              <Star className="h-2.5 w-2.5 fill-[#38BDF8]" />
                              Cover
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => makePrimaryScreenshot(idx)}
                              className="font-mono text-[10px] font-medium text-[#CBD5E1] hover:text-[#38BDF8]"
                            >
                              Set Cover
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setScreenshots((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove screenshot"
                          className="absolute top-1.5 right-1.5 rounded-lg bg-[#060A13]/85 p-1.5 text-[#CBD5E1] transition-colors hover:text-[#FB7185]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="techStack" className="block text-xs font-medium text-[#CBD5E1]">
                  Tech Stack (comma separated)
                </label>
                <input
                  id="techStack"
                  type="text"
                  value={techInput}
                  onChange={(e) => setTechInput(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-4 py-2.5 font-mono text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                />
              </div>

              {/* Collapsible Case Study, Impact Metrics & Client Testimonial */}
              <div className="rounded-2xl border border-white/[0.1] bg-[#060A13]/40">
                <button
                  type="button"
                  onClick={() => setCaseStudyOpen((prev) => !prev)}
                  aria-expanded={caseStudyOpen}
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-[#E2E8F0] hover:text-[#38BDF8]"
                >
                  <span>Case Study, Impact &amp; Client Credit (Optional)</span>
                  <ChevronDown
                    className={`h-4 w-4 text-[#7D90AD] transition-transform ${
                      caseStudyOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {caseStudyOpen && (
                  <div className="space-y-4 border-t border-white/[0.08] p-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="clientName" className="block text-xs font-medium text-[#CBD5E1]">
                          Client / Partner
                        </label>
                        <input
                          id="clientName"
                          type="text"
                          maxLength={100}
                          value={clientName}
                          onChange={(e) => setClientName(e.target.value)}
                          placeholder="e.g. FinOps Labs"
                          className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-3.5 py-2 text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="impactMetric" className="block text-xs font-medium text-[#CBD5E1]">
                          Measured Impact / Outcome
                        </label>
                        <input
                          id="impactMetric"
                          type="text"
                          maxLength={120}
                          value={impactMetric}
                          onChange={(e) => setImpactMetric(e.target.value)}
                          placeholder="e.g. Sub-45ms global API latency"
                          className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-3.5 py-2 text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="archSummary" className="block text-xs font-medium text-[#CBD5E1]">
                        Architecture &amp; Engineering Decisions
                      </label>
                      <textarea
                        id="archSummary"
                        rows={3}
                        maxLength={1200}
                        value={architectureSummary}
                        onChange={(e) => setArchitectureSummary(e.target.value)}
                        placeholder="Summarize data flow, caching, security model, or scaling tradeoffs..."
                        className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-3.5 py-2 text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="testimonialQuote" className="block text-xs font-medium text-[#CBD5E1]">
                          Client Quote
                        </label>
                        <input
                          id="testimonialQuote"
                          type="text"
                          maxLength={600}
                          value={testimonialQuote}
                          onChange={(e) => setTestimonialQuote(e.target.value)}
                          placeholder="Verified client or stakeholder quote..."
                          className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-3.5 py-2 text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="testimonialAuthor" className="block text-xs font-medium text-[#CBD5E1]">
                          Quote Attribution
                        </label>
                        <input
                          id="testimonialAuthor"
                          type="text"
                          maxLength={120}
                          value={testimonialAuthor}
                          onChange={(e) => setTestimonialAuthor(e.target.value)}
                          placeholder="e.g. Sara Khan, CTO"
                          className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-3.5 py-2 text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {user.role === 'admin' && (
                <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#CBD5E1]">
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                    className="h-4 w-4 accent-[#38BDF8]"
                  />
                  Mark as Featured Project
                </label>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="cyber-btn-primary inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold disabled:opacity-50"
                >
                  {editingProjectId ? (
                    <>
                      <Save className="h-4 w-4" />
                      {submitting ? 'Saving Changes...' : 'Save Changes'}
                    </>
                  ) : (
                    <>
                      <UploadCloud className="h-4 w-4" />
                      {submitting ? 'Publishing...' : 'Publish Project'}
                    </>
                  )}
                </button>

                {editingProjectId && (
                  <button
                    type="button"
                    onClick={cancelEditingProject}
                    className="cyber-btn-secondary rounded-full px-5 py-3 text-xs font-semibold"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Author's Published Projects with Edit & Delete */}
          <div className="lg:col-span-4">
            <div className="glass-studio-card rounded-3xl p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
                  {user.role === 'admin' ? 'All Live & Published Sites' : 'Your Projects'}
                </h2>
                <span className="font-mono text-xs tabular-nums text-[#38BDF8]">
                  {myProjects.length}
                </span>
              </div>
              <div className="mt-4 divide-y divide-white/[0.06]">
                {myProjects.length === 0 ? (
                  <p className="py-4 text-xs text-[#9FB0CA]">
                    No projects published under your account yet.
                  </p>
                ) : (
                  myProjects.map((p) => {
                    const isCurrentlyEditing = editingProjectId === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`flex items-start justify-between gap-3 py-3.5 first:pt-1 last:pb-1 ${
                          isCurrentlyEditing ? 'text-white' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-[#38BDF8]">{p.category}</p>
                          <p className="truncate font-display text-sm font-bold text-[#F8FAFC]">
                            {p.title}
                          </p>
                          <p className="truncate font-mono text-[11px] text-[#7D90AD]">
                            {p.liveUrl}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEditingProject(p)}
                            aria-label={`Edit ${p.title}`}
                            className={`inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
                              isCurrentlyEditing
                                ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-white'
                                : 'border-white/15 bg-white/[0.05] text-[#CBD5E1] hover:border-[#38BDF8]/50 hover:text-white'
                            }`}
                          >
                            <Pencil className="h-3 w-3 text-[#38BDF8]" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(p.id)}
                            aria-label={`Delete ${p.title}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#F43F5E]/30 bg-[#F43F5E]/10 text-[#FDA4AF] transition-colors hover:bg-[#F43F5E]/25 hover:text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
