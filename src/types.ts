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
  authorUid: string;
  authorName: string;
  authorRole: string;
  featured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MemberRequest {
  id: string;
  fullName: string;
  codename: string;
  email: string;
  specialty: string;
  portfolioUrl: string;
  motivation: string;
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
  createdAt: string;
  updatedAt: string;
}

export interface AuthUser {
  uid: string;
  email: string;
  fullName: string;
  codename: string;
  role: 'admin' | 'member';
  specialty: string;
  authSource: 'credentials' | 'google';
}

export interface AuthStatus {
  adminEmail: string;
  adminClaimed: boolean;
  adminConfiguredViaEnv: boolean;
  smtpConfigured: boolean;
}

export interface ApprovalEmailDispatch {
  member: ApprovedMemberPublic;
  generatedPassword: string;
  emailDispatchedVia: 'smtp' | 'preview';
  smtpMessageId?: string;
  emailSubject: string;
  emailBody: string;
  mailtoUrl: string;
}
