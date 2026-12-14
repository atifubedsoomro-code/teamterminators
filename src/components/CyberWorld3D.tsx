import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS3DObject, CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js';
import {
  buildDeveloperRoomMesh,
  buildHeadquartersBuilding,
  FLOOR_HEIGHT,
  type BuiltDeveloperRoom,
  type DeveloperRoomProfile,
  type HeadquartersBuildingAssembly,
  type WallFrameAnchor,
} from '../three/developerRooms';
import { buildIslandEnvironment } from '../three/islandEnvironment';
import { evaluateTourScroll } from '../lib/worldScrollTour';

export type WorldCameraMode = 'gate' | 'hq' | 'room';
export type StudioCameraPreset = 'auto' | 'gallery' | 'screen' | 'desk' | 'lounge';
export type WallDisplayMode = 'live' | 'thumbnail';

export interface StudioHoverTarget {
  kind: 'gate' | 'project' | 'desk' | 'lounge' | 'room';
  label: string;
  hint: string;
  projectId?: string;
  developerId?: string;
}

interface CyberWorld3DProps {
  isHomeTour: boolean;
  onEnterGate: () => void;
  developers: DeveloperRoomProfile[];
  onSelectDeveloper: (devId: string) => void;
  onSelectDeveloperBio?: (devId: string) => void;
  onSelectProjectWallFrame?: (projectId: string) => void;
  onSelectLounge?: (devId: string) => void;
  onHoverTarget?: (target: StudioHoverTarget | null) => void;
  cameraPreset?: StudioCameraPreset;
  wallDisplayMode?: WallDisplayMode;
  interactiveProjectId?: string | null;
  breachActive: boolean;
  paused?: boolean;
}

type QualityTier = 'high' | 'medium' | 'low';

interface WallCssOverlay {
  anchor: WallFrameAnchor;
  cssObj: CSS3DObject;
  wrapper: HTMLDivElement;
  iframe: HTMLIFrameElement | null;
  liveUrl: string;
  iframeLoadedSrc: string;
  img: HTMLImageElement | null;
  lastMode: WallDisplayMode | null;
  lastInteractive: boolean | null;
}

const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _dronePos = new THREE.Vector3();
const _droneLook = new THREE.Vector3();
const _gatePos = new THREE.Vector3();
const _gateLook = new THREE.Vector3();
const _entryPos = new THREE.Vector3();
const _entryLook = new THREE.Vector3();
const _roomThresholdPos = new THREE.Vector3();
const _roomThresholdLook = new THREE.Vector3();
const _frameCamPos = new THREE.Vector3();
const _frameCamLook = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _toCam = new THREE.Vector3();

