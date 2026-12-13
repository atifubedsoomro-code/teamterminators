import * as THREE from 'three';
import type { PortfolioProject } from '../types';

export interface DeveloperRoomProfile {
  id: string;
  fullName: string;
  codename: string;
  specialty: string;
  role: 'admin' | 'member';
  roomTheme: 'command-vault' | 'spatial-lab' | 'cyber-bunker' | 'neural-observatory' | 'fullstack-forge';
  accentHex: string;
  secondaryHex: string;
  roomLabel: string;
  projectCount: number;
  projects: PortfolioProject[];
  position: { x: number; y: number; z: number };
  facingYaw: number;
}

export interface WallFrameAnchor {
  worldPos: THREE.Vector3;
  worldNormal: THREE.Vector3;
  projectId: string | null;
}

export interface BuiltDeveloperRoom {
  profile: DeveloperRoomProfile;
  anchorGroup: THREE.Group;
  roomGroup: THREE.Group;
  hitProxy: THREE.Mesh;
  projectFrameTargets: THREE.Object3D[];
  wallFrames: WallFrameAnchor[];
  animatedParts: THREE.Object3D[];
  roomLight: THREE.PointLight;
  worldForward: THREE.Vector3;
  disposableTextures: THREE.Texture[];
}

const THEME_PALETTES: Record<
  DeveloperRoomProfile['roomTheme'],
  { accent: string; secondary: string; label: string }
> = {
  'command-vault': { accent: '#00F0FF', secondary: '#FF2A6D', label: 'Executive Suite' },
  'spatial-lab': { accent: '#FF2A6D', secondary: '#00F0FF', label: '3D Spatial Studio' },
  'cyber-bunker': { accent: '#B8FF00', secondary: '#FF2A6D', label: 'Security Suite' },
  'neural-observatory': { accent: '#A855F7', secondary: '#00F0FF', label: 'AI Research Lab' },
  'fullstack-forge': { accent: '#F59E0B', secondary: '#00F0FF', label: 'Engineering Studio' },
};

export function inferRoomTheme(
  specialty: string,
  index: number,
  isAdmin: boolean,
): DeveloperRoomProfile['roomTheme'] {
  if (isAdmin) return 'command-vault';
  const s = specialty.toLowerCase();
  if (s.includes('3d') || s.includes('webgl') || s.includes('spatial')) return 'spatial-lab';
  if (s.includes('security') || s.includes('cyber') || s.includes('zero')) return 'cyber-bunker';
  if (s.includes('ai') || s.includes('autonomous') || s.includes('neural')) {
    return 'neural-observatory';
  }
  const cycle: DeveloperRoomProfile['roomTheme'][] = [
    'fullstack-forge',
    'spatial-lab',
    'cyber-bunker',
    'neural-observatory',
  ];
  return cycle[index % cycle.length];
}

// Expansive grand-scale suite placement inside the oversized Headquarters Atrium
function computeSuiteCoordinates(
  index: number,
  isAdmin: boolean,
): { position: { x: number; y: number; z: number }; facingYaw: number } {
  if (isAdmin) {
    return { position: { x: 0, y: 0, z: -17.5 }, facingYaw: 0 };
  }
  const slot = index - 1;
  const isLeftWing = slot % 2 === 0;
  const row = Math.floor(slot / 2);
  const x = isLeftWing ? -13.6 : 13.6;
  const z = 7.5 - row * 8.8;
  const facingYaw = isLeftWing ? Math.PI / 2 : -Math.PI / 2;
  return { position: { x, y: 0, z }, facingYaw };
}

export function buildDeveloperProfile(
  member: {
    id: string;
    fullName: string;
    codename: string;
    specialty: string;
    role: 'admin' | 'member';
  },
  index: number,
  projects: PortfolioProject[] = [],
): DeveloperRoomProfile {
  const theme = inferRoomTheme(member.specialty, index, member.role === 'admin');
  const palette = THEME_PALETTES[theme];
  const coords = computeSuiteCoordinates(index, member.role === 'admin');

  return {
    ...member,
    roomTheme: theme,
    accentHex: palette.accent,
    secondaryHex: palette.secondary,
    roomLabel: palette.label,
    projectCount: projects.length,
    projects,
    position: coords.position,
    facingYaw: coords.facingYaw,
  };
}

