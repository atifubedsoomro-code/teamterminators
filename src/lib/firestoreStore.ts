import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import type { ClientInquiryInput, PortfolioProject, PublicProfile } from '../types';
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
        clientName: typeof data.clientName === 'string' ? data.clientName : undefined,
        impactMetric: typeof data.impactMetric === 'string' ? data.impactMetric : undefined,
        architectureSummary:
          typeof data.architectureSummary === 'string' ? data.architectureSummary : undefined,
        testimonialQuote:
          typeof data.testimonialQuote === 'string' ? data.testimonialQuote : undefined,
        testimonialAuthor:
          typeof data.testimonialAuthor === 'string' ? data.testimonialAuthor : undefined,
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

export async function submitPublicFirestoreInquiry(
  inquiryId: string,
  input: ClientInquiryInput,
): Promise<void> {
  try {
    const safeId = inquiryId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeId) return;
    await setDoc(doc(db, 'clientInquiries', safeId), {
      clientName: input.clientName.trim().slice(0, 100),
      clientEmail: input.clientEmail.trim().toLowerCase().slice(0, 160),
      company: (input.company || '').trim().slice(0, 100),
      serviceScope: input.serviceScope,
      preferredDeveloperId: (input.preferredDeveloperId || '').trim().slice(0, 128),
      preferredDeveloperName: (input.preferredDeveloperName || '').trim().slice(0, 100),
      budgetRange: (input.budgetRange || '').trim().slice(0, 80),
      timeline: (input.timeline || '').trim().slice(0, 80),
      projectBrief: input.projectBrief.trim().slice(0, 2000),
      status: 'new',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Primary persistence is server /api/inquiries; silently ignore Firestore errors when offline
  }
}
