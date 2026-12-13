import type { DeveloperRoomProfile } from '../three/developerRooms';

export type TourPhase = 'drone' | 'gate' | 'atrium' | 'room';

export interface RoomScrollSegment {
  roomIndex: number;
  start: number;
  end: number;
}

export interface TourScrollState {
  phase: TourPhase;
  gateOpen: boolean;
  /** 0..1 progress inside the current phase */
  phaseProgress: number;
  activeRoomIndex: number;
  /** 0..1 progress inside active room */
  roomProgress: number;
  activeProjectIndex: number;
  /** 0..1 progress inside current project showcase */
  projectProgress: number;
  segments: RoomScrollSegment[];
}

const INTRO_VH = 260;

function roomHeightVh(dev: DeveloperRoomProfile | undefined): number {
  const projCount = dev ? Math.max(dev.projects.length, 1) : 1;
  return 170 + projCount * 135;
}

function computeNormalizedMilestones(developers: DeveloperRoomProfile[]) {
  const count = Math.max(developers.length, 1);
  const roomHeights: number[] = [];
  for (let i = 0; i < count; i++) {
    roomHeights.push(roomHeightVh(developers[i]));
  }
  const roomsTotalVh = roomHeights.reduce((sum, h) => sum + h, 0);
  const totalVh = INTRO_VH + roomsTotalVh;
  const atriumEnd = INTRO_VH / totalVh;

  return {
    droneEnd: atriumEnd * 0.42,
    gateOpenAt: atriumEnd * 0.48,
    gateEnd: atriumEnd * 0.84,
    atriumEnd,
    roomHeights,
    totalVh,
  };
}

export function buildRoomScrollSegments(developers: DeveloperRoomProfile[]): RoomScrollSegment[] {
  const { atriumEnd, roomHeights, totalVh } = computeNormalizedMilestones(developers);
  const segments: RoomScrollSegment[] = [];
  let cursor = atriumEnd;

  for (let i = 0; i < roomHeights.length; i++) {
    const share = roomHeights[i] / totalVh;
    const end = i === roomHeights.length - 1 ? 1 : cursor + share;
    segments.push({ roomIndex: i, start: cursor, end });
    cursor = end;
  }
  return segments;
}

export function evaluateTourScroll(
  rawProgress: number,
  developers: DeveloperRoomProfile[],
): TourScrollState {
  const p = Math.min(Math.max(rawProgress, 0), 1);
  const { droneEnd, gateOpenAt, gateEnd, atriumEnd } = computeNormalizedMilestones(developers);
  const segments = buildRoomScrollSegments(developers);
  const gateOpen = p >= gateOpenAt;

  if (p < droneEnd) {
    return {
      phase: 'drone',
      gateOpen: false,
      phaseProgress: p / Math.max(droneEnd, 0.0001),
      activeRoomIndex: 0,
      roomProgress: 0,
      activeProjectIndex: 0,
      projectProgress: 0,
      segments,
    };
  }

  if (p < gateEnd) {
    return {
      phase: 'gate',
      gateOpen,
      phaseProgress: (p - droneEnd) / Math.max(gateEnd - droneEnd, 0.0001),
      activeRoomIndex: 0,
      roomProgress: 0,
      activeProjectIndex: 0,
      projectProgress: 0,
      segments,
    };
  }

  if (p < atriumEnd) {
    return {
      phase: 'atrium',
      gateOpen: true,
      phaseProgress: (p - gateEnd) / Math.max(atriumEnd - gateEnd, 0.0001),
      activeRoomIndex: 0,
      roomProgress: 0,
      activeProjectIndex: 0,
      projectProgress: 0,
      segments,
    };
  }

  let activeSeg = segments[segments.length - 1];
  for (const seg of segments) {
    if (p >= seg.start && p <= seg.end) {
      activeSeg = seg;
      break;
    }
  }

  const roomSpan = Math.max(activeSeg.end - activeSeg.start, 0.0001);
  const roomProgress = Math.min(Math.max((p - activeSeg.start) / roomSpan, 0), 1);
  const dev = developers[activeSeg.roomIndex];
  const projCount = dev ? dev.projects.length : 0;

  let activeProjectIndex = 0;
  let projectProgress = 0;

  if (projCount > 0) {
    const focusStart = 0.14;
    const focusEnd = 0.92;
    const clampedFocus = Math.min(
      Math.max((roomProgress - focusStart) / (focusEnd - focusStart), 0),
      0.9999,
    );
    const scaled = clampedFocus * projCount;
    activeProjectIndex = Math.min(projCount - 1, Math.floor(scaled));
    projectProgress = scaled - activeProjectIndex;
  }

  return {
    phase: 'room',
    gateOpen: true,
    phaseProgress: roomProgress,
    activeRoomIndex: activeSeg.roomIndex,
    roomProgress,
    activeProjectIndex,
    projectProgress,
    segments,
  };
}
