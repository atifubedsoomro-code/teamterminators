import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  FolderPlus,
  ImagePlus,
  LogOut,
  Plus,
  Star,
  Trash2,
  UploadCloud,
  UserCog,
} from 'lucide-react';
import { ProfileSettingsPanel } from '../components/ProfileSettingsPanel';
import { useAuth } from '../context/AuthContext';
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

interface PublishStudioPageProps {
  onDataUpdated?: () => void;
}

export function PublishStudioPage({ onDataUpdated }: PublishStudioPageProps) {
  const { user, token, logout } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'profile' ? 'profile' : 'publish';

  const [completionPercent, setCompletionPercent] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ProjectCategory>('Web Application');
  const [tagline, setTagline] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [description, setDescription] = useState('');
  const [screenshotInput, setScreenshotInput] = useState('');
  const [screenshots, setScreenshots] = useState<string[]>([
    '/src/assets/images/project_neural_grid_1797172738089.jpg',
  ]);
  const [bulletInput, setBulletInput] = useState('');
  const [bulletPoints, setBulletPoints] = useState<string[]>([
    'Real-time interactive live web preview architecture',
  ]);
  const [techInput, setTechInput] = useState('TypeScript, React, Tailwind CSS');
  const [featured, setFeatured] = useState(false);
  const [uploadingShots, setUploadingShots] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [myProjects, setMyProjects] = useState<PortfolioProject[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [publishedTitle, setPublishedTitle] = useState('');

  const loadProjects = useCallback(async () => {
    const resp = await fetch('/api/projects');
    if (resp.ok) {
      const data = (await resp.json()) as { projects: PortfolioProject[] };
      setMyProjects(
        (data.projects || []).filter(
          (p) => user?.role === 'admin' || p.authorUid === user?.uid,
        ),
      );
    }
  }, [user]);

  const loadCompletion = useCallback(async () => {
    if (!token) return;
    const resp = await fetch('/api/profile', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resp.ok) {
      const data = (await resp.json()) as ProfileResponse;
      setCompletionPercent(data.completionPercent);
    }
  }, [token]);

  useEffect(() => {
    if (user) {
      void loadProjects();
      void loadCompletion();
    }
  }, [user, loadProjects, loadCompletion]);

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

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError('');
    setPublishedTitle('');
    setSubmitting(true);

    const techStack = techInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 8);

    try {
      const resp = await fetch('/api/projects', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title,
          category,
          tagline,
          liveUrl,
          description,
          screenshots,
          bulletPoints,
          techStack,
          featured: user?.role === 'admin' ? featured : false,
        }),
      });
      const data = (await resp.json()) as { project?: PortfolioProject; error?: string };
      if (!resp.ok) {
        setError(data.error || 'Could not publish project.');
        return;
      }
      setPublishedTitle(data.project?.title || title);
      setTitle('');
      setTagline('');
      setLiveUrl('');
      setDescription('');
      setBulletPoints(['Real-time interactive live web preview architecture']);
      await loadProjects();
      onDataUpdated?.();
    } catch {
      setError('Network error publishing project.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(projectId: string) {
    if (!token) return;
    const resp = await fetch(`/api/projects/${projectId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resp.ok) {
      await loadProjects();
      onDataUpdated?.();
    }
  }

  if (!user) {
    return (
      <div className="relative z-10 mx-auto max-w-2xl px-6 py-20">
        <div className="rounded-2xl border border-[#314468] bg-[#151E31] p-8 shadow-xl sm:p-10">
          <p className="font-mono text-xs text-[#00F0FF] uppercase">Developer Studio</p>
          <h1 className="font-display mt-2 text-3xl font-bold text-[#F8FAFC]">
            Member Sign In Required
          </h1>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/login" className="cyber-btn-primary px-5 py-2.5 text-xs font-bold">
              Sign In
            </Link>
            <Link to="/register" className="cyber-btn-secondary px-5 py-2.5 text-xs font-semibold">
              Register
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative z-10 mx-auto max-w-[1440px] px-6 py-12 lg:px-10">
      <div className="flex flex-col justify-between gap-4 border-b border-[#263552] pb-8 sm:flex-row sm:items-center">
        <div>
          <p className="font-mono text-xs text-[#00F0FF] uppercase">
            Developer Studio · {user.specialty}
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-[#F8FAFC]">
            {activeTab === 'profile' ? 'Profile & Password Settings' : 'Post a Project'}
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Signed in as <span className="text-[#F8FAFC]">{user.fullName}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {user.role === 'admin' && (
            <Link to="/admin" className="cyber-btn-secondary px-4 py-2 text-xs font-semibold">
              Admin Console
            </Link>
          )}
          <button
            type="button"
            onClick={() => void logout()}
            className="cyber-btn-danger inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Studio Mode Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-2.5" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'publish'}
          onClick={() => setSearchParams({})}
          className={`cyber-tab inline-flex items-center gap-2 border px-4 py-2 text-xs font-semibold ${
            activeTab === 'publish'
              ? 'border-[#00F0FF] bg-[#00F0FF] text-[#0B1120]'
              : 'border-[#314468] bg-[#151E31] text-[#CBD5E1] hover:border-[#00F0FF] hover:text-white'
          }`}
        >
          <FolderPlus className="h-3.5 w-3.5" />
          Publish Project
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'profile'}
          onClick={() => setSearchParams({ tab: 'profile' })}
          className={`cyber-tab inline-flex items-center gap-2 border px-4 py-2 text-xs font-semibold ${
            activeTab === 'profile'
              ? 'border-[#00F0FF] bg-[#00F0FF] text-[#0B1120]'
              : 'border-[#314468] bg-[#151E31] text-[#CBD5E1] hover:border-[#00F0FF] hover:text-white'
          }`}
        >
          <UserCog className="h-3.5 w-3.5" />
          <span>Profile &amp; Password</span>
          {completionPercent !== null && (
            <span
              className={`font-mono text-[11px] ${
                activeTab === 'profile' ? 'text-[#0B1120]/80' : 'text-[#00F0FF]'
              }`}
            >
              {completionPercent}%
            </span>
          )}
        </button>
      </div>

      {activeTab === 'profile' ? (
        <div className="mt-8">
          <ProfileSettingsPanel
            onProfileSaved={() => {
              void loadProjects();
              void loadCompletion();
              onDataUpdated?.();
            }}
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-10 lg:grid-cols-12">
          {/* Publish Form */}
          <div className="rounded-2xl border border-[#314468] bg-[#151E31] p-6 shadow-xl sm:p-8 lg:col-span-8">
            {error && (
              <div
                role="alert"
                className="mb-6 rounded-xl border border-[#FF2A6D]/60 bg-[#FF2A6D]/15 px-4 py-3 text-xs font-medium text-[#FDA4AF]"
              >
                {error}
              </div>
            )}

            {publishedTitle && (
              <div className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-[#B8FF00]/60 bg-[#B8FF00]/10 px-4 py-3 text-xs text-[#B8FF00]">
                <div className="flex items-center gap-2 font-medium">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Published &ldquo;{publishedTitle}&rdquo;</span>
                </div>
                <Link to="/" className="font-semibold underline">
                  View Portfolio
                </Link>
              </div>
            )}

          <form onSubmit={handlePublish} className="space-y-6">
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
                  className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] focus:border-[#00F0FF] focus:outline-none"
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
                  className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] focus:border-[#00F0FF] focus:outline-none"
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
                className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] focus:border-[#00F0FF] focus:outline-none"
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
                className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 font-mono text-sm text-[#F8FAFC] focus:border-[#00F0FF] focus:outline-none"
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
                className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] focus:border-[#00F0FF] focus:outline-none"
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
                  className="flex-1 rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2 text-sm text-[#F8FAFC] focus:border-[#00F0FF] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addBullet}
                  className="cyber-btn-secondary inline-flex items-center gap-1 px-4 py-2 text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
              <ul className="mt-3 space-y-2">
                {bulletPoints.map((bp, i) => (
                  <li
                    key={i}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-3 py-2 text-xs text-[#CBD5E1]"
                  >
                    <span>{bp}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setBulletPoints((prev) => prev.filter((_, idx) => idx !== i))
                      }
                      aria-label="Remove bulletpoint"
                      className="text-[#94A3B8] hover:text-[#FF2A6D]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Thumbnail & Screenshots Manager (Direct File Upload + URL + Presets) */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-medium text-[#CBD5E1]">
                  Project Thumbnails &amp; Screenshots ({screenshots.length}/6)
                </label>
                <span className="font-mono text-[11px] text-[#7A8BA8]">
                  First image appears on 3D frame &amp; card cover
                </span>
              </div>

              {/* Direct Image Upload Dropzone */}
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
                className={`mt-2 flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition-colors ${
                  dragActive
                    ? 'border-[#00F0FF] bg-[#00F0FF]/10'
                    : 'border-[#314468] bg-[#0F172A] hover:border-[#00F0FF]/60'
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
                <ImagePlus className="h-6 w-6 text-[#00F0FF]" />
                <p className="mt-2 text-xs font-medium text-[#E2E8F0]">
                  {uploadingShots
                    ? 'Optimizing thumbnail...'
                    : 'Drop PNG, JPEG, or WebP thumbnails here, or upload directly'}
                </p>
                <p className="mt-0.5 text-[11px] text-[#7A8BA8]">
                  Automatically cropped &amp; compressed for crisp 3D wall frames
                </p>
                <label
                  htmlFor="thumbnailFileUpload"
                  className={`cyber-btn-secondary mt-3 inline-flex cursor-pointer items-center gap-1.5 px-4 py-2 text-xs font-semibold ${
                    uploadingShots || screenshots.length >= 6 ? 'pointer-events-none opacity-50' : ''
                  }`}
                >
                  <UploadCloud className="h-3.5 w-3.5 text-[#00F0FF]" />
                  {uploadingShots ? 'Processing...' : 'Upload Thumbnail Image'}
                </label>
              </div>

              {/* Optional URL Input */}
              <div className="mt-3 flex gap-2">
                <input
                  type="url"
                  value={screenshotInput}
                  onChange={(e) => setScreenshotInput(e.target.value)}
                  placeholder="Or paste image URL (https://example.com/preview.png)"
                  className="flex-1 rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#00F0FF] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => addScreenshot()}
                  disabled={screenshots.length >= 6}
                  className="cyber-btn-secondary px-4 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  Add URL
                </button>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#94A3B8]">
                <span>Quick Presets:</span>
                {PRESET_SCREENSHOTS.map((p) => (
                  <button
                    key={p.url}
                    type="button"
                    onClick={() => addScreenshot(p.url)}
                    className="cyber-tab border border-[#314468] bg-[#0F172A] px-3 py-1 text-[11px] font-medium text-[#CBD5E1] hover:border-[#00F0FF] hover:text-[#00F0FF]"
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
                      className={`group relative aspect-[16/10] overflow-hidden rounded-xl border bg-[#0F172A] ${
                        idx === 0 ? 'border-[#00F0FF]' : 'border-[#2A3B5E]'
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
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#00F0FF]">
                            <Star className="h-2.5 w-2.5 fill-[#00F0FF]" />
                            Cover
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => makePrimaryScreenshot(idx)}
                            className="font-mono text-[10px] font-medium text-[#CBD5E1] hover:text-[#00F0FF]"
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
                        className="absolute top-1.5 right-1.5 rounded-lg bg-[#0B1220]/90 p-1.5 text-[#CBD5E1] transition-colors hover:text-[#FF2A6D]"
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
                className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 font-mono text-xs text-[#F8FAFC] focus:border-[#00F0FF] focus:outline-none"
              />
            </div>

            {user.role === 'admin' && (
              <label className="flex items-center gap-2.5 text-xs text-[#CBD5E1]">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="h-4 w-4 accent-[#00F0FF]"
                />
                Mark as Featured Project
              </label>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="cyber-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm font-bold disabled:opacity-50"
            >
              <UploadCloud className="h-4 w-4" />
              {submitting ? 'Publishing...' : 'Publish Project'}
            </button>
          </form>
        </div>

        {/* Author's Published Projects */}
        <div className="lg:col-span-4">
          <div className="rounded-2xl border border-[#314468] bg-[#151E31] p-6 shadow-xl">
            <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
              Your Projects ({myProjects.length})
            </h2>
            <div className="mt-4 space-y-3">
              {myProjects.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">No projects published under your account yet.</p>
              ) : (
                myProjects.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-[#2A3B5E] bg-[#0F172A] p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] text-[#00F0FF]">{p.category}</p>
                      <p className="truncate font-display text-sm font-bold text-[#F8FAFC]">
                        {p.title}
                      </p>
                      <p className="truncate font-mono text-[11px] text-[#7D899E]">{p.liveUrl}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDelete(p.id)}
                      aria-label={`Delete ${p.title}`}
                      className="shrink-0 p-1 text-[#94A3B8] hover:text-[#FF2A6D]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
        </div>
      )}
    </div>
  );
}
