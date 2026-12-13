import { useEffect, useRef, useState } from 'react';

export function CustomCursor({ breachActive }: { breachActive: boolean }) {
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [hoverInteractive, setHoverInteractive] = useState(false);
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
    let rafId = 0;

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
      }
      const el = e.target as HTMLElement | null;
      const interactive = Boolean(
        el?.closest('a, button, input, textarea, select, [role="button"], [data-cursor="target"]'),
      );
      setHoverInteractive(interactive);
    };

    const onDown = () => setPressed(true);
    const onUp = () => setPressed(false);

    const animate = () => {
      currentX += (targetX - currentX) * 0.22;
      currentY += (targetY - currentY) * 0.22;
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${currentX}px, ${currentY}px, 0)`;
      }
      rafId = requestAnimationFrame(animate);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      document.body.classList.remove('custom-cursor-active');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  if (!enabled) return null;

  const ringColor = breachActive
    ? 'border-[#FF2A6D]'
    : hoverInteractive
      ? 'border-[#B8FF00]'
      : 'border-[#00F0FF]';

  const dotColor = breachActive ? 'bg-[#FF2A6D]' : hoverInteractive ? 'bg-[#B8FF00]' : 'bg-[#00F0FF]';

  return (
    <div className="pointer-events-none fixed inset-0 z-[9999]" aria-hidden="true">
      {/* Outer cyber reticle */}
      <div
        ref={ringRef}
        className="fixed top-0 left-0 -ml-5 -mt-5 will-change-transform"
        style={{ transform: 'translate3d(-100px, -100px, 0)' }}
      >
        <div
          className={`relative flex h-10 w-10 items-center justify-center rounded-full border transition-transform duration-150 ${ringColor} ${
            pressed ? 'scale-75' : hoverInteractive ? 'scale-125' : 'scale-100'
          }`}
        >
          <span className="absolute -top-1 left-1/2 h-1.5 w-px -translate-x-1/2 bg-current opacity-80" />
          <span className="absolute -bottom-1 left-1/2 h-1.5 w-px -translate-x-1/2 bg-current opacity-80" />
          <span className="absolute top-1/2 -left-1 h-px w-1.5 -translate-y-1/2 bg-current opacity-80" />
          <span className="absolute top-1/2 -right-1 h-px w-1.5 -translate-y-1/2 bg-current opacity-80" />
        </div>
      </div>

      {/* Inner precision crosshair dot */}
      <div
        ref={dotRef}
        className="fixed top-0 left-0 -ml-1 -mt-1 will-change-transform"
        style={{ transform: 'translate3d(-100px, -100px, 0)' }}
      >
        <div className={`h-2 w-2 rounded-full ${dotColor}`} />
      </div>
    </div>
  );
}
