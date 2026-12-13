import * as THREE from 'three';

export interface IslandEnvironmentAssembly {
  root: THREE.Group;
  oceanMesh: THREE.Mesh;
  update: (elapsed: number) => void;
  disposableTextures: THREE.Texture[];
}

// Deterministic pseudo-random helper so terrain, mountains, and jungle match on every load
function hash2d(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

// Continuous procedural terrain height function:
// - Flat cleared compound plateau at y = -2.14 for the sole HQ building & entrance plaza
// - Dramatic coastal mountain ridges circling the island (leaving a clear front approach corridor)
// - Smooth sandy shoreline dropping under the surrounding ocean at y = -2.95
export function islandHeightAt(x: number, z: number): number {
  const nx = x / 102;
  const nz = (z + 4) / 108;
  const r = Math.hypot(nx, nz);

  // Base island falloff into deep seabed
  if (r >= 1.02) {
    return -6.5;
  }

  // Smooth central compound pad (HQ footprint + front approach corridor)
  const inCompound = Math.abs(x) < 25 && z > -32 && z < 36;
  const inFrontApproach = Math.abs(x) < 12 && z >= 20 && z < 66;

  // Radial island dome
  const coastDrop = THREE.MathUtils.smoothstep(r, 0.72, 1.0);
  let h = THREE.MathUtils.lerp(-2.05, -5.8, coastDrop);

  // Rolling jungle hills around the HQ perimeter (outside compound & front plaza)
  const hillMask =
    THREE.MathUtils.smoothstep(r, 0.28, 0.48) * (1 - THREE.MathUtils.smoothstep(r, 0.72, 0.94));
  const undulation =
    Math.sin(x * 0.065) * Math.cos(z * 0.06) * 2.4 +
    Math.sin((x + z) * 0.11) * 1.15 +
    Math.cos((x - z) * 0.085) * 1.1;
  h += hillMask * Math.max(0, undulation + 2.2);

  // Ring of dramatic mountain ridges framing the north, east, and west sides of the island
  const mountainBand =
    THREE.MathUtils.smoothstep(r, 0.44, 0.62) * (1 - THREE.MathUtils.smoothstep(r, 0.74, 0.92));

  // Suppress mountain peaks right in front of the entrance gate (z > 24, |x| < 30) so gate & ocean approach stay clear
  const frontClear =
    z > 14 ? THREE.MathUtils.smoothstep(Math.abs(x), 14, 42) : 1.0;

  const ridgeNoise =
    Math.abs(Math.sin(x * 0.048 + 0.6) * Math.cos(z * 0.044 - 0.3)) * 18.5 +
    Math.abs(Math.sin((x * 0.7 - z * 0.7) * 0.075)) * 11.5 +
    Math.sin(x * 0.14) * Math.sin(z * 0.13) * 3.4;

  // Extra tall hero peaks behind the HQ (north side) & flanking ridges
  const backBoost = z < -18 ? 1.38 : 0.92;
  h += mountainBand * frontClear * ridgeNoise * backBoost;

  // Blend smoothly into the flat HQ compound & front approach plaza
  if (inCompound) {
    return -2.14;
  }
  if (inFrontApproach) {
    const plazaBlend = THREE.MathUtils.smoothstep(Math.abs(x), 7, 12);
    return THREE.MathUtils.lerp(-2.14, h, plazaBlend);
  }

  return h;
}

export function buildIslandEnvironment(isSoftwareGl: boolean): IslandEnvironmentAssembly {
  const root = new THREE.Group();
  const disposableTextures: THREE.Texture[] = [];

  // 1. Sculpted 3D Island Terrain with Vertex Color Elevation Biomes
  const terrainSize = 240;
  const terrainSegs = isSoftwareGl ? 68 : 96;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);

  const cSeabed = new THREE.Color(0x0c2438);
  const cSand = new THREE.Color(0x8d8267);
  const cJungleFloor = new THREE.Color(0x18472e);
  const cMossSlope = new THREE.Color(0x23593a);
  const cRock = new THREE.Color(0x3a4659);
  const cPeak = new THREE.Color(0x64748b);
  const _tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = islandHeightAt(vx, vz);
    posAttr.setY(i, vy);

    if (vy < -3.0) {
      _tmpColor.copy(cSeabed);
    } else if (vy < -2.2) {
      const t = THREE.MathUtils.clamp((vy + 3.0) / 0.8, 0, 1);
      _tmpColor.copy(cSand).lerp(cJungleFloor, t * 0.45);
    } else if (vy < 3.6) {
      const t = THREE.MathUtils.clamp((vy + 2.2) / 5.8, 0, 1);
      _tmpColor.copy(cJungleFloor).lerp(cMossSlope, t);
    } else if (vy < 14.0) {
      const t = THREE.MathUtils.clamp((vy - 3.6) / 10.4, 0, 1);
      _tmpColor.copy(cMossSlope).lerp(cRock, t);
    } else {
      const t = THREE.MathUtils.clamp((vy - 14.0) / 14.0, 0, 1);
      _tmpColor.copy(cRock).lerp(cPeak, t);
    }

    colors[i * 3] = _tmpColor.r;
    colors[i * 3 + 1] = _tmpColor.g;
    colors[i * 3 + 2] = _tmpColor.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.05,
  });

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = !isSoftwareGl;
  root.add(terrainMesh);

  // 2. Surrounding Deep Ocean / Sea with PBR Shader Ripples (onBeforeCompile)
  const oceanUniforms = { uTime: { value: 0 } };
  const oceanGeo = new THREE.PlaneGeometry(780, 780, isSoftwareGl ? 48 : 80, isSoftwareGl ? 48 : 80);
  oceanGeo.rotateX(-Math.PI / 2);

  const oceanMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b3957,
    roughness: 0.16,
    metalness: 0.32,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14,
    reflectivity: 0.9,
  });

  oceanMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = oceanUniforms.uTime;
    shader.vertexShader =
      `uniform float uTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float wave1 = sin(position.x * 0.085 + uTime * 1.15) * 0.22;
        float wave2 = cos(position.z * 0.095 - uTime * 0.9) * 0.18;
        float ripple = sin((position.x + position.z) * 0.22 + uTime * 1.8) * 0.09;
        transformed.y += wave1 + wave2 + ripple;
        `,
      );
  };

  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = -2.92;
  oceanMesh.receiveShadow = true;
  root.add(oceanMesh);

  // Subtle shoreline sea-foam ring around the island coast
  const foamRingGeo = new THREE.RingGeometry(82, 92, 72);
  foamRingGeo.rotateX(-Math.PI / 2);
  const foamMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const foamRing = new THREE.Mesh(foamRingGeo, foamMat);
  foamRing.position.set(0, -2.84, -4);
  foamRing.scale.set(1.02, 1, 1.08);
  root.add(foamRing);

  // 3. Dense Multi-Part Jungle Trees (InstancedMesh: Trunk + Lower Canopy + Upper Crown)
  const treePositions: { x: number; y: number; z: number; scale: number; rotY: number; tint: number }[] = [];
  const maxTrees = 360;

  for (let i = 0; i < 1600 && treePositions.length < maxTrees; i++) {
    const angle = hash2d(i, 1.37) * Math.PI * 2;
    const rad = 0.27 + hash2d(i, 7.91) * 0.44;
    const tx = Math.cos(angle) * rad * 102;
    const tz = Math.sin(angle) * rad * 108 - 4;

    // Keep sole HQ building footprint & front gate vista corridor clear
    if (Math.abs(tx) < 27 && tz > -35 && tz < 39) continue;
    if (Math.abs(tx) < 13 && tz >= 20 && tz < 72) continue;

    const ty = islandHeightAt(tx, tz);
    // Only grow lush jungle on ground slopes below bare alpine peaks
    if (ty < -2.25 || ty > 8.2) continue;

    const scale = 0.85 + hash2d(i, 19.4) * 0.85;
    const rotY = hash2d(i, 43.2) * Math.PI * 2;
    const tint = hash2d(i, 88.6);
    treePositions.push({ x: tx, y: ty, z: tz, scale, rotY, tint });
  }

  const treeCount = treePositions.length;
  if (treeCount > 0) {
    // Part A: Grounded Tree Trunks
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.3, 2.7, 7);
    trunkGeo.translate(0, 1.35, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x4a3728,
      roughness: 0.92,
      metalness: 0.04,
    });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    trunkInst.castShadow = !isSoftwareGl;
    trunkInst.receiveShadow = true;

    // Part B: Lower Broad Jungle Canopy
    const lowCanopyGeo = new THREE.DodecahedronGeometry(1.45, 0);
    lowCanopyGeo.scale(1.15, 0.72, 1.15);
    lowCanopyGeo.translate(0, 2.75, 0);
    const lowCanopyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0.04,
    });
    const lowCanopyInst = new THREE.InstancedMesh(lowCanopyGeo, lowCanopyMat, treeCount);
    lowCanopyInst.castShadow = !isSoftwareGl;
    lowCanopyInst.receiveShadow = true;

    // Part C: Upper Tropical Crown
    const topCanopyGeo = new THREE.DodecahedronGeometry(1.05, 0);
    topCanopyGeo.scale(1.05, 0.85, 1.05);
    topCanopyGeo.translate(0.12, 3.85, -0.08);
    const topCanopyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.74,
      metalness: 0.05,
    });
    const topCanopyInst = new THREE.InstancedMesh(topCanopyGeo, topCanopyMat, treeCount);
    topCanopyInst.castShadow = !isSoftwareGl;

    const dummy = new THREE.Object3D();
    const lowPalette = [new THREE.Color(0x14532d), new THREE.Color(0x166534), new THREE.Color(0x11492a)];
    const topPalette = [new THREE.Color(0x1f7a44), new THREE.Color(0x289152), new THREE.Color(0x18663a)];
    const cTemp = new THREE.Color();

    for (let i = 0; i < treeCount; i++) {
      const p = treePositions[i];
      dummy.position.set(p.x, p.y - 0.12, p.z);
      dummy.rotation.set(0, p.rotY, (p.tint - 0.5) * 0.08);
      dummy.scale.set(p.scale, p.scale * (0.9 + p.tint * 0.25), p.scale);
      dummy.updateMatrix();

      trunkInst.setMatrixAt(i, dummy.matrix);
      lowCanopyInst.setMatrixAt(i, dummy.matrix);
      topCanopyInst.setMatrixAt(i, dummy.matrix);

      const idx = Math.min(2, Math.floor(p.tint * 3));
      cTemp.copy(lowPalette[idx]).offsetHSL(0, 0, (p.tint - 0.5) * 0.04);
      lowCanopyInst.setColorAt(i, cTemp);

      cTemp.copy(topPalette[idx]).offsetHSL(0, 0, (p.tint - 0.5) * 0.05);
      topCanopyInst.setColorAt(i, cTemp);
    }

    trunkInst.instanceMatrix.needsUpdate = true;
    lowCanopyInst.instanceMatrix.needsUpdate = true;
    topCanopyInst.instanceMatrix.needsUpdate = true;
    if (lowCanopyInst.instanceColor) lowCanopyInst.instanceColor.needsUpdate = true;
    if (topCanopyInst.instanceColor) topCanopyInst.instanceColor.needsUpdate = true;

    trunkInst.computeBoundingSphere();
    lowCanopyInst.computeBoundingSphere();
    topCanopyInst.computeBoundingSphere();

    root.add(trunkInst);
    root.add(lowCanopyInst);
    root.add(topCanopyInst);
  }

  // 4. Coastal & Mountain Foot Boulders (InstancedMesh)
  const rockCount = 90;
  const rockGeo = new THREE.DodecahedronGeometry(1.15, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.12,
  });
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rockInst.receiveShadow = true;

  const rDummy = new THREE.Object3D();
  const rColor = new THREE.Color();
  let placedRocks = 0;

  for (let i = 0; i < 400 && placedRocks < rockCount; i++) {
    const angle = hash2d(i + 500, 3.11) * Math.PI * 2;
    const rad = 0.36 + hash2d(i + 500, 9.42) * 0.48;
    const rx = Math.cos(angle) * rad * 102;
    const rz = Math.sin(angle) * rad * 108 - 4;
    if (Math.abs(rx) < 27 && tzInCompound(rz)) continue;
    if (Math.abs(rx) < 13 && rz >= 18) continue;

    const ry = islandHeightAt(rx, rz);
    if (ry < -2.75) continue;

    const s = 0.8 + hash2d(i + 500, 15.7) * 1.9;
    rDummy.position.set(rx, ry + s * 0.32, rz);
    rDummy.rotation.set(
      hash2d(i, 2.1) * Math.PI,
      hash2d(i, 4.3) * Math.PI,
      hash2d(i, 6.5) * Math.PI,
    );
    rDummy.scale.set(s * 1.2, s * 0.72, s);
    rDummy.updateMatrix();
    rockInst.setMatrixAt(placedRocks, rDummy.matrix);

    const shade = 0.24 + hash2d(i, 71.2) * 0.14;
    rColor.setRGB(shade * 0.9, shade * 0.98, shade * 1.15);
    rockInst.setColorAt(placedRocks, rColor);
    placedRocks++;
  }
  rockInst.count = placedRocks;
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  root.add(rockInst);

  // Subtle paved stone path connecting shoreline pier terrace to the HQ entrance plaza
  const approachRoad = new THREE.Mesh(
    new THREE.BoxGeometry(9.6, 0.12, 22),
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.55,
      metalness: 0.35,
    }),
  );
  approachRoad.position.set(0, -2.04, 44.5);
  approachRoad.receiveShadow = true;
  root.add(approachRoad);

  const update = (elapsed: number) => {
    oceanUniforms.uTime.value = elapsed;
    foamMat.opacity = 0.12 + Math.sin(elapsed * 1.2) * 0.04;
  };

  return {
    root,
    oceanMesh,
    update,
    disposableTextures,
  };
}

function tzInCompound(z: number): boolean {
  return z > -35 && z < 39;
}
