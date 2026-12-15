import * as THREE from 'three';
import type { PortfolioProject } from '../types';

export const FLOOR_HEIGHT = 6.2;

export interface DeveloperRoomProfile {
  id: string;
  fullName: string;
  codename: string;
  specialty: string;
  role: 'admin' | 'member';
  roomTheme: 'architect' | 'spatial' | 'security' | 'ai' | 'fullstack';
  accentHex: string;
  secondaryHex: string;
  roomLabel: string;
  floorNumber: number;
  tagline?: string;
  bio?: string;
  skills?: string[];
  location?: string;
  photoURL?: string;
  github?: string;
  linkedin?: string;
  website?: string;
  projectCount: number;
  projects: PortfolioProject[];
  position: { x: number; y: number; z: number };
  facingYaw: number;
}

export interface WallFrameAnchor {
  worldPos: THREE.Vector3;
  worldNormal: THREE.Vector3;
  screenWorldPos: THREE.Vector3;
  screenYaw: number;
  screenWidth: number;
  screenHeight: number;
  project: PortfolioProject | null;
  projectId: string | null;
  slotIndex: number;
  highlightMat: THREE.MeshStandardMaterial | null;
}

export interface BuiltDeveloperRoom {
  profile: DeveloperRoomProfile;
  anchorGroup: THREE.Group;
  roomGroup: THREE.Group;
  hitProxy: THREE.Mesh;
  deskHitProxy: THREE.Mesh;
  loungeHitProxy: THREE.Mesh;
  projectFrameTargets: THREE.Object3D[];
  wallFrames: WallFrameAnchor[];
  animatedParts: THREE.Object3D[];
  roomLight: THREE.PointLight;
  worldForward: THREE.Vector3;
  disposableTextures: THREE.Texture[];
}

const THEME_PALETTES: Record<
  DeveloperRoomProfile['roomTheme'],
  { accent: string; secondary: string }
> = {
  architect: { accent: '#00F0FF', secondary: '#38BDF8' },
  spatial: { accent: '#38BDF8', secondary: '#A78BFA' },
  security: { accent: '#34D399', secondary: '#00F0FF' },
  ai: { accent: '#A78BFA', secondary: '#38BDF8' },
  fullstack: { accent: '#F59E0B', secondary: '#38BDF8' },
};

export function inferRoomTheme(
  specialty: string,
  index: number,
  isAdmin: boolean,
): DeveloperRoomProfile['roomTheme'] {
  if (isAdmin) return 'architect';
  const s = specialty.toLowerCase();
  if (s.includes('3d') || s.includes('webgl') || s.includes('spatial')) return 'spatial';
  if (s.includes('security') || s.includes('cyber') || s.includes('zero')) return 'security';
  if (s.includes('ai') || s.includes('autonomous') || s.includes('neural')) return 'ai';
  const cycle: DeveloperRoomProfile['roomTheme'][] = ['fullstack', 'spatial', 'security', 'ai'];
  return cycle[index % cycle.length];
}

export function buildDeveloperProfile(
  member: {
    id: string;
    fullName: string;
    codename: string;
    specialty: string;
    role: 'admin' | 'member';
    tagline?: string;
    bio?: string;
    skills?: string[];
    location?: string;
    photoURL?: string;
    github?: string;
    linkedin?: string;
    website?: string;
    accent?: string;
  },
  index: number,
  projects: PortfolioProject[] = [],
): DeveloperRoomProfile {
  const theme = inferRoomTheme(member.specialty, index, member.role === 'admin');
  const palette = THEME_PALETTES[theme];
  const customAccent =
    member.accent && /^#[0-9a-fA-F]{6}$/.test(member.accent) ? member.accent : palette.accent;
  const floorNumber = index + 1;

  return {
    ...member,
    roomTheme: theme,
    accentHex: customAccent,
    secondaryHex: palette.secondary,
    roomLabel: `Floor ${String(floorNumber).padStart(2, '0')}`,
    floorNumber,
    projectCount: projects.length,
    projects,
    position: { x: 0, y: index * FLOOR_HEIGHT, z: -3 },
    facingYaw: 0,
  };
}

export interface HeadquartersBuildingAssembly {
  root: THREE.Group;
  leftDoor: THREE.Group;
  rightDoor: THREE.Group;
  gateHitTargets: THREE.Object3D[];
  gateLight: THREE.PointLight;
  floorCount: number;
  totalHeight: number;
  disposableTextures: THREE.Texture[];
}

function createGateLogoSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const bgGrad = ctx.createLinearGradient(0, 0, 2048, 512);
    bgGrad.addColorStop(0, '#0C1425');
    bgGrad.addColorStop(0.5, '#13203A');
    bgGrad.addColorStop(1, '#0C1425');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 2048, 512);

    ctx.strokeStyle = '#00F0FF';
    ctx.lineWidth = 8;
    ctx.strokeRect(18, 18, 2012, 476);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, 1976, 440);

    const cx = 310;
    const cy = 256;
    const rad = 148;

    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#091120';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#00F0FF';
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cx - 86, cy - 66, 78, 22);
    ctx.fillRect(cx - 57, cy - 44, 22, 114);
    ctx.fillStyle = '#00F0FF';
    ctx.fillRect(cx + 8, cy - 66, 78, 22);
    ctx.fillRect(cx + 37, cy - 44, 22, 114);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(cx - 12, cy - 10, 24, 24);
    ctx.restore();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 112px "Chakra Petch", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('Team Terminators', 520, 256);

    ctx.fillStyle = '#00F0FF';
    ctx.font = 'bold 52px "JetBrains Mono", monospace';
    ctx.fillText('E N G I N E E R I N G   S T U D I O', 526, 348);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorPlaqueTexture(
  floorNumber: number,
  developerName: string,
  specialty: string,
  projectCount: number,
  accentHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0E1729';
    ctx.fillRect(0, 0, 1280, 256);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 1260, 236);

    ctx.fillStyle = accentHex;
    ctx.font = 'bold 28px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      `FLOOR ${String(floorNumber).padStart(2, '0')} · ${specialty.toUpperCase().slice(0, 38)}`,
      640,
      72,
    );

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 58px "Chakra Petch", sans-serif';
    ctx.fillText(developerName.slice(0, 30), 640, 150);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `${projectCount} Published Project${projectCount === 1 ? '' : 's'} · Click Desk to View Developer Profile`,
      640,
      208,
    );
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDeskNameplateTexture(name: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0B1324';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 5;
    ctx.strokeRect(6, 6, 500, 116);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 34px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(name.slice(0, 22), 256, 60);

    ctx.fillStyle = accentHex;
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText('CLICK DESK FOR PROFILE', 256, 98);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMonitorCodeTexture(accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#090F1C';
    ctx.fillRect(0, 0, 512, 256);

    // Top editor bar
    ctx.fillStyle = '#131F36';
    ctx.fillRect(0, 0, 512, 26);
    ctx.fillStyle = accentHex;
    ctx.fillRect(14, 9, 10, 10);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '13px "JetBrains Mono", monospace';
    ctx.fillText('workspace.tsx — Team Terminators', 34, 18);

    // Left file sidebar
    ctx.fillStyle = '#0E1729';
    ctx.fillRect(0, 26, 96, 230);
    for (let y = 42; y < 220; y += 22) {
      ctx.fillStyle = y === 64 ? accentHex : '#334155';
      ctx.fillRect(14, y, 64, 8);
    }

    // Simulated syntax-highlighted code lines
    const codeRows = [
      { w: 210, c: accentHex },
      { w: 280, c: '#E2E8F0' },
      { w: 165, c: '#38BDF8' },
      { w: 245, c: '#94A3B8' },
      { w: 190, c: '#34D399' },
      { w: 295, c: '#E2E8F0' },
      { w: 140, c: accentHex },
      { w: 225, c: '#94A3B8' },
    ];
    codeRows.forEach((row, idx) => {
      ctx.fillStyle = row.c;
      ctx.fillRect(118 + ((idx % 3) * 14), 48 + idx * 23, row.w, 8);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(0, 240, 255, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function fitTextEllipsis(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  const clean = text.trim();
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  let out = clean;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1).trimEnd();
  }
  return `${out}…`;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (lines.length === maxLines - 1) {
        const remaining = [current, ...words.slice(i)].filter(Boolean).join(' ');
        lines.push(fitTextEllipsis(ctx, remaining, maxWidth));
        return lines;
      }
      if (current) {
        lines.push(current);
        current = word;
      } else {
        lines.push(fitTextEllipsis(ctx, word, maxWidth));
        current = '';
      }
    }
  }
  if (current) {
    lines.push(lines.length >= maxLines ? fitTextEllipsis(ctx, current, maxWidth) : current);
  }
  return lines.slice(0, maxLines);
}

function extractHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return url.replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  }
}

