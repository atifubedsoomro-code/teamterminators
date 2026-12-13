import { useEffect, useState } from 'react';
import { ShieldAlert, Terminal, Unlock } from 'lucide-react';
import { cyberAudio } from '../lib/cyberAudio';
import { displayAuthorName } from '../lib/displayAuthor';
import type { PortfolioProject } from '../types';

interface BreachOverlayProps {
  project: PortfolioProject | null;
  onComplete: (project: PortfolioProject) => void;
  onCancel: () => void;
}

export function BreachOverlay({ project, onComplete, onCancel }: BreachOverlayProps) {
  const [stage, setStage] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!project) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setStage(4);
      setProgress(100);
      const quickTimer = window.setTimeout(() => onComplete(project), 250);
      return () => window.clearTimeout(quickTimer);
    }

    cyberAudio.playBreachSequence();
    setStage(1);
    setProgress(24);

    const t1 = window.setTimeout(() => {
      setStage(2);
      setProgress(58);
    }, 340);

    const t2 = window.setTimeout(() => {
      setStage(3);
      setProgress(86);
    }, 720);

    const t3 = window.setTimeout(() => {
      setStage(4);
      setProgress(100);
    }, 1050);

    const t4 = window.setTimeout(() => {
      onComplete(project);
    }, 1420);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
      window.removeEventListener('keydown', onKey);
    };
  }, [project, onComplete, onCancel]);

  if (!project) return null;

  const granted = stage >= 4;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Simulated system breach sequence"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1120]/88 px-4 backdrop-blur-sm"
    >
      {/* Animated breach scanline */}
      <div
        className={`breach-scanline pointer-events-none fixed inset-x-0 top-0 h-24 opacity-40 ${
          granted
            ? 'bg-gradient-to-b from-transparent via-[#B8FF00]/30 to-transparent'
            : 'bg-gradient-to-b from-transparent via-[#FF2A6D]/35 to-transparent'
        }`}
      />

      {/* Perimeter alert frame */}
      <div
        className={`relative w-full max-w-2xl rounded-2xl border bg-[#151E31] p-6 shadow-2xl transition-colors duration-200 sm:p-8 ${
          granted ? 'border-[#B8FF00]' : 'border-[#FF2A6D]'
        }`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-xl border ${
                granted
                  ? 'border-[#B8FF00]/60 bg-[#B8FF00]/15 text-[#B8FF00]'
                  : 'border-[#FF2A6D]/60 bg-[#FF2A6D]/15 text-[#FF2A6D]'
              }`}
            >
              {granted ? <Unlock className="h-5 w-5" /> : <ShieldAlert className="h-5 w-5" />}
            </div>
            <div>
              <p
                className={`font-mono text-xs font-semibold tracking-wider uppercase ${
                  granted ? 'text-[#B8FF00]' : 'text-[#FF2A6D]'
                }`}
              >
                {granted ? 'Perimeter Unlocked — Access Granted' : 'System Breach Detected'}
              </p>
              <h2
                className="cyber-glitch cyber-glitch-active font-display mt-0.5 text-xl font-bold text-[#F8FAFC] sm:text-2xl"
                data-text={project.title}
              >
                {project.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onComplete(project)}
            className="cyber-btn-secondary whitespace-nowrap px-4 py-2 text-xs font-semibold"
          >
            Enter Now
          </button>
        </div>

        {/* Decryption trace log */}
        <div className="mt-6 rounded-xl border border-[#2A3B5E] bg-[#0F172A] p-4 font-mono text-xs leading-relaxed">
          <div className="flex items-center gap-2 text-[#94A3B8]">
            <Terminal className="h-3.5 w-3.5 text-[#00F0FF]" />
            <span>Target Node: {project.liveUrl}</span>
          </div>
          <div className="mt-3 space-y-1.5">
            <p className={stage >= 1 ? 'text-[#FF2A6D]' : 'text-white/25'}>
              [01] Intercepting perimeter firewall on sector {project.id}...
            </p>
            <p className={stage >= 2 ? 'text-[#00F0FF]' : 'text-white/25'}>
              [02] Bypassing zero-trust gateway · Author: {displayAuthorName(project.authorName)}
            </p>
            <p className={stage >= 3 ? 'text-[#00F0FF]' : 'text-white/25'}>
              [03] Mounting encrypted live viewport &amp; {project.screenshots.length} visual frame(s)...
            </p>
            <p className={stage >= 4 ? 'text-[#B8FF00] font-semibold' : 'text-white/25'}>
              [04] Payload decrypted. Opening interactive inspection environment.
            </p>
          </div>
        </div>

        {/* Progress indicator */}
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between font-mono text-xs text-[#94A3B8]">
            <span>{granted ? 'Handshake complete' : 'Decrypting project payload'}</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-lg bg-[#0F172A]">
            <div
              className={`h-full transition-all duration-300 ${
                granted ? 'bg-[#B8FF00]' : 'bg-[#FF2A6D]'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
