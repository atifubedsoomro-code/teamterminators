import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  Check,
  Copy,
  ExternalLink,
  Eye,
  LogOut,
  Mail,
  Pencil,
  Plus,
  RotateCcw,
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
  ClientInquiry,
  InquiryStatus,
  MemberRequest,
  PortfolioProject,
} from '../types';

type AdminTab = 'projects' | 'requests' | 'inquiries' | 'team';

interface AdminDashboardPageProps {
  onDataUpdated?: () => void;
}

export function AdminDashboardPage({ onDataUpdated }: AdminDashboardPageProps) {
  const { user, authReady, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('projects');
  const [searchQuery, setSearchQuery] = useState('');
  const [requests, setRequests] = useState<MemberRequest[]>([]);
  const [inquiries, setInquiries] = useState<ClientInquiry[]>([]);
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
          inquiries?: ClientInquiry[];
        };
        setRequests(ovData.requests || []);
        setMembers(ovData.members || []);
        setInquiries(ovData.inquiries || []);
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
        setError(data.error || 'Could not approve this request.');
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
        setError(d.error || 'Could not decline this request.');
        return;
      }
      await loadData();
    } finally {
      setBusyId(null);
    }
  }

  async function handleUpdateInquiryStatus(inquiryId: string, status: InquiryStatus) {
    if (user?.role !== 'admin') return;
    setError('');
    setBusyId(inquiryId);
    try {
      const resp = await apiFetch(`/api/admin/inquiries/${encodeURIComponent(inquiryId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!resp.ok) {
        setError('Could not update message status.');
        return;
      }
      await loadData();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteInquiry(inquiryId: string) {
    if (user?.role !== 'admin') return;
    setError('');
    setBusyId(inquiryId);
    try {
      const resp = await apiFetch(`/api/admin/inquiries/${encodeURIComponent(inquiryId)}`, {
        method: 'DELETE',
      });
      if (resp.ok) {
        await loadData();
      }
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

  const newInquiriesCount = useMemo(
    () => inquiries.filter((i) => i.status === 'new').length,
    [inquiries],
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

  const filteredInquiries = useMemo(() => {
    if (!query) return inquiries;
    return inquiries.filter(
      (i) =>
        i.clientName.toLowerCase().includes(query) ||
        i.clientEmail.toLowerCase().includes(query) ||
        (i.company || '').toLowerCase().includes(query) ||
        i.serviceScope.toLowerCase().includes(query) ||
        i.projectBrief.toLowerCase().includes(query),
    );
  }, [inquiries, query]);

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
          Loading...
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
              Admin Sign-In Needed
            </h1>
          </div>
          <p className="mt-3 text-sm text-[#CBD5E1]">
            Only the Team Lead can open this admin page.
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
      {/* Floating Header */}
      <div className="glass-studio-card flex flex-col justify-between gap-4 rounded-3xl px-6 py-5 sm:flex-row sm:items-center sm:px-8">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-[#9FB0CA]">
            <span className="text-[#38BDF8]">Admin Panel</span>
            <span aria-hidden="true">·</span>
            <span className="truncate font-mono">{user.email}</span>
          </div>
          <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
            Manage Site &amp; Team
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            to="/studio?tab=profile"
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/[0.14] bg-white/[0.05] px-4 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#38BDF8]/50 hover:text-white"
          >
            <UserCog className="h-3.5 w-3.5 text-[#38BDF8]" />
            My Profile
          </Link>
          <Link
            to="/studio"
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-[#38BDF8] to-[#818CF8] px-4 text-xs font-bold text-[#050814] shadow-[0_6px_20px_rgba(56,189,248,0.25)] transition-all hover:brightness-110"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Project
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
                  ? 'Member Approved · Email Sent'
                  : 'Member Approved · Ready to Email'}
              </p>
              <h2 className="font-display mt-1 text-lg font-bold text-[#F8FAFC]">
                Welcome Message for {dispatchInfo.member.fullName}
              </h2>
              <p className="mt-1 font-mono text-xs text-[#9FB0CA]">
                {dispatchInfo.member.email} ·{' '}
                {dispatchInfo.usesApplicantPassword
                  ? 'Uses the password they chose'
                  : 'Account is now active'}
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
                aria-label="Close message box"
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

      {/* Minimal Floating Filter & Tabs */}
      <div className="mt-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div
          className="inline-flex w-fit flex-wrap items-center gap-1 rounded-full border border-white/[0.12] bg-[#070C18]/50 p-1 backdrop-blur-xl"
          role="tablist"
          aria-label="Admin sections"
        >
          {(
            [
              { id: 'projects', label: 'Projects', count: projects.length },
              { id: 'requests', label: 'Join Requests', count: pendingRequests.length },
              { id: 'inquiries', label: 'Client Messages', count: newInquiriesCount },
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
            placeholder="Search..."
            aria-label="Search current tab"
            className="h-10 w-full rounded-full border border-white/[0.12] bg-[#070C18]/50 pr-4 pl-9 text-xs text-[#F8FAFC] placeholder-[#7D90AD] backdrop-blur-xl focus:border-[#38BDF8]/60 focus:outline-none"
          />
        </div>
      </div>

      {/* Main Content Card */}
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
                {query ? 'No projects found.' : 'No projects added yet.'}
              </p>
              {!query && (
                <Link
                  to="/studio"
                  className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#38BDF8] to-[#818CF8] px-4 text-xs font-bold text-[#050814]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add First Project
                </Link>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.08] text-[11px] font-medium text-[#7D90AD]">
                  <tr>
                    <th className="px-6 py-3.5 font-medium">Project</th>
                    <th className="px-4 py-3.5 font-medium">Made By</th>
                    <th className="px-4 py-3.5 font-medium">Status</th>
                    <th className="px-6 py-3.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredProjects.map((p) => (
                    <tr key={p.id} className="transition-colors hover:bg-white/[0.03]">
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
                          <span className="text-[#34D399]">Top Pick</span>
                        ) : (
                          <span className="text-[#7D90AD]">Normal</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewProject(p)}
                            title="Preview app"
                            className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full border border-white/[0.12] bg-white/[0.05] px-3 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#38BDF8]/50 hover:text-white"
                          >
                            <Eye className="h-3 w-3 text-[#38BDF8]" />
                            Preview
                          </button>
                          <a
                            href={p.liveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${p.title} live website`}
                            title="Open live website"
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
                            {p.featured ? 'Featured' : 'Feature'}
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
              {query ? 'No requests found.' : 'No new join requests right now.'}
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
                        Portfolio Link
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
        ) : activeTab === 'inquiries' ? (
          filteredInquiries.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#9FB0CA]">
              {query ? 'No client messages found.' : 'No client project messages yet.'}
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {filteredInquiries.map((inq) => {
                const replySubject = encodeURIComponent(
                  `Re: Your ${inq.serviceScope} project with Team Terminators`,
                );
                return (
                  <div
                    key={inq.id}
                    className="flex flex-col justify-between gap-4 p-6 transition-colors hover:bg-white/[0.02] lg:flex-row lg:items-center"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#9FB0CA]">
                        <span className="font-display text-base font-bold text-[#F8FAFC]">
                          {inq.clientName}
                        </span>
                        {inq.company && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#E2E8F0]">{inq.company}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[#7D90AD]">{inq.clientEmail}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-mono text-[11px] font-semibold ${
                            inq.status === 'new'
                              ? 'text-[#34D399]'
                              : inq.status === 'reviewed'
                                ? 'text-[#38BDF8]'
                                : 'text-[#7D90AD]'
                          }`}
                        >
                          {inq.status === 'new'
                            ? 'New'
                            : inq.status === 'reviewed'
                              ? 'Read'
                              : 'Archived'}
                        </span>
                      </div>

                      <p className="text-xs font-medium text-[#7DD3FC]">
                        {[
                          inq.serviceScope,
                          inq.preferredDeveloperName ? `For ${inq.preferredDeveloperName}` : 'Any Team Member',
                          inq.budgetRange,
                          inq.timeline,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>

                      <p className="max-w-3xl text-xs leading-relaxed text-[#CBD5E1]">
                        {inq.projectBrief}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <a
                        href={`mailto:${inq.clientEmail}?subject=${replySubject}`}
                        className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-[#38BDF8] to-[#818CF8] px-3.5 text-xs font-bold text-[#050814]"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        Reply
                      </a>
                      {inq.status === 'new' && (
                        <button
                          type="button"
                          disabled={busyId === inq.id}
                          onClick={() => void handleUpdateInquiryStatus(inq.id, 'reviewed')}
                          className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full border border-white/[0.12] bg-white/[0.05] px-3 text-xs font-medium text-[#E2E8F0] hover:border-[#38BDF8]/50"
                        >
                          <Check className="h-3.5 w-3.5 text-[#34D399]" />
                          Mark Read
                        </button>
                      )}
                      {inq.status !== 'archived' ? (
                        <button
                          type="button"
                          disabled={busyId === inq.id}
                          onClick={() => void handleUpdateInquiryStatus(inq.id, 'archived')}
                          className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full border border-white/[0.12] bg-white/[0.05] px-3 text-xs font-medium text-[#CBD5E1] hover:border-white/25"
                        >
                          <Archive className="h-3.5 w-3.5" />
                          Archive
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === inq.id}
                          onClick={() => void handleUpdateInquiryStatus(inq.id, 'new')}
                          className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full border border-white/[0.12] bg-white/[0.05] px-3 text-xs font-medium text-[#CBD5E1] hover:border-[#38BDF8]/50"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reopen
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === inq.id}
                        onClick={() => void handleDeleteInquiry(inq.id)}
                        aria-label={`Delete message from ${inq.clientName}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#F43F5E]/30 bg-[#F43F5E]/10 text-[#FDA4AF] transition-colors hover:bg-[#F43F5E]/25 hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : filteredMembers.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#9FB0CA]">
            {query ? 'No team members found.' : 'Approved team members will show up here.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.08] text-[11px] font-medium text-[#7D90AD]">
                <tr>
                  <th className="px-6 py-3.5 font-medium">Member</th>
                  <th className="px-4 py-3.5 font-medium">Email</th>
                  <th className="px-4 py-3.5 font-medium">Role</th>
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
                        {m.status === 'active' ? 'Active' : 'Paused'}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => void handleToggleMemberStatus(m)}
                        className="inline-flex h-8 items-center rounded-full border border-white/[0.12] bg-white/[0.05] px-3.5 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#38BDF8]/50 hover:text-white"
                      >
                        {m.status === 'active' ? 'Pause Access' : 'Restore Access'}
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