function smoothstep01(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function isSafeEmbedUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function CyberWorld3D({
  isHomeTour,
  onEnterGate,
  developers,
  onSelectDeveloper,
  onSelectDeveloperBio,
  onSelectProjectWallFrame,
  onSelectLounge,
  onHoverTarget,
  cameraPreset = 'auto',
  wallDisplayMode = 'live',
  interactiveProjectId = null,
  breachActive,
  paused = false,
}: CyberWorld3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [fallbackActive, setFallbackActive] = useState(false);

  const isHomeTourRef = useRef(isHomeTour);
  const breachRef = useRef(breachActive);
  const pausedRef = useRef(paused);
  const cameraPresetRef = useRef<StudioCameraPreset>(cameraPreset);
  const wallDisplayModeRef = useRef<WallDisplayMode>(wallDisplayMode);
  const interactiveProjectIdRef = useRef<string | null>(interactiveProjectId);

  const onEnterGateRef = useRef(onEnterGate);
  const onSelectDevRef = useRef(onSelectDeveloper);
  const onSelectDevBioRef = useRef(onSelectDeveloperBio);
  const onSelectWallFrameRef = useRef(onSelectProjectWallFrame);
  const onSelectLoungeRef = useRef(onSelectLounge);
  const onHoverTargetRef = useRef(onHoverTarget);

  const userDraggingRef = useRef(false);
  const gateOpenRef = useRef(false);
  const hoveredProjectIdRef = useRef<string | null>(null);
  const wakeLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    isHomeTourRef.current = isHomeTour;
    wakeLoopRef.current?.();
  }, [isHomeTour]);

  useEffect(() => {
    breachRef.current = breachActive;
    wakeLoopRef.current?.();
  }, [breachActive]);

  useEffect(() => {
    pausedRef.current = paused;
    if (!paused) {
      wakeLoopRef.current?.();
    }
  }, [paused]);

  useEffect(() => {
    cameraPresetRef.current = cameraPreset;
    if (cameraPreset !== 'auto') {
      userDraggingRef.current = false;
    }
    wakeLoopRef.current?.();
  }, [cameraPreset]);

  useEffect(() => {
    wallDisplayModeRef.current = wallDisplayMode;
    wakeLoopRef.current?.();
  }, [wallDisplayMode]);

  useEffect(() => {
    interactiveProjectIdRef.current = interactiveProjectId;
    wakeLoopRef.current?.();
  }, [interactiveProjectId]);

  useEffect(() => {
    onEnterGateRef.current = onEnterGate;
    onSelectDevRef.current = onSelectDeveloper;
    onSelectDevBioRef.current = onSelectDeveloperBio;
    onSelectWallFrameRef.current = onSelectProjectWallFrame;
    onSelectLoungeRef.current = onSelectLounge;
    onHoverTargetRef.current = onHoverTarget;
  }, [
    onEnterGate,
    onSelectDeveloper,
    onSelectDeveloperBio,
    onSelectProjectWallFrame,
    onSelectLounge,
    onHoverTarget,
  ]);

  const syncRoomsFnRef = useRef<((devs: DeveloperRoomProfile[]) => void) | null>(null);

  useEffect(() => {
    syncRoomsFnRef.current?.(developers);
    wakeLoopRef.current?.();
  }, [developers]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      setFallbackActive(true);
      return;
    }

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallbackActive(true);
      return;
    }

    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
    const hwThreads = typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency || 4) : 4;
    let qualityTier: QualityTier =
      isSoftwareGl || hwThreads <= 2
        ? 'low'
        : isCoarsePointer || hwThreads <= 4
          ? 'medium'
          : 'high';

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    // Hybrid CSS3DRenderer overlay for live interactive websites & thumbnails inside 3D wall frames
    const cssRenderer = new CSS3DRenderer();
    cssRenderer.setSize(container.clientWidth, Math.max(container.clientHeight, 1));
    cssRenderer.domElement.style.position = 'absolute';
    cssRenderer.domElement.style.inset = '0';
    cssRenderer.domElement.style.width = '100%';
    cssRenderer.domElement.style.height = '100%';
    cssRenderer.domElement.style.pointerEvents = 'none';
    cssRenderer.domElement.style.overflow = 'hidden';
    cssRenderer.domElement.style.display = 'none';
    container.appendChild(cssRenderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x161b2e);
    scene.fog = new THREE.FogExp2(0x1a1e33, 0.00115);

    const cssScene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      52,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.15,
      2400,
    );
    camera.position.set(-42, 23, 214);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.minDistance = 1.5;
    controls.maxDistance = 420;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minPolarAngle = 0.16;
    controls.target.set(-10, 4.5, -12);
    controls.update();

    renderer.domElement.style.touchAction = 'pan-y';

    const BASE_FOV = 52;
    const applyAspect = (w: number, h: number) => {
      const aspect = w / Math.max(h, 1);
      camera.aspect = aspect;
      camera.fov =
        aspect < 1.0
          ? Math.min(72, BASE_FOV + (1.0 - aspect) * 36)
          : aspect < 1.2
            ? BASE_FOV + (1.2 - aspect) * 20
            : BASE_FOV;
      camera.updateProjectionMatrix();
    };
    applyAspect(container.clientWidth, container.clientHeight);

    controls.addEventListener('start', () => {
      userDraggingRef.current = true;
    });
    controls.addEventListener('end', () => {
      userDraggingRef.current = false;
    });

    const island = buildIslandEnvironment(isSoftwareGl, isCoarsePointer);
    scene.add(island.root);

    // Build an outdoor sunset sky + deep ocean PMREM environment for natural hull/glass reflections
    const sunsetEnvScene = new THREE.Scene();
    sunsetEnvScene.background = new THREE.Color(0x1b1e36);
    const envHemi = new THREE.HemisphereLight(0xffb57a, 0x08243d, 2.1);
    sunsetEnvScene.add(envHemi);
    const envSunGlow = new THREE.Mesh(
      new THREE.SphereGeometry(8, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xffc68a }),
    );
    envSunGlow.position.copy(island.sunDirection).multiplyScalar(45);
    sunsetEnvScene.add(envSunGlow);
    const envDuskSky = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 32),
      new THREE.MeshBasicMaterial({ color: 0xe67e56, side: THREE.DoubleSide }),
    );
    envDuskSky.position.copy(island.sunDirection).multiplyScalar(42);
    envDuskSky.position.y = 4;
    envDuskSky.lookAt(0, 0, 0);
    sunsetEnvScene.add(envDuskSky);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(sunsetEnvScene, 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();
    envSunGlow.geometry.dispose();
    (envSunGlow.material as THREE.Material).dispose();
    envDuskSky.geometry.dispose();
    (envDuskSky.material as THREE.Material).dispose();

    const hemiLight = new THREE.HemisphereLight(0xffc296, 0x0b2a46, 1.35);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffb878, 2.55);
    keyLight.position.copy(island.sunDirection).multiplyScalar(135);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 20;
    keyLight.shadow.camera.far = 260;
    const d = 75;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.25);
    rimLight.position.set(-22, 34, 65);
    scene.add(rimLight);

    const atriumSkyLight = new THREE.PointLight(0xdbeafe, 5.5, 58, 1.1);
    atriumSkyLight.position.set(0, 8.5, 11.0);
    scene.add(atriumSkyLight);

    const applyQualityTier = (tier: QualityTier) => {
      qualityTier = tier;
      const targetRatio =
        tier === 'low' || isSoftwareGl
          ? 1
          : tier === 'medium'
            ? Math.min(window.devicePixelRatio, 1.25)
            : Math.min(window.devicePixelRatio, isCoarsePointer ? 1.5 : 2);
      renderer.setPixelRatio(targetRatio);
      const enableShadows = !isSoftwareGl && tier !== 'low';
      renderer.shadowMap.enabled = enableShadows;
      keyLight.castShadow = enableShadows;
      if (island.oceanMesh.material.uniforms['distortionScale']) {
        island.oceanMesh.material.uniforms['distortionScale'].value =
          tier === 'low' ? 1.6 : tier === 'medium' ? 2.2 : 2.8;
      }
      renderer.setSize(container.clientWidth, Math.max(container.clientHeight, 1), false);
    };
    applyQualityTier(qualityTier);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    island.disposableTextures.forEach((tex) => {
      tex.anisotropy = maxAniso;
    });

    // Shared buoyant vessel group (yacht + HQ building + developer rooms) synced with CSS3D walls
    const vesselGroup = new THREE.Group();
    scene.add(vesselGroup);
    vesselGroup.add(island.yachtGroup);

    const hqContainer = new THREE.Group();
    vesselGroup.add(hqContainer);

    const suitesGroup = new THREE.Group();
    vesselGroup.add(suitesGroup);

    const cssVesselGroup = new THREE.Group();
    cssScene.add(cssVesselGroup);

    let hq: HeadquartersBuildingAssembly | null = null;
    let builtRooms: BuiltDeveloperRoom[] = [];
    let mountedCssRoomIdx = -1;
    let activeWallOverlays: WallCssOverlay[] = [];

    const clearWallOverlays = () => {
      for (const ov of activeWallOverlays) {
        cssVesselGroup.remove(ov.cssObj);
        if (ov.iframe) {
          ov.iframe.src = 'about:blank';
        }
        ov.wrapper.remove();
      }
      activeWallOverlays = [];
      mountedCssRoomIdx = -1;
    };

    const mountWallOverlaysForRoom = (roomIdx: number) => {
      if (mountedCssRoomIdx === roomIdx) return;
      clearWallOverlays();
      const room = builtRooms[roomIdx];
      if (!room) return;
      mountedCssRoomIdx = roomIdx;

      for (const anchor of room.wallFrames) {
        if (!anchor.project) continue;
        const proj = anchor.project;
        const domW = 1140;
        const domH = Math.max(240, Math.round(domW * (anchor.screenHeight / anchor.screenWidth)));

        const wrapper = document.createElement('div');
        wrapper.setAttribute('data-live-wall', 'true');
        wrapper.style.width = `${domW}px`;
        wrapper.style.height = `${domH}px`;
        wrapper.style.borderRadius = '16px';
        wrapper.style.overflow = 'hidden';
        wrapper.style.backgroundColor = '#080E1B';
        wrapper.style.position = 'relative';
        wrapper.style.pointerEvents = 'none';
        wrapper.style.userSelect = 'none';
        wrapper.style.boxSizing = 'border-box';

        const fallbackBackdrop = document.createElement('div');
        fallbackBackdrop.style.position = 'absolute';
        fallbackBackdrop.style.inset = '0';
        fallbackBackdrop.style.display = 'flex';
        fallbackBackdrop.style.flexDirection = 'column';
        fallbackBackdrop.style.alignItems = 'center';
        fallbackBackdrop.style.justifyContent = 'center';
        fallbackBackdrop.style.gap = '10px';
        fallbackBackdrop.style.background =
          'radial-gradient(circle at 50% 45%, rgba(0,240,255,0.14), #080E1B 72%)';
        fallbackBackdrop.style.color = '#E2E8F0';
        fallbackBackdrop.style.fontFamily = '"Chakra Petch", sans-serif';
        fallbackBackdrop.style.pointerEvents = 'none';

        const fbTitle = document.createElement('div');
        fbTitle.textContent = proj.title;
        fbTitle.style.fontSize = '38px';
        fbTitle.style.fontWeight = '700';

        const fbUrl = document.createElement('div');
        fbUrl.textContent = proj.liveUrl.replace(/^https?:\/\//i, '').replace(/\/$/, '');
        fbUrl.style.fontFamily = '"JetBrains Mono", monospace';
        fbUrl.style.fontSize = '18px';
        fbUrl.style.color = room.profile.accentHex;

        fallbackBackdrop.appendChild(fbTitle);
        fallbackBackdrop.appendChild(fbUrl);
        wrapper.appendChild(fallbackBackdrop);

        let imgEl: HTMLImageElement | null = null;
        const shot = proj.screenshots[0];
        if (shot) {
          imgEl = document.createElement('img');
          imgEl.src = shot;
          imgEl.alt = `${proj.title} preview`;
          imgEl.referrerPolicy = 'no-referrer';
          imgEl.style.position = 'absolute';
          imgEl.style.inset = '0';
          imgEl.style.width = '100%';
          imgEl.style.height = '100%';
          imgEl.style.objectFit = 'cover';
          imgEl.style.display = 'block';
          imgEl.style.pointerEvents = 'none';
          imgEl.onerror = () => {
            if (imgEl) imgEl.style.display = 'none';
          };
          wrapper.appendChild(imgEl);
        }

        let iframeEl: HTMLIFrameElement | null = null;
        const safeUrl = isSafeEmbedUrl(proj.liveUrl) ? proj.liveUrl : '';
        if (safeUrl) {
          iframeEl = document.createElement('iframe');
          iframeEl.src = 'about:blank';
          iframeEl.title = `${proj.title} live wall preview`;
          iframeEl.loading = 'lazy';
          iframeEl.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups');
          iframeEl.style.position = 'absolute';
          iframeEl.style.inset = '0';
          iframeEl.style.width = '100%';
          iframeEl.style.height = '100%';
          iframeEl.style.border = '0';
          iframeEl.style.display = 'none';
          iframeEl.style.backgroundColor = shot ? 'transparent' : '#080E1B';
          iframeEl.style.pointerEvents = 'none';
          wrapper.appendChild(iframeEl);
        }

        const cssObj = new CSS3DObject(wrapper);
        cssObj.position.copy(anchor.screenWorldPos);
        cssObj.rotation.set(0, anchor.screenYaw, 0);
        cssObj.scale.set(anchor.screenWidth / domW, anchor.screenHeight / domH, 1);
        cssObj.visible = false;
        cssVesselGroup.add(cssObj);

        activeWallOverlays.push({
          anchor,
          cssObj,
          wrapper,
          iframe: iframeEl,
          liveUrl: safeUrl,
          iframeLoadedSrc: '',
          img: imgEl,
          lastMode: null,
          lastInteractive: null,
        });
      }
    };

    const disposeGroup = (group: THREE.Group, textures: THREE.Texture[]) => {
      textures.forEach((tex) => tex.dispose());
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((mat) => mat.dispose());
          else mesh.material.dispose();
        }
      });
    };

    const rebuildHq = (floorCount: number) => {
      const targetFloors = Math.max(floorCount, 2);
      if (hq && hq.floorCount === targetFloors) return;
      if (hq) {
        disposeGroup(hq.root, hq.disposableTextures);
        hqContainer.remove(hq.root);
      }
      hq = buildHeadquartersBuilding(targetFloors, isSoftwareGl);
      hq.disposableTextures.forEach((tex) => {
        tex.anisotropy = maxAniso;
      });
      hqContainer.add(hq.root);
    };

    const syncRooms = (devs: DeveloperRoomProfile[]) => {
      clearWallOverlays();
      rebuildHq(devs.length);

      builtRooms.forEach((r) => {
        disposeGroup(r.anchorGroup, r.disposableTextures);
        suitesGroup.remove(r.anchorGroup);
      });
      builtRooms = [];

      devs.forEach((profile) => {
        const built = buildDeveloperRoomMesh(profile, isSoftwareGl);
        built.disposableTextures.forEach((tex) => {
          tex.anisotropy = maxAniso;
        });
        suitesGroup.add(built.anchorGroup);
        builtRooms.push(built);
      });
    };

    syncRoomsFnRef.current = syncRooms;
    syncRooms(developers);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let rawScrollProgress = 0;
    let smoothScrollProgress = 0;
    let lastScrollY = window.scrollY;
    let scrollVelocity = 0;

    const updateScrollMetrics = () => {
      const maxScroll = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1,
      );
      const currY = window.scrollY;
      if (Math.abs(currY - lastScrollY) > 1) {
        userDraggingRef.current = false;
      }
      scrollVelocity = Math.min(Math.abs(currY - lastScrollY) / 48, 2.2);
      lastScrollY = currY;
      rawScrollProgress = THREE.MathUtils.clamp(currY / maxScroll, 0, 1);
    };
    updateScrollMetrics();
    window.addEventListener('scroll', updateScrollMetrics, { passive: true });

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastEmittedHoverKey = '';

    const emitHoverTarget = (target: StudioHoverTarget | null) => {
      const key = target ? `${target.kind}:${target.projectId ?? target.developerId ?? 'gate'}` : '';
      if (key === lastEmittedHoverKey) return;
      lastEmittedHoverKey = key;
      hoveredProjectIdRef.current = target?.kind === 'project' ? (target.projectId ?? null) : null;
      onHoverTargetRef.current?.(target);
    };

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6 || !hq) return;

      updatePointer(e);
      raycaster.setFromCamera(pointerNdc, camera);

      if (!gateOpenRef.current) {
        const gateHits = raycaster.intersectObjects(hq.gateHitTargets, true);
        if (gateHits.length > 0) {
          onEnterGateRef.current();
          return;
        }
      } else {
        // 1. Project Wall Frames
        const wallFrames = builtRooms.flatMap((r) => r.projectFrameTargets);
        if (wallFrames.length > 0) {
          const frameHits = raycaster.intersectObjects(wallFrames, false);
          if (frameHits.length > 0) {
            const projId = frameHits[0].object.userData.projectId as string | undefined;
            if (projId && onSelectWallFrameRef.current) {
              onSelectWallFrameRef.current(projId);
              return;
            }
          }
        }

        // 2. Developer Desk + Seated Avatar
        const deskProxies = builtRooms.map((r) => r.deskHitProxy);
        if (deskProxies.length > 0) {
          const deskHits = raycaster.intersectObjects(deskProxies, false);
          if (deskHits.length > 0) {
            const devBioId = deskHits[0].object.userData.developerBioId as string | undefined;
            if (devBioId && onSelectDevBioRef.current) {
              onSelectDevBioRef.current(devBioId);
              return;
            }
          }
        }

        // 3. Studio Lounge
        const loungeProxies = builtRooms.map((r) => r.loungeHitProxy);
        if (loungeProxies.length > 0) {
          const loungeHits = raycaster.intersectObjects(loungeProxies, false);
          if (loungeHits.length > 0) {
            const loungeDevId = loungeHits[0].object.userData.loungeZoneId as string | undefined;
            if (loungeDevId && onSelectLoungeRef.current) {
              onSelectLoungeRef.current(loungeDevId);
              return;
            }
          }
        }

        // 4. Floor Studio Fallback
        const proxies = builtRooms.map((r) => r.hitProxy);
        const roomHits = raycaster.intersectObjects(proxies, false);
        if (roomHits.length > 0) {
          const devId = roomHits[0].object.userData.developerId as string | undefined;
          if (devId) {
            onSelectDevRef.current(devId);
          }
        }
      }
    };

    let lastHoverCheck = 0;
    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 50 || !hq) return;
      lastHoverCheck = now;

      updatePointer(e);
      raycaster.setFromCamera(pointerNdc, camera);
      if (!gateOpenRef.current) {
        const hits = raycaster.intersectObjects(hq.gateHitTargets, true);
        if (hits.length > 0) {
          renderer.domElement.style.cursor = 'pointer';
          emitHoverTarget({
            kind: 'gate',
            label: 'Main Lobby Entrance',
            hint: 'Click doors or scroll to enter studio floors',
          });
        } else {
          renderer.domElement.style.cursor = 'grab';
          emitHoverTarget(null);
        }
        return;
      }

      const wallFrames = builtRooms.flatMap((r) => r.projectFrameTargets);
      const frameHits = wallFrames.length ? raycaster.intersectObjects(wallFrames, false) : [];
      if (frameHits.length > 0) {
        const projId = frameHits[0].object.userData.projectId as string | undefined;
        const matchedProj = builtRooms
          .flatMap((r) => r.profile.projects)
          .find((p) => p.id === projId);
        renderer.domElement.style.cursor = 'pointer';
        emitHoverTarget({
          kind: 'project',
          label: matchedProj?.title ?? 'Project Frame',
          hint: 'Click wall display to open desktop & mobile inspector',
          projectId: projId,
        });
        return;
      }

      const deskProxies = builtRooms.map((r) => r.deskHitProxy);
      const deskHits = deskProxies.length ? raycaster.intersectObjects(deskProxies, false) : [];
      if (deskHits.length > 0) {
        const devBioId = deskHits[0].object.userData.developerBioId as string | undefined;
        const matchedDev = builtRooms.find((r) => r.profile.id === devBioId)?.profile;
        renderer.domElement.style.cursor = 'pointer';
        emitHoverTarget({
          kind: 'desk',
          label: matchedDev ? `${matchedDev.fullName}'s Workstation` : 'Developer Desk',
          hint: 'Click desk to view engineer profile & skills',
          developerId: devBioId,
        });
        return;
      }

      const loungeProxies = builtRooms.map((r) => r.loungeHitProxy);
      const loungeHits = loungeProxies.length ? raycaster.intersectObjects(loungeProxies, false) : [];
      if (loungeHits.length > 0) {
        const loungeDevId = loungeHits[0].object.userData.loungeZoneId as string | undefined;
        renderer.domElement.style.cursor = 'pointer';
        emitHoverTarget({
          kind: 'lounge',
          label: 'Studio Client Lounge',
          hint: 'Click to frame lounge seating & coffee table',
          developerId: loungeDevId,
        });
        return;
      }

      const proxies = builtRooms.map((r) => r.hitProxy);
      const hits = raycaster.intersectObjects(proxies, false);
      if (hits.length > 0) {
        renderer.domElement.style.cursor = 'pointer';
        emitHoverTarget(null);
      } else {
        renderer.domElement.style.cursor = 'grab';
        emitHoverTarget(null);
      }
    };

    const onPointerLeave = () => {
      emitHoverTarget(null);
    };

    let lastW = container.clientWidth;
    let lastH = container.clientHeight;
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      if (w === lastW && Math.abs(h - lastH) < 160) return;
      lastW = w;
      lastH = h;
      applyAspect(w, h);
      renderer.setSize(w, h, false);
      cssRenderer.setSize(w, h);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setFallbackActive(true);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove, { passive: true });
    renderer.domElement.addEventListener('pointerleave', onPointerLeave, { passive: true });
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let isSleeping = false;
    let currentDoorSlide = gateOpenRef.current ? 5.6 : 0;
    let currentBreachMix = 0;
    let currentMotionScale = 1.0;

    let lastInteractionAt = performance.now();
    let perfWindowElapsed = 0;
    let perfWindowFrames = 0;
    let lastQualityStepAt = 0;

    const wakeLoop = () => {
      lastInteractionAt = performance.now();
      if (disposed || document.hidden || pausedRef.current) return;
      if (isSleeping) {
        isSleeping = false;
        clock.getDelta();
        frameId = requestAnimationFrame(tick);
      }
    };
    wakeLoopRef.current = wakeLoop;

    const markInteraction = () => {
      wakeLoop();
    };
    const onVisibilityChange = () => {
      if (!document.hidden && !pausedRef.current) {
        wakeLoop();
      }
    };
    window.addEventListener('scroll', markInteraction, { passive: true });
    window.addEventListener('resize', markInteraction, { passive: true });
    renderer.domElement.addEventListener('pointerdown', markInteraction, { passive: true });
    renderer.domElement.addEventListener('pointermove', markInteraction, { passive: true });
    renderer.domElement.addEventListener('wheel', markInteraction, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    const cSky = new THREE.Color(0xdbeafe);
    const cAccent = new THREE.Color(0x38bdf8);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    let lastRenderAt = 0;
    let viewOffsetFrac = 0;

    function tick() {
      if (disposed) return;
      if (document.hidden || pausedRef.current) {
        isSleeping = true;
        return;
      }

      if (!isHomeTourRef.current && !isSoftwareGl) {
        const nowMs = performance.now();
        if (nowMs - lastRenderAt < 33) {
          frameId = requestAnimationFrame(tick);
          return;
        }
        lastRenderAt = nowMs;
      }

      const rawDelta = clock.getDelta();
      const delta = Math.min(rawDelta, 0.1);
      const elapsed = clock.getElapsedTime();

      if (!isSoftwareGl && isHomeTourRef.current && rawDelta > 0.001 && rawDelta < 0.25) {
        perfWindowElapsed += rawDelta;
        perfWindowFrames += 1;
        if (perfWindowElapsed >= 1.8 && perfWindowFrames >= 16) {
          const avgMs = (perfWindowElapsed / perfWindowFrames) * 1000;
          const nowPerf = performance.now();
          if (avgMs > 36 && nowPerf - lastQualityStepAt > 4000) {
            if (qualityTier === 'high') {
              applyQualityTier('medium');
              lastQualityStepAt = nowPerf;
            } else if (qualityTier === 'medium') {
              applyQualityTier('low');
              lastQualityStepAt = nowPerf;
            }
          }
          perfWindowElapsed = 0;
          perfWindowFrames = 0;
        }
      }

      const isPortrait = camera.aspect < 1;
      const aspectScale = isPortrait ? 1 + (1 - camera.aspect) * 0.42 : 1;
      const sideShift = isPortrait ? 0 : 0.72;
      const halfHorizTan =
        Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * Math.max(camera.aspect, 0.38);
      const portraitWallDist = isPortrait
        ? THREE.MathUtils.clamp(5.05 / halfHorizTan, 5.2, 12.6)
        : 4.55;

      smoothScrollProgress = THREE.MathUtils.damp(smoothScrollProgress, rawScrollProgress, 6.2, delta);
      scrollVelocity = THREE.MathUtils.damp(scrollVelocity, 0, 5, delta);

      const breachTarget = breachRef.current ? 1 : 0;
      currentBreachMix = THREE.MathUtils.damp(currentBreachMix, breachTarget, 8, delta);

      const activeTour = isHomeTourRef.current
        ? evaluateTourScroll(
            smoothScrollProgress,
            builtRooms.map((r) => r.profile),
          )
        : null;

      const activeRoomIdx = activeTour?.phase === 'room' ? activeTour.activeRoomIndex : 0;
      const insideRoomPhase = activeTour?.phase === 'room';
      island.update(elapsed, !insideRoomPhase || activeRoomIdx === 0);

      // Gentle buoyant oceanic heave/pitch/roll outdoors, smoothly stabilized once inside suites
      const targetMotion = activeTour
        ? activeTour.phase === 'drone'
          ? 1.0
          : activeTour.phase === 'gate'
            ? 1.0 - smoothstep01(activeTour.phaseProgress) * 0.65
            : activeTour.phase === 'atrium'
              ? (1.0 - smoothstep01(activeTour.phaseProgress)) * 0.35
              : 0.0
        : 0.38;
      currentMotionScale = THREE.MathUtils.damp(currentMotionScale, targetMotion, 3.6, delta);
      vesselGroup.position.y =
        (Math.sin(elapsed * 0.85) * 0.14 + Math.cos(elapsed * 0.52) * 0.07) * currentMotionScale;
      vesselGroup.rotation.x = Math.sin(elapsed * 0.62) * 0.0085 * currentMotionScale;
      vesselGroup.rotation.z = Math.cos(elapsed * 0.74) * 0.0125 * currentMotionScale;
      cssVesselGroup.position.copy(vesselGroup.position);
      cssVesselGroup.rotation.copy(vesselGroup.rotation);

      const isGateOpen = activeTour ? activeTour.gateOpen : true;
      gateOpenRef.current = isGateOpen;

      if (hq) {
        const targetSlide = isGateOpen ? 5.6 : 0;
        currentDoorSlide = THREE.MathUtils.damp(currentDoorSlide, targetSlide, 4.4, delta);
        hq.leftDoor.position.x = -2.8 - currentDoorSlide;
        hq.rightDoor.position.x = 2.8 + currentDoorSlide;
        hq.gateLight.intensity = isGateOpen
          ? 3.2 + smoothScrollProgress * 1.4
          : 5.4 + Math.sin(elapsed * 2.0) * 0.6 + scrollVelocity * 2.0;
      }

      atriumSkyLight.visible = !insideRoomPhase || activeRoomIdx === 0;
      atriumSkyLight.color.copy(cSky).lerp(cAccent, currentBreachMix);
      atriumSkyLight.intensity = 5.5 + currentBreachMix * 2.5 + scrollVelocity * 1.4;

      const hoveredId = hoveredProjectIdRef.current;

      for (let i = 0; i < builtRooms.length; i++) {
        const room = builtRooms[i];
        const isSelected = insideRoomPhase && i === activeRoomIdx;
        const nearActiveRoom = Math.abs(i - activeRoomIdx) <= 1;
        room.anchorGroup.visible = !insideRoomPhase || nearActiveRoom;
        room.roomLight.visible = insideRoomPhase
          ? nearActiveRoom
          : activeTour?.phase === 'atrium' && i <= 1;
        room.roomLight.intensity = isSelected
          ? 5.2 + scrollVelocity * 0.9
          : 2.6 + scrollVelocity * 0.6;

        for (let j = 0; j < room.animatedParts.length; j++) {
          room.animatedParts[j].rotation.y = Math.sin(elapsed * 0.8 + i * 1.7) * 0.14;
        }

        for (let f = 0; f < room.wallFrames.length; f++) {
          const anchor = room.wallFrames[f];
          if (anchor.highlightMat) {
            const isHovered = Boolean(hoveredId && anchor.projectId === hoveredId);
            const isFocused =
              isSelected &&
              activeTour &&
              activeTour.activeProjectIndex === f &&
              activeTour.roomProgress >= 0.14;
            const targetEmissive = isHovered ? 3.2 : isFocused ? 2.2 : 1.35;
            anchor.highlightMat.emissiveIntensity = THREE.MathUtils.damp(
              anchor.highlightMat.emissiveIntensity,
              targetEmissive,
              9,
              delta,
            );
          }
        }
      }

      const towerHeight = hq?.totalHeight ?? FLOOR_HEIGHT * 2;
      const preset = cameraPresetRef.current;

      if (!userDraggingRef.current) {
        if (!activeTour) {
          _targetCamPos.set(Math.sin(elapsed * 0.15) * 2.8, 5.2, 16.5);
          _targetLookAt.set(0, 2.2, -3.0);
        } else if (activeTour.phase === 'drone') {
          const approachT = smoothstep01(activeTour.phaseProgress);
          const droneX = (isPortrait ? -14 : -42) + Math.sin(elapsed * 0.12) * (isPortrait ? 4 : 9);
          const droneY = (isPortrait ? 18 : 20) + towerHeight * 0.14 + Math.cos(elapsed * 0.18) * 0.75;
          const droneZ = (isPortrait ? 188 : 204) + towerHeight * 0.45;
          _dronePos.set(droneX, droneY, droneZ);
          _droneLook.set(isPortrait ? 0 : -10, Math.max(towerHeight * 0.25, 3.8), -12);

          _gatePos.set(0, 5.4, 38.5);
          _gateLook.set(0, 6.8, 20.5);

          _targetCamPos.copy(_dronePos).lerp(_gatePos, approachT);
          _targetLookAt.copy(_droneLook).lerp(_gateLook, approachT);
        } else if (activeTour.phase === 'gate') {
          const gp = activeTour.phaseProgress;
          if (gp < 0.36) {
            const openWaitT = smoothstep01(gp / 0.36);
            _targetCamPos.set(0, 5.4 - openWaitT * 0.7, 38.5 - openWaitT * 5.0);
            _targetLookAt.set(0, 6.8 - openWaitT * 2.2, 20.5 - openWaitT * 6.0);
          } else {
            const passT = smoothstep01((gp - 0.36) / 0.64);
            _gatePos.set(0, 4.7, 33.5);
            _gateLook.set(0, 4.6, 14.5);

            _entryPos.set(0, 3.4, 15.8);
            _entryLook.set(0, 1.8, -3.0);

            _targetCamPos.copy(_gatePos).lerp(_entryPos, passT);
            _targetLookAt.copy(_gateLook).lerp(_entryLook, passT);
          }
        } else if (activeTour.phase === 'atrium') {
          const atriumT = smoothstep01(activeTour.phaseProgress);
          const firstRoom = builtRooms[0];
          _entryPos.set(0, 3.4, 15.8);
          _entryLook.set(0, 1.8, -3.0);

          if (firstRoom) {
            const ry = firstRoom.anchorGroup.position.y;
            const rz = firstRoom.anchorGroup.position.z;
            _roomThresholdPos.set(0, ry + 1.9, rz + 14.2 * aspectScale);
            _roomThresholdLook.set(0, ry + 0.85, rz - 1.5);
            _targetCamPos.copy(_entryPos).lerp(_roomThresholdPos, atriumT);
            _targetLookAt.copy(_entryLook).lerp(_roomThresholdLook, atriumT);
          } else {
            _targetCamPos.copy(_entryPos);
            _targetLookAt.copy(_entryLook);
          }
        } else {
          const focusedRoom = builtRooms[activeTour.activeRoomIndex];
          if (focusedRoom) {
            const ry = focusedRoom.anchorGroup.position.y;
            const rz = focusedRoom.anchorGroup.position.z;
            const baseDist = 14.2 * aspectScale;

            _roomThresholdPos.set(0, ry + 1.95, rz + baseDist);
            _roomThresholdLook.set(0, ry + 0.85, rz - 1.2);

            if (preset === 'gallery') {
              _targetCamPos.set(0, ry + 2.05, rz + 13.6 * aspectScale);
              _targetLookAt.set(0, ry + 0.9, rz - 1.6);
            } else if (preset === 'desk') {
              _targetCamPos.set(3.1, ry + 0.75, rz + 5.1 * aspectScale);
              _targetLookAt.set(5.6, ry - 0.12, rz + 1.75);
            } else if (preset === 'lounge') {
              _targetCamPos.set(-3.4, ry + 0.82, rz + 5.5 * aspectScale);
              _targetLookAt.set(-6.3, ry - 0.18, rz + 2.35);
            } else if (preset === 'screen') {
              const frameIdx = Math.min(
                activeTour.activeProjectIndex,
                Math.max(focusedRoom.wallFrames.length - 1, 0),
              );
              const anchor = focusedRoom.wallFrames[frameIdx];
              if (anchor) {
                _camRight.set(anchor.worldNormal.z, 0, -anchor.worldNormal.x).normalize();
                const focusShift = sideShift * 0.6;
                const zoomDist = isPortrait
                  ? portraitWallDist
                  : interactiveProjectIdRef.current
                    ? 3.85
                    : 4.25;
                _frameCamLook.copy(anchor.worldPos).addScaledVector(_camRight, focusShift);
                _frameCamPos.copy(_frameCamLook).addScaledVector(anchor.worldNormal, zoomDist);
                _frameCamPos.y = anchor.worldPos.y + 0.12;
                _targetCamPos.copy(_frameCamPos);
                _targetLookAt.copy(_frameCamLook);
              } else {
                _targetCamPos.copy(_roomThresholdPos);
                _targetLookAt.copy(_roomThresholdLook);
              }
            } else {
              // Auto scroll-driven choreography
              const projCount = focusedRoom.profile.projects.length;
              const rp = activeTour.roomProgress;

              if (projCount === 0) {
                const pan = (rp - 0.5) * 3.8;
                const emptyShift = isPortrait ? 0 : 1.1;
                _targetCamPos.set(emptyShift + pan * 0.5, ry + 2.0, rz + baseDist);
                _targetLookAt.set(emptyShift + pan * 0.25, ry + 0.85, rz - 1.2);
              } else if (rp < 0.14) {
                const arriveT = smoothstep01(rp / 0.14);
                _entryPos.set(0, ry + 2.6, rz + baseDist + 3.2);
                _targetCamPos.copy(_entryPos).lerp(_roomThresholdPos, arriveT);
                _targetLookAt.copy(_roomThresholdLook);
              } else if (rp < 0.92) {
                const frameIdx = Math.min(
                  activeTour.activeProjectIndex,
                  Math.max(focusedRoom.wallFrames.length - 1, 0),
                );
                const anchor = focusedRoom.wallFrames[frameIdx];
                if (anchor) {
                  _camRight.set(anchor.worldNormal.z, 0, -anchor.worldNormal.x).normalize();
                  const zoomDist = portraitWallDist;
                  const pushPull = (1 - smoothstep01(activeTour.projectProgress / 0.36)) * 1.3;

                  _frameCamLook.copy(anchor.worldPos).addScaledVector(_camRight, sideShift);
                  _frameCamPos
                    .copy(_frameCamLook)
                    .addScaledVector(anchor.worldNormal, zoomDist + pushPull);
                  _frameCamPos.y = anchor.worldPos.y + 0.1;

                  if (activeTour.activeProjectIndex === 0 && activeTour.projectProgress < 0.35) {
                    const firstZoomT = smoothstep01(activeTour.projectProgress / 0.35);
                    _targetCamPos.copy(_roomThresholdPos).lerp(_frameCamPos, firstZoomT);
                    _targetLookAt.copy(_roomThresholdLook).lerp(_frameCamLook, firstZoomT);
                  } else {
                    _targetCamPos.copy(_frameCamPos);
                    _targetLookAt.copy(_frameCamLook);
                  }
                } else {
                  _targetCamPos.copy(_roomThresholdPos);
                  _targetLookAt.copy(_roomThresholdLook);
                }
              } else {
                const exitT = smoothstep01((rp - 0.92) / 0.08);
                const lastFrameIdx = Math.min(
                  Math.max(projCount - 1, 0),
                  Math.max(focusedRoom.wallFrames.length - 1, 0),
                );
                const anchor = focusedRoom.wallFrames[lastFrameIdx];
                if (anchor) {
                  _camRight.set(anchor.worldNormal.z, 0, -anchor.worldNormal.x).normalize();
                  const zoomDist = portraitWallDist;
                  _frameCamLook.copy(anchor.worldPos).addScaledVector(_camRight, sideShift);
                  _frameCamPos.copy(_frameCamLook).addScaledVector(anchor.worldNormal, zoomDist);
                  _frameCamPos.y = anchor.worldPos.y + 0.1;
                  _targetCamPos.copy(_frameCamPos).lerp(_roomThresholdPos, exitT);
                  _targetLookAt.copy(_frameCamLook).lerp(_roomThresholdLook, exitT);
                } else {
                  _targetCamPos.copy(_roomThresholdPos);
                  _targetLookAt.copy(_roomThresholdLook);
                }
              }
            }
          }
        }

        const camRate = preset !== 'auto' ? 5.2 : 4.2;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, camRate, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, camRate, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, camRate, delta);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLookAt.x, 4.8, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLookAt.y, 4.8, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLookAt.z, 4.8, delta);
      }

      const wantOffset = isPortrait && activeTour?.phase === 'room' ? 0.06 : 0;
      viewOffsetFrac = THREE.MathUtils.damp(viewOffsetFrac, wantOffset, 5, delta);
      if (Math.abs(viewOffsetFrac) > 0.002) {
        const vw = renderer.domElement.clientWidth || 1;
        const vh = Math.max(renderer.domElement.clientHeight, 1);
        camera.setViewOffset(vw, vh, 0, vh * viewOffsetFrac, vw, vh);
      } else if (camera.view?.enabled) {
        camera.clearViewOffset();
      }

      controls.update();
      renderer.render(scene, camera);

      // Sync & render live CSS3D web app previews strictly inside active room walls
      const canShowCssWalls =
        isHomeTourRef.current &&
        isGateOpen &&
        currentDoorSlide > 3.6 &&
        activeTour?.phase === 'room' &&
        !breachRef.current;

      if (canShowCssWalls && activeTour) {
        mountWallOverlaysForRoom(activeTour.activeRoomIndex);
        cssRenderer.domElement.style.display = 'block';

        const displayMode = wallDisplayModeRef.current;
        const interactiveId = interactiveProjectIdRef.current;
        const focusedRoom = builtRooms[activeTour.activeRoomIndex];
        const focusedFrameAnchor =
          focusedRoom && focusedRoom.wallFrames.length > 0
            ? focusedRoom.wallFrames[
                Math.min(activeTour.activeProjectIndex, focusedRoom.wallFrames.length - 1)
              ]
            : null;
        const focusedLiveProjectId =
          interactiveId ?? hoveredId ?? focusedFrameAnchor?.projectId ?? null;

        for (let i = 0; i < activeWallOverlays.length; i++) {
          const ov = activeWallOverlays[i];
          _toCam.copy(camera.position).sub(ov.anchor.screenWorldPos);
          const dist = _toCam.length();
          const facingFront = _toCam.dot(ov.anchor.worldNormal) > 0.25;
          ov.cssObj.visible = facingFront && dist < 24;

          const shouldMountLiveIframe = Boolean(
            ov.iframe &&
              ov.liveUrl &&
              displayMode === 'live' &&
              ov.cssObj.visible &&
              ov.anchor.projectId === focusedLiveProjectId,
          );

          if (ov.iframe) {
            if (shouldMountLiveIframe) {
              if (ov.iframeLoadedSrc !== ov.liveUrl) {
                ov.iframe.src = ov.liveUrl;
                ov.iframeLoadedSrc = ov.liveUrl;
              }
              if (ov.lastMode !== 'live') {
                ov.iframe.style.display = 'block';
                ov.lastMode = 'live';
              }
            } else {
              if (ov.iframeLoadedSrc) {
                ov.iframe.src = 'about:blank';
                ov.iframeLoadedSrc = '';
              }
              if (ov.lastMode !== 'thumbnail') {
                ov.iframe.style.display = 'none';
                ov.lastMode = 'thumbnail';
              }
            }
          }

          const isInteractive = Boolean(
            interactiveId &&
              displayMode === 'live' &&
              ov.anchor.projectId === interactiveId &&
              ov.cssObj.visible,
          );
          if (ov.lastInteractive !== isInteractive) {
            ov.wrapper.style.pointerEvents = isInteractive ? 'auto' : 'none';
            if (ov.iframe) {
              ov.iframe.style.pointerEvents = isInteractive ? 'auto' : 'none';
            }
            ov.lastInteractive = isInteractive;
          }
        }

        cssRenderer.render(cssScene, camera);
      } else if (cssRenderer.domElement.style.display !== 'none') {
        cssRenderer.domElement.style.display = 'none';
        for (let i = 0; i < activeWallOverlays.length; i++) {
          const ov = activeWallOverlays[i];
          ov.cssObj.visible = false;
          if (ov.iframe && ov.iframeLoadedSrc) {
            ov.iframe.src = 'about:blank';
            ov.iframeLoadedSrc = '';
            ov.iframe.style.display = 'none';
            ov.lastMode = 'thumbnail';
          }
        }
      }

      const camSettled =
        Math.abs(camera.position.x - _targetCamPos.x) < 0.008 &&
        Math.abs(camera.position.y - _targetCamPos.y) < 0.008 &&
        Math.abs(camera.position.z - _targetCamPos.z) < 0.008;
      const canSleepIdle =
        !isSoftwareGl &&
        insideRoomPhase &&
        currentMotionScale < 0.01 &&
        Math.abs(scrollVelocity) < 0.01 &&
        Math.abs(rawScrollProgress - smoothScrollProgress) < 0.0004 &&
        !userDraggingRef.current &&
        camSettled &&
        performance.now() - lastInteractionAt > 4500;

      if (canSleepIdle) {
        isSleeping = true;
        return;
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      wakeLoopRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      clearWallOverlays();
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('pointerdown', markInteraction);
      renderer.domElement.removeEventListener('pointermove', markInteraction);
      renderer.domElement.removeEventListener('wheel', markInteraction);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('resize', markInteraction);
      window.removeEventListener('scroll', updateScrollMetrics);
      window.removeEventListener('scroll', markInteraction);
      document.removeEventListener('visibilitychange', onVisibilityChange);

      island.disposableTextures.forEach((t) => t.dispose());
      if (hq) hq.disposableTextures.forEach((t) => t.dispose());
      builtRooms.forEach((r) => r.disposableTextures.forEach((t) => t.dispose()));

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
      island.oceanMesh.material.uniforms['mirrorSampler']?.value?.dispose?.();
      envTexture.dispose();
      renderer.dispose();
      if (cssRenderer.domElement.parentNode === container) {
        container.removeChild(cssRenderer.domElement);
      }
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (fallbackActive) {
    return (
      <div className="fixed inset-0 z-0 bg-[#0B1120]">
        <img
          src="/src/assets/images/hero_cyber_core_1797172739162.jpg"
          alt="Team Terminators Engineering Building"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B1120]/60 via-[#0B1120]/75 to-[#0B1120]" />
      </div>
    );
  }

  return <div ref={mountRef} className="fixed inset-0 z-0 h-full w-full" />;
}