function paintProjectWallCanvas(
  ctx: CanvasRenderingContext2D,
  project: PortfolioProject | null,
  slotIndex: number,
  accentHex: string,
  developerName: string,
  loadedImage?: HTMLImageElement,
) {
  const w = 1024;
  const h = 672;

  // Deep obsidian gallery mat background (no grid clutter, no neon outline)
  ctx.fillStyle = '#0A101E';
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w * 0.5, 40, 20, w * 0.5, 160, 520);
  glow.addColorStop(0, hexToRgba(accentHex, 0.14));
  glow.addColorStop(1, 'rgba(10, 16, 30, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Crisp 1px inner architectural mat border
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 2;
  drawRoundedRectPath(ctx, 14, 14, w - 28, h - 28, 18);
  ctx.stroke();

  if (project) {
    const padX = 38;
    const screenW = w - padX * 2;
    const domain = extractHostname(project.liveUrl);

    // Top studio header row
    ctx.fillStyle = accentHex;
    ctx.font = '700 17px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const indexLabel = `0${slotIndex + 1}`;
    ctx.fillText(indexLabel, padX, 44);
    const idxW = ctx.measureText(indexLabel).width;

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 16px "JetBrains Mono", monospace';
    ctx.fillText(` · ${project.category.toUpperCase()}`, padX + idxW + 4, 44);

    // Subtle right live domain status
    ctx.font = '500 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    const domainText = fitTextEllipsis(ctx, domain, 340);
    const domainW = ctx.measureText(domainText).width;
    ctx.fillStyle = '#34D399';
    ctx.beginPath();
    ctx.arc(w - padX - domainW - 14, 44, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText(domainText, w - padX, 44);

    // Showcase Media Window (aligned 1:1 with live CSS3D overlay)
    const imgX = padX;
    const imgY = 66;
    const imgH = 414;

    ctx.save();
    drawRoundedRectPath(ctx, imgX, imgY, screenW, imgH, 14);
    ctx.clip();

    ctx.fillStyle = '#080E1B';
    ctx.fillRect(imgX, imgY, screenW, imgH);

    if (loadedImage) {
      const ratio = Math.max(screenW / loadedImage.width, imgH / loadedImage.height);
      const dw = loadedImage.width * ratio;
      const dh = loadedImage.height * ratio;
      const dx = imgX + (screenW - dw) / 2;
      const dy = imgY + (imgH - dh) / 2;
      ctx.drawImage(loadedImage, dx, dy, dw, dh);

      const scrim = ctx.createLinearGradient(0, imgY + imgH - 110, 0, imgY + imgH);
      scrim.addColorStop(0, 'rgba(10, 16, 30, 0)');
      scrim.addColorStop(1, 'rgba(10, 16, 30, 0.44)');
      ctx.fillStyle = scrim;
      ctx.fillRect(imgX, imgY + imgH - 110, screenW, 110);
    } else {
      // Quiet dark architectural glass surface visible only from exterior / before live screen mounts
      const stageGlow = ctx.createRadialGradient(
        imgX + screenW * 0.5,
        imgY + imgH * 0.48,
        24,
        imgX + screenW * 0.5,
        imgY + imgH * 0.48,
        420,
      );
      stageGlow.addColorStop(0, hexToRgba(accentHex, 0.16));
      stageGlow.addColorStop(1, 'rgba(8, 14, 27, 0)');
      ctx.fillStyle = stageGlow;
      ctx.fillRect(imgX, imgY, screenW, imgH);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '700 32px "Chakra Petch", sans-serif';
      ctx.fillText(fitTextEllipsis(ctx, project.title, screenW - 120), imgX + screenW / 2, imgY + imgH / 2 - 22);

      ctx.fillStyle = accentHex;
      ctx.font = '500 17px "JetBrains Mono", monospace';
      ctx.fillText(fitTextEllipsis(ctx, domain, screenW - 120), imgX + screenW / 2, imgY + imgH / 2 + 16);

      ctx.fillStyle = '#7D8FA8';
      ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Live Interactive Web Preview', imgX + screenW / 2, imgY + imgH / 2 + 48);
    }
    ctx.restore();

    // Subtle bezel border around media window
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 2;
    drawRoundedRectPath(ctx, imgX, imgY, screenW, imgH, 14);
    ctx.stroke();

    // Editorial Typography Footer
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 34px "Chakra Petch", sans-serif';
    ctx.fillText(fitTextEllipsis(ctx, project.title, screenW), padX, 524);

    // Clean word-wrapped tagline (up to 2 lines, never truncated mid-word)
    ctx.fillStyle = '#B8C6DC';
    ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
    const taglineLines = wrapTextLines(ctx, project.tagline, screenW, 2);
    taglineLines.forEach((line, lineIdx) => {
      ctx.fillText(line, padX, 554 + lineIdx * 25);
    });

    // Subtle footer separator & metadata / action cue
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX, 604);
    ctx.lineTo(w - padX, 604);
    ctx.stroke();

    const stackText = project.techStack.slice(0, 3).join(' · ') || project.category;
    ctx.fillStyle = '#8A9BB8';
    ctx.font = '500 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(fitTextEllipsis(ctx, stackText, 540), padX, 636);

    // Vector arrow + clean CTA label
    const ctaLabel = 'INSPECT DESKTOP & MOBILE';
    ctx.fillStyle = accentHex;
    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(ctaLabel, w - padX - 24, 636);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(w - padX - 16, 630);
    ctx.lineTo(w - padX - 4, 630);
    ctx.moveTo(w - padX - 9, 625);
    ctx.lineTo(w - padX - 4, 630);
    ctx.lineTo(w - padX - 9, 635);
    ctx.stroke();
  } else {
    // Minimal architectural gallery placeholder frame
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 2;
    drawRoundedRectPath(ctx, 56, 56, w - 112, h - 112, 14);
    ctx.stroke();

    ctx.fillStyle = accentHex;
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`GALLERY SLOT 0${slotIndex + 1}`, w / 2, 276);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '700 34px "Chakra Petch", sans-serif';
    ctx.fillText(fitTextEllipsis(ctx, developerName, w - 180), w / 2, 330);

    ctx.fillStyle = '#7D8FA8';
    ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Projects published in Studio appear here', w / 2, 376);
  }
}

