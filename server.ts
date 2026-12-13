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
  MemberRequest,
  PortfolioProject,
  ProjectCategory,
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
const ttsCache = new Map<string, string>();

const PORT = 3000;
const ROOT_DIR = process.cwd();
// On Vercel the deployment filesystem is read-only except /tmp (ephemeral).
const DATA_DIR = process.env.VERCEL ? '/tmp/team-terminator-data' : path.resolve(ROOT_DIR, '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'atifubedsoomro@gmail.com').trim().toLowerCase();
const SECONDARY_ADMIN_EMAIL = 'elms@bbsutsd.edu.pk';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredCredentialHash {
  salt: string;
  hash: string;
}

interface StoredApprovedMember extends ApprovedMemberPublic {
  passwordSalt: string;
  passwordHash: string;
}

interface StoreSchema {
  adminCredentialHash: StoredCredentialHash | null;
  projects: PortfolioProject[];
  memberRequests: MemberRequest[];
  approvedMembers: StoredApprovedMember[];
}

const VALID_CATEGORIES: Set<ProjectCategory> = new Set([
  'Web Application',
  '3D & Spatial',
  'AI & Automation',
  'Cybersecurity',
  'Developer Tools',
]);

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
    return true;
  }
  return isSafeHttpUrl(url);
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

interface SessionPayload {
  uid: string;
  email: string;
  fullName: string;
  codename: string;
  role: 'admin' | 'member';
  specialty: string;
  authSource: 'credentials' | 'google';
  exp: number;
}

function signSessionToken(user: AuthUser): string {
  const payload: SessionPayload = {
    ...user,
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
      authSource: payload.authSource,
    };
  } catch {
    return null;
  }
}

function createEmptyStore(): StoreSchema {
  return {
    adminCredentialHash: null,
    projects: [],
    memberRequests: [],
    approvedMembers: [],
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
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      memberRequests: Array.isArray(parsed.memberRequests) ? parsed.memberRequests : [],
      approvedMembers: Array.isArray(parsed.approvedMembers) ? parsed.approvedMembers : [],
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
    createdAt: member.createdAt,
    updatedAt: member.updatedAt,
  };
}

interface AuthedRequest extends Request {
  user?: AuthUser;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const user = verifySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Invalid or expired session token.' });
    return;
  }
  req.user = user;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Administrator clearance required (Atif Ubed).' });
      return;
    }
    next();
  });
}

