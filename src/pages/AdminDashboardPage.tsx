import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  LogOut,
  Mail,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Star,
  Trash2,
  UserCog,
  X,
} from 'lucide-react';
import { ProjectInspectorModal } from '../components/ProjectInspectorModal';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/apiClient';
import { fetchPublicFirestoreProjects } from '../lib/firestoreStore';
import type {
  ApprovalEmailDispatch,
  ApprovedMemberPublic,
  MemberRequest,
  PortfolioProject,
} from '../types';

type AdminTab = 'projects' | 'requests' | 'team';

interface AdminDashboardPageProps {
  onDataUpdated?: () => void;
}

export function AdminDashboardPage({ onDataUpdated }: AdminDashboardPageProps) {
  const { user, authReady, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('projects');
  const [searchQuery, setSearchQuery] = useState('');
  const [requests, setRequests] = useState<MemberRequest[]>([]);
  const [members, setMembers] = useState<ApprovedMemberPublic[]>([]);
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dispatchInfo, setDispatchInfo] = useState<ApprovalEmailDispatch | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [previewProject, setPreviewProject] = useState<PortfolioProject | null>(null);

  const loadData = useCallback(async () => {
    if (user?.role !== 'admin') return;
    setLoading(true);
    try {
      const [ovRes, projRes, fsProjects] = await Promise.all([
        apiFetch('/api/admin/overview'),
        apiFetch('/api/projects'),
        fetchPublicFirestoreProjects(),
      ]);
      if (ovRes.ok) {
        const ovData = (await ovRes.json()) as {
          requests: MemberRequest[];
          members: ApprovedMemberPublic[];
        };
        setRequests(ovData.requests || []);
        setMembers(ovData.members || []);
      }
      const mergedMap = new Map<string, PortfolioProject>();
      for (const p of fsProjects) mergedMap.set(p.id, p);
      if (projRes.ok) {
        const projData = (await projRes.json()) as { projects: PortfolioProject[] };
        for (const p of projData.projects || []) mergedMap.set(p.id, p);
      }
      setProjects(
        Array.from(mergedMap.values()).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authReady) return;
    if (user?.role === 'admin') {
      void loadData();
    } else {
      setLoading(false);
    }
  }, [authReady, user, loadData]);

  async function handleApprove(requestId: string) {
    if (user?.role !== 'admin') return;
    setError('');
    setBusyId(requestId);
    try {
      const resp = await apiFetch(`/api/admin/requests/${requestId}/approve`, {
        method: 'POST',
      });
      const data = (await resp.json()) as ApprovalEmailDispatch & { error?: string };
      if (!resp.ok) {
        setError(data.error || 'Failed to approve request.');
        return;
      }
      setDispatchInfo(data);
      setCopied(false);
      await loadData();
      onDataUpdated?.();
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(requestId: string) {
    if (user?.role !== 'admin') return;
    setError('');
    setBusyId(requestId);
    try {
      const resp = await apiFetch(`/api/admin/requests/${requestId}/reject`, {
        method: 'POST',
      });
      if (!resp.ok) {
        const d = (await resp.json()) as { error?: string };
        setError(d.error || 'Failed to decline request.');
        return;
      }
      await loadData();
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleMemberStatus(member: ApprovedMemberPublic) {
    if (user?.role !== 'admin') return;
    const nextStatus = member.status === 'active' ? 'revoked' : 'active';
    const resp = await apiFetch(`/api/admin/members/${member.id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (resp.ok) {
      await loadData();
      onDataUpdated?.();
    }
  }

  async function handleToggleFeatured(project: PortfolioProject) {
    if (user?.role !== 'admin') return;
    const resp = await apiFetch(`/api/projects/${project.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ featured: !project.featured }),
    });
    if (resp.ok) {
      await loadData();
      onDataUpdated?.();
    }
  }

  async function handleDeleteProject(projectId: string) {
    if (user?.role !== 'admin') return;
    const resp = await apiFetch(`/api/projects/${projectId}`, {
      method: 'DELETE',
    });
    if (resp.ok) {
      await loadData();
      onDataUpdated?.();
    }
  }

  async function handleCopyDispatch() {
    if (!dispatchInfo) return;
    await navigator.clipboard.writeText(dispatchInfo.emailBody);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  }

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status === 'pending'),
    [requests],
  );

  const query = searchQuery.trim().toLowerCase();

  const filteredProjects = useMemo(() => {
    if (!query) return projects;
    return projects.filter(
      (p) =>
        p.title.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query) ||
        p.authorName.toLowerCase().includes(query),
    );
  }, [projects, query]);

  const filteredRequests = useMemo(() => {
    if (!query) return pendingRequests;
    return pendingRequests.filter(
      (r) =>
        r.fullName.toLowerCase().includes(query) ||
        r.email.toLowerCase().includes(query) ||
        r.specialty.toLowerCase().includes(query),
    );
  }, [pendingRequests, query]);

  const filteredMembers = useMemo(() => {
    if (!query) return members;
    return members.filter(
      (m) =>
        m.fullName.toLowerCase().includes(query) ||
        m.email.toLowerCase().includes(query) ||
        m.specialty.toLowerCase().includes(query),
    );
  }, [members, query]);

  if (!authReady) {
    return (
      <div className="relative z-10 mx-auto max-w-2xl px-6 py-20">
        <div className="glass-studio-card rounded-3xl p-8 text-sm text-[#9FB0CA]">
          Restoring your session...
        </div>
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    return (
      <div className="relative z-10 mx-auto max-w-2xl px-6 py-20">
        <div className="glass-studio-card rounded-3xl border-[#F43F5E]/35 p-8">
          <div className="flex items-center gap-3 text-[#FB7185]">
            <ShieldAlert className="h-6 w-6" />
            <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">
              Lead Admin Clearance Required
            </h1>
          </div>
          <p className="mt-3 text-sm text-[#CBD5E1]">
            This console is restricted to the Team Terminators Lead Admin.
          </p>
          <Link
            to="/login"
            className="cyber-btn-primary mt-6 inline-flex rounded-full px-5 py-2.5 text-xs font-bold"
          >
            Sign In as Admin
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="relative z-10 mx-auto max-w-[1160px] px-4 py-8 sm:px-6">
      {/* Floating Rounded Transparent Header */}
      <div className="glass-studio-card flex flex-col justify-between gap-4 rounded-3xl px-6 py-5 sm:flex-row sm:items-center sm:px-8">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-[#9FB0CA]">
            <span className="text-[#38BDF8]">Admin Console</span>
            <span aria-hidden="true">·</span>
            <span className="truncate font-mono">{user.email}</span>
          </div>
          <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
            Portfolio &amp; Team Management
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            to="/studio?tab=profile"
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/[0.14] bg-white/[0.05] px-4 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#38BDF8]/50 hover:text-white"
          >
            <UserCog className="h-3.5 w-3.5 text-[#38BDF8]" />
            Profile
          </Link>
          <Link
            to="/studio"
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-[#38BDF8] to-[#818CF8] px-4 text-xs font-bold text-[#050814] shadow-[0_6px_20px_rgba(56,189,248,0.25)] transition-all hover:brightness-110"
          >
            <Plus className="h-3.5 w-3.5" />
            New Project
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            aria-label="Sign Out"
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#F43F5E]/35 bg-[#F43F5E]/10 px-4 text-xs font-medium text-[#FDA4AF] transition-colors hover:bg-[#F43F5E]/20 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-2xl border border-[#F43F5E]/50 bg-[#F43F5E]/15 px-5 py-3 text-xs font-medium text-[#FDA4AF] backdrop-blur-xl"
        >
          {error}
        </div>
      )}

      {/* Email Dispatch Confirmation Drawer */}
      {dispatchInfo && (
        <div className="glass-studio-card mt-5 rounded-3xl border-[#34D399]/35 p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <p className="font-mono text-xs font-semibold text-[#34D399]">
                {dispatchInfo.emailDispatchedVia === 'smtp'
                  ? 'Member Approved · Email Delivered'
                  : 'Member Approved · Dispatch Ready'}
              </p>
              <h2 className="font-display mt-1 text-lg font-bold text-[#F8FAFC]">
                Onboarding Packet for {dispatchInfo.member.fullName}
              </h2>
              <p className="mt-1 font-mono text-xs text-[#9FB0CA]">
                {dispatchInfo.member.email} ·{' '}
                {dispatchInfo.usesApplicantPassword
                  ? 'Uses registration password'
                  : 'Account activated'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={dispatchInfo.mailtoUrl}
                className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-[#38BDF8] to-[#818CF8] px-3.5 text-xs font-bold text-[#050814]"
              >
                <Mail className="h-3.5 w-3.5" />
                Send Email
              </a>
              <button
                type="button"
                onClick={() => void handleCopyDispatch()}
                className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/[0.14] bg-white/[0.06] px-3.5 text-xs font-medium text-[#E2E8F0] hover:border-[#38BDF8]/50"
              >
                <Copy className="h-3.5 w-3.5" />
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => setDispatchInfo(null)}
                aria-label="Close dispatch summary"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.14] bg-white/[0.05] text-[#9FB0CA] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <pre className="mt-4 max-h-48 overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#060A13]/60 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-[#CBD5E1]">
            {dispatchInfo.emailBody}
          </pre>
        </div>
      )}

      {/* Minimal Floating Filter & Segmented Switcher */}
      <div className="mt-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div
          className="inline-flex w-fit items-center gap-1 rounded-full border border-white/[0.12] bg-[#070C18]/50 p-1 backdrop-blur-xl"
          role="tablist"
          aria-label="Admin sections"
        >
          {(
            [
              { id: 'projects', label: 'Projects', count: projects.length },
              { id: 'requests', label: 'Requests', count: pendingRequests.length },
              { id: 'team', label: 'Team', count: members.length },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-full px-4 text-xs font-semibold transition-all duration-150 ${
                  active
                    ? 'bg-white/[0.14] text-[#F8FAFC] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
                    : 'text-[#9FB0CA] hover:text-[#F8FAFC]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    active ? 'text-[#38BDF8]' : 'text-[#64748B]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7D90AD]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${activeTab}...`}
            aria-label={`Search ${activeTab}`}
            className="h-10 w-full rounded-full border border-white/[0.12] bg-[#070C18]/50 pr-4 pl-9 text-xs text-[#F8FAFC] placeholder-[#7D90AD] backdrop-blur-xl focus:border-[#38BDF8]/60 focus:outline-none"
          />
        </div>
      </div>

      {/* Main Floating Rounded Translucent Surface */}
      <div className="glass-studio-card mt-4 overflow-hidden rounded-3xl">
        {loading ? (
          <div className="space-y-3 p-6">
            <div className="h-10 animate-pulse rounded-2xl bg-white/[0.04]" />
            <div className="h-10 animate-pulse rounded-2xl bg-white/[0.04]" />
            <div className="h-10 animate-pulse rounded-2xl bg-white/[0.04]" />
          </div>
        ) : activeTab === 'projects' ? (
          filteredProjects.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-[#CBD5E1]">
                {query
                  ? 'No projects match your search.'
                  : 'No portfolio projects published yet.'}
              </p>
              {!query && (
                <Link
                  to="/studio"
                  className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#38BDF8] to-[#818CF8] px-4 text-xs font-bold text-[#050814]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Publish First Project
                </Link>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.08] text-[11px] font-medium text-[#7D90AD]">
                  <tr>
                    <th className="px-6 py-3.5 font-medium">Project</th>
                    <th className="px-4 py-3.5 font-medium">Author</th>
                    <th className="px-4 py-3.5 font-medium">Visibility</th>
                    <th className="px-6 py-3.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredProjects.map((p) => (
                    <tr
                      key={p.id}
                      className="transition-colors hover:bg-white/[0.03]"
                    >
                      <td className="px-6 py-3.5">
                        <Link
                          to={`/projects/${p.id}`}
                          className="font-display text-sm font-semibold text-[#F8FAFC] hover:text-[#38BDF8]"
                        >
                          {p.title}
                        </Link>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#7D90AD]">
                          <span className="text-[#38BDF8]">{p.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="max-w-[240px] truncate font-mono">{p.liveUrl}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-[#CBD5E1]">{p.authorName}</td>
                      <td className="px-4 py-3.5 font-mono text-[11px]">
                        {p.featured ? (
                          <span className="text-[#34D399]">Featured</span>
                        ) : (
                          <span className="text-[#7D90AD]">Standard</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewProject(p)}
                            title="Inspect live desktop & mobile preview"
                            className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full border border-white/[0.12] bg-white/[0.05] px-3 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#38BDF8]/50 hover:text-white"
                          >
                            <Eye className="h-3 w-3 text-[#38BDF8]" />
                            View
                          </button>
                          <a
                            href={p.liveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${p.title} live website`}
                            title="Open live site in new tab"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.05] text-[#CBD5E1] transition-colors hover:border-[#38BDF8]/50 hover:text-[#38BDF8]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                          <Link
                            to={`/studio?edit=${encodeURIComponent(p.id)}`}
                            className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full border border-white/[0.12] bg-white/[0.05] px-3 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#38BDF8]/50 hover:text-white"
                          >
                            <Pencil className="h-3 w-3 text-[#38BDF8]" />
                            Edit
                          </Link>
                          <button
                            type="button"
                            onClick={() => void handleToggleFeatured(p)}
                            className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full border border-white/[0.12] bg-white/[0.05] px-3 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-white/25 hover:text-white"
                          >
                            <Star
                              className={`h-3 w-3 ${
                                p.featured ? 'fill-[#34D399] text-[#34D399]' : ''
                              }`}
                            />
                            {p.featured ? 'Unfeature' : 'Feature'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteProject(p.id)}
                            aria-label={`Delete ${p.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#F43F5E]/30 bg-[#F43F5E]/10 text-[#FDA4AF] transition-colors hover:bg-[#F43F5E]/25 hover:text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : activeTab === 'requests' ? (
          filteredRequests.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#9FB0CA]">
              {query
                ? 'No pending requests match your search.'
                : 'No pending registration requests right now.'}
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {filteredRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-col justify-between gap-4 p-6 transition-colors hover:bg-white/[0.02] sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#9FB0CA]">
                      <span className="font-display text-base font-bold text-[#F8FAFC]">
                        {req.fullName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#38BDF8]">{req.specialty}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[#7D90AD]">{req.email}</span>
                    </div>
                    <p className="max-w-2xl text-xs leading-relaxed text-[#CBD5E1]">
                      {req.motivation}
                    </p>
                    {req.portfolioUrl && (
                      <a
                        href={req.portfolioUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#7DD3FC] hover:underline"
                      >
                        Applicant Portfolio
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => void handleApprove(req.id)}
                      className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#34D399] px-4 text-xs font-bold text-[#04120C] transition-all hover:brightness-110 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => void handleReject(req.id)}
                      className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#F43F5E]/35 bg-[#F43F5E]/10 px-4 text-xs font-medium text-[#FDA4AF] transition-colors hover:bg-[#F43F5E]/20 disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" />
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : filteredMembers.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#9FB0CA]">
            {query
              ? 'No team members match your search.'
              : 'Approved team members will appear here.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.08] text-[11px] font-medium text-[#7D90AD]">
                <tr>
                  <th className="px-6 py-3.5 font-medium">Member</th>
                  <th className="px-4 py-3.5 font-medium">Email</th>
                  <th className="px-4 py-3.5 font-medium">Specialty</th>
                  <th className="px-4 py-3.5 font-medium">Status</th>
                  <th className="px-6 py-3.5 text-right font-medium">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filteredMembers.map((m) => (
                  <tr key={m.id} className="transition-colors hover:bg-white/[0.03]">
                    <td className="px-6 py-3.5">
                      <span className="font-display text-sm font-semibold text-[#F8FAFC]">
                        {m.fullName}
                      </span>
                      <span className="ml-2 font-mono text-[11px] text-[#7D90AD]">
                        {m.codename}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[#CBD5E1]">{m.email}</td>
                    <td className="px-4 py-3.5 text-[#9FB0CA]">{m.specialty}</td>
                    <td className="px-4 py-3.5 font-mono text-[11px]">
                      <span className={m.status === 'active' ? 'text-[#34D399]' : 'text-[#FB7185]'}>
                        {m.status === 'active' ? 'Active' : 'Revoked'}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => void handleToggleMemberStatus(m)}
                        className="inline-flex h-8 items-center rounded-full border border-white/[0.12] bg-white/[0.05] px-3.5 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#38BDF8]/50 hover:text-white"
                      >
                        {m.status === 'active' ? 'Revoke' : 'Restore'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ProjectInspectorModal
        project={previewProject}
        onClose={() => setPreviewProject(null)}
      />
    </div>
  );
}
