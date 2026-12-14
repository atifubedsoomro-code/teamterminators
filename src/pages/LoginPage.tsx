import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { user, status, loginWithCredentials, claimAdminPasscode } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [claimConfirmPassword, setClaimConfirmPassword] = useState('');
  const [claimMode, setClaimMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      navigate(user.role === 'admin' ? '/admin' : '/studio', { replace: true });
    }
  }, [user, navigate]);

  const showFirstRunClaim =
    status && !status.adminClaimed && !status.adminConfiguredViaEnv;

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const res = await loginWithCredentials(email, password);
    setSubmitting(false);
    if (!res.ok) {
      if (res.needsClaim) {
        setClaimMode(true);
      }
      setError(res.error || 'Unable to sign in.');
    }
  }

  async function handleClaim(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (claimPassword.length < 8) {
      setError('Passcode must be at least 8 characters.');
      return;
    }
    if (claimPassword !== claimConfirmPassword) {
      setError('Passcode and Confirm Passcode do not match.');
      return;
    }
    setSubmitting(true);
    const adminEmail = status?.adminEmail || 'atifubedsoomro@gmail.com';
    const res = await claimAdminPasscode(adminEmail, claimPassword, claimConfirmPassword);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Could not initialize admin passcode.');
    }
  }

  return (
    <div className="relative z-10 mx-auto max-w-xl px-6 py-16 lg:px-10">
      <div className="rounded-2xl border border-[#314468] bg-[#151E31] p-8 shadow-xl sm:p-10">
        <p className="font-mono text-xs text-[#00F0FF] uppercase">Member Portal</p>
        <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#F8FAFC]">
          Sign In to Team Terminators
        </h1>

        {error && (
          <div
            role="alert"
            className="mt-6 rounded-xl border border-[#FF2A6D]/60 bg-[#FF2A6D]/15 px-4 py-3 text-xs font-medium text-[#FDA4AF]"
          >
            {error}
          </div>
        )}

        {showFirstRunClaim && (
          <div className="mt-6 rounded-xl border border-[#00F0FF]/40 bg-[#0F172A] p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#00F0FF]">
                <ShieldCheck className="h-4 w-4" />
                <span>Lead Admin Setup ({status.adminEmail})</span>
              </div>
              <button
                type="button"
                onClick={() => setClaimMode((prev) => !prev)}
                className="text-xs font-medium text-[#F8FAFC] underline underline-offset-4 hover:text-[#00F0FF]"
              >
                {claimMode ? 'Standard Login' : 'Set Admin Passcode'}
              </button>
            </div>
          </div>
        )}

        {claimMode && showFirstRunClaim ? (
          <form onSubmit={handleClaim} className="mt-6 space-y-5">
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1]">
                Lead Admin Email
              </label>
              <input
                type="email"
                readOnly
                value={status.adminEmail}
                className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 font-mono text-sm text-[#94A3B8]"
              />
            </div>
            <div>
              <label htmlFor="claimPassword" className="block text-xs font-medium text-[#CBD5E1]">
                New Admin Passcode (min 8 characters)
              </label>
              <input
                id="claimPassword"
                type="password"
                required
                minLength={8}
                maxLength={128}
                value={claimPassword}
                onChange={(e) => setClaimPassword(e.target.value)}
                placeholder="Create Admin passcode"
                className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] focus:border-[#00F0FF] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="claimConfirmPassword"
                className="block text-xs font-medium text-[#CBD5E1]"
              >
                Confirm Admin Passcode
              </label>
              <input
                id="claimConfirmPassword"
                type="password"
                required
                minLength={8}
                maxLength={128}
                value={claimConfirmPassword}
                onChange={(e) => setClaimConfirmPassword(e.target.value)}
                placeholder="Re-enter Admin passcode"
                className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] focus:border-[#00F0FF] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="cyber-btn-primary inline-flex w-full items-center justify-center gap-2 px-6 py-3 text-sm font-bold disabled:opacity-50"
            >
              <KeyRound className="h-4 w-4" />
              {submitting ? 'Claiming Admin Access...' : 'Claim & Sign In as Admin'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="mt-6 space-y-5">
            <div>
              <label htmlFor="loginEmail" className="block text-xs font-medium text-[#CBD5E1]">
                Email Address
              </label>
              <input
                id="loginEmail"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin or member email"
                className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00F0FF] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="loginPassword" className="block text-xs font-medium text-[#CBD5E1]">
                Password
              </label>
              <input
                id="loginPassword"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="mt-2 w-full rounded-xl border border-[#2A3B5E] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00F0FF] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="cyber-btn-primary inline-flex w-full items-center justify-center gap-2 px-6 py-3 text-sm font-bold disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" />
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>
        )}

        <div className="mt-8 border-t border-[#263552] pt-5 text-center text-xs text-[#94A3B8]">
          Not on the team yet?{' '}
          <Link to="/register" className="font-semibold text-[#00F0FF] hover:underline">
            Register as a New Team Member
          </Link>
        </div>
      </div>
    </div>
  );
}
