import { useEffect, useMemo, useRef } from 'react';
import { cyberAudio } from '../lib/cyberAudio';
import {
  buildRoomScrollSegments,
  getRooftopStartProgress,
  type TourScrollState,
} from '../lib/worldScrollTour';
import type { DeveloperRoomProfile } from '../three/developerRooms';

interface LeftScrollRailProps {
  developers: DeveloperRoomProfile[];
  tour: TourScrollState;
  scrollProgress: number;
  showLandingHero: boolean;
  onJumpToProgress: (progress: number) => void;
  onJumpToRoomProject: (roomIndex: number, projectIndex?: number) => void;
}

type RailItemKind = 'milestone' | 'developer' | 'project';

interface RailItem {
  key: string;
  label: string;
  prefix?: string;
  kind: RailItemKind;
  active: boolean;
  accentHex?: string;
  onSelect: () => void;
}

function formatRailLabel(text: string, maxLen = 18): string {
  const clean = text.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

export function LeftScrollRail({
  developers,
  tour,
  scrollProgress,
  showLandingHero,
  onJumpToProgress,
  onJumpToRoomProject,
}: LeftScrollRailProps) {
  const activeItemRef = useRef<HTMLButtonElement | null>(null);

  const items = useMemo<RailItem[]>(() => {
    const segments = buildRoomScrollSegments(developers);
    const atriumEnd = segments[0]?.start ?? 0.34;
    const droneEnd = atriumEnd * 0.42;
    const gateEnd = atriumEnd * 0.84;

    const list: RailItem[] = [
      {
        key: 'overview',
        label: 'Approach',
        kind: 'milestone',
        active: tour.phase === 'drone',
        onSelect: () => {
          cyberAudio.playClick();
          onJumpToProgress(0);
        },
      },
      {
        key: 'entrance',
        label: 'Entrance',
        kind: 'milestone',
        active: tour.phase === 'gate',
        onSelect: () => {
          cyberAudio.playClick();
          onJumpToProgress(droneEnd + (gateEnd - droneEnd) * 0.45);
        },
      },
      {
        key: 'atrium',
        label: 'Main Hall',
        kind: 'milestone',
        active: tour.phase === 'atrium',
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
        (dev.projects.length === 0 || tour.roomProgress < 0.18 || tour.roomProgress >= 0.86);

      list.push({
        key: `room-${dev.id}`,
        prefix: `F${String(roomIdx + 1).padStart(2, '0')}`,
        label: formatRailLabel(dev.fullName, 17),
        kind: 'developer',
        active: roomIntroActive,
        accentHex: dev.accentHex,
        onSelect: () => {
          cyberAudio.playRoomSelect();
          onJumpToRoomProject(roomIdx, 0);
        },
      });

      // When a floor has many projects (e.g. 10+), keep the rail clean by showing up to 5 windowed items around activeProjectIndex
      if (inThisRoom && dev.projects.length > 0) {
        const total = dev.projects.length;
        const maxVisible = 6;
        let startIdx = 0;
        let endIdx = total;
        if (total > maxVisible) {
          startIdx = Math.max(0, Math.min(tour.activeProjectIndex - 2, total - maxVisible));
          endIdx = startIdx + maxVisible;
        }

        for (let pIdx = startIdx; pIdx < endIdx; pIdx++) {
          const proj = dev.projects[pIdx];
          if (!proj) continue;
          const projActive =
            inThisRoom &&
            tour.activeProjectIndex === pIdx &&
            tour.roomProgress >= 0.18 &&
            tour.roomProgress < 0.86;

          list.push({
            key: `proj-${proj.id}`,
            prefix: String(pIdx + 1).padStart(2, '0'),
            label: formatRailLabel(proj.title, 18),
            kind: 'project',
            active: projActive,
            accentHex: dev.accentHex,
            onSelect: () => {
              cyberAudio.playProjectZoom();
              onJumpToRoomProject(roomIdx, pIdx);
            },
          });
        }
      }
    });

    const rooftopStart = getRooftopStartProgress(developers);
    const rooftopSpan = Math.max(1 - rooftopStart, 0.0001);

    list.push({
      key: 'rooftop-party',
      label: 'Observatory Deck',
      kind: 'milestone',
      active: tour.phase === 'rooftop' && tour.rooftopProgress < 0.52,
      accentHex: '#E2B96F',
      onSelect: () => {
        cyberAudio.playRooftopArrive();
        onJumpToProgress(rooftopStart + rooftopSpan * 0.34);
      },
    });

    list.push({
      key: 'moon-finale',
      label: 'Lunar Tribute',
      kind: 'milestone',
      active: tour.phase === 'rooftop' && tour.rooftopProgress >= 0.52,
      accentHex: '#F3D396',
      onSelect: () => {
        cyberAudio.playAutoFocusLock();
        onJumpToProgress(rooftopStart + rooftopSpan * 0.94);
      },
    });

    return list;
  }, [developers, tour, onJumpToProgress, onJumpToRoomProject]);

  const activeKey = items.find((i) => i.active)?.key ?? '';
  useEffect(() => {
    activeItemRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [activeKey]);

  const scrollPercent = Math.round(scrollProgress * 100);

  return (
    <nav
      aria-label="Scroll tour elevation ruler"
      className={`pointer-events-auto fixed left-4 z-20 hidden flex-col items-start gap-2 transition-[top] duration-500 sm:left-6 md:flex ${
        showLandingHero ? 'top-[68%] -translate-y-1/2' : 'top-1/2 -translate-y-1/2'
      }`}
    >
      <div className="mb-0.5 flex items-center gap-2 font-mono text-[9.5px] tracking-[0.22em] text-[#E2B96F]/85 uppercase">
        <span className="h-px w-3.5 bg-[#E2B96F]/60" aria-hidden="true" />
        <span>ELV {String(scrollPercent).padStart(2, '0')}%</span>
      </div>

      <div className="flex max-h-[60svh] flex-col items-start gap-1.5 overflow-y-auto pr-1">
        {items.map((item) => {
          const isDev = item.kind === 'developer';
          const isProj = item.kind === 'project';

          return (
            <button
              key={item.key}
              ref={item.active ? activeItemRef : undefined}
              type="button"
              onClick={item.onSelect}
              aria-current={item.active ? 'step' : undefined}
              className={`group flex items-center gap-2.5 text-left transition-all duration-200 focus-visible:outline-1 focus-visible:outline-[#E2B96F] ${
                isProj ? 'ml-3 border-l border-[#F5F1E8]/15 pl-2.5' : ''
              } ${
                item.active
                  ? 'rounded-md border border-[#E2B96F]/40 bg-[#07090D]/86 px-2.5 py-1 shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md'
                  : 'py-0.5 hover:pl-0.5'
              }`}
            >
              <span
                aria-hidden="true"
                className={`block shrink-0 transition-all duration-200 ${
                  item.active
                    ? 'h-[2px] w-5 bg-[#E2B96F]'
                    : isDev
                      ? 'h-[2px] w-3 bg-[#F5F1E8]/35 group-hover:w-4 group-hover:bg-[#E2B96F]'
                      : isProj
                        ? 'h-1.5 w-1.5 bg-[#F5F1E8]/30 group-hover:bg-[#E2B96F]'
                        : 'h-px w-2.5 bg-[#F5F1E8]/28 group-hover:w-4 group-hover:bg-[#E2B96F]/80'
                }`}
                style={
                  item.active && item.accentHex
                    ? {
                        backgroundColor: item.accentHex,
                      }
                    : undefined
                }
              />

              {item.prefix && (
                <span
                  className={`shrink-0 font-mono text-[9.5px] font-semibold ${
                    isDev
                      ? 'border-r border-[#F5F1E8]/15 pr-2 tracking-wider text-[#E2B96F]'
                      : 'text-[#8C8982]'
                  }`}
                  style={
                    isDev && item.accentHex
                      ? { color: item.accentHex }
                      : undefined
                  }
                >
                  {item.prefix}
                </span>
              )}

              <span
                className={
                  isDev
                    ? `font-display text-[12px] font-bold tracking-tight transition-colors ${
                        item.active
                          ? 'text-[#F5F1E8]'
                          : 'text-[#C8C3B8]/80 group-hover:text-[#F5F1E8]'
                      }`
                    : isProj
                      ? `text-[11px] font-medium transition-colors ${
                          item.active
                            ? 'text-[#F3D396]'
                            : 'text-[#A3A09A]/85 group-hover:text-[#F5F1E8]'
                        }`
                      : `font-mono text-[10px] tracking-[0.16em] uppercase transition-colors ${
                          item.active
                            ? 'font-semibold text-[#F3D396]'
                            : 'text-[#A3A09A]/75 group-hover:text-[#F5F1E8]'
                        }`
                }
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
