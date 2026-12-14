import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Compass, DoorOpen } from 'lucide-react';
import { cyberAudio } from '../lib/cyberAudio';
import { getRoomPath } from '../lib/roomRoutes';
import type { DeveloperRoomProfile } from '../three/developerRooms';

interface TopRightRoomSelectorProps {
  developers: DeveloperRoomProfile[];
  activePhase: 'drone' | 'gate' | 'atrium' | 'room';
  activeRoomIndex: number;
  onJumpToDrone: () => void;
  onJumpToRoom: (roomIndex: number) => void;
}

export function TopRightRoomSelector({
  developers,
  activePhase,
  activeRoomIndex,
  onJumpToDrone,
  onJumpToRoom,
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
  const triggerLabel = activeDev ? activeDev.roomLabel : 'Visit Room';

  return (
    <div
      ref={containerRef}
      className="pointer-events-auto fixed right-4 top-[calc(var(--nav-h)+0.75rem)] z-30 flex max-w-[calc(100vw-2rem)] flex-col items-end sm:right-6"
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="inline-flex min-h-10 max-w-full items-center gap-2 whitespace-nowrap rounded-xl border border-[#314468] bg-[#151E31]/95 px-3.5 py-2 text-xs font-semibold text-[#F8FAFC] shadow-xl backdrop-blur-md transition-colors hover:border-[#00F0FF] hover:text-[#00F0FF]"
      >
        <DoorOpen className="h-3.5 w-3.5 shrink-0 text-[#00F0FF]" />
        <span className="max-w-[140px] truncate sm:max-w-[160px]">{triggerLabel}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-[#94A3B8] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Select developer room"
          className="mt-2 w-[min(16rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[#314468] bg-[#151E31]/95 p-1.5 shadow-2xl backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() => {
              cyberAudio.playClick();
              setOpen(false);
              onJumpToDrone();
            }}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
              activePhase === 'drone'
                ? 'bg-[#1E2E4D] text-[#00F0FF]'
                : 'text-[#CBD5E1] hover:bg-[#1C2842] hover:text-white'
            }`}
          >
            <Compass className="h-3.5 w-3.5 shrink-0 text-[#00F0FF]" />
            <span>Drone Overview</span>
          </button>

          <div className="my-1.5 border-t border-[#263552]" />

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
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition-colors ${
                    selected
                      ? 'bg-[#1E2E4D] text-[#00F0FF]'
                      : 'text-[#E2E8F0] hover:bg-[#1C2842] hover:text-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <span
                        className="h-2 w-2 shrink-0 rounded-sm"
                        style={{ backgroundColor: dev.accentHex }}
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        {dev.role === 'admin' ? dev.roomLabel : dev.fullName}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate pl-4 font-mono text-[10px] text-[#94A3B8]">
                      Room 0{idx + 1} · {getRoomPath(dev)} · {dev.projectCount}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
