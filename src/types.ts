export type ProjectCategory =
  | 'Web Application'
  | '3D & Spatial'
  | 'AI & Automation'
  | 'Cybersecurity'
  | 'Developer Tools';

export const PROJECT_CATEGORIES: ProjectCategory[] = [
  'Web Application',
  '3D & Spatial',
  'AI & Automation',
  'Cybersecurity',
  'Developer Tools',
];

export interface PortfolioProject {
  id: string;
  title: string;
  tagline: string;
  description: string;
  category: ProjectCategory;
  liveUrl: string;
  livePreviewPath?: string;
  screenshots: string[];
  bulletPoints: string[];
  techStack: string[];
  clientName?: string;
  impactMetric?: string;
  architectureSummary?: string;
  testimonialQuote?: string;
  testimonialAuthor?: string;
  authorUid: string;
  authorName: string;
  authorRole: string;
  featured: boolean;
  createdAt: string;
  updatedAt: string;
}

export type InquiryScope = ProjectCategory | 'Full Team Retainer';
export type InquiryStatus = 'new' | 'reviewed' | 'archived';

export interface ClientInquiry {
  id: string;
  clientName: string;
  clientEmail: string;
  company?: string;
  serviceScope: InquiryScope;
  preferredDeveloperId?: string;
  preferredDeveloperName?: string;
  budgetRange?: string;
  timeline?: string;
  projectBrief: string;
  status: InquiryStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ClientInquiryInput {
  clientName: string;
  clientEmail: string;
  company?: string;
  serviceScope: InquiryScope;
  preferredDeveloperId?: string;
  preferredDeveloperName?: string;
  budgetRange?: string;
  timeline?: string;
  projectBrief: string;
}

export interface MemberRequest {
  id: string;
  fullName: string;
  codename: string;
  email: string;
  specialty: string;
  portfolioUrl: string;
  motivation: string;
  location?: string;
  tagline?: string;
  photoURL?: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovedMemberPublic {
  id: string;
  email: string;
  fullName: string;
  codename: string;
  specialty: string;
  role: 'member' | 'admin';
  status: 'active' | 'revoked';
  approvedBy: string;
  tagline?: string;
  bio?: string;
  skills?: string[];
  location?: string;
  photoURL?: string;
  github?: string;
  linkedin?: string;
  website?: string;
  accent?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Public, shareable developer profile (Firestore `profiles/{uid}`).
 * Never contains email or credentials. Drives the 3D offices, Team page and desk character.
 */
export interface PublicProfile {
  id: string; // Firebase Auth uid or server uid
  fullName: string;
  codename: string; // short handle, e.g. "Atif Ubed"
  specialty: string;
  role: 'member' | 'admin';
  tagline: string;
  bio: string;
  skills: string[];
  location: string;
  photoURL: string; // small (~256px) JPEG data URL, asset path, or ''
  github: string;
  linkedin: string;
  website: string;
  accent: string; // personal accent colour (hex) used for their desk/room glow
  status: 'active' | 'revoked';
  createdAt: string;
  updatedAt: string;
}

export interface ProfileUpdateInput {
  fullName?: string;
  codename?: string;
  specialty?: string;
  tagline?: string;
  bio?: string;
  skills?: string[];
  location?: string;
  photoURL?: string;
  github?: string;
  linkedin?: string;
  website?: string;
  accent?: string;
}

export interface ProfileResponse {
  profile: PublicProfile;
  completionPercent: number;
  missingFields: string[];
}

export interface AuthUser {
  uid: string;
  email: string;
  fullName: string;
  codename: string;
  role: 'admin' | 'member';
  specialty: string;
  photoURL?: string;
  authSource: 'credentials';
}

export interface AuthStatus {
  adminEmail: string;
  adminClaimed: boolean;
  adminConfiguredViaEnv: boolean;
  smtpConfigured: boolean;
}

export interface ApprovalEmailDispatch {
  member: ApprovedMemberPublic;
  usesApplicantPassword: boolean;
  emailDispatchedVia: 'smtp' | 'preview';
  smtpMessageId?: string;
  emailSubject: string;
  emailBody: string;
  mailtoUrl: string;
}

