import type { DeveloperRoomProfile } from '../three/developerRooms';

export type TourPhase = 'drone' | 'gate' | 'atrium' | 'room' | 'rooftop';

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
  /** 0..1 progress inside the rooftop party + telescope Moon finale */
  rooftopProgress: number;
  segments: RoomScrollSegment[];
}

export const INTRO_VH = 260;
export const ROOFTOP_VH = 360;

export function roomHeightVh(dev: DeveloperRoomProfile | undefined): number {
  const projCount = dev ? Math.max(dev.projects.length, 1) : 1;
  return 170 + Math.min(projCount, 6) * 110 + Math.max(projCount - 6, 0) * 52;
}

function computeNormalizedMilestones(developers: DeveloperRoomProfile[]) {
  const count = Math.max(developers.length, 1);
  const roomHeights: number[] = [];
  for (let i = 0; i < count; i++) {
    roomHeights.push(roomHeightVh(developers[i]));
  }
  const roomsTotalVh = roomHeights.reduce((sum, h) => sum + h, 0);
  const totalVh = INTRO_VH + roomsTotalVh + ROOFTOP_VH;
  const atriumEnd = INTRO_VH / totalVh;
  const roomsEnd = (INTRO_VH + roomsTotalVh) / totalVh;

  return {
    droneEnd: atriumEnd * 0.42,
    gateOpenAt: atriumEnd * 0.48,
    gateEnd: atriumEnd * 0.84,
    atriumEnd,
    roomsEnd,
    roomHeights,
    totalVh,
  };
}

export function buildRoomScrollSegments(developers: DeveloperRoomProfile[]): RoomScrollSegment[] {
  const { atriumEnd, roomsEnd, roomHeights, totalVh } = computeNormalizedMilestones(developers);
  const segments: RoomScrollSegment[] = [];
  let cursor = atriumEnd;

  for (let i = 0; i < roomHeights.length; i++) {
    const share = roomHeights[i] / totalVh;
    const end = i === roomHeights.length - 1 ? roomsEnd : cursor + share;
    segments.push({ roomIndex: i, start: cursor, end });
    cursor = end;
  }
  return segments;
}

export function getRooftopStartProgress(developers: DeveloperRoomProfile[]): number {
  return computeNormalizedMilestones(developers).roomsEnd;
}

export function evaluateTourScroll(
  rawProgress: number,
  developers: DeveloperRoomProfile[],
): TourScrollState {
  const p = Math.min(Math.max(rawProgress, 0), 1);
  const { droneEnd, gateOpenAt, gateEnd, atriumEnd, roomsEnd } =
    computeNormalizedMilestones(developers);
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
      rooftopProgress: 0,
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
      rooftopProgress: 0,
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
      rooftopProgress: 0,
      segments,
    };
  }

  if (p >= roomsEnd) {
    const rooftopSpan = Math.max(1 - roomsEnd, 0.0001);
    const rooftopProgress = Math.min(Math.max((p - roomsEnd) / rooftopSpan, 0), 1);
    return {
      phase: 'rooftop',
      gateOpen: true,
      phaseProgress: rooftopProgress,
      activeRoomIndex: Math.max(developers.length - 1, 0),
      roomProgress: 1,
      activeProjectIndex: 0,
      projectProgress: 0,
      rooftopProgress,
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
    const focusStart = 0.18;
    const focusEnd = 0.86;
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
    rooftopProgress: 0,
    segments,
  };
}
