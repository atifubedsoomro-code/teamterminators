import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { cyberAudio } from '../lib/cyberAudio';
import { displayAuthorName } from '../lib/displayAuthor';
import { buildRoomScrollSegments, getRooftopStartProgress } from '../lib/worldScrollTour';
import type { DeveloperRoomProfile } from '../three/developerRooms';

interface GuideTourContextValue {
  isPlaying: boolean;
  isLoadingVoice: boolean;
  activeCaption: string;
  toggleTour: () => void;
  stopTour: () => void;
}

const GuideTourContext = createContext<GuideTourContextValue | null>(null);

interface TourCue {
  scrollProgress: number;
  narration: string;
  minHoldMs: number;
}

function pickMaleSpeechVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const preferredNames = [
    'Google UK English Male',
    'Microsoft George',
    'Microsoft Ryan',
    'Microsoft David',
    'Microsoft Mark',
    'Daniel',
    'Arthur',
    'Alex',
    'Oliver',
    'Tom',
  ];

  for (const name of preferredNames) {
    const found = voices.find((v) => v.name.toLowerCase().includes(name.toLowerCase()));
    if (found) return found;
  }

  const maleTagged = voices.find(
    (v) =>
      v.lang.toLowerCase().startsWith('en') &&
      /male|man|guy|david|mark|daniel|george|ryan|arthur|alex/i.test(v.name) &&
      !/female|zira|samantha|victoria|karen|hazel|susan/i.test(v.name),
  );
  if (maleTagged) return maleTagged;

  return voices.find((v) => v.lang.toLowerCase().startsWith('en')) || voices[0];
}

