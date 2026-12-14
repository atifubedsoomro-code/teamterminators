import React, { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  KeyRound,
  Lock,
  Save,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { compressProfileImage } from '../lib/imageUpload';
import type { AuthUser, ProfileResponse, PublicProfile } from '../types';

const ACCENT_PRESETS = [
  { label: 'Cyan', hex: '#00F0FF' },
  { label: 'Sky', hex: '#38BDF8' },
  { label: 'Emerald', hex: '#34D399' },
  { label: 'Violet', hex: '#A78BFA' },
  { label: 'Amber', hex: '#F59E0B' },
  { label: 'Rose', hex: '#F472B6' },
];

interface ProfileSettingsPanelProps {
  onProfileSaved?: () => void;
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export function ProfileSettingsPanel({ onProfileSaved }: ProfileSettingsPanelProps) {
  const { user, token, status, updateSession } = useAuth();

  const [loading, setLoading] = useState(true);
  const [completionPercent, setCompletionPercent] = useState(0);
  const [missingFields, setMissingFields] = useState<string[]>([]);

  const [fullName, setFullName] = useState('');
  const [codename, setCodename] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [location, setLocation] = useState('');
  const [tagline, setTagline] = useState('');
  const [bio, setBio] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [github, setGithub] = useState('');
  const [linkedin, setLinkedin] = useState('');
  const [website, setWebsite] = useState('');
  const [accent, setAccent] = useState('#00F0FF');

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileError, setProfileError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const hydrateFromProfile = useCallback((p: PublicProfile, pct: number, missing: string[]) => {
    setFullName(p.fullName || '');
    setCodename(p.codename || '');
    setSpecialty(p.specialty || '');
    setLocation(p.location || '');
    setTagline(p.tagline || '');
    setBio(p.bio || '');
    setSkillsText((p.skills || []).join(', '));
    setPhotoURL(p.photoURL || '');
    setGithub(p.github || '');
    setLinkedin(p.linkedin || '');
    setWebsite(p.website || '');
    setAccent(p.accent || '#00F0FF');
    setCompletionPercent(pct);
    setMissingFields(missing);
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    void (async () => {
      try {
        const res = await fetch('/api/profile', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!active) return;
        if (res.ok) {
          const data = (await res.json()) as ProfileResponse;
          hydrateFromProfile(data.profile, data.completionPercent, data.missingFields || []);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token, hydrateFromProfile]);

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProfileError('');
    try {
      const compressed = await compressProfileImage(file, 256);
      setPhotoURL(compressed);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setProfileError('');
    setProfileMsg('');
    setSavingProfile(true);

    const skills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);

    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fullName,
          codename,
          specialty,
          location,
          tagline,
          bio,
          skills,
          photoURL,
          github,
          linkedin,
          website,
          accent,
        }),
      });
      const data = (await res.json()) as ProfileResponse & {
        token?: string;
        user?: AuthUser;
        error?: string;
      };
      if (!res.ok) {
        setProfileError(data.error || 'Could not update profile.');
        return;
      }
      if (data.token && data.user) {
        updateSession(data.token, data.user);
      }
      hydrateFromProfile(data.profile, data.completionPercent, data.missingFields || []);
      setProfileMsg('Profile updated across the portfolio and your 3D floor.');
      onProfileSaved?.();
    } catch {
      setProfileError('Network error saving profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setPasswordError('');
    setPasswordMsg('');

    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and Confirm New Password do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch('/api/profile/password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const data = (await res.json()) as { updated?: boolean; error?: string };
      if (!res.ok) {
        setPasswordError(data.error || 'Could not update password.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMsg('Password updated successfully.');
    } catch {
      setPasswordError('Network error updating password.');
    } finally {
      setSavingPassword(false);
    }
  }

  const adminLockedByEnv = user?.role === 'admin' && Boolean(status?.adminConfiguredViaEnv);

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#314468] bg-[#151E31] p-8 text-sm text-[#94A3B8]">
        Loading your developer profile...
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* Main Profile Form */}
      <div className="space-y-6 rounded-2xl border border-[#314468] bg-[#151E31] p-6 shadow-xl sm:p-8 lg:col-span-8">
        {/* Completion Bar */}
        <div className="rounded-xl border border-[#2A3B5E] bg-[#0F172A] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
              <UserCheck className="h-4 w-4 text-[#00F0FF]" />
              <span>Profile Completion</span>
            </div>
            <span className="font-mono text-xs font-bold text-[#00F0FF]">
              {completionPercent}%
            </span>
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#1E2B45]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#00F0FF] to-[#B8FF00] transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, completionPercent))}%` }}
            />
          </div>
          {missingFields.length > 0 ? (
            <p className="mt-2.5 text-xs text-[#94A3B8]">
              Remaining to reach 100%: {missingFields.join(' · ')}
            </p>
          ) : (
            <p className="mt-2.5 text-xs text-[#B8FF00]">
              Profile complete. All portfolio details are visible on your 3D floor and Team card.
            </p>
          )}
        </div>

        {profileError && (
          <div
            role="alert"
            className="rounded-xl border border-[#FF2A6D]/60 bg-[#FF2A6D]/15 px-4 py-3 text-xs font-medium text-[#FDA4AF]"
          >
            {profileError}
          </div>
        )}

        {profileMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-[#B8FF00]/60 bg-[#B8FF00]/10 px-4 py-3 text-xs font-medium text-[#B8FF00]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{profileMsg}</span>
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="space-y-6">
          {/* Avatar Uploader */}
          <div className="flex flex-col gap-4 rounded-xl border border-[#2A3B5E] bg-[#0F172A] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-[#314468] bg-[#151E31]">
                {photoURL ? (
                  <img
                    src={photoURL}
                    alt={fullName || 'Profile avatar'}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-display text-xl font-bold text-[#00F0FF]">
                    {getInitials(fullName || 'TT')}
                  </div>
                )}
              </div>
              <div>
                <p className="text-sm font-semibold text-[#F8FAFC]">Profile Picture</p>
                <p className="mt-0.5 text-xs text-[#94A3B8]">
                  Automatically cropped and compressed to a fast 256×256 JPEG.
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
                  onChange={handleAvatarChange}
                  className="sr-only"
                />
              </label>
              {photoURL && (
                <button
                  type="button"
                  onClick={() => setPhotoURL('')}
                  className="cyber-btn-danger inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="profFullName" className="block text-xs font-medium text-[#CBD5E1]">
                Full Name
              </label>
              <input
                id="profFullName"
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] focus:border-[#00F0FF] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="profCodename" className="block text-xs font-medium text-[#CBD5E1]">
                Display Title / Handle
              </label>
              <input
                id="profCodename"
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={codename}
                onChange={(e) => setCodename(e.target.value)}
                className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] focus:border-[#00F0FF] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="profSpecialty" className="block text-xs font-medium text-[#CBD5E1]">
                Role / Specialty
              </label>
              <input
                id="profSpecialty"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] focus:border-[#00F0FF] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="profLocation" className="block text-xs font-medium text-[#CBD5E1]">
                Location
              </label>
              <input
                id="profLocation"
                type="text"
                maxLength={80}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Karachi, Pakistan · Remote"
                className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00F0FF] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="profTagline" className="block text-xs font-medium text-[#CBD5E1]">
              Headline / Tagline
            </label>
            <input
              id="profTagline"
              type="text"
              maxLength={200}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="e.g. Designing resilient TypeScript APIs and WebGL interfaces"
              className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00F0FF] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="profBio" className="block text-xs font-medium text-[#CBD5E1]">
              Developer Bio
            </label>
            <textarea
              id="profBio"
              rows={4}
              maxLength={1500}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Share your engineering focus, shipped systems, and architecture approach..."
              className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00F0FF] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="profSkills" className="block text-xs font-medium text-[#CBD5E1]">
              Core Skills (comma separated, up to 12)
            </label>
            <input
              id="profSkills"
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="TypeScript, React, Three.js, Node.js, Firebase"
              className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 font-mono text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00F0FF] focus:outline-none"
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-3">
            <div>
              <label htmlFor="profGithub" className="block text-xs font-medium text-[#CBD5E1]">
                GitHub URL
              </label>
              <input
                id="profGithub"
                type="url"
                maxLength={300}
                value={github}
                onChange={(e) => setGithub(e.target.value)}
                placeholder="https://github.com/..."
                className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-3.5 py-2.5 font-mono text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00F0FF] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="profLinkedin" className="block text-xs font-medium text-[#CBD5E1]">
                LinkedIn URL
              </label>
              <input
                id="profLinkedin"
                type="url"
                maxLength={300}
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
                placeholder="https://linkedin.com/in/..."
                className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-3.5 py-2.5 font-mono text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00F0FF] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="profWebsite" className="block text-xs font-medium text-[#CBD5E1]">
                Website / Portfolio
              </label>
              <input
                id="profWebsite"
                type="url"
                maxLength={300}
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://..."
                className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-3.5 py-2.5 font-mono text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00F0FF] focus:outline-none"
              />
            </div>
          </div>

          {/* Room Accent Selector */}
          <div>
            <span className="block text-xs font-medium text-[#CBD5E1]">
              3D Floor Accent Lighting
            </span>
            <div className="mt-2.5 flex flex-wrap gap-2.5">
              {ACCENT_PRESETS.map((preset) => {
                const selected = accent.toLowerCase() === preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => setAccent(preset.hex)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? 'border-[#F8FAFC] bg-[#1E2E4D] text-[#F8FAFC]'
                        : 'border-[#2A3B5E] bg-[#0F172A] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-sm"
                      style={{ backgroundColor: preset.hex }}
                      aria-hidden="true"
                    />
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="cyber-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm font-bold disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {savingProfile ? 'Saving Profile...' : 'Save Profile Changes'}
          </button>
        </form>
      </div>

      {/* Password Update Card */}
      <div className="lg:col-span-4">
        <div className="rounded-2xl border border-[#314468] bg-[#151E31] p-6 shadow-xl">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#00F0FF]" />
            <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
              Security &amp; Password
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
            Update your sign-in password anytime. Passwords must be at least 8 characters.
          </p>

          {adminLockedByEnv ? (
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#2A3B5E] bg-[#0F172A] p-4 text-xs text-[#CBD5E1]">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#00F0FF]" />
              <span>
                The Lead Admin passcode is managed by the server environment configuration.
              </span>
            </div>
          ) : (
            <form onSubmit={handleChangePassword} className="mt-5 space-y-4">
              {passwordError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#FF2A6D]/60 bg-[#FF2A6D]/15 px-3.5 py-2.5 text-xs font-medium text-[#FDA4AF]"
                >
                  {passwordError}
                </div>
              )}
              {passwordMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-[#B8FF00]/60 bg-[#B8FF00]/10 px-3.5 py-2.5 text-xs font-medium text-[#B8FF00]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{passwordMsg}</span>
                </div>
              )}

              <div>
                <label htmlFor="curPass" className="block text-xs font-medium text-[#CBD5E1]">
                  Current Password
                </label>
                <input
                  id="curPass"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-3.5 py-2 text-sm text-[#F8FAFC] focus:border-[#00F0FF] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="newPass" className="block text-xs font-medium text-[#CBD5E1]">
                  New Password (min 8 chars)
                </label>
                <input
                  id="newPass"
                  type="password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-3.5 py-2 text-sm text-[#F8FAFC] focus:border-[#00F0FF] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="confNewPass" className="block text-xs font-medium text-[#CBD5E1]">
                  Confirm New Password
                </label>
                <input
                  id="confNewPass"
                  type="password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-3.5 py-2 text-sm text-[#F8FAFC] focus:border-[#00F0FF] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingPassword}
                className="cyber-btn-secondary w-full px-4 py-2.5 text-xs font-semibold disabled:opacity-50"
              >
                {savingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
