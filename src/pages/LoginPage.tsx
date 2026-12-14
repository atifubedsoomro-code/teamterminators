import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { user, authReady, status, loginWithCredentials, claimAdminPasscode } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [claimPassword, setClaimPassword] = useState('');
  const [claimConfirmPassword, setClaimConfirmPassword] = useState('');
  const [claimMode, setClaimMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authReady && user) {
      navigate(user.role === 'admin' ? '/admin' : '/studio', { replace: true });
    }
  }, [authReady, user, navigate]);

  const showFirstRunClaim =
    status && !status.adminClaimed && !status.adminConfiguredViaEnv;

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const res = await loginWithCredentials(email, password, rememberMe);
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
    const res = await claimAdminPasscode(
      adminEmail,
      claimPassword,
      claimConfirmPassword,
      rememberMe,
    );
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Could not initialize admin passcode.');
    }
  }

  if (!authReady) {
    return (
      <div className="relative z-10 mx-auto max-w-xl px-6 py-16 lg:px-10">
        <div className="glass-studio-card rounded-2xl p-8 text-sm text-[#9FB0CA] sm:p-10">
          Checking saved session...
        </div>
      </div>
    );
  }

  return (
    <div className="relative z-10 mx-auto max-w-xl px-6 py-16 lg:px-10">
      <div className="glass-studio-card rounded-2xl p-8 sm:p-10">
        <p className="font-mono text-xs text-[#38BDF8] uppercase">Member Portal</p>
        <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#F8FAFC]">
          Sign In to Team Terminators
        </h1>

        {error && (
          <div
            role="alert"
            className="mt-6 rounded-xl border border-[#F43F5E]/60 bg-[#F43F5E]/15 px-4 py-3 text-xs font-medium text-[#FDA4AF]"
          >
            {error}
          </div>
        )}

        {showFirstRunClaim && (
          <div className="mt-6 rounded-xl border border-[#38BDF8]/35 bg-white/[0.04] p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#38BDF8]">
                <ShieldCheck className="h-4 w-4" />
                <span>Lead Admin Setup ({status.adminEmail})</span>
              </div>
              <button
                type="button"
                onClick={() => setClaimMode((prev) => !prev)}
                className="text-xs font-medium text-[#F8FAFC] underline underline-offset-4 hover:text-[#38BDF8]"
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
                className="mt-2 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-4 py-2.5 font-mono text-sm text-[#9FB0CA]"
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
                className="mt-2 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-4 py-2.5 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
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
                className="mt-2 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-4 py-2.5 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#CBD5E1] select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-white/25 bg-[#060A13] accent-[#38BDF8]"
              />
              <span>Keep me signed in on this device (30 days)</span>
            </label>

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
                className="mt-2 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-4 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#38BDF8] focus:outline-none"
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
                className="mt-2 w-full rounded-xl border border-white/15 bg-[#060A13]/65 px-4 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#38BDF8] focus:outline-none"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#CBD5E1] select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-white/25 bg-[#060A13] accent-[#38BDF8]"
              />
              <span>Remember login and keep me signed in (30 days)</span>
            </label>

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

        <div className="mt-7 border-t border-white/10 pt-5 text-center">
          <p className="text-xs text-[#9FB0CA]">New to Team Terminators?</p>
          <Link
            to="/register"
            className="mt-3 inline-flex w-full items-center justify-center rounded-full border border-white/15 bg-white/[0.05] px-5 py-2.5 text-xs font-semibold text-[#E2E8F0] transition-colors hover:border-[#38BDF8]/55 hover:bg-white/[0.09] hover:text-white"
          >
            Register New Developer
          </Link>
        </div>
      </div>
    </div>
  );
}
