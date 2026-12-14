import * as THREE from 'three';

export interface IslandEnvironmentAssembly {
  root: THREE.Group;
  oceanMesh: THREE.Mesh;
  update: (elapsed: number) => void;
  disposableTextures: THREE.Texture[];
}

function createTeakDeckTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#5c4330';
    ctx.fillRect(0, 0, 512, 512);

    const plankW = 32;
    for (let x = 0; x < 512; x += plankW) {
      const shade = ((x / plankW) % 3) * 6 - 6;
      ctx.fillStyle = `rgb(${96 + shade}, ${71 + shade}, ${50 + shade})`;
      ctx.fillRect(x + 2, 0, plankW - 3, 512);
      // Dark marine caulking seam
      ctx.fillStyle = '#241a13';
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
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(256, 256, 174, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Crisp 'H' heli-deck mark
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(184, 152, 28, 208);
    ctx.fillRect(300, 152, 28, 208);
    ctx.fillRect(184, 242, 144, 28);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the closed 2D hull profile in XY (which rotates onto XZ so +Y shape -> -Z or +Z bow).
 * With rotateX(Math.PI / 2): shape X -> world X, shape Y -> world Z.
 * So shape Y = +78 is bow (+Z ahead of front gate), shape Y = -58 is stern (-Z aft).
 */
function buildHullOutlineShape(halfBeam: number, bowZ: number, sternZ: number, inset = 0): THREE.Shape {
  const hb = Math.max(halfBeam - inset, 1);
  const bz = bowZ - inset * 1.4;
  const sz = sternZ + inset;

  const shape = new THREE.Shape();
  // Start starboard stern quarter
  shape.moveTo(hb * 0.78, sz);
  shape.quadraticCurveTo(hb, sz + 6, hb, sz + 20);
  // Straight midship flank supporting the HQ building
  shape.lineTo(hb, 22);
  // Sweeping yacht bow curve converging cleanly to +Z prow
  shape.bezierCurveTo(hb, 46, hb * 0.56, bz - 12, 0, bz);
  // Port bow mirror
  shape.bezierCurveTo(-hb * 0.56, bz - 12, -hb, 46, -hb, 22);
  // Port midship flank
  shape.lineTo(-hb, sz + 20);
  shape.quadraticCurveTo(-hb, sz + 6, -hb * 0.78, sz);
  // Transom stern edge
  shape.closePath();
  return shape;
}

export function buildIslandEnvironment(isSoftwareGl: boolean): IslandEnvironmentAssembly {
  const root = new THREE.Group();
  const disposableTextures: THREE.Texture[] = [];

  // 1. Vast Open Deep Sea Surface (no land, no mountains, no jungle)
  const oceanUniforms = { uTime: { value: 0 } };
  const oceanGeo = new THREE.PlaneGeometry(1200, 1200, isSoftwareGl ? 52 : 92, isSoftwareGl ? 52 : 92);
  oceanGeo.rotateX(-Math.PI / 2);

  const oceanMat = new THREE.MeshPhysicalMaterial({
    color: 0x072c47,
    roughness: 0.14,
    metalness: 0.35,
    clearcoat: 0.92,
    clearcoatRoughness: 0.12,
    reflectivity: 0.92,
  });

  oceanMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = oceanUniforms.uTime;
    shader.vertexShader =
      `uniform float uTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float wave1 = sin(position.x * 0.075 + uTime * 1.25) * 0.24;
        float wave2 = cos(position.z * 0.085 - uTime * 1.05) * 0.20;
        float ripple = sin((position.x * 0.6 + position.z) * 0.24 + uTime * 1.9) * 0.10;
        transformed.y += wave1 + wave2 + ripple;
        `,
      );
  };

  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = -3.05;
  oceanMesh.receiveShadow = true;
  root.add(oceanMesh);

  // 2. Colossal Luxury Megayacht Hull & Main Deck Carrying the Engineering Building
  const yachtGroup = new THREE.Group();
  root.add(yachtGroup);

  const lowerHullMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1526,
    metalness: 0.55,
    roughness: 0.24,
    clearcoat: 0.85,
  });
  const upperHullMat = new THREE.MeshPhysicalMaterial({
    color: 0xdce6f2,
    metalness: 0.28,
    roughness: 0.22,
    clearcoat: 0.8,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x162238,
    metalness: 0.72,
    roughness: 0.28,
  });
  const chromeRailMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.92,
    roughness: 0.14,
  });
  const glassRailMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    metalness: 0.12,
    roughness: 0.08,
    transmission: 0.45,
    transparent: true,
    opacity: 0.42,
  });
  const skyGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.55,
    roughness: 0.2,
  });
  const warmDeckGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 1.1,
    roughness: 0.3,
  });

  // Lower dark marine hull (waterline base: y = -4.9 to -2.85)
  const lowerHullShape = buildHullOutlineShape(27.5, 76, -57, 0.9);
  const lowerHullGeo = new THREE.ExtrudeGeometry(lowerHullShape, {
    depth: 2.05,
    bevelEnabled: true,
    bevelThickness: 0.32,
    bevelSize: 0.45,
    bevelSegments: 2,
    curveSegments: 20,
  });
  lowerHullGeo.rotateX(Math.PI / 2);
  const lowerHull = new THREE.Mesh(lowerHullGeo, lowerHullMat);
  lowerHull.position.y = -2.85;
  lowerHull.receiveShadow = true;
  yachtGroup.add(lowerHull);

  // Upper pearl-alabaster hull & bulwark coaming (y = -2.85 to -2.08)
  const upperHullShape = buildHullOutlineShape(29.2, 79, -58, 0);
  const upperHullGeo = new THREE.ExtrudeGeometry(upperHullShape, {
    depth: 0.82,
    bevelEnabled: true,
    bevelThickness: 0.16,
    bevelSize: 0.28,
    bevelSegments: 2,
    curveSegments: 22,
  });
  upperHullGeo.rotateX(Math.PI / 2);
  const upperHull = new THREE.Mesh(upperHullGeo, upperHullMat);
  upperHull.position.y = -2.06;
  upperHull.castShadow = !isSoftwareGl;
  upperHull.receiveShadow = true;
  yachtGroup.add(upperHull);

  // Luminous Glacier Sky waterline boot-stripe wrapping the hull
  const stripeShape = buildHullOutlineShape(28.3, 77.6, -57.4, 0);
  const stripeGeo = new THREE.ExtrudeGeometry(stripeShape, {
    depth: 0.1,
    bevelEnabled: false,
    curveSegments: 20,
  });
  stripeGeo.rotateX(Math.PI / 2);
  const waterlineStripe = new THREE.Mesh(stripeGeo, skyGlowMat);
  waterlineStripe.position.y = -2.83;
  yachtGroup.add(waterlineStripe);

  // Teakwood Main Yacht Deck flush under the HQ foundation (y = -2.05)
  const teakTex = createTeakDeckTexture();
  disposableTextures.push(teakTex);
  const teakMat = new THREE.MeshStandardMaterial({
    map: teakTex,
    roughness: 0.62,
    metalness: 0.08,
  });

  const teakShape = buildHullOutlineShape(28.1, 76.2, -56.4, 0.2);
  const teakGeo = new THREE.ExtrudeGeometry(teakShape, {
    depth: 0.06,
    bevelEnabled: false,
    curveSegments: 20,
  });
  teakGeo.rotateX(Math.PI / 2);
  const teakDeck = new THREE.Mesh(teakGeo, teakMat);
  teakDeck.position.y = -2.01;
  teakDeck.receiveShadow = true;
  yachtGroup.add(teakDeck);

  // 3. Streamlined Port & Starboard Superstructure Side Wings + Hull Portholes
  [-25.4, 25.4].forEach((sideX, idx) => {
    // Low architectural side bulwark framing the HQ building cleanly
    const wingWall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 54), upperHullMat);
    wingWall.position.set(sideX, -1.0, -3.5);
    wingWall.castShadow = !isSoftwareGl;
    wingWall.receiveShadow = true;
    yachtGroup.add(wingWall);

    const wingGlassBand = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.68, 48), darkTrimMat);
    wingGlassBand.position.set(sideX, -0.75, -3.5);
    yachtGroup.add(wingGlassBand);

    // Side promenade glass railings port & starboard
    const deckRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 70), glassRailMat);
    deckRail.position.set(idx === 0 ? -28.6 : 28.6, -1.5, -10);
    yachtGroup.add(deckRail);

    const railCap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 70), chromeRailMat);
    railCap.position.set(idx === 0 ? -28.6 : 28.6, -0.96, -10);
    yachtGroup.add(railCap);

    // Navigation wing lights (Port red, Starboard emerald)
    const navColor = idx === 0 ? 0xf43f5e : 0x34d399;
    const navLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.22, 1.4),
      new THREE.MeshStandardMaterial({
        color: navColor,
        emissive: navColor,
        emissiveIntensity: 1.8,
      }),
    );
    navLight.position.set(idx === 0 ? -27.1 : 27.1, 0.05, 22.0);
    yachtGroup.add(navLight);
  });

  // 4. Foredeck Promenade, Sunken Helipad & Curved Bow Railings (Z = +35 -> +78)
  const helipadTex = createHelipadTexture();
  disposableTextures.push(helipadTex);
  const helipad = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 7.5, 0.08, 32),
    new THREE.MeshStandardMaterial({
      map: helipadTex,
      roughness: 0.45,
      metalness: 0.25,
    }),
  );
  helipad.position.set(0, -1.99, 53.5);
  helipad.receiveShadow = true;
  yachtGroup.add(helipad);

  // Subtle perimeter guide bollards along the foredeck approach (wide apart so gate vista stays clear)
  [-6.2, 6.2].forEach((bx) => {
    [39, 47, 60].forEach((bz) => {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.72, 10), darkTrimMat);
      bollard.position.set(bx, -1.66, bz);
      yachtGroup.add(bollard);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 10), warmDeckGlowMat);
      cap.position.set(bx, -1.27, bz);
      yachtGroup.add(cap);
    });
  });

  // Tapered bow safety stanchions & chrome bowsprit mast at prow tip
  const bowTipPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 2.1, 10), chromeRailMat);
  bowTipPost.position.set(0, -1.0, 77.6);
  yachtGroup.add(bowTipPost);

  const bowBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), warmDeckGlowMat);
  bowBeacon.position.set(0, 0.1, 77.6);
  yachtGroup.add(bowBeacon);

  [
    [-19.5, 42],
    [19.5, 42],
    [-12.5, 58],
    [12.5, 58],
    [-5.5, 70],
    [5.5, 70],
  ].forEach(([px, pz]) => {
    const stanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 8), chromeRailMat);
    stanchion.position.set(px, -1.55, pz);
    yachtGroup.add(stanchion);
  });

  // 5. Aft Stern Beach Club, Infinity Pool, Sun Loungers & Swim Platform (Z = -32 -> -61)
  const poolBasin = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.18, 9.2), darkTrimMat);
  poolBasin.position.set(0, -2.02, -41.5);
  yachtGroup.add(poolBasin);

  const poolWater = new THREE.Mesh(
    new THREE.PlaneGeometry(16.4, 8.2),
    new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.48,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
    }),
  );
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(0, -1.91, -41.5);
  yachtGroup.add(poolWater);

  // Luxury sunloungers flanking the stern pool
  [-13.5, -16.8, 13.5, 16.8].forEach((lx) => {
    const loungerBase = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.24, 3.4), upperHullMat);
    loungerBase.position.set(lx, -1.89, -41.5);
    yachtGroup.add(loungerBase);

    const headrest = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 0.9), upperHullMat);
    headrest.position.set(lx, -1.68, -39.9);
    headrest.rotation.x = -0.45;
    yachtGroup.add(headrest);
  });

  // Twin curved transom staircases & lower Beach Club Swim Platform at waterline
  const swimPlatform = new THREE.Mesh(new THREE.BoxGeometry(34, 0.4, 6.2), teakMat);
  swimPlatform.position.set(0, -2.72, -59.5);
  swimPlatform.receiveShadow = true;
  yachtGroup.add(swimPlatform);

  [-14, 14].forEach((sx) => {
    for (let step = 0; step < 3; step++) {
      const stair = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.24, 1.1), upperHullMat);
      stair.position.set(sx, -2.14 - step * 0.22, -54.5 - step * 1.15);
      yachtGroup.add(stair);
    }
  });

  // 6. Yacht Radar Arch / Communications Mast at Aft Superstructure
  const mastGroup = new THREE.Group();
  mastGroup.position.set(0, -2.0, -32.2);
  [-10, 10].forEach((mx) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.85, 7.6, 1.4), upperHullMat);
    strut.position.set(mx, 3.8, 0);
    strut.rotation.z = mx < 0 ? -0.14 : 0.14;
    mastGroup.add(strut);
  });
  const radarCrossbar = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.55, 1.8), upperHullMat);
  radarCrossbar.position.set(0, 7.5, 0);
  mastGroup.add(radarCrossbar);

  const satDomeL = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 12), upperHullMat);
  satDomeL.position.set(-4.5, 8.2, 0);
  mastGroup.add(satDomeL);
  const satDomeR = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 12), upperHullMat);
  satDomeR.position.set(4.5, 8.2, 0);
  mastGroup.add(satDomeR);

  const radarBar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 0.42), darkTrimMat);
  radarBar.position.set(0, 8.15, 0);
  mastGroup.add(radarBar);
  yachtGroup.add(mastGroup);

  // 7. Dynamic Sea Wake & Stern Foam Trail (animated gently on ocean surface)
  const wakeMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });

  const bowWakeLeft = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 88), wakeMat);
  bowWakeLeft.rotation.x = -Math.PI / 2;
  bowWakeLeft.rotation.z = -0.34;
  bowWakeLeft.position.set(-22, -2.96, 36);
  root.add(bowWakeLeft);

  const bowWakeRight = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 88), wakeMat);
  bowWakeRight.rotation.x = -Math.PI / 2;
  bowWakeRight.rotation.z = 0.34;
  bowWakeRight.position.set(22, -2.96, 36);
  root.add(bowWakeRight);

  const sternWake = new THREE.Mesh(new THREE.PlaneGeometry(24, 64), wakeMat);
  sternWake.rotation.x = -Math.PI / 2;
  sternWake.position.set(0, -2.95, -92);
  root.add(sternWake);

  const update = (elapsed: number) => {
    oceanUniforms.uTime.value = elapsed;
    wakeMat.opacity = 0.14 + Math.sin(elapsed * 1.45) * 0.04;
    radarBar.rotation.y = elapsed * 1.1;
  };

  return {
    root,
    oceanMesh,
    update,
    disposableTextures,
  };
}
