import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import nodemailer from 'nodemailer';
import path from 'path';
import type {
  ApprovedMemberPublic,
  AuthUser,
  ClientInquiry,
  InquiryScope,
  InquiryStatus,
  MemberRequest,
  PortfolioProject,
  ProjectCategory,
  PublicProfile,
} from './src/types.ts';

dotenv.config();

const geminiApiKey = (process.env.GEMINI_API_KEY || '').trim();
const ttsAi =
  geminiApiKey && geminiApiKey !== 'MY_GEMINI_API_KEY'
    ? new GoogleGenAI({
        apiKey: geminiApiKey,
        apiVersion: 'v1beta',
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      })
    : null;
const ttsCache = new Map<string, { audioBase64: string; mimeType: string }>();

const PORT = 3000;
const ROOT_DIR = process.cwd();
// On Vercel the deployment filesystem is read-only except /tmp (ephemeral).
const DATA_DIR = process.env.VERCEL ? '/tmp/team-terminator-data' : path.resolve(ROOT_DIR, '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'atifubedsoomro@gmail.com').trim().toLowerCase();
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredCredentialHash {
  salt: string;
  hash: string;
}

interface StoredApprovedMember extends ApprovedMemberPublic {
  passwordSalt: string;
  passwordHash: string;
}

interface StoredMemberRequest extends MemberRequest {
  passwordSalt?: string;
  passwordHash?: string;
}

interface StoredSession {
  id: string;
  tokenHash: string;
  uid: string;
  role: 'admin' | 'member';
  rememberMe: boolean;
  createdAt: string;
  expiresAt: string;
}

interface StoreSchema {
  adminCredentialHash: StoredCredentialHash | null;
  adminProfile: PublicProfile;
  projects: PortfolioProject[];
  memberRequests: StoredMemberRequest[];
  approvedMembers: StoredApprovedMember[];
  inquiries: ClientInquiry[];
  sessions: StoredSession[];
}

const VALID_CATEGORIES: Set<ProjectCategory> = new Set([
  'Web Application',
  '3D & Spatial',
  'AI & Automation',
  'Cybersecurity',
  'Developer Tools',
]);

const VALID_INQUIRY_SCOPES: Set<InquiryScope> = new Set([
  'Web Application',
  '3D & Spatial',
  'AI & Automation',
  'Cybersecurity',
  'Developer Tools',
  'Full Team Retainer',
]);

const VALID_INQUIRY_STATUSES: Set<InquiryStatus> = new Set(['new', 'reviewed', 'archived']);

function createDefaultAdminProfile(): PublicProfile {
  const now = new Date().toISOString();
  return {
    id: 'lead-atif-ubed',
    fullName: 'Atif Ubed',
    codename: 'Atif Ubed',
    specialty: 'Lead Systems & 3D Security Architect',
    role: 'admin',
    tagline: 'Architecting interactive web engineering, 3D spatial systems, and resilient applications.',
    bio: 'Lead full-stack engineer and security architect at Team Terminators, crafting high-precision web applications, WebGL spatial experiences, and developer tooling.',
    skills: ['TypeScript', 'React', 'Three.js', 'Node.js', 'Security', 'Firebase'],
    location: 'Pakistan',
    photoURL: '/src/assets/images/avatar_atif_ubed_1797172737914.jpg',
    github: '',
    linkedin: '',
    website: '',
    accent: '#00F0FF',
    status: 'active',
    createdAt: now,
    updatedAt: now,
  };
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isSafeScreenshotUrl(url: string): boolean {
  if (url.startsWith('/src/assets/images/') && !url.includes('..')) {
    return url.length <= 500;
  }
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url)) {
    return url.length <= 160_000;
  }
  return url.length <= 500 && isSafeHttpUrl(url);
}

function isSafeAvatarUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/src/assets/images/') && !url.includes('..')) {
    return true;
  }
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url)) {
    return url.length <= 150_000;
  }
  return url.length <= 500 && isSafeHttpUrl(url);
}

function isValidHexAccent(accent: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(accent);
}

