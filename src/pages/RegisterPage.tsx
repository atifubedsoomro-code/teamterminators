import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Send, Shield } from 'lucide-react';

export function RegisterPage() {
  const [fullName, setFullName] = useState('');
  const [codename, setCodename] = useState('');
  const [email, setEmail] = useState('');
  const [specialty, setSpecialty] = useState('Full-Stack Engineering');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [motivation, setMotivation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const resp = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          codename,
          email,
          specialty,
          portfolioUrl,
          motivation,
        }),
      });
      const data = (await resp.json()) as { error?: string };
      if (!resp.ok) {
        setError(data.error || 'Could not submit registration request.');
        return;
      }
      setSubmittedEmail(email.trim());
    } catch {
      setError('Network error submitting your application. Please retry.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative z-10 mx-auto max-w-4xl px-6 py-16 lg:px-10">
      <div className="rounded-2xl border border-[#314468] bg-[#151E31] p-8 shadow-xl sm:p-10">
        <p className="font-mono text-xs text-[#00F0FF] uppercase">Team Onboarding</p>
        <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-balance text-[#F8FAFC] sm:text-4xl">
          Register as a Team Terminator Member
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#CBD5E1]">
          Requests go directly to the{' '}
          <strong className="text-[#F8FAFC]">Team Lead</strong>. Once approved, you receive login
          credentials and team guidelines via email.
        </p>

        {submittedEmail ? (
          <div className="mt-8 rounded-xl border border-[#B8FF00]/50 bg-[#B8FF00]/10 p-6">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[#B8FF00]" />
              <div>
                <h2 className="font-display text-xl font-bold text-[#F8FAFC]">
                  Application Sent to Team Lead
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
                  Your request for <span className="font-mono text-[#00F0FF]">{submittedEmail}</span>{' '}
                  is awaiting approval.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    to="/"
                    className="cyber-btn-primary px-5 py-2.5 text-xs font-bold"
                  >
                    Back to Portfolio
                  </Link>
                  <Link
                    to="/login"
                    className="cyber-btn-secondary px-5 py-2.5 text-xs font-semibold"
                  >
                    Member Login
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8 space-y-6">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#FF2A6D]/60 bg-[#FF2A6D]/15 px-4 py-3 text-xs font-medium text-[#FDA4AF]"
              >
                {error}
              </div>
            )}

            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <label htmlFor="fullName" className="block text-xs font-medium text-[#CBD5E1]">
                  Full Name
                </label>
                <input
                  id="fullName"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Sara Khan"
                  className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00F0FF] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="codename" className="block text-xs font-medium text-[#CBD5E1]">
                  Preferred Codename
                </label>
                <input
                  id="codename"
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={codename}
                  onChange={(e) => setCodename(e.target.value)}
                  placeholder="e.g. VORTEX-7"
                  className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00F0FF] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <label htmlFor="email" className="block text-xs font-medium text-[#CBD5E1]">
                  Email Address
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  maxLength={160}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00F0FF] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="specialty" className="block text-xs font-medium text-[#CBD5E1]">
                  Primary Specialty
                </label>
                <select
                  id="specialty"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] focus:border-[#00F0FF] focus:outline-none"
                >
                  <option value="Full-Stack Engineering">Full-Stack Engineering</option>
                  <option value="3D & WebGL Graphics">3D &amp; WebGL Graphics</option>
                  <option value="Cybersecurity & Zero-Trust">Cybersecurity &amp; Zero-Trust</option>
                  <option value="AI & Autonomous Systems">AI &amp; Autonomous Systems</option>
                  <option value="UI / Product Architecture">UI / Product Architecture</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="portfolioUrl" className="block text-xs font-medium text-[#CBD5E1]">
                GitHub or Portfolio URL (Optional)
              </label>
              <input
                id="portfolioUrl"
                type="url"
                maxLength={500}
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder="https://github.com/username"
                className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00F0FF] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="motivation" className="block text-xs font-medium text-[#CBD5E1]">
                Engineering Experience
              </label>
              <textarea
                id="motivation"
                required
                minLength={10}
                maxLength={1500}
                rows={4}
                value={motivation}
                onChange={(e) => setMotivation(e.target.value)}
                placeholder="Describe systems you have shipped and your core stack..."
                className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00F0FF] focus:outline-none"
              />
            </div>

            <div className="flex flex-col justify-between gap-4 border-t border-[#263552] pt-6 sm:flex-row sm:items-center">
              <p className="flex items-center gap-2 text-xs text-[#94A3B8]">
                <Shield className="h-4 w-4 text-[#00F0FF]" />
                Reviewed directly by Team Lead Admin
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="cyber-btn-primary inline-flex items-center justify-center gap-2 whitespace-nowrap px-6 py-3 text-sm font-bold disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {submitting ? 'Submitting...' : 'Submit Registration'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
