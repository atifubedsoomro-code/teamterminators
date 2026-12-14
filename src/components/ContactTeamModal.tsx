import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Send, X } from 'lucide-react';
import { submitPublicFirestoreInquiry } from '../lib/firestoreStore';
import type { DeveloperRoomProfile } from '../three/developerRooms';
import { PROJECT_CATEGORIES, type ClientInquiry, type InquiryScope } from '../types';

export interface ContactModalDefaults {
  serviceScope?: InquiryScope;
  preferredDeveloperId?: string;
  preferredDeveloperName?: string;
  contextLabel?: string;
}

interface ContactTeamModalProps {
  open: boolean;
  defaults?: ContactModalDefaults | null;
  developers: DeveloperRoomProfile[];
  onClose: () => void;
}

const INQUIRY_SCOPES: InquiryScope[] = ['Full Team Retainer', ...PROJECT_CATEGORIES];
const BUDGET_OPTIONS = [
  'Under $2,500',
  '$2,500 – $7,500',
  '$7,500 – $20,000',
  '$20,000+',
  'Flexible / Discuss',
];
const TIMELINE_OPTIONS = ['ASAP (2–4 weeks)', '1–2 months', 'Quarterly roadmap', 'Ongoing'];

export function ContactTeamModal({
  open,
  defaults,
  developers,
  onClose,
}: ContactTeamModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [company, setCompany] = useState('');
  const [serviceScope, setServiceScope] = useState<InquiryScope>('Full Team Retainer');
  const [preferredDeveloperId, setPreferredDeveloperId] = useState('');
  const [budgetRange, setBudgetRange] = useState('$2,500 – $7,500');
  const [timeline, setTimeline] = useState('1–2 months');
  const [projectBrief, setProjectBrief] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState<ClientInquiry | null>(null);

  useEffect(() => {
    if (!open) return;
    setServiceScope(defaults?.serviceScope ?? 'Full Team Retainer');
    setPreferredDeveloperId(defaults?.preferredDeveloperId ?? '');
    setProjectBrief(
      defaults?.contextLabel ? `Inquiry regarding ${defaults.contextLabel}: ` : '',
    );
    setError('');
    setSubmitted(null);
  }, [open, defaults]);

  useEffect(() => {
    if (!open) return;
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
  }, [open, onClose]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    const matchedDev = developers.find((d) => d.id === preferredDeveloperId);
    const preferredDeveloperName =
      matchedDev?.fullName || defaults?.preferredDeveloperName || '';

    const payload = {
      clientName,
      clientEmail,
      company,
      serviceScope,
      preferredDeveloperId: preferredDeveloperId || '',
      preferredDeveloperName,
      budgetRange,
      timeline,
      projectBrief,
    };

    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { inquiry?: ClientInquiry; error?: string };
      if (!res.ok || !data.inquiry) {
        setError(data.error || 'Could not send your inquiry. Please check the fields.');
        return;
      }

      void submitPublicFirestoreInquiry(data.inquiry.id, payload);
      setSubmitted(data.inquiry);
    } catch {
      setError('Network error sending inquiry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Start a project with Team Terminators"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060913]/85 p-4 backdrop-blur-sm sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-studio-card flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-white/[0.14] shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-6 py-5">
          <div>
            <p className="font-mono text-xs text-[#38BDF8] uppercase">Work With Team Terminators</p>
            <h2 className="font-display mt-1 text-xl font-bold text-[#F8FAFC] sm:text-2xl">
              Start a Project
            </h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close inquiry modal"
            className="cyber-icon-btn inline-flex h-9 w-9 shrink-0 items-center justify-center text-[#CBD5E1] hover:text-[#38BDF8]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {submitted ? (
            <div className="py-6 text-center">
              <CheckCircle2 className="mx-auto h-11 w-11 text-[#34D399]" />
              <h3 className="font-display mt-4 text-xl font-bold text-white">
                Project Brief Received
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#CBD5E1]">
                Thank you, {submitted.clientName}. Your {submitted.serviceScope} brief has been routed
                to Team Lead Atif Ubed and our engineering roster.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="cyber-btn-primary mt-6 rounded-full px-6 py-2.5 text-xs font-bold"
              >
                Back to Portfolio
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="rounded-2xl border border-[#F43F5E]/50 bg-[#F43F5E]/15 px-4 py-3 text-xs font-medium text-[#FDA4AF]"
                >
                  {error}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="inqName" className="block text-xs font-medium text-[#CBD5E1]">
                    Your Name
                  </label>
                  <input
                    id="inqName"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="inqEmail" className="block text-xs font-medium text-[#CBD5E1]">
                    Work Email
                  </label>
                  <input
                    id="inqEmail"
                    type="email"
                    required
                    maxLength={160}
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="alex@company.com"
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="inqCompany" className="block text-xs font-medium text-[#CBD5E1]">
                    Company / Studio (Optional)
                  </label>
                  <input
                    id="inqCompany"
                    type="text"
                    maxLength={100}
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Acme Labs"
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="inqScope" className="block text-xs font-medium text-[#CBD5E1]">
                    Service Scope
                  </label>
                  <select
                    id="inqScope"
                    value={serviceScope}
                    onChange={(e) => setServiceScope(e.target.value as InquiryScope)}
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  >
                    {INQUIRY_SCOPES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="inqDev" className="block text-xs font-medium text-[#CBD5E1]">
                    Preferred Engineer
                  </label>
                  <select
                    id="inqDev"
                    value={preferredDeveloperId}
                    onChange={(e) => setPreferredDeveloperId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-3 py-2.5 text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  >
                    <option value="">Entire Team / Lead Match</option>
                    {developers.map((dev) => (
                      <option key={dev.id} value={dev.id}>
                        {dev.fullName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="inqBudget" className="block text-xs font-medium text-[#CBD5E1]">
                    Budget Range
                  </label>
                  <select
                    id="inqBudget"
                    value={budgetRange}
                    onChange={(e) => setBudgetRange(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-3 py-2.5 text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  >
                    {BUDGET_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="inqTimeline" className="block text-xs font-medium text-[#CBD5E1]">
                    Target Timeline
                  </label>
                  <select
                    id="inqTimeline"
                    value={timeline}
                    onChange={(e) => setTimeline(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-3 py-2.5 text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  >
                    {TIMELINE_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="inqBrief" className="block text-xs font-medium text-[#CBD5E1]">
                  Project Goals &amp; Architecture Notes
                </label>
                <textarea
                  id="inqBrief"
                  required
                  minLength={15}
                  maxLength={2000}
                  rows={4}
                  value={projectBrief}
                  onChange={(e) => setProjectBrief(e.target.value)}
                  placeholder="Describe what you want to build, key integrations, and success criteria..."
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="cyber-btn-secondary rounded-full px-5 py-2.5 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="cyber-btn-primary inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-bold disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {submitting ? 'Sending Brief...' : 'Send Project Inquiry'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
