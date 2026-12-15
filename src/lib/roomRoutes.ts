import type { DeveloperRoomProfile } from '../three/developerRooms';
import type { PortfolioProject } from '../types';

const RESERVED_TOP_ROUTES = new Set([
  'demo',
  'projects',
  'team',
  'register',
  'login',
  'admin',
  'studio',
  'rooms',
  'api',
  'src',
  'assets',
]);

export function slugifySegment(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getRoomSlugFromProfile(dev: {
  id: string;
  role: 'admin' | 'member';
  fullName: string;
  codename?: string;
}): string {
  const base =
    slugifySegment(dev.fullName) ||
    slugifySegment(dev.codename || '') ||
    slugifySegment(dev.id) ||
    'floor';
  if (RESERVED_TOP_ROUTES.has(base)) {
    return `${base}-studio`;
  }
  return base;
}

export function getProjectSlug(project: Pick<PortfolioProject, 'id' | 'title'>): string {
  return slugifySegment(project.title) || slugifySegment(project.id) || 'project';
}

export function getRoomPath(
  dev: {
    id: string;
    role: 'admin' | 'member';
    fullName: string;
    codename?: string;
  },
  basePrefix = '',
): string {
  const cleanPrefix = basePrefix ? `/${basePrefix.replace(/^\/+|\/+$/g, '')}` : '';
  return `${cleanPrefix}/${getRoomSlugFromProfile(dev)}`;
}

export function getRoomProjectPath(
  dev: {
    id: string;
    role: 'admin' | 'member';
    fullName: string;
    codename?: string;
  },
  project: Pick<PortfolioProject, 'id' | 'title'>,
  basePrefix = '',
): string {
  const cleanPrefix = basePrefix ? `/${basePrefix.replace(/^\/+|\/+$/g, '')}` : '';
  return `${cleanPrefix}/${getRoomSlugFromProfile(dev)}/${getProjectSlug(project)}`;
}

export function findRoomForProject(
  developers: DeveloperRoomProfile[],
  project: Pick<PortfolioProject, 'id' | 'authorUid' | 'authorName'>,
): { roomIndex: number; projectIndex: number; developer: DeveloperRoomProfile } | null {
  for (let i = 0; i < developers.length; i++) {
    const dev = developers[i];
    const pIdx = dev.projects.findIndex((p) => p.id === project.id);
    if (pIdx !== -1) {
      return { roomIndex: i, projectIndex: pIdx, developer: dev };
    }
  }

  const fallbackIdx = developers.findIndex(
    (d) =>
      d.id === project.authorUid ||
      slugifySegment(d.fullName) === slugifySegment(project.authorName) ||
      (d.role === 'admin' && project.authorUid === 'lead-atif-ubed'),
  );
  if (fallbackIdx !== -1) {
    return { roomIndex: fallbackIdx, projectIndex: 0, developer: developers[fallbackIdx] };
  }
  return null;
}

export function resolveRoomAndProjectFromSlugs(
  developers: DeveloperRoomProfile[],
  roomSlug?: string,
  projectSlug?: string,
): { roomIndex: number; projectIndex: number } | null {
  if (!roomSlug || developers.length === 0) return null;
  const targetRoom = slugifySegment(roomSlug);

  let roomIndex = developers.findIndex((d) => getRoomSlugFromProfile(d) === targetRoom);

  if (roomIndex === -1) {
    roomIndex = developers.findIndex(
      (d) =>
        slugifySegment(d.id) === targetRoom ||
        slugifySegment(d.codename) === targetRoom ||
        slugifySegment(d.fullName) === targetRoom ||
        (d.role === 'admin' &&
          (targetRoom === 'executive-suite' ||
            targetRoom === 'lead-architect' ||
            targetRoom === 'lead-atif-ubed' ||
            targetRoom === 'floor-01')),
    );
  }

  if (roomIndex === -1) return null;

  const dev = developers[roomIndex];
  let projectIndex = 0;

  if (projectSlug && dev.projects.length > 0) {
    const targetProj = slugifySegment(projectSlug);
    const matchedProj = dev.projects.findIndex(
      (p) => getProjectSlug(p) === targetProj || slugifySegment(p.id) === targetProj,
    );
    if (matchedProj !== -1) {
      projectIndex = matchedProj;
    }
  }

  return { roomIndex, projectIndex };
}