function buildGuidelinesEmail(
  member: ApprovedMemberPublic,
  generatedPassword: string,
  appUrl: string,
): { subject: string; text: string; html: string } {
  const loginUrl = `${appUrl.replace(/\/$/, '')}/login`;
  const studioUrl = `${appUrl.replace(/\/$/, '')}/studio`;
  const subject = `[Team Terminator] Welcome ${member.codename} — Login Credentials & Team Guidelines`;
  const text = `Welcome to Team Terminator, ${member.fullName} (${member.codename})!

Your registration request has been approved by Team Lead Atif Ubed.

=== LOGIN CREDENTIALS ===
Portal URL: ${loginUrl}
Project Studio: ${studioUrl}
Email: ${member.email}
Access Password: ${generatedPassword}
Specialty: ${member.specialty}

=== TEAM TERMINATOR GUIDELINES ===
1. Live Preview Standard: Every posted project must include a working HTTPS live URL, crisp screenshots, and a clear technical overview.
2. Zero-Trust Security: Never expose API keys, credentials, or private user data in client repositories or public demos.
3. Quality & Attribution: Only publish original engineering work or team collaborations with accurate contributor attribution.
4. Performance Discipline: Optimize 3D scenes, media assets, and interactive layouts for responsive desktop and mobile viewports.
5. Collaborative Integrity: Respect peer code reviews, communicate architecture decisions clearly, and uphold Team Terminator standards.

Approved by: Atif Ubed (Lead Developer, Team Terminator)`;

  const html = `<div style="font-family: 'Segoe UI', Arial, sans-serif; background:#06070B; color:#E6EDF7; padding:32px; border:1px solid #1E293B; max-width:640px;">
    <h2 style="color:#00F0FF; margin:0 0 8px;">Team Terminator — Membership Approved</h2>
    <p style="color:#94A3B8; margin:0 0 24px;">Welcome <strong style="color:#FFFFFF;">${member.fullName}</strong> (${member.codename}). Your membership request has been approved by Lead Developer <strong style="color:#FFFFFF;">Atif Ubed</strong>.</p>
    <div style="background:#0F131F; border:1px solid #1E293B; padding:20px; margin-bottom:24px;">
      <p style="margin:0 0 8px; color:#00F0FF; font-weight:600;">Login Credentials</p>
      <p style="margin:4px 0;"><strong>Portal:</strong> <a href="${loginUrl}" style="color:#00F0FF;">${loginUrl}</a></p>
      <p style="margin:4px 0;"><strong>Email:</strong> ${member.email}</p>
      <p style="margin:4px 0;"><strong>Password:</strong> <code style="background:#1E293B; padding:2px 8px; color:#B8FF00;">${generatedPassword}</code></p>
      <p style="margin:4px 0;"><strong>Specialty:</strong> ${member.specialty}</p>
    </div>
    <div style="background:#0F131F; border:1px solid #1E293B; padding:20px;">
      <p style="margin:0 0 12px; color:#00F0FF; font-weight:600;">Team Terminator Guidelines</p>
      <ol style="margin:0; padding-left:20px; line-height:1.7; color:#CBD5E1;">
        <li><strong>Live Preview Standard:</strong> Include a working HTTPS live URL, crisp screenshots, and technical bullet points on every project.</li>
        <li><strong>Zero-Trust Security:</strong> Never expose API keys, secrets, or PII in public codebases or demos.</li>
        <li><strong>Quality &amp; Attribution:</strong> Only publish authentic engineering work with clear authorship.</li>
        <li><strong>Performance Discipline:</strong> Keep 3D viewports, shaders, and web UIs fast and accessible.</li>
        <li><strong>Collaborative Integrity:</strong> Uphold peer review and open communication across the squad.</li>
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
  const from = process.env.SMTP_FROM || `Team Terminator <${user}>`;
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
  app.use(express.json({ limit: '256kb' }));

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
    if (email !== ADMIN_EMAIL) {
      res.status(403).json({ error: `Only the designated lead (${ADMIN_EMAIL}) can claim admin access.` });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Passcode must be between 8 and 128 characters.' });
      return;
    }
    store.adminCredentialHash = hashPassword(password);
    saveStore(store);

    const user: AuthUser = {
      uid: 'lead-atif-ubed',
      email: ADMIN_EMAIL,
      fullName: 'Atif Ubed',
      codename: 'Lead Architect',
      role: 'admin',
      specialty: 'Lead Systems & 3D Security Architect',
      authSource: 'credentials',
    };
    res.json({ token: signSessionToken(user), user });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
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

      const user: AuthUser = {
        uid: 'lead-atif-ubed',
        email: ADMIN_EMAIL,
        fullName: 'Atif Ubed',
        codename: 'Lead Architect',
        role: 'admin',
        specialty: 'Lead Systems & 3D Security Architect',
        authSource: 'credentials',
      };
      res.json({ token: signSessionToken(user), user });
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
      authSource: 'credentials',
    };
    res.json({ token: signSessionToken(user), user });
  });

  app.post('/api/auth/firebase-sync', async (req, res) => {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken) {
      res.status(400).json({ error: 'Missing Firebase ID token.' });
      return;
    }
    try {
      const configPath = path.resolve(ROOT_DIR, 'firebase-applet-config.json');
      if (!fs.existsSync(configPath)) {
        res.status(503).json({ error: 'Firebase configuration not available.' });
        return;
      }
      const fbConfig = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { apiKey?: string };
      if (!fbConfig.apiKey) {
        res.status(503).json({ error: 'Firebase API key unavailable.' });
        return;
      }
      const verifyResp = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(fbConfig.apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        },
      );
      if (!verifyResp.ok) {
        res.status(401).json({ error: 'Unable to verify Google Sign-In session.' });
        return;
      }
      const verifyData = (await verifyResp.json()) as {
        users?: Array<{
          localId: string;
          email?: string;
          emailVerified?: boolean;
          displayName?: string;
        }>;
      };
      const fbUser = verifyData.users?.[0];
      if (!fbUser?.email || !fbUser.emailVerified) {
        res.status(401).json({ error: 'Verified email required.' });
        return;
      }
      const email = fbUser.email.toLowerCase();

      if (email === ADMIN_EMAIL || email === SECONDARY_ADMIN_EMAIL) {
        const user: AuthUser = {
          uid: fbUser.localId,
          email,
          fullName: 'Atif Ubed',
          codename: 'Lead Architect',
          role: 'admin',
          specialty: 'Lead Systems & 3D Security Architect',
          authSource: 'google',
        };
        res.json({ token: signSessionToken(user), user });
        return;
      }

      const member = store.approvedMembers.find(
        (m) => m.email.toLowerCase() === email && m.status === 'active',
      );
      if (!member) {
        res.status(403).json({
          error: 'This Google email is not yet an approved Team Terminator member.',
        });
        return;
      }
      const user: AuthUser = {
        uid: fbUser.localId,
        email: member.email,
        fullName: member.fullName,
        codename: member.codename,
        role: member.role,
        specialty: member.specialty,
        authSource: 'google',
      };
      res.json({ token: signSessionToken(user), user });
    } catch {
      res.status(500).json({ error: 'Failed to verify Firebase session.' });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.user });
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
      .filter((s: string) => s.length > 0 && s.length <= 500 && isSafeScreenshotUrl(s))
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
      authorUid: user.uid,
      authorName: user.fullName,
      authorRole:
        user.role === 'admin'
          ? 'Lead Architect · Team Terminator'
          : `${user.codename} · ${user.specialty}`,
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
    if (typeof req.body?.title === 'string' && req.body.title.trim().length >= 2) {
      updates.title = req.body.title.trim().slice(0, 120);
    }
    if (typeof req.body?.tagline === 'string' && req.body.tagline.trim().length >= 4) {
      updates.tagline = req.body.tagline.trim().slice(0, 200);
    }
    if (typeof req.body?.description === 'string' && req.body.description.trim().length >= 10) {
      updates.description = req.body.description.trim().slice(0, 4000);
    }
    if (typeof req.body?.liveUrl === 'string' && isSafeHttpUrl(req.body.liveUrl.trim())) {
      updates.liveUrl = req.body.liveUrl.trim().slice(0, 500);
    }
    if (VALID_CATEGORIES.has(req.body?.category)) {
      updates.category = req.body.category;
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

  // --- Member Registration Route (/register -> Admin Atif Ubed) ---
  app.post('/api/register', (req, res) => {
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const codename = typeof req.body?.codename === 'string' ? req.body.codename.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const specialty = typeof req.body?.specialty === 'string' ? req.body.specialty.trim() : '';
    const portfolioUrl = typeof req.body?.portfolioUrl === 'string' ? req.body.portfolioUrl.trim() : '';
    const motivation = typeof req.body?.motivation === 'string' ? req.body.motivation.trim() : '';

    if (fullName.length < 2 || fullName.length > 100) {
      res.status(400).json({ error: 'Full name must be 2-100 characters.' });
      return;
    }
    if (codename.length < 2 || codename.length > 60) {
      res.status(400).json({ error: 'Codename must be 2-60 characters.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (specialty.length < 2 || specialty.length > 80) {
      res.status(400).json({ error: 'Primary specialty is required.' });
      return;
    }
    if (portfolioUrl && !isSafeHttpUrl(portfolioUrl)) {
      res.status(400).json({ error: 'Portfolio URL must start with http:// or https://.' });
      return;
    }
    if (motivation.length < 10 || motivation.length > 1500) {
      res.status(400).json({ error: 'Please share at least 10 characters about your background.' });
      return;
    }

    const existingMember = store.approvedMembers.find((m) => m.email === email && m.status === 'active');
    if (existingMember) {
      res.status(409).json({ error: 'This email is already an active Team Terminator member.' });
      return;
    }

    const pendingReq = store.memberRequests.find((r) => r.email === email && r.status === 'pending');
    if (pendingReq) {
      res.status(409).json({ error: 'A registration request for this email is already awaiting Atif Ubed approval.' });
      return;
    }

    const now = new Date().toISOString();
    const requestDoc: MemberRequest = {
      id: `req-${crypto.randomUUID().slice(0, 8)}`,
      fullName,
      codename,
      email,
      specialty,
      portfolioUrl,
      motivation,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };
    store.memberRequests.unshift(requestDoc);
    saveStore(store);

    res.status(201).json({ request: requestDoc });
  });

  // --- Public Team Roster (no emails leaked) ---
  app.get('/api/team', (_req, res) => {
    const activeMembers = store.approvedMembers
      .filter((m) => m.status === 'active')
      .map((m) => ({
        id: m.id,
        fullName: m.fullName,
        codename: m.codename,
        specialty: m.specialty,
        role: m.role,
      }));
    res.json({ members: activeMembers });
  });

  // --- Admin Routes (Atif Ubed only) ---
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    res.json({
      requests: store.memberRequests,
      members: store.approvedMembers.map(stripMemberSecrets),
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

    const generatedPassword = `TT-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
    const credHash = hashPassword(generatedPassword);

    const existingMemberIdx = store.approvedMembers.findIndex(
      (m) => m.email.toLowerCase() === targetReq.email.toLowerCase(),
    );

    let savedMember: StoredApprovedMember;
    if (existingMemberIdx >= 0) {
      savedMember = {
        ...store.approvedMembers[existingMemberIdx],
        fullName: targetReq.fullName,
        codename: targetReq.codename,
        specialty: targetReq.specialty,
        status: 'active',
        approvedBy: req.user!.email,
        passwordSalt: credHash.salt,
        passwordHash: credHash.hash,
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
    const emailPayload = buildGuidelinesEmail(publicMember, generatedPassword, appUrl);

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
      generatedPassword,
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
    res.json({ request: store.memberRequests[reqIndex] });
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
    saveStore(store);
    res.json({ member: stripMemberSecrets(store.approvedMembers[idx]) });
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
      res.json({ audioBase64: cached, mimeType: 'audio/wav' });
      return;
    }

    try {
      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style: 'Natural, warm, calm, articulate adult male architectural guide',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Charon' },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'No audio returned from voice synthesis model.' });
        return;
      }

      if (ttsCache.size >= 40) {
        const oldestKey = ttsCache.keys().next().value;
        if (oldestKey) ttsCache.delete(oldestKey);
      }
      ttsCache.set(text, base64Audio);

      res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
    } catch {
      res.status(503).json({ error: 'Unable to synthesize guide narration audio.' });
    }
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
    console.log(`Team Terminator server listening on http://0.0.0.0:${PORT}`);
  });
}

// On Vercel the API is served by api/index.ts; only self-host when run directly.
if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
