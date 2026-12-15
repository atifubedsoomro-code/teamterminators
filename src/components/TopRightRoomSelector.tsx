import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Compass, DoorOpen, Telescope } from 'lucide-react';
import { cyberAudio } from '../lib/cyberAudio';
import { getRoomPath } from '../lib/roomRoutes';
import type { DeveloperRoomProfile } from '../three/developerRooms';

interface TopRightRoomSelectorProps {
  developers: DeveloperRoomProfile[];
  activePhase: 'drone' | 'gate' | 'atrium' | 'room' | 'rooftop';
  activeRoomIndex: number;
  onJumpToDrone: () => void;
  onJumpToRoom: (roomIndex: number) => void;
  onJumpToRooftop?: () => void;
}

export function TopRightRoomSelector({
  developers,
  activePhase,
  activeRoomIndex,
  onJumpToDrone,
  onJumpToRoom,
  onJumpToRooftop,
}: TopRightRoomSelectorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const activeDev = activePhase === 'room' ? developers[activeRoomIndex] : null;
  const triggerLabel = activeDev
    ? activeDev.fullName
    : activePhase === 'rooftop'
      ? 'Rooftop & Moon'
      : activePhase === 'gate'
        ? 'Entrance'
        : activePhase === 'atrium'
          ? 'Main Hall'
          : 'Decks';

  return (
    <div
      ref={containerRef}
      className="pointer-events-auto fixed right-3 top-[calc(var(--nav-h)+0.5rem)] z-30 flex max-w-[calc(100vw-9.5rem)] flex-col items-end sm:right-6 md:top-[calc(var(--nav-h)+0.75rem)] md:max-w-[calc(100vw-2rem)]"
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="glass-studio-card inline-flex min-h-9 max-w-full items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold text-[#F5F1E8] transition-colors hover:border-[#E2B96F]/60 hover:text-[#F3D396] sm:gap-2 sm:px-3.5"
      >
        <DoorOpen className="h-3.5 w-3.5 shrink-0 text-[#E2B96F]" />
        <span className="max-w-[125px] truncate sm:max-w-[190px]">{triggerLabel}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#A3A09A] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Select developer deck"
          className="glass-studio-card mt-2 w-[min(17.5rem,calc(100vw-2rem))] overflow-hidden rounded-lg p-1.5"
        >
          <button
            type="button"
            onClick={() => {
              cyberAudio.playClick();
              setOpen(false);
              onJumpToDrone();
            }}
            className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-xs font-medium transition-colors ${
              activePhase === 'drone'
                ? 'bg-[#E2B96F]/12 text-[#F3D396]'
                : 'text-[#C8C3B8] hover:bg-white/[0.06] hover:text-[#F5F1E8]'
            }`}
          >
            <Compass className="h-3.5 w-3.5 shrink-0 text-[#E2B96F]" />
            <span>Exterior Approach</span>
          </button>

          <div className="my-1.5 border-t border-[#F5F1E8]/[0.08]" />

          <div className="max-h-[min(16rem,40svh)] space-y-0.5 overflow-y-auto overscroll-contain">
            {developers.map((dev, idx) => {
              const selected = activePhase === 'room' && idx === activeRoomIndex;
              return (
                <button
                  key={dev.id}
                  type="button"
                  data-sfx-handled="true"
                  onClick={() => {
                    cyberAudio.playRoomSelect();
                    setOpen(false);
                    onJumpToRoom(idx);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left transition-colors ${
                    selected
                      ? 'bg-[#E2B96F]/12 text-[#F3D396]'
                      : 'text-[#F5F1E8] hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <span
                        className="h-2 w-2 shrink-0 rounded-[1px]"
                        style={{ backgroundColor: dev.accentHex }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{dev.fullName}</span>
                    </div>
                    <p className="mt-0.5 truncate pl-4 font-mono text-[10px] text-[#A3A09A]">
                      Deck {String(idx + 1).padStart(2, '0')} · {getRoomPath(dev)} · {dev.projectCount}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {onJumpToRooftop && (
            <>
              <div className="my-1.5 border-t border-[#F5F1E8]/[0.08]" />
              <button
                type="button"
                data-sfx-handled="true"
                onClick={() => {
                  cyberAudio.playRooftopArrive();
                  setOpen(false);
                  onJumpToRooftop();
                }}
                className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-xs font-medium transition-colors ${
                  activePhase === 'rooftop'
                    ? 'bg-[#E2B96F]/12 text-[#F3D396]'
                    : 'text-[#C8C3B8] hover:bg-white/[0.06] hover:text-[#F5F1E8]'
                }`}
              >
                <Telescope className="h-3.5 w-3.5 shrink-0 text-[#E2B96F]" />
                <span>Rooftop Observatory &amp; Moon</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
