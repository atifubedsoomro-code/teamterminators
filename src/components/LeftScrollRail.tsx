import { useMemo } from 'react';
import { cyberAudio } from '../lib/cyberAudio';
import { buildRoomScrollSegments, type TourScrollState } from '../lib/worldScrollTour';
import type { DeveloperRoomProfile } from '../three/developerRooms';

interface LeftScrollRailProps {
  developers: DeveloperRoomProfile[];
  tour: TourScrollState;
  scrollProgress: number;
  showLandingHero: boolean;
  onJumpToProgress: (progress: number) => void;
  onJumpToRoomProject: (roomIndex: number, projectIndex?: number) => void;
}

interface RailItem {
  key: string;
  label: string;
  active: boolean;
  isMajor: boolean;
  accentHex?: string;
  onSelect: () => void;
}

function formatRailLabel(text: string): string {
  const clean = text.trim();
  if (clean.length <= 16) return clean;
  return `${clean.slice(0, 15).trimEnd()}…`;
}

export function LeftScrollRail({
  developers,
  tour,
  scrollProgress,
  showLandingHero,
  onJumpToProgress,
  onJumpToRoomProject,
}: LeftScrollRailProps) {
  const items = useMemo<RailItem[]>(() => {
    const segments = buildRoomScrollSegments(developers);
    const atriumEnd = segments[0]?.start ?? 0.34;
    const droneEnd = atriumEnd * 0.42;
    const gateEnd = atriumEnd * 0.84;

    const list: RailItem[] = [
      {
        key: 'overview',
        label: 'Overview',
        active: tour.phase === 'drone',
        isMajor: true,
        onSelect: () => {
          cyberAudio.playClick();
          onJumpToProgress(0);
        },
      },
      {
        key: 'entrance',
        label: 'Entrance',
        active: tour.phase === 'gate',
        isMajor: false,
        onSelect: () => {
          cyberAudio.playClick();
          onJumpToProgress(droneEnd + (gateEnd - droneEnd) * 0.45);
        },
      },
      {
        key: 'atrium',
        label: 'Main Hall',
        active: tour.phase === 'atrium',
        isMajor: false,
        onSelect: () => {
          cyberAudio.playClick();
          onJumpToProgress(gateEnd + (atriumEnd - gateEnd) * 0.5);
        },
      },
    ];

    developers.forEach((dev, roomIdx) => {
      const seg = segments[roomIdx];
      if (!seg) return;
      const inThisRoom = tour.phase === 'room' && tour.activeRoomIndex === roomIdx;
      const roomIntroActive =
        inThisRoom &&
        (dev.projects.length === 0 || tour.roomProgress < 0.14 || tour.roomProgress >= 0.92);

      list.push({
        key: `room-${dev.id}`,
        label: formatRailLabel(dev.fullName),
        active: roomIntroActive,
        isMajor: true,
        accentHex: dev.accentHex,
        onSelect: () => {
          cyberAudio.playRoomSelect();
          onJumpToRoomProject(roomIdx, 0);
        },
      });

      dev.projects.forEach((proj, pIdx) => {
        const projActive =
          inThisRoom &&
          tour.activeProjectIndex === pIdx &&
          tour.roomProgress >= 0.14 &&
          tour.roomProgress < 0.92;

        list.push({
          key: `proj-${proj.id}`,
          label: formatRailLabel(proj.title),
          active: projActive,
          isMajor: false,
          accentHex: dev.accentHex,
          onSelect: () => {
            cyberAudio.playProjectZoom();
            onJumpToRoomProject(roomIdx, pIdx);
          },
        });
      });
    });

    return list;
  }, [developers, tour, onJumpToProgress, onJumpToRoomProject]);

  const scrollPercent = Math.round(scrollProgress * 100);

  return (
    <nav
      aria-label="Scroll tour progress"
      className={`pointer-events-auto fixed left-4 z-20 hidden flex-col items-end gap-2.5 transition-[top] duration-500 sm:left-6 md:flex ${
        showLandingHero ? 'top-[68%] -translate-y-1/2' : 'top-1/2 -translate-y-1/2'
      }`}
    >
      <div className="mb-0.5 flex items-center gap-2 font-mono text-[9px] tracking-[0.22em] text-[#94A3B8]/70 uppercase">
        <span>{String(scrollPercent).padStart(2, '0')}%</span>
        <span className="h-px w-3 bg-white/20" aria-hidden="true" />
      </div>

      <div className="flex max-h-[58svh] flex-col items-end gap-2.5 overflow-y-auto pr-0.5">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={item.onSelect}
            aria-current={item.active ? 'step' : undefined}
            className="group flex items-center justify-end gap-3 py-0.5 text-right focus-visible:outline-1 focus-visible:outline-[#38BDF8]"
          >
            <span
              className={`font-mono uppercase transition-all duration-200 ${
                item.active
                  ? 'text-[11px] font-semibold tracking-[0.2em] text-[#F8FAFC] drop-shadow-[0_1px_8px_rgba(56,189,248,0.45)]'
                  : item.isMajor
                    ? 'text-[10px] font-medium tracking-[0.16em] text-[#CBD5E1]/70 group-hover:text-[#F8FAFC]'
                    : 'text-[9.5px] font-normal tracking-[0.16em] text-[#94A3B8]/55 group-hover:text-[#E2E8F0]'
              }`}
            >
              {item.label}
            </span>

            <span
              aria-hidden="true"
              className={`block rounded-full transition-all duration-200 ${
                item.active
                  ? 'h-[2px] w-7 bg-[#F8FAFC] shadow-[0_0_10px_rgba(56,189,248,0.8)]'
                  : 'h-px w-3.5 bg-white/30 group-hover:w-5 group-hover:bg-[#38BDF8]/80'
              }`}
              style={
                item.active && item.accentHex
                  ? {
                      backgroundColor: item.accentHex,
                      boxShadow: `0 0 10px ${item.accentHex}`,
                    }
                  : undefined
              }
            />
          </button>
        ))}
      </div>
    </nav>
  );
}