function createWallFrameTexture(
  project: PortfolioProject | null,
  slotIndex: number,
  accentHex: string,
  developerName: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 672;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    paintProjectWallCanvas(ctx, project, slotIndex, accentHex, developerName);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const shotUrl = project?.screenshots[0];
  if (project && shotUrl) {
    const img = new Image();
    if (/^https?:\/\//i.test(shotUrl)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (ctx) {
        paintProjectWallCanvas(ctx, project, slotIndex, accentHex, developerName, img);
        tex.needsUpdate = true;
      }
    };
    img.src = shotUrl;
  }

  return tex;
}

export function buildHeadquartersBuilding(
  floorCount: number,
  isSoftwareGl: boolean,
): HeadquartersBuildingAssembly {
  const root = new THREE.Group();
  const disposableTextures: THREE.Texture[] = [];
  const floors = Math.max(floorCount, 2);
  const towerHeight = floors * FLOOR_HEIGHT;
  const towerTopY = -1.46 + towerHeight;

  const titaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0x334463,
    metalness: 0.85,
    roughness: 0.24,
    clearcoat: 0.5,
  });
  const darkSlateMat = new THREE.MeshStandardMaterial({
    color: 0x141e30,
    metalness: 0.64,
    roughness: 0.38,
  });
  const terrazzoMat = new THREE.MeshStandardMaterial({
    color: 0x1a253c,
    metalness: 0.45,
    roughness: 0.3,
  });
  const glassFacadeMat = new THREE.MeshPhysicalMaterial({
    color: 0x22466e,
    metalness: 0.14,
    roughness: 0.08,
    transmission: 0.4,
    transparent: true,
    opacity: 0.46,
    clearcoat: 0.9,
  });
  const cyanNeonMat = new THREE.MeshStandardMaterial({
    color: 0x00f0ff,
    emissive: 0x00f0ff,
    emissiveIntensity: 1.7,
    roughness: 0.22,
  });
  const warmArchLightMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    emissive: 0x94a3b8,
    emissiveIntensity: 0.85,
  });
  const skyAccentMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.4,
  });

  // 1. Ground Foundation Platform & Lobby Reception Floor
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(44, 0.5, 54), darkSlateMat);
  foundation.position.set(0, -1.85, -3.5);
  foundation.receiveShadow = true;
  root.add(foundation);

  const atriumFloor = new THREE.Mesh(new THREE.BoxGeometry(41.5, 0.1, 50.5), terrazzoMat);
  atriumFloor.position.set(0, -1.58, -3.5);
  atriumFloor.receiveShadow = true;
  root.add(atriumFloor);

  // Lobby entry promenade leading from Gate (Z=20.5) to Tower Lobby (Z=8)
  const walkway = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.05, 16), darkSlateMat);
  walkway.position.set(0, -1.52, 13.5);
  walkway.receiveShadow = true;
  root.add(walkway);

  [-3.15, 3.15].forEach((x) => {
    const runner = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 15.5), cyanNeonMat);
    runner.position.set(x, -1.51, 13.5);
    root.add(runner);
  });

  // Exterior Entrance Plaza (Z = 20.5 -> 35.5)
  const plazaWalkway = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.16, 15), darkSlateMat);
  plazaWalkway.position.set(0, -1.9, 28.0);
  plazaWalkway.receiveShadow = true;
  root.add(plazaWalkway);

  [-4.3, 4.3].forEach((x) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 14.5), cyanNeonMat);
    strip.position.set(x, -1.81, 28.0);
    root.add(strip);
  });

  // 2. Multi-Floor Tower Shell (W=27.6m, D=25m, Z=-15.5..+9.5, rising `towerHeight` meters)
  const towerW = 27.6;
  const towerD = 25;
  const towerZ = -3;
  const midY = -1.46 + towerHeight / 2;

  // Rear Architectural Curtain Wall
  const backTowerWall = new THREE.Mesh(
    new THREE.BoxGeometry(towerW, towerHeight + 0.8, 0.5),
    darkSlateMat,
  );
  backTowerWall.position.set(0, midY, towerZ - towerD / 2);
  backTowerWall.receiveShadow = true;
  root.add(backTowerWall);

  // Glass Side Curtain Walls rising full tower height
  [-towerW / 2, towerW / 2].forEach((sideX) => {
    const glassCurtain = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, towerHeight, towerD),
      glassFacadeMat,
    );
    glassCurtain.position.set(sideX, midY, towerZ);
    root.add(glassCurtain);
  });

  // Full-Height Structural Steel Columns
  const colPositions: [number, number][] = [
    [-towerW / 2, towerZ + towerD / 2],
    [towerW / 2, towerZ + towerD / 2],
    [-towerW / 2, towerZ],
    [towerW / 2, towerZ],
    [-towerW / 2, towerZ - towerD / 2],
    [towerW / 2, towerZ - towerD / 2],
  ];
  colPositions.forEach(([cx, cz]) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.75, towerHeight + 1.4, 0.75), titaniumMat);
    col.position.set(cx, midY + 0.4, cz);
    col.castShadow = !isSoftwareGl;
    root.add(col);
  });

  // Exterior Horizontal Floor Bands on every level
  for (let f = 0; f <= floors; f++) {
    const slabY = -1.46 + f * FLOOR_HEIGHT;
    const frontBeam = new THREE.Mesh(new THREE.BoxGeometry(towerW + 0.4, 0.36, 0.48), titaniumMat);
    frontBeam.position.set(0, slabY, towerZ + towerD / 2);
    root.add(frontBeam);

    const frontGlow = new THREE.Mesh(new THREE.BoxGeometry(towerW + 0.42, 0.08, 0.52), cyanNeonMat);
    frontGlow.position.set(0, slabY + 0.16, towerZ + towerD / 2);
    root.add(frontGlow);

    [-towerW / 2, towerW / 2].forEach((sx) => {
      const sideBand = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, towerD + 0.4), titaniumMat);
      sideBand.position.set(sx, slabY, towerZ);
      root.add(sideBand);
    });
  }

  // Side Glass Elevator Shaft (Visual Vertical Core)
  const shaftX = -towerW / 2 - 1.35;
  const elevatorShaft = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, towerHeight, 2.6),
    glassFacadeMat,
  );
  elevatorShaft.position.set(shaftX, midY, towerZ + 2);
  root.add(elevatorShaft);

  const elevatorRail = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, towerHeight, 0.2),
    cyanNeonMat,
  );
  elevatorRail.position.set(shaftX, midY, towerZ + 3.25);
  root.add(elevatorRail);

  const elevatorCar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.4, 2.0), titaniumMat);
  elevatorCar.position.set(shaftX, -1.46 + Math.min(towerHeight * 0.45, 5.5), towerZ + 2);
  root.add(elevatorCar);

  // Rooftop Crown & Skylight Parapet
  const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(towerW + 1.2, 0.65, towerD + 1.2), darkSlateMat);
  roofDeck.position.set(0, towerTopY + 0.35, towerZ);
  root.add(roofDeck);

  const roofCrown = new THREE.Mesh(new THREE.BoxGeometry(15.5, 1.5, 2.2), titaniumMat);
  roofCrown.position.set(0, towerTopY + 1.35, towerZ + towerD / 2 - 1.2);
  root.add(roofCrown);

  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(towerW + 1.3, 0.14, 0.28), cyanNeonMat);
  roofTrim.position.set(0, towerTopY + 0.72, towerZ + towerD / 2 + 0.55);
  root.add(roofTrim);

  // 3. Front Lobby Podium & Motorized Sliding Gate (Z = 9.5 -> 20.5)
  const lobbyGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 8.6, 11.2), glassFacadeMat);
  lobbyGlassL.position.set(-13.8, 2.8, 15.0);
  root.add(lobbyGlassL);

  const lobbyGlassR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 8.6, 11.2), glassFacadeMat);
  lobbyGlassR.position.set(13.8, 2.8, 15.0);
  root.add(lobbyGlassR);

  const lobbyRoof = new THREE.Mesh(new THREE.BoxGeometry(28.4, 0.55, 11.5), darkSlateMat);
  lobbyRoof.position.set(0, 7.35, 15.0);
  root.add(lobbyRoof);

  const frontGlassL = new THREE.Mesh(new THREE.BoxGeometry(7.2, 8.6, 0.26), glassFacadeMat);
  frontGlassL.position.set(-9.9, 2.8, 20.5);
  root.add(frontGlassL);

  const frontGlassR = new THREE.Mesh(new THREE.BoxGeometry(7.2, 8.6, 0.26), glassFacadeMat);
  frontGlassR.position.set(9.9, 2.8, 20.5);
  root.add(frontGlassR);

  [-13.8, -6.1, 6.1, 13.8].forEach((x) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 9.6, 1.1), titaniumMat);
    pillar.position.set(x, 3.2, 20.5);
    pillar.castShadow = !isSoftwareGl;
    root.add(pillar);
  });

  // Front Gate Signage & Logo Crest
  const crownFascia = new THREE.Mesh(new THREE.BoxGeometry(29.0, 2.8, 1.4), darkSlateMat);
  crownFascia.position.set(0, 8.2, 20.6);
  root.add(crownFascia);

  const crownTrim = new THREE.Mesh(new THREE.BoxGeometry(29.2, 0.14, 1.5), cyanNeonMat);
  crownTrim.position.set(0, 9.64, 20.6);
  root.add(crownTrim);

  // Sculpted 3D TT Logo Crest above Gate Sign
  const logoCrest = new THREE.Group();
  logoCrest.position.set(0, 11.15, 21.15);

  const hexShield = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.22, 6), darkSlateMat);
  hexShield.rotation.x = Math.PI / 2;
  logoCrest.add(hexShield);

  const hexRim = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.07, 6, 6), cyanNeonMat);
  hexRim.position.z = 0.08;
  logoCrest.add(hexRim);

  const crestBarLTop = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.18), warmArchLightMat);
  crestBarLTop.position.set(-0.28, 0.28, 0.12);
  logoCrest.add(crestBarLTop);
  const crestBarLStem = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.18), warmArchLightMat);
  crestBarLStem.position.set(-0.28, -0.06, 0.12);
  logoCrest.add(crestBarLStem);

  const crestBarRTop = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.18), cyanNeonMat);
  crestBarRTop.position.set(0.28, 0.28, 0.12);
  logoCrest.add(crestBarRTop);
  const crestBarRStem = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.18), cyanNeonMat);
  crestBarRStem.position.set(0.28, -0.06, 0.12);
  logoCrest.add(crestBarRStem);

  const crestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), skyAccentMat);
  crestCore.position.set(0, -0.02, 0.18);
  logoCrest.add(crestCore);
  root.add(logoCrest);

  const mainSignTex = createGateLogoSignTexture();
  disposableTextures.push(mainSignTex);

  const signMat = new THREE.MeshStandardMaterial({
    map: mainSignTex,
    emissiveMap: mainSignTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 3.2), signMat);
  signMesh.position.set(0, 8.2, 21.38);
  root.add(signMesh);

  // Twin Motorized Glass & Titanium Sliding Lobby Doors
  const doorShape = new THREE.Shape();
  doorShape.moveTo(-2.75, -3.7);
  doorShape.lineTo(2.75, -3.7);
  doorShape.lineTo(2.75, 3.7);
  doorShape.lineTo(-2.75, 3.7);
  doorShape.closePath();

  const doorGeo = new THREE.ExtrudeGeometry(doorShape, {
    depth: 0.32,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  doorGeo.center();

  const buildDoorLeaf = (side: 'left' | 'right') => {
    const group = new THREE.Group();
    const xBase = side === 'left' ? -2.8 : 2.8;
    group.position.set(xBase, 2.2, 20.5);

    const frame = new THREE.Mesh(doorGeo, titaniumMat);
    frame.castShadow = !isSoftwareGl;
    frame.receiveShadow = true;
    frame.userData = { isGateDoor: true };
    group.add(frame);

    const glassInset = new THREE.Mesh(new THREE.BoxGeometry(3.8, 5.4, 0.38), glassFacadeMat);
    glassInset.userData = { isGateDoor: true };
    group.add(glassInset);

    const seamX = side === 'left' ? 2.65 : -2.65;
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 7.1, 0.44), cyanNeonMat);
    seam.position.set(seamX, 0, 0);
    seam.userData = { isGateDoor: true };
    group.add(seam);

    const handleCore = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 0.48), skyAccentMat);
    handleCore.position.set(side === 'left' ? 1.9 : -1.9, 0, 0);
    handleCore.userData = { isGateDoor: true };
    group.add(handleCore);

    return group;
  };

  const leftDoor = buildDoorLeaf('left');
  const rightDoor = buildDoorLeaf('right');
  root.add(leftDoor);
  root.add(rightDoor);

  const gateLight = new THREE.PointLight(0x00f0ff, 5.4, 30, 1.3);
  gateLight.position.set(0, 4.2, 25.0);
  root.add(gateLight);

  return {
    root,
    leftDoor,
    rightDoor,
    gateHitTargets: [leftDoor, rightDoor, signMesh],
    gateLight,
    floorCount: floors,
    totalHeight: towerHeight,
    disposableTextures,
  };
}

