import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, CheckCircle2, Send, Shield, Trash2 } from 'lucide-react';
import { compressProfileImage } from '../lib/imageUpload';

export function RegisterPage() {
  const [fullName, setFullName] = useState('');
  const [codename, setCodename] = useState('');
  const [email, setEmail] = useState('');
  const [specialty, setSpecialty] = useState('Full-Stack Engineering');
  const [location, setLocation] = useState('');
  const [tagline, setTagline] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [motivation, setMotivation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const passwordsMismatch = Boolean(confirmPassword && password !== confirmPassword);

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      const compressed = await compressProfileImage(file, 256);
      setPhotoURL(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const resp = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          codename: codename.trim() || fullName.trim(),
          email,
          specialty,
          location,
          tagline,
          photoURL,
          portfolioUrl,
          password,
          confirmPassword,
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
        <p className="font-mono text-xs text-[#00F0FF] uppercase">Developer Onboarding</p>
        <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-balance text-[#F8FAFC] sm:text-4xl">
          Register as a Team Terminators Developer
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#CBD5E1]">
          Choose your own account password now. Once the{' '}
          <strong className="text-[#F8FAFC]">Team Lead</strong> approves your profile, your floor
          appears in the 3D building and you can sign in immediately with your chosen credentials.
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
                  is awaiting review. Once approved, sign in using your email and the password you
                  created here.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link to="/" className="cyber-btn-primary px-5 py-2.5 text-xs font-bold">
                    Back to Portfolio
                  </Link>
                  <Link to="/login" className="cyber-btn-secondary px-5 py-2.5 text-xs font-semibold">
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

            {/* Optional Profile Picture */}
            <div className="flex flex-col gap-4 rounded-xl border border-[#2A3B5E] bg-[#0F172A] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-[#314468] bg-[#151E31]">
                  {photoURL ? (
                    <img
                      src={photoURL}
                      alt="Profile preview"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-mono text-xs text-[#64748B]">
                      Photo
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#F8FAFC]">Profile Picture (Optional)</p>
                  <p className="mt-0.5 text-xs text-[#94A3B8]">
                    Shown on the Team directory and your interactive 3D developer profile.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="cyber-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3.5 py-2 text-xs font-semibold">
                  <Camera className="h-3.5 w-3.5 text-[#00F0FF]" />
                  <span>Upload Photo</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleAvatarUpload}
                    className="sr-only"
                  />
                </label>
                {photoURL && (
                  <button
                    type="button"
                    onClick={() => setPhotoURL('')}
                    className="cyber-btn-danger inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                )}
              </div>
            </div>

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
                  Display Handle / Title (Optional)
                </label>
                <input
                  id="codename"
                  type="text"
                  maxLength={60}
                  value={codename}
                  onChange={(e) => setCodename(e.target.value)}
                  placeholder="Defaults to your Full Name"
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

            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <label htmlFor="regPassword" className="block text-xs font-medium text-[#CBD5E1]">
                  Create Password (min 8 characters)
                </label>
                <input
                  id="regPassword"
                  type="password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter a strong password"
                  className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00F0FF] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="regConfirmPassword"
                  className="block text-xs font-medium text-[#CBD5E1]"
                >
                  Confirm Password
                </label>
                <input
                  id="regConfirmPassword"
                  type="password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className={`mt-2 w-full rounded-xl border bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none ${
                    passwordsMismatch
                      ? 'border-[#FF2A6D] focus:border-[#FF2A6D]'
                      : 'border-[#2A3B5E] focus:border-[#00F0FF]'
                  }`}
                />
                {passwordsMismatch && (
                  <p className="mt-1.5 text-xs text-[#FDA4AF]">Passwords do not match.</p>
                )}
              </div>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <label htmlFor="location" className="block text-xs font-medium text-[#CBD5E1]">
                  Location (Optional)
                </label>
                <input
                  id="location"
                  type="text"
                  maxLength={80}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Lahore · Remote"
                  className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00F0FF] focus:outline-none"
                />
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
            </div>

            <div>
              <label htmlFor="tagline" className="block text-xs font-medium text-[#CBD5E1]">
                Headline / Role Tagline (Optional)
              </label>
              <input
                id="tagline"
                type="text"
                maxLength={200}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="e.g. Building responsive TypeScript web apps and 3D interfaces"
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
                disabled={submitting || passwordsMismatch}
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