function hashPassword(password: string, existingSalt?: string): StoredCredentialHash {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPasswordHash(password: string, stored: StoredCredentialHash): boolean {
  const derived = crypto.scryptSync(password, stored.salt, 64);
  const expected = Buffer.from(stored.hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyPlainEnvSecret(input: string, envSecret: string): boolean {
  const a = Buffer.from(input, 'utf8');
  const b = Buffer.from(envSecret, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const SESSION_COOKIE_NAME = 'tt_session';
const REMEMBER_ME_TTL_MS = 1000 * 60 * 60 * 24 * 30;
const SESSION_ONLY_TTL_MS = 1000 * 60 * 60 * 24;

interface SessionPayload {
  uid: string;
  email: string;
  fullName: string;
  codename: string;
  role: 'admin' | 'member';
  specialty: string;
  authSource: 'credentials';
  exp: number;
}

function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const out: Record<string, string> = {};
  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isSecureRequest(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return req.secure || forwardedProto === 'https';
}

function setSessionCookie(
  req: Request,
  res: Response,
  rawToken: string,
  rememberMe: boolean,
): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
  ];
  if (rememberMe) {
    parts.push(`Max-Age=${Math.floor(REMEMBER_ME_TTL_MS / 1000)}`);
    parts.push(`Expires=${new Date(Date.now() + REMEMBER_ME_TTL_MS).toUTCString()}`);
  }
  if (isSecureRequest(req)) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ];
  if (isSecureRequest(req)) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function verifyCookieMutationCsrf(req: Request): boolean {
  if (String(req.headers['x-requested-with'] || '').toLowerCase() === 'xmlhttprequest') {
    return true;
  }
  const originHeader = req.headers.origin;
  if (typeof originHeader === 'string' && originHeader) {
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      const expectedHost = String(req.get('x-forwarded-host') || req.get('host') || '')
        .split(',')[0]
        .trim()
        .toLowerCase();
      if (expectedHost && originHost === expectedHost) {
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}

function signSessionToken(user: AuthUser): string {
  const payload: SessionPayload = {
    uid: user.uid,
    email: user.email,
    fullName: user.fullName,
    codename: user.codename,
    role: user.role,
    specialty: user.specialty,
    authSource: 'credentials',
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

function verifySessionToken(token: string): AuthUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload.exp || payload.exp < Date.now()) return null;
    return {
      uid: payload.uid,
      email: payload.email,
      fullName: payload.fullName,
      codename: payload.codename,
      role: payload.role,
      specialty: payload.specialty,
      authSource: 'credentials',
    };
  } catch {
    return null;
  }
}

function createEmptyStore(): StoreSchema {
  return {
    adminCredentialHash: null,
    adminProfile: createDefaultAdminProfile(),
    projects: [],
    memberRequests: [],
    approvedMembers: [],
    inquiries: [],
    sessions: [],
  };
}

function normalizeAdminProfile(input?: Partial<PublicProfile> | null): PublicProfile {
  const fallback = createDefaultAdminProfile();
  if (!input) return fallback;
  return {
    id: 'lead-atif-ubed',
    fullName: typeof input.fullName === 'string' && input.fullName.trim() ? input.fullName.trim() : fallback.fullName,
    codename: typeof input.codename === 'string' && input.codename.trim() ? input.codename.trim() : fallback.codename,
    specialty: typeof input.specialty === 'string' && input.specialty.trim() ? input.specialty.trim() : fallback.specialty,
    role: 'admin',
    tagline: typeof input.tagline === 'string' ? input.tagline : fallback.tagline,
    bio: typeof input.bio === 'string' ? input.bio : fallback.bio,
    skills: Array.isArray(input.skills) ? input.skills : fallback.skills,
    location: typeof input.location === 'string' ? input.location : fallback.location,
    photoURL: typeof input.photoURL === 'string' ? input.photoURL : fallback.photoURL,
    github: typeof input.github === 'string' ? input.github : '',
    linkedin: typeof input.linkedin === 'string' ? input.linkedin : '',
    website: typeof input.website === 'string' ? input.website : '',
    accent: typeof input.accent === 'string' && isValidHexAccent(input.accent) ? input.accent : '#00F0FF',
    status: 'active',
    createdAt: typeof input.createdAt === 'string' ? input.createdAt : fallback.createdAt,
    updatedAt: typeof input.updatedAt === 'string' ? input.updatedAt : fallback.updatedAt,
  };
}

function loadStore(): StoreSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial = createEmptyStore();
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreSchema>;
    return {
      adminCredentialHash: parsed.adminCredentialHash ?? null,
      adminProfile: normalizeAdminProfile(parsed.adminProfile),
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      memberRequests: Array.isArray(parsed.memberRequests) ? parsed.memberRequests : [],
      approvedMembers: Array.isArray(parsed.approvedMembers) ? parsed.approvedMembers : [],
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    };
  } catch {
    const fallback = createEmptyStore();
    fs.writeFileSync(STORE_PATH, JSON.stringify(fallback, null, 2), 'utf8');
    return fallback;
  }
}

function saveStore(currentStore: StoreSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(currentStore, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

const store = loadStore();

function toPublicProfile(member: StoredApprovedMember): PublicProfile {
  return {
    id: member.id,
    fullName: member.fullName,
    codename: member.codename || member.fullName,
    specialty: member.specialty,
    role: member.role,
    tagline: member.tagline || `${member.specialty} at Team Terminators`,
    bio: member.bio || '',
    skills: Array.isArray(member.skills) ? member.skills : [],
    location: member.location || '',
    photoURL: member.photoURL || '',
    github: member.github || '',
    linkedin: member.linkedin || '',
    website: member.website || '',
    accent: member.accent && isValidHexAccent(member.accent) ? member.accent : '#38BDF8',
    status: member.status,
    createdAt: member.createdAt,
    updatedAt: member.updatedAt,
  };
}

function stripMemberSecrets(member: StoredApprovedMember): ApprovedMemberPublic {
  return {
    id: member.id,
    email: member.email,
    fullName: member.fullName,
    codename: member.codename,
    specialty: member.specialty,
    role: member.role,
    status: member.status,
    approvedBy: member.approvedBy,
    tagline: member.tagline || '',
    bio: member.bio || '',
    skills: Array.isArray(member.skills) ? member.skills : [],
    location: member.location || '',
    photoURL: member.photoURL || '',
    github: member.github || '',
    linkedin: member.linkedin || '',
    website: member.website || '',
    accent: member.accent || '#38BDF8',
    createdAt: member.createdAt,
    updatedAt: member.updatedAt,
  };
}

function stripRequestSecrets(reqItem: StoredMemberRequest): MemberRequest {
  return {
    id: reqItem.id,
    fullName: reqItem.fullName,
    codename: reqItem.codename,
    email: reqItem.email,
    specialty: reqItem.specialty,
    portfolioUrl: reqItem.portfolioUrl,
    motivation: reqItem.motivation,
    location: reqItem.location || '',
    tagline: reqItem.tagline || '',
    photoURL: reqItem.photoURL || '',
    status: reqItem.status,
    reviewedBy: reqItem.reviewedBy,
    createdAt: reqItem.createdAt,
    updatedAt: reqItem.updatedAt,
  };
}

function computeProfileCompletion(profile: PublicProfile): {
  completionPercent: number;
  missingFields: string[];
} {
  const checks: Array<{ label: string; ok: boolean }> = [
    { label: 'Full Name', ok: profile.fullName.trim().length >= 2 },
    { label: 'Role / Specialty', ok: profile.specialty.trim().length >= 2 },
    { label: 'Profile Picture', ok: profile.photoURL.trim().length > 0 },
    { label: 'Headline / Tagline', ok: profile.tagline.trim().length >= 8 },
    { label: 'Developer Bio', ok: profile.bio.trim().length >= 20 },
    { label: 'Core Skills (2+)', ok: profile.skills.length >= 2 },
    { label: 'Location', ok: profile.location.trim().length >= 2 },
    {
      label: 'GitHub, LinkedIn, or Portfolio Link',
      ok: Boolean(profile.github.trim() || profile.linkedin.trim() || profile.website.trim()),
    },
  ];
  const completedCount = checks.filter((c) => c.ok).length;
  const missingFields = checks.filter((c) => !c.ok).map((c) => c.label);
  return {
    completionPercent: Math.round((completedCount / checks.length) * 100),
    missingFields,
  };
}

interface AuthedRequest extends Request {
  user?: AuthUser;
  sessionInfo?: {
    rememberMe: boolean;
    expiresAt: string | null;
    rawToken?: string;
    viaCookie: boolean;
  };
}

function pruneExpiredSessions(nowMs = Date.now()): boolean {
  const before = store.sessions.length;
  store.sessions = store.sessions
    .filter((s) => {
      const exp = Date.parse(s.expiresAt);
      return Number.isFinite(exp) && exp > nowMs;
    })
    .slice(0, 200);
  return store.sessions.length !== before;
}

function createPersistentSession(
  user: AuthUser,
  rememberMe: boolean,
): { rawToken: string; expiresAt: string; rememberMe: boolean } {
  pruneExpiredSessions();
  const rawToken = `tts_${crypto.randomBytes(32).toString('hex')}`;
  const ttl = rememberMe ? REMEMBER_ME_TTL_MS : SESSION_ONLY_TTL_MS;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttl).toISOString();

  store.sessions.unshift({
    id: `sess_${crypto.randomUUID().slice(0, 8)}`,
    tokenHash: hashSessionToken(rawToken),
    uid: user.uid,
    role: user.role,
    rememberMe,
    createdAt: now.toISOString(),
    expiresAt,
  });
  store.sessions = store.sessions.slice(0, 200);
  saveStore(store);

  return { rawToken, expiresAt, rememberMe };
}

function buildLiveAuthUser(baseUser: Pick<AuthUser, 'uid' | 'role'>): AuthUser | null {
  if (baseUser.role === 'admin' || baseUser.uid === 'lead-atif-ubed') {
    const p = store.adminProfile;
    return {
      uid: 'lead-atif-ubed',
      email: ADMIN_EMAIL,
      fullName: p.fullName,
      codename: p.codename,
      role: 'admin',
      specialty: p.specialty,
      photoURL: p.photoURL,
      authSource: 'credentials',
    };
  }
  const member = store.approvedMembers.find((m) => m.id === baseUser.uid && m.status === 'active');
  if (!member) return null;
  return {
    uid: member.id,
    email: member.email,
    fullName: member.fullName,
    codename: member.codename,
    role: member.role,
    specialty: member.specialty,
    photoURL: member.photoURL || '',
    authSource: 'credentials',
  };
}

function resolveSessionFromRequest(req: Request): {
  user: AuthUser;
  rememberMe: boolean;
  expiresAt: string | null;
  rawToken: string;
  viaCookie: boolean;
  extended: boolean;
} | null {
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const cookieToken = parseCookies(req)[SESSION_COOKIE_NAME] || '';

  const token = bearerToken || cookieToken;
  const viaCookie = !bearerToken && Boolean(cookieToken);
  if (!token) return null;

  if (token.startsWith('tts_')) {
    const tokenHash = hashSessionToken(token);
    const nowMs = Date.now();
    const session = store.sessions.find((s) => s.tokenHash === tokenHash);
    if (!session) return null;
    const expMs = Date.parse(session.expiresAt);
    if (!Number.isFinite(expMs) || expMs <= nowMs) {
      pruneExpiredSessions(nowMs);
      saveStore(store);
      return null;
    }
    const liveUser = buildLiveAuthUser({ uid: session.uid, role: session.role });
    if (!liveUser) return null;

    let extended = false;
    // Sliding window extension for Remember-Me sessions once more than 24h has elapsed
    if (session.rememberMe && expMs - nowMs < REMEMBER_ME_TTL_MS - 1000 * 60 * 60 * 24) {
      session.expiresAt = new Date(nowMs + REMEMBER_ME_TTL_MS).toISOString();
      extended = true;
      saveStore(store);
    }

    return {
      user: liveUser,
      rememberMe: session.rememberMe,
      expiresAt: session.expiresAt,
      rawToken: token,
      viaCookie,
      extended,
    };
  }

  const parsed = verifySessionToken(token);
  if (!parsed) return null;
  const liveUser = buildLiveAuthUser(parsed);
  if (!liveUser) return null;
  return {
    user: liveUser,
    rememberMe: true,
    expiresAt: null,
    rawToken: token,
    viaCookie,
    extended: false,
  };
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const resolved = resolveSessionFromRequest(req);
  if (!resolved) {
    const cookies = parseCookies(req);
    if (cookies[SESSION_COOKIE_NAME]) {
      clearSessionCookie(req, res);
    }
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const isMutation =
    req.method === 'POST' ||
    req.method === 'PUT' ||
    req.method === 'PATCH' ||
    req.method === 'DELETE';
  if (resolved.viaCookie && isMutation && !verifyCookieMutationCsrf(req)) {
    res.status(403).json({ error: 'Cross-site request blocked.' });
    return;
  }

  if (resolved.viaCookie && resolved.extended) {
    setSessionCookie(req, res, resolved.rawToken, resolved.rememberMe);
  }

  req.user = resolved.user;
  req.sessionInfo = {
    rememberMe: resolved.rememberMe,
    expiresAt: resolved.expiresAt,
    rawToken: resolved.rawToken,
    viaCookie: resolved.viaCookie,
  };
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Administrator clearance required.' });
      return;
    }
    next();
  });
}

function buildGuidelinesEmail(
  member: ApprovedMemberPublic,
  usesApplicantPassword: boolean,
  appUrl: string,
): { subject: string; text: string; html: string } {
  const loginUrl = `${appUrl.replace(/\/$/, '')}/login`;
  const studioUrl = `${appUrl.replace(/\/$/, '')}/studio`;
  const passwordNote = usesApplicantPassword
    ? 'Sign in with your email and the password you chose during registration.'
    : 'Sign in with your email and contact Team Lead to confirm your password.';
  const subject = `[Team Terminators] Welcome ${member.fullName} — Account Approved`;
  const text = `Welcome to Team Terminators, ${member.fullName}!

Your membership request has been approved by Team Lead ${store.adminProfile.fullName}.

=== ACCOUNT ACCESS ===
Portal URL: ${loginUrl}
Profile & Project Studio: ${studioUrl}
Email: ${member.email}
Password: ${passwordNote}
Specialty: ${member.specialty}

=== ENGINEERING PORTFOLIO GUIDELINES ===
1. Live Preview Standard: Every published project must include a working HTTPS live URL, crisp screenshots, and a clear architectural summary.
2. Profile Completion: Complete your developer profile (photo, bio, skills, and links) inside Studio so visitors see your details in the 3D building and Team directory.
3. Zero-Trust Security: Never expose API keys, credentials, or private user data in client repositories or public demos.
4. Performance Discipline: Keep 3D assets, media, and responsive desktop/mobile layouts fast across all devices.

Approved by: ${store.adminProfile.fullName} (Lead Architect, Team Terminators)`;

  const html = `<div style="font-family: 'Segoe UI', Arial, sans-serif; background:#06070B; color:#E6EDF7; padding:32px; border:1px solid #1E293B; max-width:640px;">
    <h2 style="color:#00F0FF; margin:0 0 8px;">Team Terminators — Membership Approved</h2>
    <p style="color:#94A3B8; margin:0 0 24px;">Welcome <strong style="color:#FFFFFF;">${member.fullName}</strong>. Your membership request has been approved by <strong style="color:#FFFFFF;">${store.adminProfile.fullName}</strong>.</p>
    <div style="background:#0F131F; border:1px solid #1E293B; padding:20px; margin-bottom:24px;">
      <p style="margin:0 0 8px; color:#00F0FF; font-weight:600;">Account Access</p>
      <p style="margin:4px 0;"><strong>Portal:</strong> <a href="${loginUrl}" style="color:#00F0FF;">${loginUrl}</a></p>
      <p style="margin:4px 0;"><strong>Email:</strong> ${member.email}</p>
      <p style="margin:4px 0;"><strong>Password:</strong> ${passwordNote}</p>
      <p style="margin:4px 0;"><strong>Specialty:</strong> ${member.specialty}</p>
    </div>
    <div style="background:#0F131F; border:1px solid #1E293B; padding:20px;">
      <p style="margin:0 0 12px; color:#00F0FF; font-weight:600;">Engineering Portfolio Guidelines</p>
      <ol style="margin:0; padding-left:20px; line-height:1.7; color:#CBD5E1;">
        <li><strong>Live Preview Standard:</strong> Include a working HTTPS live URL, crisp screenshots, and technical bullet points on every project.</li>
        <li><strong>Profile Completion:</strong> Complete your profile picture, bio, skills, and links in Studio so your floor and developer card stay updated.</li>
        <li><strong>Zero-Trust Security:</strong> Never expose API keys, secrets, or PII in public codebases or demos.</li>
        <li><strong>Performance Discipline:</strong> Keep web layouts responsive on both desktop and mobile viewports.</li>
      </ol>
    </div>
  </div>`;

  return { subject, text, html };
}

async function trySendSmtpEmail(
  to: string,
  subject: string,
  text: string,
  html: string,
): Promise<{ sent: boolean; messageId?: string }> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) {
    return { sent: false };
  }
  const port = Number(process.env.SMTP_PORT || 587);
  const from = process.env.SMTP_FROM || `Team Terminators <${user}>`;
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
  const info = await transporter.sendMail({ from, to, subject, text, html });
  return { sent: true, messageId: info.messageId };
}

