import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  ExternalLink,
  LogOut,
  Mail,
  ShieldAlert,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type {
  ApprovalEmailDispatch,
  ApprovedMemberPublic,
  MemberRequest,
  PortfolioProject,
} from '../types';

export function AdminDashboardPage() {
  const { user, token, logout } = useAuth();
  const [requests, setRequests] = useState<MemberRequest[]>([]);
  const [members, setMembers] = useState<ApprovedMemberPublic[]>([]);
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dispatchInfo, setDispatchInfo] = useState<ApprovalEmailDispatch | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [ovRes, projRes] = await Promise.all([
        fetch('/api/admin/overview', {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch('/api/projects'),
      ]);
      if (ovRes.ok) {
        const ovData = (await ovRes.json()) as {
          requests: MemberRequest[];
          members: ApprovedMemberPublic[];
        };
        setRequests(ovData.requests || []);
        setMembers(ovData.members || []);
      }
      if (projRes.ok) {
        const projData = (await projRes.json()) as { projects: PortfolioProject[] };
        setProjects(projData.projects || []);
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (user?.role === 'admin' && token) {
      void loadData();
    } else {
      setLoading(false);
    }
  }, [user, token, loadData]);

  async function handleApprove(requestId: string) {
    if (!token) return;
    setError('');
    setBusyId(requestId);
    try {
      const resp = await fetch(`/api/admin/requests/${requestId}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await resp.json()) as ApprovalEmailDispatch & { error?: string };
      if (!resp.ok) {
        setError(data.error || 'Failed to approve request.');
        return;
      }
      setDispatchInfo(data);
      setCopied(false);
      await loadData();
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(requestId: string) {
    if (!token) return;
    setError('');
    setBusyId(requestId);
    try {
      const resp = await fetch(`/api/admin/requests/${requestId}/reject`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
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
    if (!token) return;
    const nextStatus = member.status === 'active' ? 'revoked' : 'active';
    const resp = await fetch(`/api/admin/members/${member.id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (resp.ok) {
      await loadData();
    }
  }

  async function handleToggleFeatured(project: PortfolioProject) {
    if (!token) return;
    const resp = await fetch(`/api/projects/${project.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ featured: !project.featured }),
    });
    if (resp.ok) {
      await loadData();
    }
  }

  async function handleDeleteProject(projectId: string) {
    if (!token) return;
    const resp = await fetch(`/api/projects/${projectId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resp.ok) {
      await loadData();
    }
  }

  async function handleCopyDispatch() {
    if (!dispatchInfo) return;
    await navigator.clipboard.writeText(dispatchInfo.emailBody);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  }

  if (!user || user.role !== 'admin') {
    return (
      <div className="relative z-10 mx-auto max-w-2xl px-6 py-20">
        <div className="rounded-2xl border border-[#FF2A6D]/50 bg-[#151E31] p-8 shadow-xl">
          <div className="flex items-center gap-3 text-[#FF2A6D]">
            <ShieldAlert className="h-6 w-6" />
            <h1 className="font-display text-2xl font-bold">Lead Admin Clearance Required</h1>
          </div>
          <p className="mt-3 text-sm text-[#CBD5E1]">
            This console is restricted to the Team Terminators Lead Admin.
          </p>
          <Link
            to="/login"
            className="cyber-btn-primary mt-6 inline-flex px-5 py-2.5 text-xs font-bold"
          >
            Sign In as Admin
          </Link>
        </div>
      </div>
    );
  }

  const pendingRequests = requests.filter((r) => r.status === 'pending');

  return (
    <div className="relative z-10 mx-auto max-w-[1440px] px-6 py-12 lg:px-10">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#263552] pb-8 sm:flex-row sm:items-center">
        <div>
          <p className="font-mono text-xs text-[#00F0FF] uppercase">Team Lead Console</p>
          <h1 className="font-display mt-1 text-3xl font-bold text-[#F8FAFC]">
            Team Approvals &amp; Portfolio Management
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Signed in as <span className="font-mono text-[#F8FAFC]">{user.email}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/studio?tab=profile"
            className="cyber-btn-secondary whitespace-nowrap px-4 py-2.5 text-xs font-semibold"
          >
            Edit My Profile
          </Link>
          <Link
            to="/studio"
            className="cyber-btn-primary whitespace-nowrap px-4 py-2.5 text-xs font-bold"
          >
            Post Project
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            className="cyber-btn-danger inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-2.5 text-xs font-semibold"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-[#FF2A6D]/60 bg-[#FF2A6D]/15 px-4 py-3 text-xs font-medium text-[#FDA4AF]"
        >
          {error}
        </div>
      )}

      {/* Email Dispatch Confirmation Drawer */}
      {dispatchInfo && (
        <div className="mt-8 rounded-2xl border border-[#B8FF00]/60 bg-[#151E31] p-6 shadow-xl">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <p className="font-mono text-xs font-semibold text-[#B8FF00] uppercase">
                {dispatchInfo.emailDispatchedVia === 'smtp'
                  ? 'Member Approved · Email Delivered via SMTP'
                  : 'Member Approved · Ready to Dispatch Email'}
              </p>
              <h2 className="font-display mt-1 text-xl font-bold text-[#F8FAFC]">
                Onboarding Guidelines for {dispatchInfo.member.fullName}
              </h2>
              <p className="mt-2 font-mono text-xs text-[#CBD5E1]">
                Email: <span className="text-[#00F0FF]">{dispatchInfo.member.email}</span> ·{' '}
                {dispatchInfo.usesApplicantPassword
                  ? 'Member activates using their chosen registration password'
                  : 'Member account activated'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={dispatchInfo.mailtoUrl}
                className="cyber-btn-primary inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-2 text-xs font-bold"
              >
                <Mail className="h-3.5 w-3.5" />
                Send via Email Client
              </a>
              <button
                type="button"
                onClick={() => void handleCopyDispatch()}
                className="cyber-btn-secondary inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-2 text-xs font-semibold"
              >
                <Copy className="h-3.5 w-3.5" />
                {copied ? 'Copied' : 'Copy Email Packet'}
              </button>
              <button
                type="button"
                onClick={() => setDispatchInfo(null)}
                aria-label="Close dispatch summary"
                className="cyber-icon-btn inline-flex h-8 w-8 items-center justify-center text-[#94A3B8] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <pre className="mt-4 max-h-56 overflow-y-auto rounded-xl border border-[#2A3B5E] bg-[#0F172A] p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-[#CBD5E1]">
            {dispatchInfo.emailBody}
          </pre>
        </div>
      )}

      {/* Pending Registration Queue */}
      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-[#F8FAFC]">
            Pending Member Requests ({pendingRequests.length})
          </h2>
        </div>

        {loading ? (
          <div className="mt-4 h-32 rounded-2xl border border-[#314468] bg-[#151E31]" />
        ) : pendingRequests.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-[#314468] bg-[#151E31] p-8 text-sm text-[#CBD5E1]">
            No pending registration requests right now.
          </div>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {pendingRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-col justify-between rounded-2xl border border-[#314468] bg-[#151E31] p-6 shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
                    <span className="font-mono text-[#00F0FF]">{req.codename}</span>
                    <span>{req.specialty}</span>
                  </div>
                  <h3 className="font-display mt-1 text-lg font-bold text-[#F8FAFC]">
                    {req.fullName}
                  </h3>
                  <p className="font-mono text-xs text-[#CBD5E1]">{req.email}</p>
                  <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">{req.motivation}</p>
                  {req.portfolioUrl && (
                    <a
                      href={req.portfolioUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-1 text-xs text-[#00F0FF] hover:underline"
                    >
                      View Applicant Portfolio
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                <div className="mt-6 flex items-center gap-3 border-t border-[#263552] pt-4">
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => void handleApprove(req.id)}
                    className="cyber-btn-lime inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-2 text-xs font-bold disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve Member
                  </button>
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => void handleReject(req.id)}
                    className="cyber-btn-danger inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-2 text-xs font-semibold disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Approved Members Roster */}
      <section className="mt-12">
        <h2 className="font-display text-xl font-bold text-[#F8FAFC]">
          Approved Squad Members ({members.length})
        </h2>

        {members.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-[#314468] bg-[#151E31] p-6 text-sm text-[#CBD5E1]">
            Approved team members will appear here with clearance controls.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-[#314468] bg-[#151E31]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#263552] bg-[#0F172A] font-mono text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Codename</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Specialty</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263552]">
                {members.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3 font-medium text-[#F8FAFC]">{m.fullName}</td>
                    <td className="px-4 py-3 font-mono text-[#00F0FF]">{m.codename}</td>
                    <td className="px-4 py-3 font-mono text-[#CBD5E1]">{m.email}</td>
                    <td className="px-4 py-3 text-[#94A3B8]">{m.specialty}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-mono ${
                          m.status === 'active' ? 'text-[#B8FF00]' : 'text-[#FF2A6D]'
                        }`}
                      >
                        {m.status === 'active' ? 'Active' : 'Revoked'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void handleToggleMemberStatus(m)}
                        className="cyber-btn-secondary px-3 py-1 text-xs font-semibold"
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
      </section>

      {/* Portfolio Moderation */}
      <section className="mt-12">
        <h2 className="font-display text-xl font-bold text-[#F8FAFC]">
          Published Portfolio Projects ({projects.length})
        </h2>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-[#314468] bg-[#151E31]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#263552] bg-[#0F172A] font-mono text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Author</th>
                <th className="px-4 py-3">Featured</th>
                <th className="px-4 py-3 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#263552]">
              {projects.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-medium text-[#F8FAFC]">{p.title}</td>
                  <td className="px-4 py-3 text-[#00F0FF]">{p.category}</td>
                  <td className="px-4 py-3 text-[#CBD5E1]">{p.authorName}</td>
                  <td className="px-4 py-3 font-mono">
                    {p.featured ? (
                      <span className="text-[#B8FF00]">Featured</span>
                    ) : (
                      <span className="text-[#64748B]">Standard</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleToggleFeatured(p)}
                        className="cyber-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold"
                      >
                        <Star className="h-3 w-3" />
                        {p.featured ? 'Unfeature' : 'Feature'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteProject(p.id)}
                        aria-label={`Delete ${p.title}`}
                        className="cyber-btn-danger inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
