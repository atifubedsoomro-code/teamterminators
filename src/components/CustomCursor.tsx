import { useEffect, useRef, useState } from 'react';

export function CustomCursor({ breachActive: _breachActive = false }: { breachActive?: boolean }) {
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [hoverInteractive, setHoverInteractive] = useState(false);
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
    let rafId = 0;

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
      }
      const el = e.target as HTMLElement | null;
      const overLive = Boolean(el?.closest('iframe, [data-live-wall="true"]'));
      setHiddenOverLiveFrame(overLive);
      const interactive = Boolean(
        el?.closest('a, button, input, textarea, select, [role="button"], [data-cursor="target"]'),
      );
      setHoverInteractive(interactive);
    };

    const onDown = () => setPressed(true);
    const onUp = () => setPressed(false);

    const animate = () => {
      currentX += (targetX - currentX) * 0.24;
      currentY += (targetY - currentY) * 0.24;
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

  if (!enabled || hiddenOverLiveFrame) return null;

  const ringColor = hoverInteractive ? 'border-[#00F0FF]' : 'border-[#00F0FF]/55';
  const dotColor = hoverInteractive ? 'bg-[#F8FAFC]' : 'bg-[#00F0FF]';

  return (
    <div className="pointer-events-none fixed inset-0 z-[9999]" aria-hidden="true">
      <div
        ref={ringRef}
        className="fixed top-0 left-0 -ml-3.5 -mt-3.5 will-change-transform"
        style={{ transform: 'translate3d(-100px, -100px, 0)' }}
      >
        <div
          className={`h-7 w-7 rounded-full border transition-transform duration-150 ${ringColor} ${
            pressed ? 'scale-75' : hoverInteractive ? 'scale-125' : 'scale-100'
          }`}
        />
      </div>

      <div
        ref={dotRef}
        className="fixed top-0 left-0 -ml-[3px] -mt-[3px] will-change-transform"
        style={{ transform: 'translate3d(-100px, -100px, 0)' }}
      >
        <div className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
      </div>
    </div>
  );
}
