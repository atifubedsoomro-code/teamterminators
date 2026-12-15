import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';

export interface IslandEnvironmentAssembly {
  root: THREE.Group;
  yachtGroup: THREE.Group;
  oceanMesh: Water;
  sunDirection: THREE.Vector3;
  update: (elapsed: number, waterVisible?: boolean) => void;
  disposableTextures: THREE.Texture[];
}

/**
 * Generates a 100% periodic, seam-free normal map for realistic ocean swells & capillary ripples.
 * Integer spatial frequencies ensure seamless wrapping across any repeat scale.
 */
function createOceanNormalTexture(size = 256): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const waves: ReadonlyArray<{ kx: number; ky: number; amp: number; phase: number }> = [
    { kx: 2, ky: 1, amp: 0.42, phase: 0.3 },
    { kx: -3, ky: 2, amp: 0.32, phase: 1.4 },
    { kx: 4, ky: -3, amp: 0.24, phase: 2.1 },
    { kx: -5, ky: -4, amp: 0.18, phase: 0.9 },
    { kx: 7, ky: 5, amp: 0.12, phase: 3.7 },
    { kx: -8, ky: 6, amp: 0.09, phase: 4.5 },
    { kx: 11, ky: -7, amp: 0.06, phase: 2.8 },
    { kx: -13, ky: -9, amp: 0.04, phase: 1.9 },
  ];

  const twoPi = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let dhdu = 0;
      let dhdv = 0;

      for (let w = 0; w < waves.length; w++) {
        const wave = waves[w];
        const arg = twoPi * (wave.kx * u + wave.ky * v) + wave.phase;
        const c = Math.cos(arg);
        dhdu += wave.amp * wave.kx * c;
        dhdv += wave.amp * wave.ky * c;
      }

      const scale = 0.16;
      const nx = -dhdu * scale;
      const ny = -dhdv * scale;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createTeakDeckTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#5e4430';
    ctx.fillRect(0, 0, 512, 512);

    const plankW = 32;
    for (let x = 0; x < 512; x += plankW) {
      const shade = ((x / plankW) % 4) * 5 - 7;
      ctx.fillStyle = `rgb(${102 + shade}, ${74 + shade}, ${51 + shade})`;
      ctx.fillRect(x + 2, 0, plankW - 3, 512);

      // Subtle natural wood grain streaks
      ctx.fillStyle = 'rgba(42, 26, 15, 0.14)';
      ctx.fillRect(x + 8, 0, 2, 512);
      ctx.fillRect(x + 19, 0, 1, 512);

      // Dark marine caulking seam
      ctx.fillStyle = '#211710';
      ctx.fillRect(x, 0, 2, 512);
    }

    ctx.strokeStyle = 'rgba(24, 16, 11, 0.45)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 512; y += 128) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 18);
  return tex;
}

function createHelipadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#182235';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(256, 256, 210, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([20, 14]);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.75)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(256, 256, 174, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(184, 152, 28, 208);
    ctx.fillRect(300, 152, 28, 208);
    ctx.fillRect(184, 242, 144, 28);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPakistaniFlagTexture(): THREE.CanvasTexture {
  const w = 768;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const hoistW = w * 0.25;

    // 1/4 crisp white hoist band
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, hoistW, h);

    // 3/4 deep Pakistan emerald-green field
    ctx.fillStyle = '#01411C';
    ctx.fillRect(hoistW, 0, w - hoistW, h);

    // Subtle fabric weave texture
    ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 2);
    }

    // Center of green field
    const cx = hoistW + (w - hoistW) * 0.5;
    const cy = h * 0.5;

    // White heraldic crescent tilted toward top-right fly corner
    const outerR = h * 0.30;
    const innerR = h * 0.26;
    const cutDx = h * 0.082;
    const cutDy = -h * 0.082;

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#01411C';
    ctx.beginPath();
    ctx.arc(cx + cutDx, cy + cutDy, innerR, 0, Math.PI * 2);
    ctx.fill();

    // 5-pointed white star centered inside the crescent opening
    const starX = cx + h * 0.145;
    const starY = cy - h * 0.145;
    const outerStarR = h * 0.095;
    const innerStarR = h * 0.039;
    const rotOffset = -Math.PI / 2 + 0.32;

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerStarR : innerStarR;
      const angle = rotOffset + (i * Math.PI) / 5;
      const px = starX + Math.cos(angle) * r;
      const py = starY + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Soft hoist grommet seam shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.12)';
    ctx.fillRect(0, 0, 10, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Builds closed 2D hull profile in XY (rotated onto XZ via rotateX(PI/2): shape X -> X, shape Y -> Z).
 */
function buildHullOutlineShape(halfBeam: number, bowZ: number, sternZ: number, inset = 0): THREE.Shape {
  const hb = Math.max(halfBeam - inset, 1);
  const bz = bowZ - inset * 1.4;
  const sz = sternZ + inset;

  const shape = new THREE.Shape();
  shape.moveTo(hb * 0.78, sz);
  shape.quadraticCurveTo(hb, sz + 6, hb, sz + 20);
  shape.lineTo(hb, 22);
  shape.bezierCurveTo(hb, 46, hb * 0.56, bz - 12, 0, bz);
  shape.bezierCurveTo(-hb * 0.56, bz - 12, -hb, 46, -hb, 22);
  shape.lineTo(-hb, sz + 20);
  shape.quadraticCurveTo(-hb, sz + 6, -hb * 0.78, sz);
  shape.closePath();
  return shape;
}

function createSunsetSkyDome(sunDirection: THREE.Vector3): {
  mesh: THREE.Mesh;
  uniforms: { uTime: { value: number }; uSunDir: { value: THREE.Vector3 } };
} {
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: sunDirection.clone().normalize() },
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.05 + vec2(17.1, 31.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float elev = clamp(dir.y, -0.15, 1.0);
        float h = clamp(dir.y, 0.0, 1.0);

        // Rich coastal twilight-to-sunset gradient
        vec3 zenithCol = vec3(0.032, 0.062, 0.145);
        vec3 midSkyCol = vec3(0.145, 0.135, 0.275);
        vec3 duskRoseCol = vec3(0.55, 0.25, 0.28);
        vec3 horizonGoldCol = vec3(0.96, 0.52, 0.26);

        vec3 sky = mix(duskRoseCol, midSkyCol, smoothstep(0.0, 0.26, h));
        sky = mix(sky, zenithCol, smoothstep(0.22, 0.82, h));

        // Sun-aligned warm horizon bloom
        vec3 sunHoriz = normalize(vec3(uSunDir.x, 0.0, uSunDir.z));
        vec3 dirHoriz = normalize(vec3(dir.x, 0.0, dir.z));
        float azimuthGlow = pow(max(dot(dirHoriz, sunHoriz), 0.0), 2.8);
        float horizonBand = exp(-max(elev, 0.0) * 11.0);
        sky = mix(sky, horizonGoldCol, clamp(horizonBand * (0.35 + 0.65 * azimuthGlow), 0.0, 0.92));

        // Solar Mie corona + golden sun disc
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float wideAura = pow(sunDot, 7.0) * 0.42;
        float innerCorona = pow(sunDot, 64.0) * 0.95;
        float sunDisc = smoothstep(0.9986, 0.99965, sunDot);
        sky += vec3(1.0, 0.58, 0.26) * wideAura;
        sky += vec3(1.0, 0.84, 0.55) * innerCorona;
        sky = mix(sky, vec3(1.0, 0.96, 0.86), sunDisc);

        // Soft drifting sunset clouds lit from below
        if (dir.y > 0.025) {
          vec2 cloudUv = dir.xz / (dir.y + 0.14) * 1.15;
          cloudUv += vec2(uTime * 0.008, -uTime * 0.004);
          float c = fbm(cloudUv * 1.45);
          float cloudMask = smoothstep(0.49, 0.78, c) * smoothstep(0.025, 0.15, dir.y) * (1.0 - smoothstep(0.5, 0.9, dir.y));
          vec3 cloudShadow = vec3(0.18, 0.15, 0.28);
          vec3 cloudLit = mix(vec3(0.95, 0.46, 0.30), vec3(1.0, 0.78, 0.48), pow(sunDot, 3.0));
          float rim = smoothstep(0.48, 0.74, c);
          vec3 cloudCol = mix(cloudLit, cloudShadow, rim * 0.58);
          sky = mix(sky, cloudCol, cloudMask * 0.52);
        }

        // Faint dusk stars high in the zenith
        if (dir.y > 0.24) {
          vec2 starGrid = floor(dir.xz / (dir.y + 0.3) * 190.0);
          float s = hash(starGrid);
          if (s > 0.994) {
            float twinkle = 0.55 + 0.45 * sin(uTime * 2.2 + s * 120.0);
            sky += vec3(0.75, 0.85, 1.0) * twinkle * smoothstep(0.24, 0.6, dir.y) * 0.55;
          }
        }

        // Seamless sea-level horizon mist matching scene fog
        vec3 horizonMist = vec3(0.165, 0.155, 0.235) + vec3(0.28, 0.14, 0.08) * azimuthGlow;
        float belowHorizon = smoothstep(0.03, -0.05, dir.y);
        sky = mix(sky, horizonMist, belowHorizon * 0.88);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1480, 44, 28), skyMat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

function createFeatheredWakeShader(
  kind: 'bow' | 'stern',
  sharedTime: { value: number },
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedTime,
      uKind: { value: kind === 'bow' ? 0.0 : 1.0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uKind;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        // vUv.y = 1 at bow/stern origin, 0 at trailing end
        float along = vUv.y;
        float edgeX = abs(vUv.x - 0.5) * 2.0;

        // Tapered natural profile
        float widthMask = smoothstep(1.0, 0.15, edgeX);
        float lenFade = smoothstep(0.0, 0.45, along) * smoothstep(1.0, 0.88, along);

        vec2 flowUv = vec2(vUv.x * (uKind < 0.5 ? 5.0 : 8.0), vUv.y * 14.0 + uTime * 1.15);
        float n1 = noise(flowUv);
        float n2 = noise(flowUv * 2.3 - vec2(0.0, uTime * 0.75));
        float foam = smoothstep(0.32, 0.82, n1 * 0.65 + n2 * 0.35);

        float alpha = widthMask * lenFade * (0.28 + 0.72 * foam) * (uKind < 0.5 ? 0.34 : 0.42);
        vec3 col = mix(vec3(0.62, 0.82, 0.94), vec3(0.95, 0.97, 1.0), foam * 0.75);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createPoolWaterMaterial(sharedTime: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedTime,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * vec2(12.0, 6.0);
        float c1 = sin(p.x * 1.8 + uTime * 1.9 + cos(p.y * 2.1 - uTime * 1.3));
        float c2 = cos(p.y * 2.6 - uTime * 1.5 + sin(p.x * 1.5 + uTime * 1.1));
        float caustic = smoothstep(0.35, 1.4, abs(c1 + c2));
        vec3 deepAqua = vec3(0.03, 0.34, 0.56);
        vec3 brightAqua = vec3(0.24, 0.78, 0.96);
        vec3 sunGlint = vec3(1.0, 0.82, 0.58) * smoothstep(1.25, 1.8, c1 + c2) * 0.38;
        vec3 col = mix(deepAqua, brightAqua, caustic * 0.62) + sunGlint;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export function buildIslandEnvironment(
  isSoftwareGl: boolean,
  isCoarsePointer = false,
): IslandEnvironmentAssembly {
  const root = new THREE.Group();
  const disposableTextures: THREE.Texture[] = [];
  const sharedTime = { value: 0 };

  // Sunset positioned behind the yacht (-Z slightly offset +X so from bow-quarter camera it frames directly behind the vessel)
  const sunDirection = new THREE.Vector3(0.20, 0.095, -0.975).normalize();

  // 1. Atmospheric Sunset Sky Dome (visible directly & reflected in the ocean mirror pass)
  const skyDome = createSunsetSkyDome(sunDirection);
  root.add(skyDome.mesh);

  // 2. Vast Open Ocean with Real-Time Planar Reflections & Animated Ripples
  const waterNormals = createOceanNormalTexture(256);
  disposableTextures.push(waterNormals);

  const rtResolution = isSoftwareGl ? 256 : isCoarsePointer ? 384 : 512;
  const oceanGeo = new THREE.PlaneGeometry(2600, 2600);
  const oceanMesh = new Water(oceanGeo, {
    textureWidth: rtResolution,
    textureHeight: rtResolution,
    waterNormals,
    sunDirection,
    sunColor: 0xffb36b,
    waterColor: 0x051c33,
    distortionScale: 2.8,
    fog: true,
    alpha: 1.0,
  });
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.y = -3.05;
  oceanMesh.material.uniforms['size'].value = 2.4;
  root.add(oceanMesh);

  // 3. Sculpted Luxury Megayacht Hull & Main Deck Carrying the Engineering Building
  const yachtGroup = new THREE.Group();
  root.add(yachtGroup);

  const lowerHullMat = new THREE.MeshPhysicalMaterial({
    color: 0x091424,
    metalness: 0.52,
    roughness: 0.24,
    clearcoat: 0.88,
    clearcoatRoughness: 0.14,
  });
  const upperHullMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6edf6,
    metalness: 0.18,
    roughness: 0.18,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x131f33,
    metalness: 0.72,
    roughness: 0.26,
  });
  const hullGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1628,
    metalness: 0.25,
    roughness: 0.08,
    clearcoat: 1.0,
    emissive: 0xffc87a,
    emissiveIntensity: 0.16,
  });
  const chromeRailMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.94,
    roughness: 0.12,
  });
  const glassRailMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    metalness: 0.1,
    roughness: 0.06,
    transmission: 0.48,
    transparent: true,
    opacity: 0.42,
  });
  const skyGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });
  const warmDeckGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 1.15,
    roughness: 0.28,
  });
  const cushionMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe6,
    roughness: 0.75,
    metalness: 0.02,
  });

  // Lower dark marine hull (waterline base: y = -4.9 to -2.85)
  const lowerHullShape = buildHullOutlineShape(27.5, 76, -57, 0.9);
  const lowerHullGeo = new THREE.ExtrudeGeometry(lowerHullShape, {
    depth: 2.05,
    bevelEnabled: true,
    bevelThickness: 0.34,
    bevelSize: 0.46,
    bevelSegments: 3,
    curveSegments: 24,
  });
  lowerHullGeo.rotateX(Math.PI / 2);
  const lowerHull = new THREE.Mesh(lowerHullGeo, lowerHullMat);
  lowerHull.position.y = -2.85;
  lowerHull.receiveShadow = true;
  yachtGroup.add(lowerHull);

  // Flared upper pearl-ivory hull & bulwark coaming (y = -2.85 to -2.06)
  const upperHullShape = buildHullOutlineShape(29.3, 79.4, -58.2, 0);
  const upperHullGeo = new THREE.ExtrudeGeometry(upperHullShape, {
    depth: 0.84,
    bevelEnabled: true,
    bevelThickness: 0.18,
    bevelSize: 0.3,
    bevelSegments: 3,
    curveSegments: 26,
  });
  upperHullGeo.rotateX(Math.PI / 2);
  const upperHull = new THREE.Mesh(upperHullGeo, upperHullMat);
  upperHull.position.y = -2.05;
  upperHull.castShadow = !isSoftwareGl;
  upperHull.receiveShadow = true;
  yachtGroup.add(upperHull);

  // Subtle boot-stripe & gunmetal sheer trim
  const stripeShape = buildHullOutlineShape(28.35, 77.7, -57.4, 0);
  const stripeGeo = new THREE.ExtrudeGeometry(stripeShape, {
    depth: 0.09,
    bevelEnabled: false,
    curveSegments: 22,
  });
  stripeGeo.rotateX(Math.PI / 2);
  const waterlineStripe = new THREE.Mesh(stripeGeo, skyGlowMat);
  waterlineStripe.position.y = -2.83;
  yachtGroup.add(waterlineStripe);

  // Hull cabin porthole windows & stainless anchor pockets on both flanks
  [-1, 1].forEach((side) => {
    const flankX = side * 28.85;
    for (let pz = -36; pz <= 20; pz += 7.5) {
      const porthole = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 3.6), hullGlassMat);
      porthole.position.set(flankX, -2.38, pz);
      yachtGroup.add(porthole);
    }

    // Recessed stainless bow anchor pocket & anchor fluke
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.56, 1.5), chromeRailMat);
    pocket.position.set(side * 14.8, -2.35, 58.2);
    pocket.rotation.y = side * -0.48;
    yachtGroup.add(pocket);
  });

  // Teakwood Main Yacht Deck flush under the HQ foundation (y = -2.01)
  const teakTex = createTeakDeckTexture();
  disposableTextures.push(teakTex);
  const teakMat = new THREE.MeshStandardMaterial({
    map: teakTex,
    roughness: 0.64,
    metalness: 0.06,
  });

  const teakShape = buildHullOutlineShape(28.1, 76.2, -56.4, 0.2);
  const teakGeo = new THREE.ExtrudeGeometry(teakShape, {
    depth: 0.06,
    bevelEnabled: false,
    curveSegments: 22,
  });
  teakGeo.rotateX(Math.PI / 2);
  const teakDeck = new THREE.Mesh(teakGeo, teakMat);
  teakDeck.position.y = -2.01;
  teakDeck.receiveShadow = true;
  yachtGroup.add(teakDeck);

  // 4. Sculpted Aerodynamic Side Superstructure Wings & Glass Promenade Balustrades
  const wingShape = new THREE.Shape();
  wingShape.moveTo(-28, 0);
  wingShape.lineTo(24, 0);
  wingShape.quadraticCurveTo(28, 0.1, 22, 2.1);
  wingShape.lineTo(-21, 2.15);
  wingShape.quadraticCurveTo(-29.5, 1.4, -28, 0);
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 2.8,
    bevelEnabled: true,
    bevelThickness: 0.18,
    bevelSize: 0.18,
    bevelSegments: 2,
  });
  wingGeo.rotateY(Math.PI / 2);

  [-26.8, 24.0].forEach((wingX, idx) => {
    const wing = new THREE.Mesh(wingGeo, upperHullMat);
    wing.position.set(wingX, -2.02, -2.0);
    wing.castShadow = !isSoftwareGl;
    wing.receiveShadow = true;
    yachtGroup.add(wing);

    // Smoked ribbon glazing strip along superstructure wing
    const sidePos = idx === 0 ? -25.4 : 25.4;
    const wingGlassBand = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.64, 42), hullGlassMat);
    wingGlassBand.position.set(sidePos, -0.82, -2.8);
    yachtGroup.add(wingGlassBand);

    // Side promenade low-iron glass railings + chrome handrail
    const railX = idx === 0 ? -28.65 : 28.65;
    const deckRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.02, 70), glassRailMat);
    deckRail.position.set(railX, -1.5, -10);
    yachtGroup.add(deckRail);

    const railCap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 70), chromeRailMat);
    railCap.position.set(railX, -0.97, -10);
    yachtGroup.add(railCap);

    // Navigation wing lights (Port crimson, Starboard emerald)
    const navColor = idx === 0 ? 0xf43f5e : 0x34d399;
    const navLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.22, 1.4),
      new THREE.MeshStandardMaterial({
        color: navColor,
        emissive: navColor,
        emissiveIntensity: 1.75,
      }),
    );
    navLight.position.set(idx === 0 ? -27.1 : 27.1, 0.08, 22.0);
    yachtGroup.add(navLight);
  });

  // 5. Foredeck Promenade, Helipad & Continuous Curved Stainless Bow Guardrail
  const helipadTex = createHelipadTexture();
  disposableTextures.push(helipadTex);
  const helipad = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 7.5, 0.08, 36),
    new THREE.MeshStandardMaterial({
      map: helipadTex,
      roughness: 0.45,
      metalness: 0.25,
    }),
  );
  helipad.position.set(0, -1.99, 53.5);
  helipad.receiveShadow = true;
  yachtGroup.add(helipad);

  // Continuous curved stainless bow safety rail tracing the hull gunwale
  const bowRailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-28.65, -0.97, 25),
    new THREE.Vector3(-25.8, -0.94, 38),
    new THREE.Vector3(-19.5, -0.9, 50),
    new THREE.Vector3(-10.8, -0.84, 63),
    new THREE.Vector3(0, -0.78, 77.5),
    new THREE.Vector3(10.8, -0.84, 63),
    new THREE.Vector3(19.5, -0.9, 50),
    new THREE.Vector3(25.8, -0.94, 38),
    new THREE.Vector3(28.65, -0.97, 25),
  ]);
  const bowRailMesh = new THREE.Mesh(
    new THREE.TubeGeometry(bowRailCurve, isSoftwareGl ? 28 : 48, 0.08, 8, false),
    chromeRailMat,
  );
  yachtGroup.add(bowRailMesh);

  // Subtle perimeter guide bollards along foredeck approach (wide apart so gate vista stays open)
  [-6.4, 6.4].forEach((bx) => {
    [39, 47, 60].forEach((bz) => {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.72, 10), darkTrimMat);
      bollard.position.set(bx, -1.66, bz);
      yachtGroup.add(bollard);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 10), warmDeckGlowMat);
      cap.position.set(bx, -1.27, bz);
      yachtGroup.add(cap);
    });
  });

  // Bow tip jackstaff mast & navigation anchor beacon
  const bowTipPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 2.0, 10), chromeRailMat);
  bowTipPost.position.set(0, -1.02, 77.5);
  yachtGroup.add(bowTipPost);

  const bowBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), warmDeckGlowMat);
  bowBeacon.position.set(0, 0.05, 77.5);
  yachtGroup.add(bowBeacon);

  [
    [-25.8, 38],
    [25.8, 38],
    [-19.5, 50],
    [19.5, 50],
    [-10.8, 63],
    [10.8, 63],
  ].forEach(([px, pz]) => {
    const stanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.08, 8), chromeRailMat);
    stanchion.position.set(px, -1.45, pz);
    yachtGroup.add(stanchion);
  });

  // 6. Aft Stern Beach Club, Animated Caustic Infinity Pool, Cushioned Loungers & Swim Platform
  const poolBasin = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.22, 9.6), darkTrimMat);
  poolBasin.position.set(0, -2.02, -41.5);
  yachtGroup.add(poolBasin);

  const poolWaterMat = createPoolWaterMaterial(sharedTime);
  const poolWater = new THREE.Mesh(new THREE.PlaneGeometry(16.6, 8.4), poolWaterMat);
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(0, -1.9, -41.5);
  yachtGroup.add(poolWater);

  // Upholstered cream sun loungers flanking the stern infinity pool
  [-13.5, -16.8, 13.5, 16.8].forEach((lx) => {
    const loungerBase = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 3.4), teakMat);
    loungerBase.position.set(lx, -1.9, -41.5);
    yachtGroup.add(loungerBase);

    const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.14, 2.4), cushionMat);
    cushion.position.set(lx, -1.76, -42.0);
    yachtGroup.add(cushion);

    const headrest = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.16, 0.92), cushionMat);
    headrest.position.set(lx, -1.62, -40.2);
    headrest.rotation.x = -0.45;
    yachtGroup.add(headrest);
  });

  // Teak swim platform & underwater transom illumination
  const swimPlatform = new THREE.Mesh(new THREE.BoxGeometry(34, 0.38, 6.2), teakMat);
  swimPlatform.position.set(0, -2.72, -59.5);
  swimPlatform.receiveShadow = true;
  yachtGroup.add(swimPlatform);

  const sternUnderwaterGlow = new THREE.Mesh(
    new THREE.BoxGeometry(28, 0.14, 0.35),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 }),
  );
  sternUnderwaterGlow.position.set(0, -2.96, -62.5);
  yachtGroup.add(sternUnderwaterGlow);

  [-14, 14].forEach((sx) => {
    for (let step = 0; step < 3; step++) {
      const stair = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 1.1), teakMat);
      stair.position.set(sx, -2.14 - step * 0.22, -54.5 - step * 1.15);
      yachtGroup.add(stair);
    }
  });

  // 7. Swept Architectural Radar Mast at Aft Superstructure
  const mastGroup = new THREE.Group();
  mastGroup.position.set(0, -2.0, -32.2);

  const mastWingShape = new THREE.Shape();
  mastWingShape.moveTo(-11.2, 0);
  mastWingShape.quadraticCurveTo(-10.2, 5.2, -7.8, 7.6);
  mastWingShape.lineTo(7.8, 7.6);
  mastWingShape.quadraticCurveTo(10.2, 5.2, 11.2, 0);
  mastWingShape.lineTo(9.8, 0);
  mastWingShape.quadraticCurveTo(8.8, 4.8, 6.8, 6.8);
  mastWingShape.lineTo(-6.8, 6.8);
  mastWingShape.quadraticCurveTo(-8.8, 4.8, -9.8, 0);
  mastWingShape.closePath();

  const archGeo = new THREE.ExtrudeGeometry(mastWingShape, {
    depth: 1.5,
    bevelEnabled: true,
    bevelThickness: 0.16,
    bevelSize: 0.14,
    bevelSegments: 2,
    curveSegments: 16,
  });
  archGeo.translate(0, 0, -0.75);
  const archMesh = new THREE.Mesh(archGeo, upperHullMat);
  archMesh.castShadow = !isSoftwareGl;
  mastGroup.add(archMesh);

  const satDomeL = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), upperHullMat);
  satDomeL.position.set(-4.5, 8.2, 0);
  mastGroup.add(satDomeL);
  const satDomeR = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), upperHullMat);
  satDomeR.position.set(4.5, 8.2, 0);
  mastGroup.add(satDomeR);

  const radarBar = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.24, 0.42), darkTrimMat);
  radarBar.position.set(0, 8.12, 0);
  mastGroup.add(radarBar);

  const mastLight = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), warmDeckGlowMat);
  mastLight.position.set(0, 9.1, 0);
  mastGroup.add(mastLight);
  yachtGroup.add(mastGroup);

  // 8. Feathered Natural Sea Wakes & Propeller Wash (zero sharp rectangular planes)
  const bowWakeMat = createFeatheredWakeShader('bow', sharedTime);
  const bowWakeLeft = new THREE.Mesh(new THREE.PlaneGeometry(14, 96, 1, 1), bowWakeMat);
  bowWakeLeft.rotation.x = -Math.PI / 2;
  bowWakeLeft.rotation.z = -0.34;
  bowWakeLeft.position.set(-22, -3.01, 32);
  root.add(bowWakeLeft);

  const bowWakeRight = new THREE.Mesh(new THREE.PlaneGeometry(14, 96, 1, 1), bowWakeMat);
  bowWakeRight.rotation.x = -Math.PI / 2;
  bowWakeRight.rotation.z = 0.34;
  bowWakeRight.position.set(22, -3.01, 32);
  root.add(bowWakeRight);

  const sternWakeMat = createFeatheredWakeShader('stern', sharedTime);
  const sternWake = new THREE.Mesh(new THREE.PlaneGeometry(34, 86, 1, 1), sternWakeMat);
  sternWake.rotation.x = -Math.PI / 2;
  sternWake.position.set(0, -3.01, -98);
  root.add(sternWake);

  // 9. Tall Stainless Flagpole & Live Waving Pakistani Flag on Port Foredeck
  const flagAssembly = new THREE.Group();
  flagAssembly.position.set(-15.5, -2.01, 41.5);
  yachtGroup.add(flagAssembly);

  const flagBaseCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.56, 0.32, 16),
    darkTrimMat,
  );
  flagBaseCollar.position.y = 0.16;
  flagAssembly.add(flagBaseCollar);

  const poleHeight = 11.4;
  const flagPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.16, poleHeight, 16),
    chromeRailMat,
  );
  flagPole.position.y = poleHeight * 0.5;
  flagPole.castShadow = !isSoftwareGl;
  flagAssembly.add(flagPole);

  const brassFinialMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.88,
    roughness: 0.18,
  });
  const finialOrb = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 10), brassFinialMat);
  finialOrb.position.y = poleHeight + 0.18;
  flagAssembly.add(finialOrb);

  const halyardCord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, poleHeight - 0.6, 6),
    cushionMat,
  );
  halyardCord.position.set(0.14, poleHeight * 0.5, 0);
  flagAssembly.add(halyardCord);

  const flagWidth = 5.7;
  const flagHeight = 3.8;
  const flagCenterY = poleHeight - flagHeight * 0.5 - 0.45;

  [flagCenterY + flagHeight * 0.46, flagCenterY - flagHeight * 0.46].forEach((ringY) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 8, 16), chromeRailMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0.06, ringY, 0);
    flagAssembly.add(ring);
  });

  const flagTex = createPakistaniFlagTexture();
  disposableTextures.push(flagTex);

  const flagGeo = new THREE.PlaneGeometry(flagWidth, flagHeight, isSoftwareGl ? 18 : 28, 12);
  flagGeo.translate(flagWidth * 0.5, 0, 0);
  const flagPosAttr = flagGeo.attributes.position as THREE.BufferAttribute;
  const flagBasePositions = new Float32Array(flagPosAttr.array.length);
  flagBasePositions.set(flagPosAttr.array as Float32Array);

  const flagMat = new THREE.MeshStandardMaterial({
    map: flagTex,
    side: THREE.DoubleSide,
    roughness: 0.68,
    metalness: 0.04,
  });
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(0.12, flagCenterY, 0);
  flagMesh.rotation.y = -0.32;
  flagMesh.castShadow = !isSoftwareGl;
  flagAssembly.add(flagMesh);

  const update = (elapsed: number, waterVisible = true) => {
    sharedTime.value = elapsed;
    skyDome.uniforms.uTime.value = elapsed;
    oceanMesh.visible = waterVisible;
    if (waterVisible) {
      oceanMesh.material.uniforms['time'].value = elapsed * 0.55;

      // Animate natural cloth ripples flowing from the pole hoist toward the fly end
      const count = flagPosAttr.count;
      for (let i = 0; i < count; i++) {
        const bx = flagBasePositions[i * 3];
        const by = flagBasePositions[i * 3 + 1];
        const u = bx / flagWidth;
        const pin = Math.pow(u, 1.15);

        const primaryWave = Math.sin(u * 5.8 - elapsed * 4.4) * 0.58 * pin;
        const crossWave = Math.sin(u * 10.6 - elapsed * 6.8 + by * 0.85) * 0.22 * pin;
        const edgeFlutter = Math.cos(u * 17.5 - elapsed * 10.8 - by * 1.25) * 0.08 * pin * u;
        const waveZ = primaryWave + crossWave + edgeFlutter;

        const liftY = Math.sin(u * 4.6 - elapsed * 3.9) * 0.11 * pin - 0.12 * u * u;
        const foreshorten = Math.min(0.45, Math.abs(waveZ) * 0.24) * pin;

        flagPosAttr.setXYZ(i, bx - foreshorten, by + liftY, waveZ);
      }
      flagPosAttr.needsUpdate = true;
      flagGeo.computeVertexNormals();
      flagMesh.rotation.y = -0.32 + Math.sin(elapsed * 0.85) * 0.08;
    }
    radarBar.rotation.y = elapsed * 1.15;
  };

  return {
    root,
    yachtGroup,
    oceanMesh,
    sunDirection,
    update,
    disposableTextures,
  };
}