function buildFramedWallDisplay(
  project: PortfolioProject | null,
  slotIndex: number,
  profile: DeveloperRoomProfile,
  frameWidth: number,
  frameHeight: number,
  frameMat: THREE.Material,
): {
  group: THREE.Group;
  hitTarget: THREE.Mesh | null;
  texture: THREE.CanvasTexture;
  highlightMat: THREE.MeshStandardMaterial | null;
  screenLocalOffset: THREE.Vector3;
  screenWidth: number;
  screenHeight: number;
} {
  const group = new THREE.Group();
  const accentColor = new THREE.Color(profile.accentHex);

  const bezelMat = new THREE.MeshPhysicalMaterial({
    color: 0x162033,
    metalness: 0.78,
    roughness: 0.28,
    clearcoat: 0.35,
  });

  const outerBezel = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth + 0.16, frameHeight + 0.16, 0.085),
    bezelMat,
  );
  group.add(outerBezel);

  const innerRim = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth + 0.045, frameHeight + 0.045, 0.092),
    frameMat,
  );
  group.add(innerRim);

  let highlightMat: THREE.MeshStandardMaterial | null = null;

  // Overhead architectural gallery picture light mounted above active project frames
  if (project) {
    highlightMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });

    const lightArm = new THREE.Mesh(
      new THREE.BoxGeometry(frameWidth * 0.38, 0.032, 0.16),
      bezelMat,
    );
    lightArm.position.set(0, frameHeight / 2 + 0.135, 0.09);
    group.add(lightArm);

    const lightFilament = new THREE.Mesh(
      new THREE.BoxGeometry(frameWidth * 0.32, 0.014, 0.032),
      highlightMat,
    );
    lightFilament.position.set(0, frameHeight / 2 + 0.118, 0.145);
    group.add(lightFilament);
  }

  const tex = createWallFrameTexture(project, slotIndex, profile.accentHex, profile.fullName);
  const displayMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: project ? 0.72 : 0.34,
    roughness: 0.3,
    metalness: 0.06,
  });

  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(frameWidth, frameHeight), displayMat);
  screenMesh.position.z = 0.052;
  if (project) {
    screenMesh.userData = { projectId: project.id, developerId: profile.id };
  }
  group.add(screenMesh);

  // Exact world-unit geometry matching the media aperture (x:38..986, y:66..480 in 1024x672 canvas)
  const screenWidth = frameWidth * (948 / 1024);
  const screenHeight = frameHeight * (414 / 672);
  const screenCenterNormY = 0.5 - (66 + 414 / 2) / 672;
  const screenLocalOffset = new THREE.Vector3(0, frameHeight * screenCenterNormY, 0.058);

  return {
    group,
    hitTarget: project ? screenMesh : null,
    texture: tex,
    highlightMat,
    screenLocalOffset,
    screenWidth,
    screenHeight,
  };
}