export interface HeadquartersBuildingAssembly {
  root: THREE.Group;
  leftDoor: THREE.Group;
  rightDoor: THREE.Group;
  gateHitTargets: THREE.Object3D[];
  gateLight: THREE.PointLight;
  disposableTextures: THREE.Texture[];
}

function createGateLogoSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich architectural dark slate backing
    const bgGrad = ctx.createLinearGradient(0, 0, 2048, 512);
    bgGrad.addColorStop(0, '#0D1528');
    bgGrad.addColorStop(0.5, '#13203B');
    bgGrad.addColorStop(1, '#0D1528');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 2048, 512);

    // Crisp outer frame
    ctx.strokeStyle = '#00F0FF';
    ctx.lineWidth = 10;
    ctx.strokeRect(18, 18, 2012, 476);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, 1976, 440);

    // Custom Geometric Emblem Logo (Left-aligned balanced lockup)
    const cx = 310;
    const cy = 256;
    const rad = 148;

    // Outer hexagonal shield ring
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
    ctx.fillStyle = '#0B1222';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#00F0FF';
    ctx.stroke();

    // Inner hexagonal trim
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const px = cx + Math.cos(a) * (rad - 22);
      const py = cy + Math.sin(a) * (rad - 22);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 42, 109, 0.75)';
    ctx.stroke();

    // Stylized Cyber "TT" Angular Emblem Bars
    ctx.fillStyle = '#FFFFFF';
    // Left T top bar + stem
    ctx.fillRect(cx - 86, cy - 66, 78, 22);
    ctx.fillRect(cx - 57, cy - 44, 22, 114);
    // Right T top bar + stem (accent cyan)
    ctx.fillStyle = '#00F0FF';
    ctx.fillRect(cx + 8, cy - 66, 78, 22);
    ctx.fillRect(cx + 37, cy - 44, 22, 114);
    // Crimson core bridge node
    ctx.fillStyle = '#FF2A6D';
    ctx.fillRect(cx - 14, cy - 10, 28, 28);
    ctx.restore();

    // Clear Main Title: "Team Terminators"
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 116px "Chakra Petch", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('Team Terminators', 520, 258);

    // Clear Subtitle Directly Beneath: "OFFICE"
    ctx.fillStyle = '#00F0FF';
    ctx.font = 'bold 62px "JetBrains Mono", monospace';
    ctx.fillText('O F F I C E', 526, 354);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignTexture(
  kicker: string,
  title: string,
  subtitle: string,
  accentHex = '#00F0FF',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, 1024, 256);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 1004, 236);

    ctx.fillStyle = accentHex;
    ctx.font = 'bold 30px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(kicker.toUpperCase(), 512, 74);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 52px "Chakra Petch", sans-serif';
    ctx.fillText(title.toUpperCase(), 512, 150);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 24px "JetBrains Mono", monospace';
    ctx.fillText(subtitle, 512, 208);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function paintProjectWallCanvas(
  ctx: CanvasRenderingContext2D,
  project: PortfolioProject | null,
  slotIndex: number,
  accentHex: string,
  developerName: string,
  loadedImage?: HTMLImageElement,
) {
  const w = 640;
  const h = 420;

  ctx.fillStyle = '#111A2E';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  for (let gx = 40; gx < w; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }

  if (project) {
    const imgY = 44;
    const imgH = 236;
    ctx.fillStyle = '#16223A';
    ctx.fillRect(24, imgY, w - 48, imgH);

    if (loadedImage) {
      const ratio = Math.max((w - 48) / loadedImage.width, imgH / loadedImage.height);
      const dw = loadedImage.width * ratio;
      const dh = loadedImage.height * ratio;
      const dx = 24 + (w - 48 - dw) / 2;
      const dy = imgY + (imgH - dh) / 2;
      ctx.save();
      ctx.beginPath();
      ctx.rect(24, imgY, w - 48, imgH);
      ctx.clip();
      ctx.drawImage(loadedImage, dx, dy, dw, dh);
      ctx.restore();
    } else {
      ctx.fillStyle = '#192642';
      ctx.fillRect(42, imgY + 18, w - 84, imgH - 36);
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 2;
      ctx.strokeRect(42, imgY + 18, w - 84, imgH - 36);

      ctx.fillStyle = accentHex;
      ctx.font = 'bold 20px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('LIVE WEB APPLICATION FRAME', w / 2, imgY + 108);
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '500 16px "JetBrains Mono", monospace';
      const domain = project.liveUrl.replace(/^https?:\/\//i, '').slice(0, 38);
      ctx.fillText(domain, w / 2, imgY + 142);
    }

    ctx.fillStyle = '#18243D';
    ctx.fillRect(24, 16, w - 48, 28);
    ctx.fillStyle = accentHex;
    ctx.font = 'bold 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`FRAME 0${slotIndex + 1} · ${project.category.toUpperCase()}`, 34, 35);
    ctx.fillStyle = '#B8FF00';
    ctx.textAlign = 'right';
    ctx.fillText('LIVE PREVIEW', w - 34, 35);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 28px "Chakra Petch", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(project.title.slice(0, 28), 26, 322);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(project.tagline.slice(0, 52), 26, 352);

    ctx.fillStyle = accentHex;
    ctx.font = 'bold 15px "JetBrains Mono", monospace';
    ctx.fillText('CLICK WALL FRAME TO INSPECT ->', 26, 392);
  } else {
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.38)';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, w - 48, h - 48);

    ctx.fillStyle = accentHex;
    ctx.font = 'bold 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`WALL FRAME SLOT 0${slotIndex + 1}`, w / 2, 165);

    ctx.fillStyle = '#F1F5F9';
    ctx.font = 'bold 26px "Chakra Petch", sans-serif';
    ctx.fillText(`${developerName.toUpperCase()} GALLERY`, w / 2, 212);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Publish a project in Studio to mount its preview here', w / 2, 252);
  }

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);
}