export function createApiApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1536kb' }));

  // --- Auth & Session Routes ---
  app.get('/api/auth/status', (_req, res) => {
    res.json({
      adminEmail: ADMIN_EMAIL,
      adminClaimed: Boolean(store.adminCredentialHash),
      adminConfiguredViaEnv: Boolean(process.env.ADMIN_PASSCODE),
      smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
    });
  });

  app.post('/api/auth/admin-claim', (req, res) => {
    if (process.env.ADMIN_PASSCODE || store.adminCredentialHash) {
      res.status(409).json({ error: 'Admin passcode is already configured.' });
      return;
    }
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : undefined;

    if (email !== ADMIN_EMAIL) {
      res.status(403).json({ error: `Only the designated lead (${ADMIN_EMAIL}) can claim admin access.` });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Passcode must be between 8 and 128 characters.' });
      return;
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      res.status(400).json({ error: 'Passcode and Confirm Passcode do not match.' });
      return;
    }

    const rememberMe = req.body?.rememberMe !== false;
    store.adminCredentialHash = hashPassword(password);
    saveStore(store);

    const p = store.adminProfile;
    const user: AuthUser = {
      uid: 'lead-atif-ubed',
      email: ADMIN_EMAIL,
      fullName: p.fullName,
      codename: p.codename,
      role: 'admin',
      specialty: p.specialty,
      photoURL: p.photoURL,
      authSource: 'credentials',
    };
    const session = createPersistentSession(user, rememberMe);
    setSessionCookie(req, res, session.rawToken, rememberMe);
    res.json({ user, rememberMe: session.rememberMe, expiresAt: session.expiresAt });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const rememberMe = req.body?.rememberMe !== false;
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    if (email === ADMIN_EMAIL) {
      const envPass = process.env.ADMIN_PASSCODE;
      let valid = false;
      if (envPass) {
        valid = verifyPlainEnvSecret(password, envPass);
      } else if (store.adminCredentialHash) {
        valid = verifyPasswordHash(password, store.adminCredentialHash);
      } else {
        res.status(409).json({
          error: 'First-run admin passcode has not been claimed yet. Set your admin passcode below.',
          needsClaim: true,
        });
        return;
      }

      if (!valid) {
        res.status(401).json({ error: 'Invalid credentials.' });
        return;
      }

      const p = store.adminProfile;
      const user: AuthUser = {
        uid: 'lead-atif-ubed',
        email: ADMIN_EMAIL,
        fullName: p.fullName,
        codename: p.codename,
        role: 'admin',
        specialty: p.specialty,
        photoURL: p.photoURL,
        authSource: 'credentials',
      };
      const session = createPersistentSession(user, rememberMe);
      setSessionCookie(req, res, session.rawToken, rememberMe);
      res.json({ user, rememberMe: session.rememberMe, expiresAt: session.expiresAt });
      return;
    }

    const member = store.approvedMembers.find((m) => m.email.toLowerCase() === email);
    if (!member || member.status !== 'active') {
      res.status(401).json({ error: 'Invalid credentials or pending admin approval.' });
      return;
    }
    const ok = verifyPasswordHash(password, {
      salt: member.passwordSalt,
      hash: member.passwordHash,
    });
    if (!ok) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const user: AuthUser = {
      uid: member.id,
      email: member.email,
      fullName: member.fullName,
      codename: member.codename,
      role: member.role,
      specialty: member.specialty,
      photoURL: member.photoURL || '',
      authSource: 'credentials',
    };
    const session = createPersistentSession(user, rememberMe);
    setSessionCookie(req, res, session.rawToken, rememberMe);
    res.json({ user, rememberMe: session.rememberMe, expiresAt: session.expiresAt });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({
      user: req.user,
      rememberMe: req.sessionInfo?.rememberMe ?? true,
      expiresAt: req.sessionInfo?.expiresAt ?? null,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const cookieToken = parseCookies(req)[SESSION_COOKIE_NAME] || '';
    if (!bearerToken && cookieToken && !verifyCookieMutationCsrf(req)) {
      res.status(403).json({ error: 'Cross-site request blocked.' });
      return;
    }
    const token = bearerToken || cookieToken;
    if (token) {
      const tokenHash = hashSessionToken(token);
      const prevLen = store.sessions.length;
      store.sessions = store.sessions.filter((s) => s.tokenHash !== tokenHash);
      if (store.sessions.length !== prevLen) {
        saveStore(store);
      }
    }
    clearSessionCookie(req, res);
    res.json({ loggedOut: true });
  });

  // --- Profile Completion & Settings ---
  app.get('/api/profile', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    if (user.role === 'admin') {
      const profile = store.adminProfile;
      res.json({ profile, ...computeProfileCompletion(profile) });
      return;
    }
    const member = store.approvedMembers.find((m) => m.id === user.uid);
    if (!member) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    const profile = toPublicProfile(member);
    res.json({ profile, ...computeProfileCompletion(profile) });
  });

  app.patch('/api/profile', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const body = (req.body || {}) as Record<string, unknown>;

    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : undefined;
    const codename = typeof body.codename === 'string' ? body.codename.trim() : undefined;
    const specialty = typeof body.specialty === 'string' ? body.specialty.trim() : undefined;
    const tagline = typeof body.tagline === 'string' ? body.tagline.trim() : undefined;
    const bio = typeof body.bio === 'string' ? body.bio.trim() : undefined;
    const location = typeof body.location === 'string' ? body.location.trim() : undefined;
    const photoURL = typeof body.photoURL === 'string' ? body.photoURL.trim() : undefined;
    const github = typeof body.github === 'string' ? body.github.trim() : undefined;
    const linkedin = typeof body.linkedin === 'string' ? body.linkedin.trim() : undefined;
    const website = typeof body.website === 'string' ? body.website.trim() : undefined;
    const accent = typeof body.accent === 'string' ? body.accent.trim() : undefined;
    const skillsRaw = Array.isArray(body.skills) ? body.skills : undefined;

    if (fullName !== undefined && (fullName.length < 2 || fullName.length > 100)) {
      res.status(400).json({ error: 'Full name must be 2-100 characters.' });
      return;
    }
    if (codename !== undefined && (codename.length < 2 || codename.length > 60)) {
      res.status(400).json({ error: 'Display handle must be 2-60 characters.' });
      return;
    }
    if (specialty !== undefined && (specialty.length < 2 || specialty.length > 80)) {
      res.status(400).json({ error: 'Specialty must be 2-80 characters.' });
      return;
    }
    if (tagline !== undefined && tagline.length > 200) {
      res.status(400).json({ error: 'Tagline must be at most 200 characters.' });
      return;
    }
    if (bio !== undefined && bio.length > 1500) {
      res.status(400).json({ error: 'Bio must be at most 1500 characters.' });
      return;
    }
    if (location !== undefined && location.length > 80) {
      res.status(400).json({ error: 'Location must be at most 80 characters.' });
      return;
    }
    if (photoURL !== undefined && !isSafeAvatarUrl(photoURL)) {
      res.status(400).json({ error: 'Profile picture must be a compressed JPEG/PNG/WebP image or valid URL.' });
      return;
    }
    for (const [label, link] of [
      ['GitHub URL', github],
      ['LinkedIn URL', linkedin],
      ['Website URL', website],
    ] as const) {
      if (link !== undefined && link !== '' && (!isSafeHttpUrl(link) || link.length > 300)) {
        res.status(400).json({ error: `${label} must start with http:// or https://.` });
        return;
      }
    }
    if (accent !== undefined && !isValidHexAccent(accent)) {
      res.status(400).json({ error: 'Accent color must be a valid 6-digit hex color.' });
      return;
    }

    const sanitizedSkills =
      skillsRaw !== undefined
        ? skillsRaw
            .filter((s): s is string => typeof s === 'string')
            .map((s) => s.trim())
            .filter((s) => s.length > 0 && s.length <= 36)
            .slice(0, 12)
        : undefined;

    const now = new Date().toISOString();
    let updatedProfile: PublicProfile;
    let freshUser: AuthUser;

    if (user.role === 'admin') {
      const current = store.adminProfile;
      updatedProfile = {
        ...current,
        fullName: fullName ?? current.fullName,
        codename: codename ?? fullName ?? current.codename,
        specialty: specialty ?? current.specialty,
        tagline: tagline ?? current.tagline,
        bio: bio ?? current.bio,
        skills: sanitizedSkills ?? current.skills,
        location: location ?? current.location,
        photoURL: photoURL ?? current.photoURL,
        github: github ?? current.github,
        linkedin: linkedin ?? current.linkedin,
        website: website ?? current.website,
        accent: accent ?? current.accent,
        updatedAt: now,
      };
      store.adminProfile = updatedProfile;

      // Keep authored projects synced with updated name/specialty
      for (const proj of store.projects) {
        if (proj.authorUid === 'lead-atif-ubed' || proj.authorUid === user.uid) {
          proj.authorName = updatedProfile.fullName;
          proj.authorRole = updatedProfile.specialty;
          proj.updatedAt = now;
        }
      }

      freshUser = {
        uid: 'lead-atif-ubed',
        email: ADMIN_EMAIL,
        fullName: updatedProfile.fullName,
        codename: updatedProfile.codename,
        role: 'admin',
        specialty: updatedProfile.specialty,
        photoURL: updatedProfile.photoURL,
        authSource: 'credentials',
      };
    } else {
      const idx = store.approvedMembers.findIndex((m) => m.id === user.uid);
      if (idx === -1) {
        res.status(404).json({ error: 'Member account not found.' });
        return;
      }
      const existing = store.approvedMembers[idx];
      const nextMember: StoredApprovedMember = {
        ...existing,
        fullName: fullName ?? existing.fullName,
        codename: codename ?? fullName ?? existing.codename,
        specialty: specialty ?? existing.specialty,
        tagline: tagline ?? existing.tagline ?? '',
        bio: bio ?? existing.bio ?? '',
        skills: sanitizedSkills ?? existing.skills ?? [],
        location: location ?? existing.location ?? '',
        photoURL: photoURL ?? existing.photoURL ?? '',
        github: github ?? existing.github ?? '',
        linkedin: linkedin ?? existing.linkedin ?? '',
        website: website ?? existing.website ?? '',
        accent: accent ?? existing.accent ?? '#38BDF8',
        updatedAt: now,
      };
      store.approvedMembers[idx] = nextMember;

      for (const proj of store.projects) {
        if (proj.authorUid === nextMember.id) {
          proj.authorName = nextMember.fullName;
          proj.authorRole = nextMember.specialty;
          proj.updatedAt = now;
        }
      }

      updatedProfile = toPublicProfile(nextMember);
      freshUser = {
        uid: nextMember.id,
        email: nextMember.email,
        fullName: nextMember.fullName,
        codename: nextMember.codename,
        role: nextMember.role,
        specialty: nextMember.specialty,
        photoURL: nextMember.photoURL || '',
        authSource: 'credentials',
      };
    }

    saveStore(store);
    res.json({
      user: freshUser,
      profile: updatedProfile,
      ...computeProfileCompletion(updatedProfile),
    });
  });

  app.post('/api/profile/password', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const confirmPassword = typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'New password and confirm password do not match.' });
      return;
    }

    if (user.role === 'admin') {
      if (process.env.ADMIN_PASSCODE) {
        res.status(400).json({
          error: 'Admin passcode is locked via environment configuration (ADMIN_PASSCODE).',
        });
        return;
      }
      if (!store.adminCredentialHash || !verifyPasswordHash(currentPassword, store.adminCredentialHash)) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }
      store.adminCredentialHash = hashPassword(newPassword);
      saveStore(store);
      res.json({ updated: true });
      return;
    }

    const idx = store.approvedMembers.findIndex((m) => m.id === user.uid);
    if (idx === -1) {
      res.status(404).json({ error: 'Member account not found.' });
      return;
    }
    const member = store.approvedMembers[idx];
    if (!verifyPasswordHash(currentPassword, { salt: member.passwordSalt, hash: member.passwordHash })) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const nextCreds = hashPassword(newPassword);
    store.approvedMembers[idx].passwordSalt = nextCreds.salt;
    store.approvedMembers[idx].passwordHash = nextCreds.hash;
    store.approvedMembers[idx].updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ updated: true });
  });

  // --- Public Portfolio Projects ---
  app.get('/api/projects', (_req, res) => {
    const sorted = [...store.projects].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    res.json({ projects: sorted });
  });

  app.get('/api/projects/:id', (req, res) => {
    const project = store.projects.find((p) => p.id === req.params.id);
    if (!project) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ project });
  });

  app.post('/api/projects', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const tagline = typeof req.body?.tagline === 'string' ? req.body.tagline.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const category = req.body?.category as ProjectCategory;
    const liveUrl = typeof req.body?.liveUrl === 'string' ? req.body.liveUrl.trim() : '';
    const screenshotsRaw: unknown[] = Array.isArray(req.body?.screenshots) ? req.body.screenshots : [];
    const bulletPointsRaw: unknown[] = Array.isArray(req.body?.bulletPoints) ? req.body.bulletPoints : [];
    const techStackRaw: unknown[] = Array.isArray(req.body?.techStack) ? req.body.techStack : [];
    const featuredReq = Boolean(req.body?.featured);
    const clientName =
      typeof req.body?.clientName === 'string' ? req.body.clientName.trim().slice(0, 100) : '';
    const impactMetric =
      typeof req.body?.impactMetric === 'string' ? req.body.impactMetric.trim().slice(0, 120) : '';
    const architectureSummary =
      typeof req.body?.architectureSummary === 'string'
        ? req.body.architectureSummary.trim().slice(0, 1200)
        : '';
    const testimonialQuote =
      typeof req.body?.testimonialQuote === 'string'
        ? req.body.testimonialQuote.trim().slice(0, 600)
        : '';
    const testimonialAuthor =
      typeof req.body?.testimonialAuthor === 'string'
        ? req.body.testimonialAuthor.trim().slice(0, 120)
        : '';

    if (title.length < 2 || title.length > 120) {
      res.status(400).json({ error: 'Title must be 2-120 characters.' });
      return;
    }
    if (tagline.length < 4 || tagline.length > 200) {
      res.status(400).json({ error: 'Tagline must be 4-200 characters.' });
      return;
    }
    if (description.length < 10 || description.length > 4000) {
      res.status(400).json({ error: 'Description must be 10-4000 characters.' });
      return;
    }
    if (!VALID_CATEGORIES.has(category)) {
      res.status(400).json({ error: 'Invalid project category.' });
      return;
    }
    if (!isSafeHttpUrl(liveUrl) || liveUrl.length > 500) {
      res.status(400).json({ error: 'Live URL must be a valid http:// or https:// address.' });
      return;
    }

    const screenshots = screenshotsRaw
      .filter((s: unknown): s is string => typeof s === 'string')
      .map((s: string) => s.trim())
      .filter((s: string) => s.length > 0 && isSafeScreenshotUrl(s))
      .slice(0, 6);

    const bulletPoints = bulletPointsRaw
      .filter((b: unknown): b is string => typeof b === 'string')
      .map((b: string) => b.trim())
      .filter((b: string) => b.length > 0 && b.length <= 240)
      .slice(0, 8);

    const techStack = techStackRaw
      .filter((t: unknown): t is string => typeof t === 'string')
      .map((t: string) => t.trim())
      .filter((t: string) => t.length > 0 && t.length <= 40)
      .slice(0, 8);

    if (bulletPoints.length === 0) {
      res.status(400).json({ error: 'Please include at least one highlight bullet point.' });
      return;
    }

    const now = new Date().toISOString();
    const project: PortfolioProject = {
      id: `proj-${crypto.randomUUID().slice(0, 8)}`,
      title,
      tagline,
      description,
      category,
      liveUrl,
      screenshots,
      bulletPoints,
      techStack: techStack.length > 0 ? techStack : ['Web Application'],
      ...(clientName ? { clientName } : {}),
      ...(impactMetric ? { impactMetric } : {}),
      ...(architectureSummary ? { architectureSummary } : {}),
      ...(testimonialQuote ? { testimonialQuote } : {}),
      ...(testimonialAuthor ? { testimonialAuthor } : {}),
      authorUid: user.uid,
      authorName: user.fullName,
      authorRole: user.specialty,
      featured: user.role === 'admin' ? featuredReq : false,
      createdAt: now,
      updatedAt: now,
    };

    store.projects.unshift(project);
    saveStore(store);
    res.status(201).json({ project });
  });

  app.patch('/api/projects/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const idx = store.projects.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const existing = store.projects[idx];
    if (user.role !== 'admin' && existing.authorUid !== user.uid) {
      res.status(403).json({ error: 'You may only edit your own projects.' });
      return;
    }
    const updates: Partial<PortfolioProject> = {};
    if (typeof req.body?.featured === 'boolean' && user.role === 'admin') {
      updates.featured = req.body.featured;
    }
    if (typeof req.body?.title === 'string') {
      const nextTitle = req.body.title.trim();
      if (nextTitle.length < 2 || nextTitle.length > 120) {
        res.status(400).json({ error: 'Title must be 2-120 characters.' });
        return;
      }
      updates.title = nextTitle;
    }
    if (typeof req.body?.tagline === 'string') {
      const nextTagline = req.body.tagline.trim();
      if (nextTagline.length < 4 || nextTagline.length > 200) {
        res.status(400).json({ error: 'Tagline must be 4-200 characters.' });
        return;
      }
      updates.tagline = nextTagline;
    }
    if (typeof req.body?.description === 'string') {
      const nextDesc = req.body.description.trim();
      if (nextDesc.length < 10 || nextDesc.length > 4000) {
        res.status(400).json({ error: 'Description must be 10-4000 characters.' });
        return;
      }
      updates.description = nextDesc;
    }
    if (typeof req.body?.liveUrl === 'string') {
      const nextUrl = req.body.liveUrl.trim();
      if (!isSafeHttpUrl(nextUrl) || nextUrl.length > 500) {
        res.status(400).json({ error: 'Live URL must be a valid http:// or https:// address.' });
        return;
      }
      updates.liveUrl = nextUrl;
    }
    if (req.body?.category !== undefined) {
      if (!VALID_CATEGORIES.has(req.body.category)) {
        res.status(400).json({ error: 'Invalid project category.' });
        return;
      }
      updates.category = req.body.category;
    }
    if (Array.isArray(req.body?.screenshots)) {
      updates.screenshots = req.body.screenshots
        .filter((s: unknown): s is string => typeof s === 'string')
        .map((s: string) => s.trim())
        .filter((s: string) => s.length > 0 && isSafeScreenshotUrl(s))
        .slice(0, 6);
    }
    if (Array.isArray(req.body?.bulletPoints)) {
      const nextBullets = req.body.bulletPoints
        .filter((b: unknown): b is string => typeof b === 'string')
        .map((b: string) => b.trim())
        .filter((b: string) => b.length > 0 && b.length <= 240)
        .slice(0, 8);
      if (nextBullets.length === 0) {
        res.status(400).json({ error: 'Please include at least one highlight bullet point.' });
        return;
      }
      updates.bulletPoints = nextBullets;
    }
    if (Array.isArray(req.body?.techStack)) {
      const nextStack = req.body.techStack
        .filter((t: unknown): t is string => typeof t === 'string')
        .map((t: string) => t.trim())
        .filter((t: string) => t.length > 0 && t.length <= 40)
        .slice(0, 8);
      updates.techStack = nextStack.length > 0 ? nextStack : ['Web Application'];
    }
    if (typeof req.body?.clientName === 'string') {
      updates.clientName = req.body.clientName.trim().slice(0, 100) || undefined;
    }
    if (typeof req.body?.impactMetric === 'string') {
      updates.impactMetric = req.body.impactMetric.trim().slice(0, 120) || undefined;
    }
    if (typeof req.body?.architectureSummary === 'string') {
      updates.architectureSummary = req.body.architectureSummary.trim().slice(0, 1200) || undefined;
    }
    if (typeof req.body?.testimonialQuote === 'string') {
      updates.testimonialQuote = req.body.testimonialQuote.trim().slice(0, 600) || undefined;
    }
    if (typeof req.body?.testimonialAuthor === 'string') {
      updates.testimonialAuthor = req.body.testimonialAuthor.trim().slice(0, 120) || undefined;
    }
    updates.updatedAt = new Date().toISOString();

    store.projects[idx] = { ...existing, ...updates };
    saveStore(store);
    res.json({ project: store.projects[idx] });
  });

  app.delete('/api/projects/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const idx = store.projects.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const existing = store.projects[idx];
    if (user.role !== 'admin' && existing.authorUid !== user.uid) {
      res.status(403).json({ error: 'You may only delete your own projects.' });
      return;
    }
    store.projects.splice(idx, 1);
    saveStore(store);
    res.json({ deleted: true });
  });

  // --- Member Registration Route (/register -> Admin) ---
  app.post('/api/register', (req, res) => {
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const codename =
      typeof req.body?.codename === 'string' && req.body.codename.trim()
        ? req.body.codename.trim()
        : fullName;
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const specialty = typeof req.body?.specialty === 'string' ? req.body.specialty.trim() : '';
    const portfolioUrl = typeof req.body?.portfolioUrl === 'string' ? req.body.portfolioUrl.trim() : '';
    const motivation = typeof req.body?.motivation === 'string' ? req.body.motivation.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';
    const location = typeof req.body?.location === 'string' ? req.body.location.trim().slice(0, 80) : '';
    const tagline = typeof req.body?.tagline === 'string' ? req.body.tagline.trim().slice(0, 200) : '';
    const photoURL = typeof req.body?.photoURL === 'string' ? req.body.photoURL.trim() : '';

    if (fullName.length < 2 || fullName.length > 100) {
      res.status(400).json({ error: 'Full name must be 2-100 characters.' });
      return;
    }
    if (codename.length < 2 || codename.length > 60) {
      res.status(400).json({ error: 'Display handle must be 2-60 characters.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (email === ADMIN_EMAIL) {
      res.status(409).json({ error: 'This email belongs to the Team Lead administrator account.' });
      return;
    }
    if (specialty.length < 2 || specialty.length > 80) {
      res.status(400).json({ error: 'Primary specialty is required.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Password and Confirm Password do not match.' });
      return;
    }
    if (portfolioUrl && !isSafeHttpUrl(portfolioUrl)) {
      res.status(400).json({ error: 'Portfolio URL must start with http:// or https://.' });
      return;
    }
    if (!isSafeAvatarUrl(photoURL)) {
      res.status(400).json({ error: 'Profile picture must be a compressed JPEG/PNG/WebP image.' });
      return;
    }
    if (motivation.length < 10 || motivation.length > 1500) {
      res.status(400).json({ error: 'Please share at least 10 characters about your background.' });
      return;
    }

    const existingMember = store.approvedMembers.find((m) => m.email === email && m.status === 'active');
    if (existingMember) {
      res.status(409).json({ error: 'This email is already an active Team Terminators member.' });
      return;
    }

    const pendingReq = store.memberRequests.find((r) => r.email === email && r.status === 'pending');
    if (pendingReq) {
      res.status(409).json({ error: 'A registration request for this email is already awaiting admin approval.' });
      return;
    }

    const credHash = hashPassword(password);
    const now = new Date().toISOString();
    const requestDoc: StoredMemberRequest = {
      id: `req-${crypto.randomUUID().slice(0, 8)}`,
      fullName,
      codename,
      email,
      specialty,
      portfolioUrl,
      motivation,
      location,
      tagline,
      photoURL,
      passwordSalt: credHash.salt,
      passwordHash: credHash.hash,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };
    store.memberRequests.unshift(requestDoc);
    saveStore(store);

    res.status(201).json({ request: stripRequestSecrets(requestDoc) });
  });

  // --- Public Team Roster (no emails or secrets leaked) ---
  app.get('/api/team', (_req, res) => {
    const activeMembers = store.approvedMembers
      .filter((m) => m.status === 'active')
      .map(toPublicProfile);
    res.json({
      lead: store.adminProfile,
      members: activeMembers,
    });
  });

  // --- Client Project Inquiry Route (Public -> Admin) ---
  app.post('/api/inquiries', (req, res) => {
    const clientName =
      typeof req.body?.clientName === 'string' ? req.body.clientName.trim() : '';
    const clientEmail =
      typeof req.body?.clientEmail === 'string' ? req.body.clientEmail.trim().toLowerCase() : '';
    const company =
      typeof req.body?.company === 'string' ? req.body.company.trim().slice(0, 100) : '';
    const serviceScope = req.body?.serviceScope as InquiryScope;
    const preferredDeveloperId =
      typeof req.body?.preferredDeveloperId === 'string'
        ? req.body.preferredDeveloperId.trim().slice(0, 128)
        : '';
    const preferredDeveloperName =
      typeof req.body?.preferredDeveloperName === 'string'
        ? req.body.preferredDeveloperName.trim().slice(0, 100)
        : '';
    const budgetRange =
      typeof req.body?.budgetRange === 'string' ? req.body.budgetRange.trim().slice(0, 80) : '';
    const timeline =
      typeof req.body?.timeline === 'string' ? req.body.timeline.trim().slice(0, 80) : '';
    const projectBrief =
      typeof req.body?.projectBrief === 'string' ? req.body.projectBrief.trim() : '';

    if (clientName.length < 2 || clientName.length > 100) {
      res.status(400).json({ error: 'Your name must be 2-100 characters.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail) || clientEmail.length > 160) {
      res.status(400).json({ error: 'Please provide a valid work email address.' });
      return;
    }
    if (!VALID_INQUIRY_SCOPES.has(serviceScope)) {
      res.status(400).json({ error: 'Please select a valid service scope.' });
      return;
    }
    if (projectBrief.length < 15 || projectBrief.length > 2000) {
      res.status(400).json({ error: 'Project brief must be 15-2000 characters.' });
      return;
    }

    const now = new Date().toISOString();
    const inquiry: ClientInquiry = {
      id: `inq_${crypto.randomUUID().slice(0, 8)}`,
      clientName,
      clientEmail,
      ...(company ? { company } : {}),
      serviceScope,
      ...(preferredDeveloperId ? { preferredDeveloperId } : {}),
      ...(preferredDeveloperName ? { preferredDeveloperName } : {}),
      ...(budgetRange ? { budgetRange } : {}),
      ...(timeline ? { timeline } : {}),
      projectBrief,
      status: 'new',
      createdAt: now,
      updatedAt: now,
    };

    store.inquiries.unshift(inquiry);
    store.inquiries = store.inquiries.slice(0, 250);
    saveStore(store);

    res.status(201).json({ inquiry });
  });

  // --- Admin Routes ---
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    res.json({
      requests: store.memberRequests.map(stripRequestSecrets),
      members: store.approvedMembers.map(stripMemberSecrets),
      inquiries: store.inquiries,
    });
  });

  app.post('/api/admin/requests/:id/approve', requireAdmin, async (req: AuthedRequest, res) => {
    const reqIndex = store.memberRequests.findIndex((r) => r.id === req.params.id);
    if (reqIndex === -1) {
      res.status(404).json({ error: 'Registration request not found.' });
      return;
    }
    const targetReq = store.memberRequests[reqIndex];
    const now = new Date().toISOString();
    targetReq.status = 'approved';
    targetReq.reviewedBy = req.user!.email;
    targetReq.updatedAt = now;

    const usesApplicantPassword = Boolean(targetReq.passwordHash && targetReq.passwordSalt);
    const credHash: StoredCredentialHash = usesApplicantPassword
      ? { salt: targetReq.passwordSalt!, hash: targetReq.passwordHash! }
      : hashPassword(crypto.randomBytes(16).toString('hex'));

    const existingMemberIdx = store.approvedMembers.findIndex(
      (m) => m.email.toLowerCase() === targetReq.email.toLowerCase(),
    );

    const accentPalette = ['#38BDF8', '#A78BFA', '#34D399', '#F59E0B', '#F472B6', '#60A5FA'];
    const pickedAccent = accentPalette[store.approvedMembers.length % accentPalette.length];

    let savedMember: StoredApprovedMember;
    if (existingMemberIdx >= 0) {
      const prev = store.approvedMembers[existingMemberIdx];
      savedMember = {
        ...prev,
        fullName: targetReq.fullName,
        codename: targetReq.codename,
        specialty: targetReq.specialty,
        status: 'active',
        approvedBy: req.user!.email,
        tagline: targetReq.tagline || prev.tagline || `${targetReq.specialty} at Team Terminators`,
        bio: prev.bio || targetReq.motivation,
        location: targetReq.location || prev.location || '',
        photoURL: targetReq.photoURL || prev.photoURL || '',
        website: targetReq.portfolioUrl || prev.website || '',
        accent: prev.accent || pickedAccent,
        passwordSalt: usesApplicantPassword ? credHash.salt : prev.passwordSalt || credHash.salt,
        passwordHash: usesApplicantPassword ? credHash.hash : prev.passwordHash || credHash.hash,
        updatedAt: now,
      };
      store.approvedMembers[existingMemberIdx] = savedMember;
    } else {
      savedMember = {
        id: `mem-${crypto.randomUUID().slice(0, 8)}`,
        email: targetReq.email.toLowerCase(),
        fullName: targetReq.fullName,
        codename: targetReq.codename,
        specialty: targetReq.specialty,
        role: 'member',
        status: 'active',
        approvedBy: req.user!.email,
        tagline: targetReq.tagline || `${targetReq.specialty} at Team Terminators`,
        bio: targetReq.motivation,
        skills: [targetReq.specialty],
        location: targetReq.location || '',
        photoURL: targetReq.photoURL || '',
        github: '',
        linkedin: '',
        website: targetReq.portfolioUrl || '',
        accent: pickedAccent,
        passwordSalt: credHash.salt,
        passwordHash: credHash.hash,
        createdAt: now,
        updatedAt: now,
      };
      store.approvedMembers.unshift(savedMember);
    }

    saveStore(store);

    const appUrl =
      process.env.APP_URL || `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    const publicMember = stripMemberSecrets(savedMember);
    const emailPayload = buildGuidelinesEmail(publicMember, usesApplicantPassword, appUrl);

    let smtpResult: { sent: boolean; messageId?: string } = { sent: false };
    try {
      smtpResult = await trySendSmtpEmail(
        publicMember.email,
        emailPayload.subject,
        emailPayload.text,
        emailPayload.html,
      );
    } catch {
      smtpResult = { sent: false };
    }

    const mailtoUrl = `mailto:${encodeURIComponent(publicMember.email)}?subject=${encodeURIComponent(
      emailPayload.subject,
    )}&body=${encodeURIComponent(emailPayload.text)}`;

    res.json({
      member: publicMember,
      usesApplicantPassword,
      emailDispatchedVia: smtpResult.sent ? 'smtp' : 'preview',
      smtpMessageId: smtpResult.messageId,
      emailSubject: emailPayload.subject,
      emailBody: emailPayload.text,
      mailtoUrl,
    });
  });

  app.post('/api/admin/requests/:id/reject', requireAdmin, (req: AuthedRequest, res) => {
    const reqIndex = store.memberRequests.findIndex((r) => r.id === req.params.id);
    if (reqIndex === -1) {
      res.status(404).json({ error: 'Registration request not found.' });
      return;
    }
    store.memberRequests[reqIndex].status = 'rejected';
    store.memberRequests[reqIndex].reviewedBy = req.user!.email;
    store.memberRequests[reqIndex].updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ request: stripRequestSecrets(store.memberRequests[reqIndex]) });
  });

  app.patch('/api/admin/members/:id/status', requireAdmin, (req, res) => {
    const idx = store.approvedMembers.findIndex((m) => m.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Team member not found.' });
      return;
    }
    const status = req.body?.status;
    if (status !== 'active' && status !== 'revoked') {
      res.status(400).json({ error: 'Status must be active or revoked.' });
      return;
    }
    store.approvedMembers[idx].status = status;
    store.approvedMembers[idx].updatedAt = new Date().toISOString();
    if (status === 'revoked') {
      const revokedId = store.approvedMembers[idx].id;
      store.sessions = store.sessions.filter((s) => s.uid !== revokedId);
    }
    saveStore(store);
    res.json({ member: stripMemberSecrets(store.approvedMembers[idx]) });
  });

  app.patch('/api/admin/inquiries/:id', requireAdmin, (req, res) => {
    const idx = store.inquiries.findIndex((i) => i.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Client inquiry not found.' });
      return;
    }
    const status = req.body?.status as InquiryStatus;
    if (!VALID_INQUIRY_STATUSES.has(status)) {
      res.status(400).json({ error: 'Invalid inquiry status.' });
      return;
    }
    store.inquiries[idx].status = status;
    store.inquiries[idx].updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ inquiry: store.inquiries[idx] });
  });

  app.delete('/api/admin/inquiries/:id', requireAdmin, (req, res) => {
    const idx = store.inquiries.findIndex((i) => i.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Client inquiry not found.' });
      return;
    }
    store.inquiries.splice(idx, 1);
    saveStore(store);
    res.json({ deleted: true });
  });

  // --- Natural Male Voiceover TTS Route for Guided Office Tour ---
  app.post('/api/tts', async (req, res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (text.length < 2 || text.length > 650) {
      res.status(400).json({ error: 'Narration text must be 2-650 characters.' });
      return;
    }
    if (!ttsAi) {
      res.status(503).json({ error: 'Server voice synthesis key unavailable.' });
      return;
    }

    const cached = ttsCache.get(text);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      const interaction = await ttsAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style: 'Natural, warm, calm, articulate adult male architectural guide',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: 'en-US',
              voice: 'Charon',
            },
          ],
        },
        store: false,
      });

      const base64Audio = interaction.output_audio?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'No audio returned from voice synthesis model.' });
        return;
      }

      const mimeType = interaction.output_audio?.mime_type || 'audio/wav';
      const entry = { audioBase64: base64Audio, mimeType };

      if (ttsCache.size >= 40) {
        const oldestKey = ttsCache.keys().next().value;
        if (oldestKey) ttsCache.delete(oldestKey);
      }
      ttsCache.set(text, entry);

      res.json(entry);
    } catch {
      res.status(503).json({ error: 'Unable to synthesize guide narration audio.' });
    }
  });

  // Return JSON 404 for unknown /api/* endpoints instead of falling through to SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Safe Express error middleware so malformed JSON or oversized payloads never leak HTML stack traces
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const errObj = err as { type?: string; status?: number; statusCode?: number };
    if (errObj?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    if (errObj?.type === 'entity.too.large' || errObj?.status === 413) {
      res.status(413).json({ error: 'Request payload is too large (max 1.5MB).' });
      return;
    }
    if (req.path.startsWith('/api')) {
      const status =
        typeof errObj?.statusCode === 'number' && errObj.statusCode >= 400 && errObj.statusCode < 600
          ? errObj.statusCode
          : 500;
      res.status(status).json({ error: status >= 500 ? 'Internal server error.' : 'Request could not be processed.' });
      return;
    }
    next(err);
  });

  return app;
}

async function startServer() {
  const app = createApiApp();

  if (process.env.NODE_ENV !== 'production') {
    // Dynamic import keeps Vite (native bindings) out of the serverless bundle.
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Team Terminators server listening on http://0.0.0.0:${PORT}`);
  });
}

// On Vercel the API is served by api/index.ts; only self-host when run directly.
if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