/**
 * Lightweight, shared-material Gaming/Engineering Workstation + Seated Developer Figure.
 * Clicking anywhere inside the desk bounds opens the Developer Profile Modal.
 */
function buildGamingDeskAndDeveloper(
  profile: DeveloperRoomProfile,
  frameMat: THREE.Material,
  darkMat: THREE.Material,
  accentMat: THREE.Material,
  disposableTextures: THREE.Texture[],
): {
  stationGroup: THREE.Group;
  deskHitProxy: THREE.Mesh;
  headGroup: THREE.Group;
} {
  const stationGroup = new THREE.Group();
  const accentColor = new THREE.Color(profile.accentHex);

  const fabricMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.78,
    metalness: 0.08,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd9a88a,
    roughness: 0.65,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x171b26,
    roughness: 0.8,
  });
  const outfitMat = new THREE.MeshStandardMaterial({
    color: profile.role === 'admin' ? 0x0f172a : 0x1e293b,
    roughness: 0.62,
  });

  // 1. Gaming / Engineering Desk
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.08, 1.2), darkMat);
  deskTop.position.set(0, 0.76, 0);
  stationGroup.add(deskTop);

  const deskUnderGlow = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.03, 0.05), accentMat);
  deskUnderGlow.position.set(0, 0.71, 0.58);
  stationGroup.add(deskUnderGlow);

  // Steel desk legs
  [
    [-1.22, -0.5],
    [1.22, -0.5],
    [-1.22, 0.5],
    [1.22, 0.5],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.08), frameMat);
    leg.position.set(lx, 0.37, lz);
    stationGroup.add(leg);
  });

  // Wide Desk Mat
  const deskMat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.015, 0.62), fabricMat);
  deskMat.position.set(-0.1, 0.808, 0.12);
  stationGroup.add(deskMat);

  // Mechanical Keyboard + Mouse
  const keyboard = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.028, 0.22), frameMat);
  keyboard.position.set(-0.18, 0.825, 0.14);
  stationGroup.add(keyboard);

  const keyGlow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.01, 0.16), accentMat);
  keyGlow.position.set(-0.18, 0.836, 0.14);
  stationGroup.add(keyGlow);

  const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.035, 0.17), frameMat);
  mouse.position.set(0.36, 0.825, 0.15);
  stationGroup.add(mouse);

  // Dual / Ultrawide Curved Monitor Setup with Code Texture
  const monTex = createMonitorCodeTexture(profile.accentHex);
  disposableTextures.push(monTex);
  const monScreenMat = new THREE.MeshStandardMaterial({
    map: monTex,
    emissiveMap: monTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.82,
    roughness: 0.22,
  });

  const monitorStandBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.24), frameMat);
  monitorStandBase.position.set(-0.1, 0.815, -0.34);
  stationGroup.add(monitorStandBase);

  const monitorStandNeck = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), frameMat);
  monitorStandNeck.position.set(-0.1, 1.02, -0.38);
  stationGroup.add(monitorStandNeck);

  const mainMonitorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.72, 0.05), darkMat);
  mainMonitorFrame.position.set(-0.1, 1.24, -0.32);
  stationGroup.add(mainMonitorFrame);

  const mainMonitorDisplay = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.64), monScreenMat);
  mainMonitorDisplay.position.set(-0.1, 1.24, -0.292);
  stationGroup.add(mainMonitorDisplay);

  // Side vertical code monitor
  const sideMonitorGroup = new THREE.Group();
  sideMonitorGroup.position.set(-0.96, 1.24, -0.18);
  sideMonitorGroup.rotation.y = 0.42;
  const sideFrame = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.76, 0.045), darkMat);
  sideMonitorGroup.add(sideFrame);
  const sideDisplay = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.68), monScreenMat);
  sideDisplay.position.z = 0.026;
  sideMonitorGroup.add(sideDisplay);
  stationGroup.add(sideMonitorGroup);

  // Illuminated PC Tower Case on right side of desk
  const pcTower = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 0.56), darkMat);
  pcTower.position.set(1.02, 1.11, -0.18);
  stationGroup.add(pcTower);

  const pcFrontStrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.54, 0.04), accentMat);
  pcFrontStrip.position.set(0.88, 1.11, 0.09);
  stationGroup.add(pcFrontStrip);

  const pcGlowFan = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.02, 10),
    new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 1.4,
    }),
  );
  pcGlowFan.rotation.z = Math.PI / 2;
  pcGlowFan.position.set(0.855, 1.16, -0.18);
  stationGroup.add(pcGlowFan);

  // Desk Coffee Mug + Lamp
  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.05, 0.11, 10),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 }),
  );
  mug.position.set(0.64, 0.855, 0.24);
  stationGroup.add(mug);

  // Front Desk Nameplate Sign ("CLICK DESK FOR PROFILE")
  const plateTex = createDeskNameplateTexture(profile.fullName, profile.accentHex);
  disposableTextures.push(plateTex);
  const plateBacking = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.3, 0.05), frameMat);
  plateBacking.position.set(0, 0.52, 0.62);
  stationGroup.add(plateBacking);
  const plateFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 0.26),
    new THREE.MeshStandardMaterial({
      map: plateTex,
      emissiveMap: plateTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.72,
    }),
  );
  plateFace.position.set(0, 0.52, 0.65);
  stationGroup.add(plateFace);

  // 2. Ergonomic Gaming Chair (positioned at Z = 0.76 facing -Z toward monitors)
  const chairGroup = new THREE.Group();
  chairGroup.position.set(-0.08, 0, 0.78);

  const chairBase = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.05, 8), frameMat);
  chairBase.position.y = 0.06;
  chairGroup.add(chairBase);

  const chairStem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.4, 8), frameMat);
  chairStem.position.y = 0.28;
  chairGroup.add(chairStem);

  const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.54), fabricMat);
  seatCushion.position.y = 0.49;
  chairGroup.add(seatCushion);

  const backRest = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.82, 0.1), fabricMat);
  backRest.position.set(0, 0.92, 0.24);
  backRest.rotation.x = 0.08;
  chairGroup.add(backRest);

  const backAccentStripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.68, 0.115), accentMat);
  backAccentStripe.position.set(0, 0.94, 0.245);
  backAccentStripe.rotation.x = 0.08;
  chairGroup.add(backAccentStripe);

  [-0.31, 0.31].forEach((ax) => {
    const armRest = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.36), frameMat);
    armRest.position.set(ax, 0.68, 0.04);
    chairGroup.add(armRest);
  });

  stationGroup.add(chairGroup);

  // 3. Seated Developer Person Sitting on the Gaming Chair
  const devPerson = new THREE.Group();
  devPerson.position.set(-0.08, 0, 0.74);

  // Thighs (extending forward toward desk)
  [-0.12, 0.12].forEach((lx) => {
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.15, 0.42), darkMat);
    thigh.position.set(lx, 0.58, -0.14);
    devPerson.add(thigh);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.14), darkMat);
    shin.position.set(lx, 0.32, -0.32);
    devPerson.add(shin);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.24), frameMat);
    shoe.position.set(lx, 0.06, -0.36);
    devPerson.add(shoe);
  });

  // Torso (hoodie/jacket with accent trim)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.54, 0.26), outfitMat);
  torso.position.set(0, 0.88, 0.04);
  devPerson.add(torso);

  const collarAccent = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.27), accentMat);
  collarAccent.position.set(0, 1.12, 0.04);
  devPerson.add(collarAccent);

  // Arms reaching forward to keyboard & mouse
  [-0.26, 0.26].forEach((sx, i) => {
    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, 0.11), outfitMat);
    upperArm.position.set(sx, 0.96, -0.02);
    upperArm.rotation.x = -0.38;
    devPerson.add(upperArm);

    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.34), outfitMat);
    forearm.position.set(sx * 0.85, 0.84, -0.24);
    forearm.rotation.y = i === 0 ? -0.18 : 0.18;
    devPerson.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), skinMat);
    hand.position.set(sx * 0.72, 0.84, -0.42);
    devPerson.add(hand);
  });

  // Head + Hair + Studio Headphones (subtly animated!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.29, 0.02);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), skinMat);
  headGroup.add(headMesh);

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.152, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hairCap.position.y = 0.02;
  headGroup.add(hairCap);

  const headband = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.022, 6, 14, Math.PI), frameMat);
  headband.rotation.y = Math.PI / 2;
  headGroup.add(headband);

  [-0.15, 0.15].forEach((earX) => {
    const earCup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 10), accentMat);
    earCup.rotation.z = Math.PI / 2;
    earCup.position.set(earX, 0, 0);
    headGroup.add(earCup);
  });

  devPerson.add(headGroup);
  stationGroup.add(devPerson);

  // Invisible Clickable Proxy around the Desk + Developer Avatar
  const deskHitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(3.5, 2.3, 2.6),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  deskHitProxy.position.set(0, 1.0, 0.25);
  deskHitProxy.userData = { developerBioId: profile.id };
  stationGroup.add(deskHitProxy);

  return { stationGroup, deskHitProxy, headGroup };
}