function createWallFrameTexture(
  project: PortfolioProject | null,
  slotIndex: number,
  accentHex: string,
  developerName: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 420;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    paintProjectWallCanvas(ctx, project, slotIndex, accentHex, developerName);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const shotUrl = project?.screenshots[0];
  if (project && shotUrl) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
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

export function buildHeadquartersBuilding(isSoftwareGl: boolean): HeadquartersBuildingAssembly {
  const root = new THREE.Group();
  const disposableTextures: THREE.Texture[] = [];

  const titaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0x334463,
    metalness: 0.88,
    roughness: 0.22,
    clearcoat: 0.65,
  });
  const darkSlateMat = new THREE.MeshStandardMaterial({
    color: 0x162033,
    metalness: 0.68,
    roughness: 0.36,
  });
  const terrazzoMat = new THREE.MeshStandardMaterial({
    color: 0x1b263d,
    metalness: 0.5,
    roughness: 0.26,
  });
  const glassFacadeMat = new THREE.MeshPhysicalMaterial({
    color: 0x204068,
    metalness: 0.15,
    roughness: 0.08,
    transmission: 0.42,
    transparent: true,
    opacity: 0.68,
    reflectivity: 0.9,
    clearcoat: 1.0,
  });
  const cyanNeonMat = new THREE.MeshStandardMaterial({
    color: 0x00f0ff,
    emissive: 0x00f0ff,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  const warmArchLightMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    emissive: 0x94a3b8,
    emissiveIntensity: 0.9,
  });
  const crimsonAccentMat = new THREE.MeshStandardMaterial({
    color: 0xff2a6d,
    emissive: 0xff2a6d,
    emissiveIntensity: 1.6,
  });

  // 1. Massive Grand Building Platform & Interior Atrium Floor (W=44m, D=54m)
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(44, 0.5, 54), darkSlateMat);
  foundation.position.set(0, -1.85, -3.5);
  foundation.receiveShadow = true;
  root.add(foundation);

  const atriumFloor = new THREE.Mesh(new THREE.BoxGeometry(41.5, 0.1, 50.5), terrazzoMat);
  atriumFloor.position.set(0, -1.58, -3.5);
  atriumFloor.receiveShadow = true;
  root.add(atriumFloor);

  // Grand Central Atrium Promenade leading from Hall Gate (Z=20.5) to Atif's Penthouse Suite (Z=-17.5)
  const walkway = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.05, 42), darkSlateMat);
  walkway.position.set(0, -1.52, -0.5);
  walkway.receiveShadow = true;
  root.add(walkway);

  const leftRunner = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 40), cyanNeonMat);
  leftRunner.position.set(-2.86, -1.51, -0.5);
  root.add(leftRunner);

  const rightRunner = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 40), cyanNeonMat);
  rightRunner.position.set(2.86, -1.51, -0.5);
  root.add(rightRunner);

  // Monumental Exterior Entrance Plaza Carpet (Z = 20.5 -> 34)
  const plazaWalkway = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.16, 15), darkSlateMat);
  plazaWalkway.position.set(0, -1.9, 28.0);
  plazaWalkway.receiveShadow = true;
  root.add(plazaWalkway);

  const plazaStripL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 14.5), cyanNeonMat);
  plazaStripL.position.set(-4.3, -1.81, 28.0);
  root.add(plazaStripL);
  const plazaStripR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 14.5), cyanNeonMat);
  plazaStripR.position.set(4.3, -1.81, 28.0);
  root.add(plazaStripR);

  // 2. Massive Architectural Wing Curtain Walls & Soaring Steel Columns (X = ±21.2)
  const buildSideWing = (side: -1 | 1) => {
    const xPos = side * 21.2;
    const curtainGlass = new THREE.Mesh(new THREE.BoxGeometry(0.24, 12.2, 50), glassFacadeMat);
    curtainGlass.position.set(xPos, 4.4, -3.5);
    root.add(curtainGlass);

    for (let z = -26; z <= 19; z += 7.5) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.85, 13.6, 0.85), titaniumMat);
      col.position.set(xPos, 4.8, z);
      col.castShadow = !isSoftwareGl;
      root.add(col);
    }

    const cornice = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.65, 52), titaniumMat);
    cornice.position.set(xPos, 11.4, -3.5);
    root.add(cornice);

    // Architectural Side Mezzanine Balcony Wing Beam
    const mezzanineBeam = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.35, 48), darkSlateMat);
    mezzanineBeam.position.set(side * 19.6, 5.2, -3.5);
    root.add(mezzanineBeam);
  };
  buildSideWing(-1);
  buildSideWing(1);

  // 3. Rear Atrium Monumental Wall (Z = -28.5)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(44, 13.6, 0.8), darkSlateMat);
  backWall.position.set(0, 4.8, -28.5);
  backWall.receiveShadow = true;
  root.add(backWall);

  for (let x = -18; x <= 18; x += 4.5) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.35, 12.8, 0.65), titaniumMat);
    fin.position.set(x, 4.8, -27.9);
    root.add(fin);
  }

  // 4. Grand Skylight Atrium Roof Trusses (Y = 11.8)
  const roofBeamL = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.8, 52), darkSlateMat);
  roofBeamL.position.set(-17.2, 11.8, -3.5);
  root.add(roofBeamL);

  const roofBeamR = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.8, 52), darkSlateMat);
  roofBeamR.position.set(17.2, 11.8, -3.5);
  root.add(roofBeamR);

  for (let z = -25; z <= 17; z += 8.4) {
    const crossTruss = new THREE.Mesh(new THREE.BoxGeometry(43, 0.5, 0.55), titaniumMat);
    crossTruss.position.set(0, 11.9, z);
    root.add(crossTruss);

    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(21, 0.12, 0.2), warmArchLightMat);
    lightBar.position.set(0, 11.6, z);
    root.add(lightBar);
  }

  // 5. Towering Monumental Front Facade + Hall Gate Portal (Z = 20.5)
  const frontGlassL = new THREE.Mesh(new THREE.BoxGeometry(13.5, 11.6, 0.32), glassFacadeMat);
  frontGlassL.position.set(-14.2, 4.2, 20.5);
  root.add(frontGlassL);

  const frontGlassR = new THREE.Mesh(new THREE.BoxGeometry(13.5, 11.6, 0.32), glassFacadeMat);
  frontGlassR.position.set(14.2, 4.2, 20.5);
  root.add(frontGlassR);

  // Structural Front Towers & Gate Jamb Pylons
  [-21.2, -14.2, -6.4, 6.4, 14.2, 21.2].forEach((x) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.0, 13.6, 1.3), titaniumMat);
    pillar.position.set(x, 4.8, 20.5);
    pillar.castShadow = !isSoftwareGl;
    root.add(pillar);
  });

  // Grand Illuminated Crown Fascia & Penthouse Tower Sign
  const crownFascia = new THREE.Mesh(new THREE.BoxGeometry(44.4, 3.2, 1.8), darkSlateMat);
  crownFascia.position.set(0, 9.8, 20.6);
  crownFascia.castShadow = !isSoftwareGl;
  root.add(crownFascia);

  const crownTrim = new THREE.Mesh(new THREE.BoxGeometry(44.8, 0.18, 1.9), cyanNeonMat);
  crownTrim.position.set(0, 11.45, 20.6);
  root.add(crownTrim);

  const towerCrown = new THREE.Mesh(new THREE.BoxGeometry(16.5, 3.0, 2.6), titaniumMat);
  towerCrown.position.set(0, 13.0, 20.1);
  root.add(towerCrown);

  // Sculpted 3D Illuminated Logo Crest Mounted Above the Gate Sign
  const logoCrest = new THREE.Group();
  logoCrest.position.set(0, 13.05, 21.55);

  const hexShield = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.24, 6), darkSlateMat);
  hexShield.rotation.x = Math.PI / 2;
  logoCrest.add(hexShield);

  const hexRim = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.08, 8, 6), cyanNeonMat);
  hexRim.position.z = 0.08;
  logoCrest.add(hexRim);

  const crestBarLTop = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.22), warmArchLightMat);
  crestBarLTop.position.set(-0.34, 0.34, 0.14);
  logoCrest.add(crestBarLTop);
  const crestBarLStem = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 0.22), warmArchLightMat);
  crestBarLStem.position.set(-0.34, -0.08, 0.14);
  logoCrest.add(crestBarLStem);

  const crestBarRTop = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.22), cyanNeonMat);
  crestBarRTop.position.set(0.34, 0.34, 0.14);
  logoCrest.add(crestBarRTop);
  const crestBarRStem = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 0.22), cyanNeonMat);
  crestBarRStem.position.set(0.34, -0.08, 0.14);
  logoCrest.add(crestBarRStem);

  const crestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), crimsonAccentMat);
  crestCore.position.set(0, -0.02, 0.2);
  logoCrest.add(crestCore);
  root.add(logoCrest);

  const mainSignTex = createGateLogoSignTexture();
  disposableTextures.push(mainSignTex);

  const signMat = new THREE.MeshStandardMaterial({
    map: mainSignTex,
    emissiveMap: mainSignTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.92,
    roughness: 0.22,
  });
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(14.8, 3.7), signMat);
  signMesh.position.set(0, 9.7, 21.62);
  root.add(signMesh);

  // Monumental Motorized Hall Blast Doors (Total Span 11.4m wide × 8.0m tall!)
  const doorShape = new THREE.Shape();
  doorShape.moveTo(-2.85, -4.0);
  doorShape.lineTo(2.85, -4.0);
  doorShape.lineTo(2.85, 4.0);
  doorShape.lineTo(-2.85, 4.0);
  doorShape.closePath();

  const doorGeo = new THREE.ExtrudeGeometry(doorShape, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  doorGeo.center();

  const buildDoorLeaf = (side: 'left' | 'right') => {
    const group = new THREE.Group();
    const xBase = side === 'left' ? -2.9 : 2.9;
    group.position.set(xBase, 2.45, 20.5);

    const frame = new THREE.Mesh(doorGeo, titaniumMat);
    frame.castShadow = !isSoftwareGl;
    frame.receiveShadow = true;
    frame.userData = { isGateDoor: true };
    group.add(frame);

    const glassInset = new THREE.Mesh(new THREE.BoxGeometry(3.9, 5.8, 0.44), glassFacadeMat);
    glassInset.userData = { isGateDoor: true };
    group.add(glassInset);

    const seamX = side === 'left' ? 2.75 : -2.75;
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 7.6, 0.5), cyanNeonMat);
    seam.position.set(seamX, 0, 0);
    seam.userData = { isGateDoor: true };
    group.add(seam);

    const handleCore = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.8, 0.55), crimsonAccentMat);
    handleCore.position.set(side === 'left' ? 2.0 : -2.0, 0, 0);
    handleCore.userData = { isGateDoor: true };
    group.add(handleCore);

    return group;
  };

  const leftDoor = buildDoorLeaf('left');
  const rightDoor = buildDoorLeaf('right');
  root.add(leftDoor);
  root.add(rightDoor);

  const gateLight = new THREE.PointLight(0x00f0ff, 6.2, 32, 1.3);
  gateLight.position.set(0, 4.2, 25.5);
  root.add(gateLight);

  return {
    root,
    leftDoor,
    rightDoor,
    gateHitTargets: [leftDoor, rightDoor, signMesh],
    gateLight,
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
  accentMat: THREE.Material,
): { group: THREE.Group; hitTarget: THREE.Mesh | null; texture: THREE.CanvasTexture } {
  const group = new THREE.Group();

  const outerBezel = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth + 0.2, frameHeight + 0.2, 0.1),
    frameMat,
  );
  group.add(outerBezel);

  const trimBarTop = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth + 0.08, 0.04, 0.12),
    accentMat,
  );
  trimBarTop.position.y = frameHeight / 2 + 0.05;
  group.add(trimBarTop);

  const trimBarBottom = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth + 0.08, 0.04, 0.12),
    accentMat,
  );
  trimBarBottom.position.y = -frameHeight / 2 - 0.05;
  group.add(trimBarBottom);

  const tex = createWallFrameTexture(project, slotIndex, profile.accentHex, profile.fullName);
  const displayMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: project ? 0.88 : 0.48,
    roughness: 0.25,
    metalness: 0.1,
  });

  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(frameWidth, frameHeight), displayMat);
  screenMesh.position.z = 0.065;
  if (project) {
    screenMesh.userData = { projectId: project.id, developerId: profile.id };
  }
  group.add(screenMesh);

  const plaqueBar = new THREE.Mesh(new THREE.BoxGeometry(frameWidth * 0.56, 0.1, 0.05), frameMat);
  plaqueBar.position.set(0, -frameHeight / 2 - 0.17, 0.04);
  group.add(plaqueBar);

  return {
    group,
    hitTarget: project ? screenMesh : null,
    texture: tex,
  };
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
    color: 0x1a253d,
    metalness: 0.62,
    roughness: 0.28,
  });
  const partitionFrameMat = new THREE.MeshPhysicalMaterial({
    color: 0x314260,
    metalness: 0.88,
    roughness: 0.22,
    clearcoat: 0.6,
  });
  const glassWallMat = new THREE.MeshPhysicalMaterial({
    color: 0x203b5e,
    metalness: 0.12,
    roughness: 0.08,
    transmission: 0.45,
    transparent: true,
    opacity: 0.4,
    clearcoat: 1.0,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: secondaryColor,
    emissive: secondaryColor,
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });

  const animatedParts: THREE.Object3D[] = [];
  const isExecutive = profile.role === 'admin';
  const width = isExecutive ? 10.6 : 6.8;
  const depth = isExecutive ? 7.6 : 5.8;
  const height = isExecutive ? 5.6 : 4.4;

  // 1. Grounded Suite Floor Platform
  const floorDeck = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.2, depth),
    suiteFloorMat,
  );
  floorDeck.position.y = -1.46;
  floorDeck.receiveShadow = true;
  floorDeck.castShadow = !isSoftwareGl;
  roomGroup.add(floorDeck);

  const thresholdStrip = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.4, 0.06, 0.16),
    accentMat,
  );
  thresholdStrip.position.set(0, -1.35, depth / 2 - 0.12);
  roomGroup.add(thresholdStrip);

  // 2. Spacious Gallery Walls & Glass Side Partitions
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, 0.28),
    partitionFrameMat,
  );
  backWall.position.set(0, -1.36 + height / 2, -depth / 2 + 0.14);
  roomGroup.add(backWall);

  const leftGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, height, depth),
    glassWallMat,
  );
  leftGlass.position.set(-width / 2 + 0.07, -1.36 + height / 2, 0);
  roomGroup.add(leftGlass);

  const rightGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, height, depth),
    glassWallMat,
  );
  rightGlass.position.set(width / 2 - 0.07, -1.36 + height / 2, 0);
  roomGroup.add(rightGlass);

  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.32, height, 0.32), partitionFrameMat);
  pillarL.position.set(-width / 2 + 0.16, -1.36 + height / 2, depth / 2 - 0.16);
  roomGroup.add(pillarL);

  const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.32, height, 0.32), partitionFrameMat);
  pillarR.position.set(width / 2 - 0.16, -1.36 + height / 2, depth / 2 - 0.16);
  roomGroup.add(pillarR);

  const headerBeam = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.95, 0.38),
    partitionFrameMat,
  );
  headerBeam.position.set(0, -1.36 + height + 0.3, depth / 2 - 0.16);
  roomGroup.add(headerBeam);

  const roomDisplayTitle =
    profile.role === 'admin' ? 'Executive Suite' : profile.fullName;
  const plaqueTex = createSignTexture(
    `${profile.codename} · ${profile.roomLabel}`,
    roomDisplayTitle,
    `${profile.projectCount} Framed Project${profile.projectCount === 1 ? '' : 's'} · Click to Enter`,
    profile.accentHex,
  );
  disposableTextures.push(plaqueTex);

  const plaqueMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 0.8, 0.88),
    new THREE.MeshStandardMaterial({
      map: plaqueTex,
      emissiveMap: plaqueTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.78,
      roughness: 0.25,
    }),
  );
  plaqueMesh.position.set(0, -1.36 + height + 0.3, depth / 2 + 0.06);
  roomGroup.add(plaqueMesh);

  // 3. Large Wall-Mounted Framed Project Pictures Inside Every Room
  const frameSlots = [
    {
      pos: new THREE.Vector3(-width * 0.24, 1.25, -depth / 2 + 0.32),
      rotY: 0,
      w: isExecutive ? 3.2 : 2.3,
      h: isExecutive ? 2.1 : 1.5,
    },
    {
      pos: new THREE.Vector3(width * 0.24, 1.25, -depth / 2 + 0.32),
      rotY: 0,
      w: isExecutive ? 3.2 : 2.3,
      h: isExecutive ? 2.1 : 1.5,
    },
    {
      pos: new THREE.Vector3(-width / 2 + 0.22, 1.05, -0.2),
      rotY: Math.PI / 2,
      w: isExecutive ? 2.8 : 2.1,
      h: isExecutive ? 1.85 : 1.38,
    },
    {
      pos: new THREE.Vector3(width / 2 - 0.22, 1.05, -0.2),
      rotY: -Math.PI / 2,
      w: isExecutive ? 2.8 : 2.1,
      h: isExecutive ? 1.85 : 1.38,
    },
  ];

  const wallFrameLocalSpecs: { pos: THREE.Vector3; rotY: number; projectId: string | null }[] = [];

  frameSlots.forEach((slot, idx) => {
    const project = profile.projects[idx] ?? null;
    const builtFrame = buildFramedWallDisplay(
      project,
      idx,
      profile,
      slot.w,
      slot.h,
      partitionFrameMat,
      accentMat,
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
      rotY: slot.rotY,
      projectId: project?.id ?? null,
    });
  });

  anchorGroup.updateMatrixWorld(true);
  const wallFrames: WallFrameAnchor[] = wallFrameLocalSpecs.map((spec) => {
    const worldPos = spec.pos.clone().applyMatrix4(roomGroup.matrixWorld);
    const totalYaw = profile.facingYaw + spec.rotY;
    const worldNormal = new THREE.Vector3(Math.sin(totalYaw), 0, Math.cos(totalYaw)).normalize();
    return {
      worldPos,
      worldNormal,
      projectId: spec.projectId,
    };
  });

  // 4. Scaled Interior Props per Developer Room Theme
  if (profile.roomTheme === 'command-vault') {
    const desk = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 1.2), partitionFrameMat);
    desk.position.set(0, -0.92, 0.55);
    roomGroup.add(desk);

    const deskTrim = new THREE.Mesh(new THREE.BoxGeometry(3.86, 0.08, 1.26), accentMat);
    deskTrim.position.set(0, -0.44, 0.55);
    roomGroup.add(deskTrim);

    [-3.8, 3.8].forEach((sx) => {
      const monolith = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.2, 0.9), partitionFrameMat);
      monolith.position.set(sx, -0.26, -2.5);
      roomGroup.add(monolith);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.8, 0.94), secondaryMat);
      blade.position.set(sx, -0.26, -2.5);
      roomGroup.add(blade);
    });

    const holoNode = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), accentMat);
    holoNode.position.set(0, 0.28, 0.55);
    roomGroup.add(holoNode);
    animatedParts.push(holoNode);
  } else if (profile.roomTheme === 'spatial-lab') {
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.9, 16), partitionFrameMat);
    pedestal.position.set(0, -0.92, 0.25);
    roomGroup.add(pedestal);

    const wireGeo = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.75, 1),
      new THREE.MeshStandardMaterial({
        color: accentColor,
        emissive: accentColor,
        emissiveIntensity: 1.7,
        wireframe: true,
      }),
    );
    wireGeo.position.set(0, 0.45, 0.25);
    roomGroup.add(wireGeo);
    animatedParts.push(wireGeo);
  } else if (profile.roomTheme === 'cyber-bunker') {
    [-1.9, 1.9].forEach((sx) => {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.85, 0.95), partitionFrameMat);
      rack.position.set(sx, -0.44, -1.75);
      roomGroup.add(rack);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.14, 1.0), accentMat);
      stripe.position.set(sx, 0.18, -1.75);
      roomGroup.add(stripe);
    });

    const prism = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.25, 6), secondaryMat);
    prism.position.set(0, -0.15, 0.3);
    roomGroup.add(prism);
    animatedParts.push(prism);
  } else if (profile.roomTheme === 'neural-observatory') {
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 16), accentMat);
    hub.position.set(0, 0.18, 0.2);
    roomGroup.add(hub);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.045, 12, 42), secondaryMat);
    ring.position.set(0, 0.18, 0.2);
    ring.rotation.x = Math.PI / 3;
    roomGroup.add(ring);
    animatedParts.push(ring);

    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 0.9), partitionFrameMat);
    bench.position.set(0, -0.94, -1.9);
    roomGroup.add(bench);
  } else {
    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.88, 1.0), partitionFrameMat);
    desk.position.set(0, -0.92, -1.1);
    roomGroup.add(desk);

    const rotor = new THREE.Mesh(new THREE.TorusKnotGeometry(0.32, 0.07, 36, 8), secondaryMat);
    rotor.position.set(0, 0.02, 0.45);
    roomGroup.add(rotor);
    animatedParts.push(rotor);
  }

  // Interior Suite Ceiling Downlight
  const roomLight = new THREE.PointLight(accentColor, isExecutive ? 5.6 : 4.0, 16, 1.5);
  roomLight.position.set(0, height - 1.5, 0.4);
  roomGroup.add(roomLight);

  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(width, height + 1.0, depth),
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
    projectFrameTargets,
    wallFrames,
    animatedParts,
    roomLight,
    worldForward,
    disposableTextures,
  };
}
