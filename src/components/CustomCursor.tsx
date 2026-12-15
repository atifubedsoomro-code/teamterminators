import { useEffect, useRef, useState } from 'react';

type CursorMode = 'default' | 'action' | 'target' | 'text';

export function CustomCursor({ breachActive: _breachActive = false }: { breachActive?: boolean }) {
  const outerRef = useRef<HTMLDivElement>(null);
  const coreRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState<CursorMode>('default');
  const [hiddenOverLiveFrame, setHiddenOverLiveFrame] = useState(false);
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reducedMotion) {
      return;
    }

    setEnabled(true);
    document.body.classList.add('custom-cursor-active');

    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 2;
    let currentX = targetX;
    let currentY = targetY;
    let currentAngle = 0;
    let lastMode: CursorMode = 'default';
    let lastHidden = false;
    let visible = false;
    let rafId = 0;

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        currentX = targetX;
        currentY = targetY;
        visible = true;
      }

      if (coreRef.current) {
        coreRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
      }

      const el = e.target as HTMLElement | null;
      const overLive = Boolean(el?.closest('iframe, [data-live-wall="true"]'));
      if (overLive !== lastHidden) {
        lastHidden = overLive;
        setHiddenOverLiveFrame(overLive);
      }

      let nextMode: CursorMode = 'default';
      if (el?.closest('input:not([type="checkbox"]):not([type="radio"]):not([type="submit"]), textarea')) {
        nextMode = 'text';
      } else if (el?.closest('a, button, select, summary, [role="button"], [role="tab"]')) {
        nextMode = 'action';
      } else if (el?.closest('[data-cursor="target"]')) {
        nextMode = 'target';
      }

      if (nextMode !== lastMode) {
        lastMode = nextMode;
        setMode(nextMode);
      }
    };

    const onLeaveWindow = () => {
      lastHidden = true;
      setHiddenOverLiveFrame(true);
    };

    const onEnterWindow = () => {
      lastHidden = false;
      setHiddenOverLiveFrame(false);
    };

    const onDown = () => setPressed(true);
    const onUp = () => setPressed(false);

    const animate = () => {
      currentX += (targetX - currentX) * 0.24;
      currentY += (targetY - currentY) * 0.24;
      const targetAngle =
        lastMode === 'action' ? 45 : lastMode === 'target' ? 90 : 0;
      currentAngle += (targetAngle - currentAngle) * 0.16;

      if (outerRef.current) {
        outerRef.current.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) rotate(${currentAngle.toFixed(1)}deg)`;
      }
      rafId = requestAnimationFrame(animate);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeaveWindow, { passive: true });
    document.addEventListener('mouseenter', onEnterWindow, { passive: true });
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      document.body.classList.remove('custom-cursor-active');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseleave', onLeaveWindow);
      document.removeEventListener('mouseenter', onEnterWindow);
    };
  }, []);

  if (!enabled || hiddenOverLiveFrame) return null;

  const isAction = mode === 'action';
  const isTarget = mode === 'target';
  const isText = mode === 'text';

  const scaleClass = pressed
    ? 'scale-[0.76]'
    : isTarget
      ? 'scale-[1.4]'
      : isAction
        ? 'scale-[1.24]'
        : isText
          ? 'scale-[0.65] opacity-40'
          : 'scale-100';

  const strokeColor = isAction
    ? '#F3D396'
    : isTarget
      ? '#3EB489'
      : 'rgba(226, 185, 111, 0.72)';

  return (
    <div className="pointer-events-none fixed inset-0 z-[9999]" aria-hidden="true">
      {/* Trailing Observatory Astrolabe Reticle */}
      <div
        ref={outerRef}
        className="fixed top-0 left-0 -ml-5 -mt-5 will-change-transform"
        style={{ transform: 'translate3d(-120px, -120px, 0)' }}
      >
        <div
          className={`relative flex h-10 w-10 items-center justify-center transition-transform duration-150 ease-out ${scaleClass}`}
        >
          <div
            className={`absolute inset-0 rounded-full transition-opacity duration-200 ${
              isAction
                ? 'bg-[radial-gradient(circle,rgba(226,185,111,0.22)_0%,transparent_72%)] opacity-100'
                : isTarget
                  ? 'bg-[radial-gradient(circle,rgba(62,180,137,0.2)_0%,transparent_72%)] opacity-100'
                  : 'opacity-0'
            }`}
          />

          <div
            className={`absolute inset-1.5 rounded-full border transition-all duration-150 ${
              isAction
                ? 'border-[#F3D396]/80 shadow-[0_0_14px_rgba(226,185,111,0.35)]'
                : isTarget
                  ? 'border-[#3EB489]/80 shadow-[0_0_14px_rgba(62,180,137,0.3)]'
                  : 'border-[#E2B96F]/35'
            }`}
          />

          <svg
            viewBox="0 0 40 40"
            className={`h-10 w-10 transition-opacity duration-150 ${
              isAction || isTarget ? 'opacity-100' : 'opacity-70'
            }`}
            fill="none"
          >
            <path
              d="M20 4V9M20 31V36M4 20H9M31 20H36"
              stroke={strokeColor}
              strokeWidth="1.25"
              strokeLinecap="round"
            />
            <path
              d="M8 13V8H13M27 8H32V13M32 27V32H27M13 32H8V27"
              stroke={strokeColor}
              strokeWidth={isAction || isTarget ? '1.6' : '1.15'}
              strokeLinecap="square"
            />
          </svg>

          {pressed && (
            <span className="absolute inset-0 rounded-full border border-[#F3D396]/70" />
          )}
        </div>
      </div>

      {/* Zero-Lag Inner Ivory / Brass Reticle Core */}
      <div
        ref={coreRef}
        className="fixed top-0 left-0 -ml-1.5 -mt-1.5 will-change-transform"
        style={{ transform: 'translate3d(-120px, -120px, 0)' }}
      >
        {isText ? (
          <div className="ml-1 -mt-1.5 h-4 w-[2px] bg-[#E2B96F] shadow-[0_0_8px_rgba(226,185,111,0.85)]" />
        ) : (
          <div
            className={`flex h-3 w-3 items-center justify-center transition-transform duration-100 ${
              pressed ? 'scale-125' : isAction ? 'scale-90' : 'scale-100'
            }`}
          >
            <span
              className={`block h-1.5 w-1.5 rotate-45 transition-colors duration-150 ${
                isAction
                  ? 'bg-[#F5F1E8] shadow-[0_0_10px_rgba(245,241,232,0.9)]'
                  : isTarget
                    ? 'bg-[#3EB489] shadow-[0_0_10px_rgba(62,180,137,0.9)]'
                    : 'bg-[#E2B96F] shadow-[0_0_8px_rgba(226,185,111,0.85)]'
              }`}
            />
          </div>
        )}
      </div>
    </div>
  );
}
