import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import type { PortfolioProject, PublicProfile } from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

function coerceIsoString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate?: unknown }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export async function fetchPublicFirestoreProjects(): Promise<PortfolioProject[]> {
  try {
    const q = query(collection(db, 'projects'), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      return {
        id: docSnap.id,
        title: String(data.title || ''),
        tagline: String(data.tagline || ''),
        description: String(data.description || ''),
        category: (data.category as PortfolioProject['category']) || 'Web Application',
        liveUrl: String(data.liveUrl || ''),
        screenshots: Array.isArray(data.screenshots) ? (data.screenshots as string[]) : [],
        bulletPoints: Array.isArray(data.bulletPoints) ? (data.bulletPoints as string[]) : [],
        techStack: Array.isArray(data.techStack) ? (data.techStack as string[]) : [],
        authorUid: String(data.authorUid || ''),
        authorName: String(data.authorName || ''),
        authorRole: String(data.authorRole || ''),
        featured: Boolean(data.featured),
        createdAt: coerceIsoString(data.createdAt),
        updatedAt: coerceIsoString(data.updatedAt),
      };
    });
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, 'projects');
    } catch {
      // Fallback cleanly to primary backend API if offline or rules unauthenticated
    }
    return [];
  }
}

export async function fetchPublicFirestoreProfiles(): Promise<PublicProfile[]> {
  try {
    const q = query(collection(db, 'profiles'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        return {
          id: docSnap.id,
          fullName: String(data.fullName || ''),
          codename: String(data.codename || data.fullName || ''),
          specialty: String(data.specialty || 'Software Engineer'),
          role: (data.role === 'admin' ? 'admin' : 'member') as PublicProfile['role'],
          tagline: String(data.tagline || ''),
          bio: String(data.bio || ''),
          skills: Array.isArray(data.skills) ? (data.skills as string[]) : [],
          location: String(data.location || ''),
          photoURL: String(data.photoURL || ''),
          github: String(data.github || ''),
          linkedin: String(data.linkedin || ''),
          website: String(data.website || ''),
          accent: String(data.accent || '#38BDF8'),
          status: (data.status === 'revoked' ? 'revoked' : 'active') as PublicProfile['status'],
          createdAt: coerceIsoString(data.createdAt),
          updatedAt: coerceIsoString(data.updatedAt),
        };
      })
      .filter((p) => p.status === 'active');
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, 'profiles');
    } catch {
      // Fallback cleanly to primary backend API if offline
    }
    return [];
  }
}
