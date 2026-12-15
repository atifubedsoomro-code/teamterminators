import { useEffect, useRef, useState } from 'react';
import { cyberAudio } from '../lib/cyberAudio';

interface TypewriterTextProps {
  text: string;
  speedMs?: number;
  delayMs?: number;
  sound?: boolean;
  soundMode?: 'soft' | 'typewriter';
  soundEveryChar?: boolean;
  showCursor?: boolean;
  triggerOnView?: boolean;
  className?: string;
}

export function TypewriterText({
  text,
  speedMs = 16,
  delayMs = 0,
  sound = true,
  soundMode = 'soft',
  soundEveryChar = false,
  showCursor = true,
  triggerOnView = false,
  className,
}: TypewriterTextProps) {
  const [visibleCount, setVisibleCount] = useState(0);
  const [started, setStarted] = useState(!triggerOnView);
  const spanRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!triggerOnView) {
      setStarted(true);
      return;
    }
    const el = spanRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setStarted(true);
            observer.disconnect();
          }
        });
      },
      { threshold: 0.2 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [triggerOnView, text]);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setVisibleCount(text.length);
      return;
    }
    if (!started) {
      setVisibleCount(0);
      return;
    }

    setVisibleCount(0);
    let intervalId = 0;
    const timeoutId = window.setTimeout(() => {
      let curr = 0;
      intervalId = window.setInterval(() => {
        curr += 1;
        setVisibleCount(curr);
        const char = text[curr - 1] ?? '';
        const shouldTick =
          sound &&
          curr <= text.length &&
          (soundEveryChar ? char.trim().length > 0 : curr % 3 === 1 && curr < text.length);
        if (shouldTick) {
          if (soundMode === 'typewriter') {
            cyberAudio.playTypewriterKey(curr);
          } else {
            cyberAudio.playTypeTick();
          }
        }
        if (curr >= text.length) {
          window.clearInterval(intervalId);
        }
      }, speedMs);
    }, delayMs);

    return () => {
      window.clearTimeout(timeoutId);
      window.clearInterval(intervalId);
    };
  }, [text, speedMs, delayMs, sound, soundMode, soundEveryChar, started]);

  const done = visibleCount >= text.length;

  return (
    <span ref={spanRef} className={className}>
      {text.slice(0, visibleCount)}
      {showCursor && !done && (
        <span
          aria-hidden="true"
          className="ml-0.5 inline-block h-[1em] w-[2px] translate-y-[2px] bg-[#E2B96F]"
        />
      )}
    </span>
  );
}