export function GuideTourProvider({
  developers,
  children,
}: {
  developers: DeveloperRoomProfile[];
  children: React.ReactNode;
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingVoice, setIsLoadingVoice] = useState(false);
  const [activeCaption, setActiveCaption] = useState('');

  const navigate = useNavigate();
  const location = useLocation();
  const developersRef = useRef(developers);
  const locationPathRef = useRef(location.pathname);

  useEffect(() => {
    developersRef.current = developers;
  }, [developers]);

  useEffect(() => {
    locationPathRef.current = location.pathname;
  }, [location.pathname]);

  const runTokenRef = useRef(0);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const ttsBlobCacheRef = useRef<Map<string, string>>(new Map());

  const stopSpeechAndAudio = useCallback(() => {
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current.src = '';
      currentAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const stopTour = useCallback(() => {
    runTokenRef.current += 1;
    stopSpeechAndAudio();
    setIsPlaying(false);
    setIsLoadingVoice(false);
    setActiveCaption('');
  }, [stopSpeechAndAudio]);

  // Cancel tour cleanly if user scrolls manually via wheel or touch or mutes audio
  useEffect(() => {
    if (!isPlaying) return;
    const onManualScrollInput = () => {
      stopTour();
    };
    const unsubscribeMute = cyberAudio.subscribe((muted) => {
      if (muted) stopTour();
    });
    window.addEventListener('wheel', onManualScrollInput, { passive: true });
    window.addEventListener('touchmove', onManualScrollInput, { passive: true });
    return () => {
      unsubscribeMute();
      window.removeEventListener('wheel', onManualScrollInput);
      window.removeEventListener('touchmove', onManualScrollInput);
    };
  }, [isPlaying, stopTour]);

  useEffect(() => {
    return () => {
      stopSpeechAndAudio();
    };
  }, [stopSpeechAndAudio]);

  const speakWithMaleVoice = useCallback(
    async (text: string, token: number): Promise<void> => {
      if (runTokenRef.current !== token) return;

      // 1. Try server-side natural male Gemini TTS voice ('Charon')
      let dataUrl = ttsBlobCacheRef.current.get(text);
      if (!dataUrl) {
        setIsLoadingVoice(true);
        try {
          const resp = await fetch('/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text }),
          });
          if (runTokenRef.current !== token) return;
          if (resp.ok) {
            const payload = (await resp.json()) as { audioBase64?: string; mimeType?: string };
            if (payload.audioBase64) {
              dataUrl = `data:${payload.mimeType || 'audio/wav'};base64,${payload.audioBase64}`;
              ttsBlobCacheRef.current.set(text, dataUrl);
            }
          }
        } catch {
          // Seamless fallback below
        } finally {
          if (runTokenRef.current === token) {
            setIsLoadingVoice(false);
          }
        }
      }

      if (runTokenRef.current !== token) return;

      if (dataUrl) {
        await new Promise<void>((resolve) => {
          const audio = new Audio(dataUrl);
          currentAudioRef.current = audio;

          const finish = () => {
            if (currentAudioRef.current === audio) {
              currentAudioRef.current = null;
            }
            resolve();
          };

          audio.onended = finish;
          audio.onerror = finish;
          const safetyMs = Math.max(4500, text.length * 95);
          const safetyTimer = window.setTimeout(finish, safetyMs);

          audio
            .play()
            .catch(() => {
              window.clearTimeout(safetyTimer);
              finish();
            });
        });
        return;
      }

      // 2. Clean Browser Web Speech API natural male voice fallback
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        await new Promise<void>((resolve) => {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(text);
          const voice = pickMaleSpeechVoice();
          if (voice) utterance.voice = voice;
          utterance.lang = 'en-US';
          utterance.pitch = 0.9;
          utterance.rate = 0.97;

          let settled = false;
          const done = () => {
            if (settled) return;
            settled = true;
            window.clearTimeout(safetyTimer);
            resolve();
          };

          utterance.onend = done;
          utterance.onerror = done;
          const safetyTimer = window.setTimeout(done, Math.max(4000, text.length * 85));
          window.speechSynthesis.speak(utterance);
        });
      }
    },
    [],
  );

  const buildTourCues = useCallback((devs: DeveloperRoomProfile[]): TourCue[] => {
    const segments = buildRoomScrollSegments(devs);
    const introEnd = segments[0]?.start ?? 0.34;
    const cues: TourCue[] = [
      {
        scrollProgress: 0,
        narration:
          'Welcome to Team Terminators. From out here, you can see our studio standing right on a big yacht in the middle of the sea.',
        minHoldMs: 5200,
      },
      {
        scrollProgress: introEnd * 0.56,
        narration:
          'As we come closer to the front deck, the glass doors open smoothly into the main hall.',
        minHoldMs: 4600,
      },
      {
        scrollProgress: introEnd * 0.92,
        narration:
          'Each floor inside belongs to one of our developers, showing their desk and live websites.',
        minHoldMs: 4400,
      },
    ];

    devs.forEach((dev, roomIdx) => {
      const seg = segments[roomIdx];
      if (!seg) return;
      const floorLabel = `Floor ${String(roomIdx + 1).padStart(2, '0')}, ${dev.fullName}'s room`;

      if (dev.projects.length === 0) {
        cues.push({
          scrollProgress: seg.start + (seg.end - seg.start) * 0.48,
          narration: `Here is ${floorLabel}, focused on ${dev.specialty}. Click the desk anytime to learn more about them.`,
          minHoldMs: 4500,
        });
      } else {
        dev.projects.forEach((proj, pIdx) => {
          const focusProg = (pIdx + 0.42) / dev.projects.length;
          const roomProg = 0.18 + focusProg * (0.86 - 0.18);
          const pTarget = seg.start + roomProg * (seg.end - seg.start);
          const authorLabel = displayAuthorName(proj.authorName);

          const roomIntro =
            pIdx === 0 ? `Welcome to ${floorLabel}. ` : '';
          cues.push({
            scrollProgress: pTarget,
            narration: `${roomIntro}${proj.title}, built by ${authorLabel}. ${proj.tagline}`,
            minHoldMs: 5000,
          });
        });
      }
    });

    const rooftopStart = getRooftopStartProgress(devs);
    const rooftopSpan = Math.max(1 - rooftopStart, 0.0001);

    cues.push({
      scrollProgress: rooftopStart + rooftopSpan * 0.34,
      narration:
        'Now our glass lift brings you up to the rooftop celebration under the stars.',
      minHoldMs: 4600,
    });

    cues.push({
      scrollProgress: rooftopStart + rooftopSpan * 0.94,
      narration:
        'Look through the observatory telescope as it focuses on the Full Moon. Thank you for visiting Team Terminators.',
      minHoldMs: 5200,
    });

    return cues;
  }, []);

  const runTour = useCallback(async () => {
    const token = ++runTokenRef.current;
    if (cyberAudio.isMuted()) {
      cyberAudio.setMuted(false);
    }
    cyberAudio.playTourStart();
    setIsPlaying(true);

    const isSecondaryPage =
      locationPathRef.current === '/projects' ||
      locationPathRef.current.startsWith('/projects/') ||
      locationPathRef.current === '/team' ||
      locationPathRef.current === '/register' ||
      locationPathRef.current === '/login' ||
      locationPathRef.current === '/admin' ||
      locationPathRef.current === '/studio';

    if (isSecondaryPage) {
      navigate('/');
      await new Promise((r) => window.setTimeout(r, 420));
      if (runTokenRef.current !== token) return;
    } else if (locationPathRef.current !== '/') {
      navigate('/', { replace: true });
    }

    const cues = buildTourCues(developersRef.current);

    for (const cue of cues) {
      if (runTokenRef.current !== token) return;

      const maxScroll = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1,
      );
      window.scrollTo({
        top: Math.round(cue.scrollProgress * maxScroll),
        behavior: 'smooth',
      });

      setActiveCaption(cue.narration);

      const startedAt = Date.now();
      await speakWithMaleVoice(cue.narration, token);
      if (runTokenRef.current !== token) return;

      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(0, cue.minHoldMs - elapsed);
      if (remaining > 0) {
        await new Promise((r) => window.setTimeout(r, remaining));
      }
    }

    if (runTokenRef.current === token) {
      stopTour();
    }
  }, [buildTourCues, navigate, speakWithMaleVoice, stopTour]);

  const toggleTour = useCallback(() => {
    if (isPlaying) {
      cyberAudio.playClick();
      stopTour();
    } else {
      void runTour();
    }
  }, [isPlaying, runTour, stopTour]);

  return (
    <GuideTourContext.Provider
      value={{
        isPlaying,
        isLoadingVoice,
        activeCaption,
        toggleTour,
        stopTour,
      }}
    >
      {children}
    </GuideTourContext.Provider>
  );
}

export function useGuideTour(): GuideTourContextValue {
  const ctx = useContext(GuideTourContext);
  if (!ctx) {
    throw new Error('useGuideTour must be used inside GuideTourProvider');
  }
  return ctx;
}