export function buildDeveloperRoomMesh(
  profile: DeveloperRoomProfile,
  isSoftwareGl: boolean,
): BuiltDeveloperRoom {
  const anchorGroup = new THREE.Group();
  anchorGroup.position.set(profile.position.x, profile.position.y, profile.position.z);

  const roomGroup = new THREE.Group();
  roomGroup.rotation.y = profile.facingYaw;
  anchorGroup.add(roomGroup);

  const disposableTextures: THREE.Texture[] = [];
  const projectFrameTargets: THREE.Object3D[] = [];

  const accentColor = new THREE.Color(profile.accentHex);
  const secondaryColor = new THREE.Color(profile.secondaryHex);

  const suiteFloorMat = new THREE.MeshStandardMaterial({
    color: 0x182238,
    metalness: 0.56,
    roughness: 0.3,
  });
  const partitionFrameMat = new THREE.MeshPhysicalMaterial({
    color: 0x2f405e,
    metalness: 0.84,
    roughness: 0.24,
    clearcoat: 0.45,
  });
  const darkFurnitureMat = new THREE.MeshStandardMaterial({
    color: 0x11192b,
    metalness: 0.5,
    roughness: 0.38,
  });
  const glassWallMat = new THREE.MeshPhysicalMaterial({
    color: 0x24466e,
    metalness: 0.12,
    roughness: 0.08,
    transmission: 0.45,
    transparent: true,
    opacity: 0.36,
    clearcoat: 0.9,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.55,
    roughness: 0.22,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: secondaryColor,
    emissive: secondaryColor,
    emissiveIntensity: 1.2,
    roughness: 0.25,
  });

  const warmTimberMat = new THREE.MeshStandardMaterial({
    color: 0x2a2320,
    roughness: 0.68,
    metalness: 0.08,
  });
  const wovenRugMat = new THREE.MeshStandardMaterial({
    color: 0x1e2940,
    roughness: 0.92,
    metalness: 0.02,
  });
  const upholsteryMat = new THREE.MeshStandardMaterial({
    color: 0x222f46,
    roughness: 0.84,
    metalness: 0.04,
  });
  const warmLuminaireMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 1.25,
    roughness: 0.25,
  });

  const animatedParts: THREE.Object3D[] = [];
  const width = 24.4;
  const depth = 21.0;
  const height = 5.4;

  // 1. Architectural Floor Deck, Inlaid Studio Rug & Glass Front Balustrade
  const floorDeck = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.2, depth),
    suiteFloorMat,
  );
  floorDeck.position.y = -1.46;
  floorDeck.receiveShadow = true;
  roomGroup.add(floorDeck);

  // Raised architectural area rug (clear +0.012m above floorDeck top -1.36 to prevent Z-fighting)
  const studioRug = new THREE.Mesh(
    new THREE.BoxGeometry(15.6, 0.02, 10.6),
    wovenRugMat,
  );
  studioRug.position.set(0, -1.348, -0.4);
  studioRug.receiveShadow = true;
  roomGroup.add(studioRug);

  const rugBorder = new THREE.Mesh(
    new THREE.BoxGeometry(15.72, 0.014, 10.72),
    partitionFrameMat,
  );
  rugBorder.position.set(0, -1.353, -0.4);
  roomGroup.add(rugBorder);

  const thresholdStrip = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.8, 0.06, 0.16),
    accentMat,
  );
  thresholdStrip.position.set(0, -1.35, depth / 2 - 0.14);
  roomGroup.add(thresholdStrip);

  const frontRailing = new THREE.Mesh(
    new THREE.BoxGeometry(width - 1.2, 0.95, 0.08),
    glassWallMat,
  );
  frontRailing.position.set(0, -0.88, depth / 2 - 0.2);
  roomGroup.add(frontRailing);

  const railingCap = new THREE.Mesh(
    new THREE.BoxGeometry(width - 1.15, 0.06, 0.12),
    partitionFrameMat,
  );
  railingCap.position.set(0, -0.39, depth / 2 - 0.2);
  roomGroup.add(railingCap);

  // 2. Back Studio Gallery Wall with Acoustic Timber Slats & Mullioned Glass Side Walls
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, 0.3),
    partitionFrameMat,
  );
  backWall.position.set(0, -1.36 + height / 2, -depth / 2 + 0.15);
  roomGroup.add(backWall);

  // Vertical acoustic walnut-slate slats framing the rear gallery display zone
  for (let s = -11; s <= 11; s += 1) {
    if (Math.abs(s) <= 8 && s % 2 === 0) continue; // airy rhythmic spacing behind frames
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, height - 0.55, 0.07),
      warmTimberMat,
    );
    slat.position.set(s * 0.95, -1.36 + height / 2, -depth / 2 + 0.31);
    roomGroup.add(slat);
  }

  // Side glass curtain partitions + architectural vertical mullions
  const leftGlass = new THREE.Mesh(new THREE.BoxGeometry(0.12, height, depth), glassWallMat);
  leftGlass.position.set(-width / 2 + 0.07, -1.36 + height / 2, 0);
  roomGroup.add(leftGlass);

  const rightGlass = new THREE.Mesh(new THREE.BoxGeometry(0.12, height, depth), glassWallMat);
  rightGlass.position.set(width / 2 - 0.07, -1.36 + height / 2, 0);
  roomGroup.add(rightGlass);

  [-6.8, 0, 6.8].forEach((mz) => {
    [-width / 2 + 0.1, width / 2 - 0.1].forEach((mx) => {
      const mullion = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, height, 0.16),
        partitionFrameMat,
      );
      mullion.position.set(mx, -1.36 + height / 2, mz);
      roomGroup.add(mullion);
    });
  });

  // Architectural Coffered Ceiling Beams & Suspended Linear Gallery Light
  [-5.2, 5.2].forEach((bx) => {
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.24, depth - 1.2),
      partitionFrameMat,
    );
    beam.position.set(bx, -1.36 + height - 0.14, 0);
    roomGroup.add(beam);
  });

  const linearPendantHousing = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 0.09, 0.14),
    darkFurnitureMat,
  );
  linearPendantHousing.position.set(0, -1.36 + height - 0.62, -1.2);
  roomGroup.add(linearPendantHousing);

  const linearPendantGlow = new THREE.Mesh(
    new THREE.BoxGeometry(7.0, 0.03, 0.08),
    warmLuminaireMat,
  );
  linearPendantGlow.position.set(0, -1.36 + height - 0.66, -1.2);
  roomGroup.add(linearPendantGlow);

  [-2.6, 2.6].forEach((rx) => {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.62, 6), partitionFrameMat);
    rod.position.set(rx, -1.36 + height - 0.31, -1.2);
    roomGroup.add(rod);
  });

  // Floor Header Plaque Showing Developer Name
  const headerBeam = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.72, 1.05, 0.34),
    partitionFrameMat,
  );
  headerBeam.position.set(0, -1.36 + height - 0.2, depth / 2 - 0.25);
  roomGroup.add(headerBeam);

  const plaqueTex = createFloorPlaqueTexture(
    profile.floorNumber,
    profile.fullName,
    profile.specialty,
    profile.projectCount,
    profile.accentHex,
  );
  disposableTextures.push(plaqueTex);

  const plaqueMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 0.68, 0.95),
    new THREE.MeshStandardMaterial({
      map: plaqueTex,
      emissiveMap: plaqueTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.8,
      roughness: 0.25,
    }),
  );
  plaqueMesh.position.set(0, -1.36 + height - 0.2, depth / 2 - 0.04);
  roomGroup.add(plaqueMesh);

  // 3. Framed Portfolio Project Wall Displays (5 architectural frames)
  const frameSlots = [
    {
      pos: new THREE.Vector3(-5.2, 1.45, -depth / 2 + 0.38),
      rotY: 0,
      w: 4.35,
      h: 2.85,
    },
    {
      pos: new THREE.Vector3(0.8, 1.45, -depth / 2 + 0.38),
      rotY: 0,
      w: 4.35,
      h: 2.85,
    },
    {
      pos: new THREE.Vector3(-width / 2 + 0.26, 1.35, -6.2),
      rotY: Math.PI / 2,
      w: 3.85,
      h: 2.52,
    },
    {
      pos: new THREE.Vector3(width / 2 - 0.26, 1.35, -3.8),
      rotY: -Math.PI / 2,
      w: 3.95,
      h: 2.58,
    },
    {
      pos: new THREE.Vector3(-width / 2 + 0.26, 1.35, -1.2),
      rotY: Math.PI / 2,
      w: 3.85,
      h: 2.52,
    },
  ];

  const wallFrameLocalSpecs: {
    pos: THREE.Vector3;
    screenLocalOffset: THREE.Vector3;
    screenWidth: number;
    screenHeight: number;
    rotY: number;
    project: PortfolioProject | null;
    slotIndex: number;
    highlightMat: THREE.MeshStandardMaterial | null;
  }[] = [];

  frameSlots.forEach((slot, idx) => {
    const project = profile.projects[idx] ?? null;
    const builtFrame = buildFramedWallDisplay(
      project,
      idx,
      profile,
      slot.w,
      slot.h,
      partitionFrameMat,
    );
    builtFrame.group.position.copy(slot.pos);
    builtFrame.group.rotation.y = slot.rotY;
    roomGroup.add(builtFrame.group);
    disposableTextures.push(builtFrame.texture);
    if (builtFrame.hitTarget) {
      projectFrameTargets.push(builtFrame.hitTarget);
    }
    wallFrameLocalSpecs.push({
      pos: slot.pos.clone(),
      screenLocalOffset: builtFrame.screenLocalOffset.clone(),
      screenWidth: builtFrame.screenWidth,
      screenHeight: builtFrame.screenHeight,
      rotY: slot.rotY,
      project,
      slotIndex: idx,
      highlightMat: builtFrame.highlightMat,
    });
  });

  anchorGroup.updateMatrixWorld(true);
  const wallFrames: WallFrameAnchor[] = wallFrameLocalSpecs.map((spec) => {
    const worldPos = spec.pos.clone().applyMatrix4(roomGroup.matrixWorld);
    const totalYaw = profile.facingYaw + spec.rotY;
    const worldNormal = new THREE.Vector3(Math.sin(totalYaw), 0, Math.cos(totalYaw)).normalize();
    const localRotatedOffset = spec.screenLocalOffset
      .clone()
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), spec.rotY);
    const screenWorldPos = spec.pos
      .clone()
      .add(localRotatedOffset)
      .applyMatrix4(roomGroup.matrixWorld);

    return {
      worldPos,
      worldNormal,
      screenWorldPos,
      screenYaw: totalYaw,
      screenWidth: spec.screenWidth,
      screenHeight: spec.screenHeight,
      project: spec.project,
      projectId: spec.project?.id ?? null,
      slotIndex: spec.slotIndex,
      highlightMat: spec.highlightMat,
    };
  });

  // 4. Gaming / Engineering Desk Setup + Seated Developer Person (Right Foreground Studio Zone)
  const { stationGroup, deskHitProxy, headGroup } = buildGamingDeskAndDeveloper(
    profile,
    partitionFrameMat,
    darkFurnitureMat,
    accentMat,
    disposableTextures,
  );
  stationGroup.position.set(5.8, -1.36, 1.8);
  stationGroup.rotation.y = -0.62;
  roomGroup.add(stationGroup);
  animatedParts.push(headGroup);

  // 5. Refined Studio Lounge (Modular Sofa + Round Glass Coffee Table + Arc Floor Lamp)
  const loungeGroup = new THREE.Group();
  loungeGroup.position.set(-6.4, -1.36, 2.2);
  loungeGroup.rotation.y = 0.56;

  // Sofa wooden/titanium plinth + sculpted cushions + armrests + accent pillow
  const sofaPlinth = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.14, 1.16), warmTimberMat);
  sofaPlinth.position.y = 0.09;
  loungeGroup.add(sofaPlinth);

  const sofaSeat = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.24, 0.98), upholsteryMat);
  sofaSeat.position.set(0, 0.28, 0.04);
  loungeGroup.add(sofaSeat);

  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.56, 0.22), upholsteryMat);
  sofaBack.position.set(0, 0.58, -0.44);
  sofaBack.rotation.x = -0.08;
  loungeGroup.add(sofaBack);

  [-1.56, 1.56].forEach((ax) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 1.06), upholsteryMat);
    arm.position.set(ax, 0.36, 0);
    loungeGroup.add(arm);
  });

  const accentPillow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.14), accentMat);
  accentPillow.position.set(-1.12, 0.52, -0.2);
  accentPillow.rotation.set(-0.22, 0.25, 0.12);
  loungeGroup.add(accentPillow);

  // Circular Glass & Brushed Metal Coffee Table with Monograph Book + Laptop Prop
  const tablePedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.05, 16), partitionFrameMat);
  tablePedestal.position.set(0, 0.03, 1.5);
  loungeGroup.add(tablePedestal);

  const tableStem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.34, 12), partitionFrameMat);
  tableStem.position.set(0, 0.22, 1.5);
  loungeGroup.add(tableStem);

  const tableGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.045, 24), glassWallMat);
  tableGlass.position.set(0, 0.41, 1.5);
  loungeGroup.add(tableGlass);

  const tableRim = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.02, 8, 28), partitionFrameMat);
  tableRim.rotation.x = Math.PI / 2;
  tableRim.position.set(0, 0.41, 1.5);
  loungeGroup.add(tableRim);

  const monographBook = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.04, 0.32), darkFurnitureMat);
  monographBook.position.set(-0.24, 0.455, 1.48);
  monographBook.rotation.y = 0.24;
  loungeGroup.add(monographBook);

  const studioLaptop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.025, 0.26), partitionFrameMat);
  studioLaptop.position.set(0.28, 0.448, 1.55);
  studioLaptop.rotation.y = -0.35;
  loungeGroup.add(studioLaptop);

  // Minimalist Arc Floor Lamp next to Sofa
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.04, 14), darkFurnitureMat);
  lampBase.position.set(-2.1, 0.02, -0.32);
  loungeGroup.add(lampBase);

  const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 2.15, 8), partitionFrameMat);
  lampPole.position.set(-2.1, 1.09, -0.32);
  loungeGroup.add(lampPole);

  const lampArm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.03, 0.03), partitionFrameMat);
  lampArm.position.set(-1.78, 2.18, -0.14);
  lampArm.rotation.y = -0.45;
  lampArm.rotation.z = -0.18;
  loungeGroup.add(lampArm);

  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.18, 14), warmLuminaireMat);
  lampShade.position.set(-1.46, 2.04, 0.02);
  loungeGroup.add(lampShade);

  const loungeHitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 2.2, 3.0),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  loungeHitProxy.position.set(-0.2, 0.9, 0.65);
  loungeHitProxy.userData = { loungeZoneId: profile.id };
  loungeGroup.add(loungeHitProxy);
  roomGroup.add(loungeGroup);

  // 6. Architectural Credenza & Illuminated Glass Display Vitrine (Back-Right)
  const vitrineGroup = new THREE.Group();
  vitrineGroup.position.set(8.2, -1.36, -8.3);

  const credenza = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.78, 0.88), warmTimberMat);
  credenza.position.y = 0.39;
  vitrineGroup.add(credenza);

  const credenzaTrim = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.04, 0.9), partitionFrameMat);
  credenzaTrim.position.y = 0.79;
  vitrineGroup.add(credenzaTrim);

  [-1.18, 1.18].forEach((ux) => {
    [-0.36, 0.36].forEach((uz) => {
      const upright = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.05, 0.05), partitionFrameMat);
      upright.position.set(ux, 1.82, uz);
      vitrineGroup.add(upright);
    });
  });

  [1.45, 2.12, 2.78].forEach((sy) => {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.04, 0.76), glassWallMat);
    shelf.position.y = sy;
    vitrineGroup.add(shelf);
  });

  const trophySculpt = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), accentMat);
  trophySculpt.position.set(-0.52, 1.68, 0);
  vitrineGroup.add(trophySculpt);

  const bookStack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.32), upholsteryMat);
  bookStack.position.set(0.45, 2.26, 0);
  vitrineGroup.add(bookStack);

  const vitrineStrip = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.04, 0.05), secondaryMat);
  vitrineStrip.position.set(0, 2.74, -0.34);
  vitrineGroup.add(vitrineStrip);
  roomGroup.add(vitrineGroup);

  // 7. Layered Architectural Corner Planters
  const planterMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x1e6b45, roughness: 0.72 });
  [
    [-10.4, 7.6],
    [10.4, 7.6],
  ].forEach(([px, pz]) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.34, 0.72, 12), planterMat);
    pot.position.set(px, -1.0, pz);
    roomGroup.add(pot);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.03, 6, 14), partitionFrameMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(px, -0.64, pz);
    roomGroup.add(rim);

    const foliageMain = new THREE.Mesh(new THREE.IcosahedronGeometry(0.56, 0), leafMat);
    foliageMain.position.set(px, -0.22, pz);
    roomGroup.add(foliageMain);

    const foliageSide = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 0), leafMat);
    foliageSide.position.set(px + 0.22, -0.42, pz - 0.16);
    roomGroup.add(foliageSide);
  });

  // Interior Ceiling Lighting
  const roomLight = new THREE.PointLight(accentColor, isSoftwareGl ? 3.8 : 4.8, 22, 1.4);
  roomLight.position.set(0, height - 1.5, 0.6);
  roomGroup.add(roomLight);

  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitProxy.position.y = -1.36 + height / 2;
  hitProxy.userData = { developerId: profile.id };
  roomGroup.add(hitProxy);

  const worldForward = new THREE.Vector3(Math.sin(profile.facingYaw), 0, Math.cos(profile.facingYaw));

  return {
    profile,
    anchorGroup,
    roomGroup,
    hitProxy,
    deskHitProxy,
    loungeHitProxy,
    projectFrameTargets,
    wallFrames,
    animatedParts,
    roomLight,
    worldForward,
    disposableTextures,
  };
}
