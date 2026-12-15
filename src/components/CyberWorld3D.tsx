import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS3DObject, CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js';
import {
  buildDeveloperRoomMesh,
  buildHeadquartersBuilding,
  FLOOR_HEIGHT,
  updateRoomPcScreenProject,
  type BuiltDeveloperRoom,
  type DeveloperRoomProfile,
  type HeadquartersBuildingAssembly,
  type WallFrameAnchor,
} from '../three/developerRooms';
import { buildIslandEnvironment, MOON_WORLD_POS } from '../three/islandEnvironment';
import { evaluateTourScroll } from '../lib/worldScrollTour';
import type { PortfolioProject } from '../types';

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
  onStepProject?: (direction: -1 | 1, developerId?: string) => void;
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
  slideStage: HTMLDivElement;
  fbTitle: HTMLDivElement;
  fbUrl: HTMLDivElement;
  img: HTMLImageElement;
  iframe: HTMLIFrameElement;
  currentProjectId: string | null;
  currentIndex: number;
  liveUrl: string;
  iframeLoadedSrc: string;
  lastMode: WallDisplayMode | null;
  lastInteractive: boolean | null;
  accentHex: string;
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
const _liftWayPos = new THREE.Vector3();
const _liftCamPos = new THREE.Vector3();
const _liftLookAt = new THREE.Vector3();
const _terracePos = new THREE.Vector3();
const _terraceLook = new THREE.Vector3();
const _teleBehind = new THREE.Vector3();
const _teleFront = new THREE.Vector3();
const _moonZoomPos = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _toCam = new THREE.Vector3();

function smoothstep01(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function smootherstep01(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c * c * c * (c * (c * 6 - 15) + 10);
}

function evalQuadBezier(
  out: THREE.Vector3,
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  t: number,
): void {
  const mt = 1 - t;
  out.set(
    mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
    mt * mt * p0.z + 2 * mt * t * p1.z + t * t * p2.z,
  );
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
  onStepProject,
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
  const onStepProjectRef = useRef(onStepProject);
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
    onStepProjectRef.current = onStepProject;
    onSelectLoungeRef.current = onSelectLounge;
    onHoverTargetRef.current = onHoverTarget;
  }, [
    onEnterGate,
    onSelectDeveloper,
    onSelectDeveloperBio,
    onSelectProjectWallFrame,
    onStepProject,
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
        antialias: false,
        powerPreference: 'default',
      });
    } catch {
      setFallbackActive(true);
      return;
    }

    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
    const hwThreads = typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency || 4) : 4;
    const deviceMemoryGb =
      typeof navigator !== 'undefined'
        ? ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4)
        : 4;
    const isLowMemoryDevice = isSoftwareGl || deviceMemoryGb <= 2 || hwThreads <= 2;
    let qualityTier: QualityTier =
      isLowMemoryDevice
        ? 'low'
        : isCoarsePointer || hwThreads <= 8 || deviceMemoryGb <= 4
          ? 'medium'
          : 'high';

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    renderer.shadowMap.enabled = false;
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
    let baseAspectFov = BASE_FOV;
    const applyAspect = (w: number, h: number) => {
      const aspect = w / Math.max(h, 1);
      camera.aspect = aspect;
      baseAspectFov =
        aspect < 1.0
          ? Math.min(72, BASE_FOV + (1.0 - aspect) * 36)
          : aspect < 1.2
            ? BASE_FOV + (1.2 - aspect) * 20
            : BASE_FOV;
      camera.fov = baseAspectFov;
      camera.updateProjectionMatrix();
    };
    applyAspect(container.clientWidth, container.clientHeight);

    controls.addEventListener('start', () => {
      userDraggingRef.current = true;
    });
    controls.addEventListener('end', () => {
      userDraggingRef.current = false;
    });

    const island = buildIslandEnvironment(isSoftwareGl, isCoarsePointer, isLowMemoryDevice);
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
    keyLight.castShadow = false;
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
          ? 0.75
          : tier === 'medium'
            ? Math.min(window.devicePixelRatio, 1.0)
            : Math.min(window.devicePixelRatio, 1.2);
      renderer.setPixelRatio(targetRatio);
      renderer.shadowMap.enabled = false;
      keyLight.castShadow = false;
      if (island.hasWaterReflection) {
        const waterMat = island.oceanMesh.material as THREE.ShaderMaterial;
        if (waterMat.uniforms?.['distortionScale']) {
          waterMat.uniforms['distortionScale'].value =
            tier === 'low' ? 1.4 : tier === 'medium' ? 1.85 : 2.2;
        }
      }
      renderer.setSize(container.clientWidth, Math.max(container.clientHeight, 1), false);
    };
    applyQualityTier(qualityTier);

    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 2);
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

    const applyOverlayProject = (
      ov: WallCssOverlay,
      proj: PortfolioProject,
      nextIndex: number,
    ) => {
      if (ov.currentProjectId === proj.id) return;
      const dir = nextIndex >= ov.currentIndex ? 1 : -1;
      const isInitial = ov.currentProjectId === null;
      ov.currentProjectId = proj.id;
      ov.currentIndex = nextIndex;
      ov.liveUrl = isSafeEmbedUrl(proj.liveUrl) ? proj.liveUrl : '';

      if (ov.iframeLoadedSrc) {
        ov.iframe.src = 'about:blank';
        ov.iframeLoadedSrc = '';
      }
      ov.iframe.style.display = 'none';
      ov.lastMode = 'thumbnail';

      ov.fbTitle.textContent = proj.title;
      ov.fbUrl.textContent = proj.liveUrl.replace(/^https?:\/\//i, '').replace(/\/$/, '');

      const shot = proj.screenshots[0];
      if (shot) {
        ov.img.style.display = 'block';
        ov.img.src = shot;
        ov.img.alt = `${proj.title} preview`;
      } else {
        ov.img.removeAttribute('src');
        ov.img.style.display = 'none';
      }

      if (!isInitial && typeof ov.slideStage.animate === 'function') {
        ov.slideStage.animate(
          [
            { opacity: 0.25, transform: `translate3d(${dir * 42}px, 0, 0) scale(0.985)` },
            { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
          ],
          {
            duration: 280,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
            fill: 'both',
          },
        );
      }
    };

    const mountWallOverlaysForRoom = (roomIdx: number, activeProjIdx: number) => {
      if (mountedCssRoomIdx === roomIdx) return;
      clearWallOverlays();
      const room = builtRooms[roomIdx];
      const anchor = room?.wallFrames[0];
      const initialProj = room?.profile.projects[activeProjIdx] ?? room?.profile.projects[0];
      if (!room || !anchor || !initialProj) return;
      mountedCssRoomIdx = roomIdx;

      const domW = 960;
      const domH = Math.max(220, Math.round(domW * (anchor.screenHeight / anchor.screenWidth)));

      const wrapper = document.createElement('div');
      wrapper.setAttribute('data-live-wall', 'true');
      wrapper.style.width = `${domW}px`;
      wrapper.style.height = `${domH}px`;
      wrapper.style.borderRadius = '8px';
      wrapper.style.overflow = 'hidden';
      wrapper.style.backgroundColor = '#07090D';
      wrapper.style.position = 'relative';
      wrapper.style.pointerEvents = 'none';
      wrapper.style.userSelect = 'none';
      wrapper.style.boxSizing = 'border-box';
      wrapper.style.backfaceVisibility = 'hidden';
      wrapper.style.willChange = 'transform';
      wrapper.style.contain = 'layout style paint';

      const slideStage = document.createElement('div');
      slideStage.style.position = 'absolute';
      slideStage.style.inset = '0';
      slideStage.style.overflow = 'hidden';
      slideStage.style.pointerEvents = 'none';
      wrapper.appendChild(slideStage);

      const fallbackBackdrop = document.createElement('div');
      fallbackBackdrop.style.position = 'absolute';
      fallbackBackdrop.style.inset = '0';
      fallbackBackdrop.style.display = 'flex';
      fallbackBackdrop.style.flexDirection = 'column';
      fallbackBackdrop.style.alignItems = 'center';
      fallbackBackdrop.style.justifyContent = 'center';
      fallbackBackdrop.style.gap = '10px';
      fallbackBackdrop.style.background =
        'radial-gradient(circle at 50% 45%, rgba(226,185,111,0.14), #07090D 72%)';
      fallbackBackdrop.style.color = '#F5F1E8';
      fallbackBackdrop.style.fontFamily = '"Syne", "Plus Jakarta Sans", sans-serif';
      fallbackBackdrop.style.pointerEvents = 'none';

      const fbTitle = document.createElement('div');
      fbTitle.style.fontSize = '38px';
      fbTitle.style.fontWeight = '700';

      const fbUrl = document.createElement('div');
      fbUrl.style.fontFamily = '"JetBrains Mono", monospace';
      fbUrl.style.fontSize = '18px';
      fbUrl.style.color = room.profile.accentHex;

      fallbackBackdrop.appendChild(fbTitle);
      fallbackBackdrop.appendChild(fbUrl);
      slideStage.appendChild(fallbackBackdrop);

      const imgEl = document.createElement('img');
      imgEl.referrerPolicy = 'no-referrer';
      imgEl.style.position = 'absolute';
      imgEl.style.inset = '0';
      imgEl.style.width = '100%';
      imgEl.style.height = '100%';
      imgEl.style.objectFit = 'cover';
      imgEl.style.display = 'none';
      imgEl.style.pointerEvents = 'none';
      imgEl.onerror = () => {
        imgEl.style.display = 'none';
      };
      slideStage.appendChild(imgEl);

      const iframeEl = document.createElement('iframe');
      iframeEl.src = 'about:blank';
      iframeEl.title = `${room.profile.fullName} PC studio live preview`;
      iframeEl.loading = 'lazy';
      iframeEl.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups');
      iframeEl.style.position = 'absolute';
      iframeEl.style.inset = '0';
      iframeEl.style.width = '100%';
      iframeEl.style.height = '100%';
      iframeEl.style.border = '0';
      iframeEl.style.display = 'none';
      iframeEl.style.backgroundColor = '#07090D';
      iframeEl.style.pointerEvents = 'none';
      slideStage.appendChild(iframeEl);

      const cssObj = new CSS3DObject(wrapper);
      cssObj.position.copy(anchor.screenWorldPos);
      cssObj.rotation.set(0, anchor.screenYaw, 0);
      cssObj.scale.set(anchor.screenWidth / domW, anchor.screenHeight / domH, 1);
      cssObj.visible = false;
      cssVesselGroup.add(cssObj);

      const ov: WallCssOverlay = {
        anchor,
        cssObj,
        wrapper,
        slideStage,
        fbTitle,
        fbUrl,
        img: imgEl,
        iframe: iframeEl,
        currentProjectId: null,
        currentIndex: activeProjIdx,
        liveUrl: '',
        iframeLoadedSrc: '',
        lastMode: null,
        lastInteractive: null,
        accentHex: room.profile.accentHex,
      };
      applyOverlayProject(ov, initialProj, activeProjIdx);
      activeWallOverlays.push(ov);
    };

    const disposeGroup = (group: THREE.Group, textures: THREE.Texture[]) => {
      textures.forEach((tex) => tex.dispose());
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((mat) => {
              if (!mat.userData?.shared) mat.dispose();
            });
          } else if (mesh.material && !mesh.material.userData?.shared) {
            mesh.material.dispose();
          }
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
      wakeLoopRef.current?.();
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
        // 1. 3D PC Swipe Wing Paddles (Prev / Next Project)
        const swipeTargets = builtRooms.flatMap((r) => r.pcSwipeTargets);
        if (swipeTargets.length > 0) {
          const swipeHits = raycaster.intersectObjects(swipeTargets, false);
          if (swipeHits.length > 0) {
            const dir = swipeHits[0].object.userData.pcSwipeDir as -1 | 1 | undefined;
            const devId = swipeHits[0].object.userData.developerId as string | undefined;
            if (dir && onStepProjectRef.current) {
              onStepProjectRef.current(dir, devId);
              return;
            }
          }
        }

        // 2. Hero PC Project Display Screen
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

        // 3. Developer Desk + Seated Avatar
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

        // 4. Studio Lounge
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

        // 5. Floor Studio Fallback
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
            label: 'Observatory Entrance',
            hint: 'Click doors or scroll to step inside',
          });
        } else {
          renderer.domElement.style.cursor = 'grab';
          emitHoverTarget(null);
        }
        return;
      }

      const swipeTargets = builtRooms.flatMap((r) => r.pcSwipeTargets);
      const swipeHits = swipeTargets.length ? raycaster.intersectObjects(swipeTargets, false) : [];
      if (swipeHits.length > 0) {
        const dir = swipeHits[0].object.userData.pcSwipeDir as -1 | 1 | undefined;
        const devId = swipeHits[0].object.userData.developerId as string | undefined;
        renderer.domElement.style.cursor = 'pointer';
        emitHoverTarget({
          kind: 'project',
          label: dir === -1 ? 'Previous Project' : 'Next Project',
          hint: 'Click to swipe workstation screen',
          developerId: devId,
        });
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
          label: matchedProj?.title ?? 'Studio PC Display',
          hint: 'Click screen to inspect on desktop & mobile',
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
          label: matchedDev ? `${matchedDev.fullName}'s Desk` : 'Architect Desk',
          hint: 'Click desk to view profile & stack',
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
          label: 'Studio Lounge',
          hint: 'Click to view seating corner',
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
    let lastCssRenderSig = '';
    let lastFocusedProjectId: string | null = null;
    let focusedProjectChangedAt = 0;
    let lastFilterBlur = '';
    let currentLiftFloorY = 0;
    const warmIframeQueue: string[] = [];

    function tick() {
      if (disposed) return;
      if (document.hidden || pausedRef.current) {
        isSleeping = true;
        return;
      }

      const nowMs = performance.now();

      if (!isHomeTourRef.current && !isSoftwareGl) {
        renderer.render(scene, camera);
        if (cssRenderer.domElement.style.display !== 'none') {
          cssRenderer.domElement.style.display = 'none';
        }
        isSleeping = true;
        return;
      }

      const outdoorIdle =
        !userDraggingRef.current &&
        Math.abs(scrollVelocity) < 0.02 &&
        Math.abs(rawScrollProgress - smoothScrollProgress) < 0.001 &&
        nowMs - lastInteractionAt > 900;

      if (!isSoftwareGl && outdoorIdle && nowMs - lastRenderAt < 33) {
        frameId = requestAnimationFrame(tick);
        return;
      }
      lastRenderAt = nowMs;

      const rawDelta = clock.getDelta();
      const delta = Math.min(rawDelta, 0.1);
      const elapsed = clock.getElapsedTime();

      if (!isSoftwareGl && isHomeTourRef.current && rawDelta > 0.001 && rawDelta < 0.25 && !outdoorIdle) {
        perfWindowElapsed += rawDelta;
        perfWindowFrames += 1;
        if (perfWindowElapsed >= 1.8 && perfWindowFrames >= 16) {
          const avgMs = (perfWindowElapsed / perfWindowFrames) * 1000;
          const nowPerf = performance.now();
          if (avgMs > 25 && nowPerf - lastQualityStepAt > 3500) {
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
        ? THREE.MathUtils.clamp(4.7 / halfHorizTan, 5.0, 10.8)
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
      const insideRooftopPhase = activeTour?.phase === 'rooftop';
      const rooftopProg = insideRooftopPhase && activeTour ? activeTour.rooftopProgress : 0;

      // Allow OrbitControls to look steeply upward into the night sky during the rooftop telescope zoom
      if (insideRooftopPhase) {
        controls.maxPolarAngle = Math.PI * 0.92;
        controls.minPolarAngle = 0.05;
      } else {
        controls.maxPolarAngle = Math.PI * 0.485;
        controls.minPolarAngle = 0.16;
      }

      const showOceanDetail =
        (!insideRoomPhase && !insideRooftopPhase) ||
        (insideRoomPhase && activeRoomIdx === 0) ||
        (insideRooftopPhase && rooftopProg < 0.56);
      island.update(elapsed, showOceanDetail);

      // Gentle buoyant oceanic heave/pitch/roll outdoors, smoothly stabilized indoors & inside telescope lock
      const targetMotion = activeTour
        ? activeTour.phase === 'drone'
          ? 1.0
          : activeTour.phase === 'gate'
            ? 1.0 - smoothstep01(activeTour.phaseProgress) * 0.65
            : activeTour.phase === 'atrium'
              ? (1.0 - smoothstep01(activeTour.phaseProgress)) * 0.35
              : activeTour.phase === 'rooftop'
                ? (rooftopProg < 0.38 ? 0.1 : 0.0)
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

        // Animate rooftop party DJ platters, equalizer bars & celebrating guests
        const partyVisible =
          insideRooftopPhase ||
          activeTour?.phase === 'drone' ||
          (insideRoomPhase && activeRoomIdx >= Math.max(builtRooms.length - 1, 0));
        hq.rooftopLight.visible = insideRooftopPhase;
        if (partyVisible && (!insideRooftopPhase || rooftopProg < 0.72)) {
          for (let p = 0; p < hq.rooftopAnimatedParts.length; p++) {
            const obj = hq.rooftopAnimatedParts[p];
            const kind = obj.userData?.partyAnim;
            if (kind === 'spin') {
              obj.rotation.y += delta * 2.4;
            } else if (kind === 'eq') {
              const phase = (obj.userData.phase as number) || 0;
              obj.scale.y = 0.4 + 0.8 * Math.abs(Math.sin(elapsed * 6.5 + phase));
            } else if (kind === 'dance') {
              const baseY = (obj.userData.baseY as number) || obj.position.y;
              const phase = (obj.userData.phase as number) || 0;
              obj.position.y = baseY + Math.abs(Math.sin(elapsed * 4.2 + phase)) * 0.1;
              obj.rotation.z = Math.sin(elapsed * 2.1 + phase) * 0.055;
            }
          }
        }
      }

      atriumSkyLight.visible = !insideRoomPhase && !insideRooftopPhase ? true : insideRoomPhase && activeRoomIdx === 0;
      atriumSkyLight.color.copy(cSky).lerp(cAccent, currentBreachMix);
      atriumSkyLight.intensity = 5.5 + currentBreachMix * 2.5 + scrollVelocity * 1.4;

      const hoveredId = hoveredProjectIdRef.current;

      for (let i = 0; i < builtRooms.length; i++) {
        const room = builtRooms[i];
        const isSelected = insideRoomPhase && i === activeRoomIdx;
        const nearActiveRoom = Math.abs(i - activeRoomIdx) <= 1;
        const keepTopForRooftop =
          insideRooftopPhase &&
          i === Math.max(builtRooms.length - 1, 0) &&
          rooftopProg < 0.34;
        room.anchorGroup.visible = insideRooftopPhase
          ? keepTopForRooftop
          : !insideRoomPhase || nearActiveRoom;
        room.roomLight.visible = insideRooftopPhase
          ? keepTopForRooftop
          : insideRoomPhase
            ? nearActiveRoom
            : activeTour?.phase === 'atrium' && i <= 1;
        room.roomLight.intensity = isSelected
          ? 5.2 + scrollVelocity * 0.9
          : 2.6 + scrollVelocity * 0.6;

        for (let j = 0; j < room.animatedParts.length; j++) {
          room.animatedParts[j].rotation.y = Math.sin(elapsed * 0.8 + i * 1.7) * 0.14;
        }

        if (isSelected && activeTour) {
          const activeProjIdx = Math.min(
            activeTour.activeProjectIndex,
            Math.max(room.profile.projects.length - 1, 0),
          );
          const activeProj = room.profile.projects[activeProjIdx] ?? null;
          updateRoomPcScreenProject(
            room,
            activeProj,
            activeProjIdx,
            room.profile.projects.length,
          );
        }

        for (let f = 0; f < room.wallFrames.length; f++) {
          const anchor = room.wallFrames[f];
          if (anchor.highlightMat) {
            const isHovered = Boolean(hoveredId && anchor.projectId === hoveredId);
            const isFocused =
              isSelected &&
              activeTour != null &&
              activeTour.roomProgress >= 0.18 &&
              activeTour.roomProgress < 0.86;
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
      const shaftX = hq?.elevatorShaftX ?? -15.45;
      const shaftZ = hq?.elevatorShaftZ ?? 2.0;
      const lastRoomY = Math.max(builtRooms.length - 1, 0) * FLOOR_HEIGHT;
      const rooftopBaseY = hq?.rooftopY ?? lastRoomY + 6.9;

      // Default panoramic glass lift cab floor Y (overridden smoothly during floor & rooftop lift rides)
      let desiredLiftCabY = -1.36;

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
          desiredLiftCabY = Math.sin(elapsed * 0.3) * 1.4 + 2.2;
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
          desiredLiftCabY = -1.36;
        } else if (activeTour.phase === 'atrium') {
          const atriumT = smoothstep01(activeTour.phaseProgress);
          const firstRoom = builtRooms[0];
          _entryPos.set(0, 3.4, 15.8);
          _entryLook.set(0, 1.8, -3.0);

          if (firstRoom) {
            const ry = firstRoom.anchorGroup.position.y;
            const rz = firstRoom.anchorGroup.position.z;
            _roomThresholdPos.set(0, ry + 1.95, rz + 14.2 * aspectScale);
            _roomThresholdLook.set(0, ry + 0.85, rz - 1.2);
            _targetCamPos.copy(_entryPos).lerp(_roomThresholdPos, atriumT);
            _targetLookAt.copy(_entryLook).lerp(_roomThresholdLook, atriumT);
          } else {
            _targetCamPos.copy(_entryPos);
            _targetLookAt.copy(_entryLook);
          }
          desiredLiftCabY = -1.36;
        } else if (activeTour.phase === 'rooftop') {
          const rp = activeTour.rooftopProgress;
          const pivot = hq?.telescopePivotLocal ?? _teleBehind.set(0, rooftopBaseY + 1.72, 4.8);
          const dir =
            hq?.telescopeLookDir ?? MOON_WORLD_POS.clone().sub(pivot).normalize();

          _liftCamPos.set(shaftX, rooftopBaseY + 1.92, shaftZ);
          _liftLookAt.set(-4.5, rooftopBaseY + 2.05, -2.5);
          _liftWayPos.set(-10.8, rooftopBaseY + 2.55, 7.2);
          _terracePos.set(-6.4, rooftopBaseY + 3.15, 10.6);
          _terraceLook.set(0.3, rooftopBaseY + 1.85, -2.5);
          _teleBehind.copy(pivot).addScaledVector(dir, -3.4);
          _teleFront.copy(pivot).addScaledVector(dir, 3.0);
          const moonZoomOffset = isPortrait
            ? -Math.max(84, 42 / Math.max(camera.aspect, 0.42))
            : -76;
          _moonZoomPos.copy(MOON_WORLD_POS).addScaledVector(dir, moonZoomOffset);

          if (rp < 0.24) {
            // Smooth quintic Glass Lift ride from last developer floor up onto the Rooftop Party Terrace
            const liftRoofT = smootherstep01(rp / 0.24);
            const liftEyeY = THREE.MathUtils.lerp(lastRoomY + 0.58, rooftopBaseY + 1.92, liftRoofT);
            desiredLiftCabY = THREE.MathUtils.lerp(lastRoomY - 1.36, rooftopBaseY, liftRoofT);
            _targetCamPos.set(shaftX, liftEyeY, shaftZ);
            _targetLookAt.set(
              THREE.MathUtils.lerp(-5.5, -4.5, liftRoofT),
              THREE.MathUtils.lerp(lastRoomY + 0.85, rooftopBaseY + 2.05, liftRoofT),
              THREE.MathUtils.lerp(0.2, -2.5, liftRoofT),
            );
          } else if (rp < 0.46) {
            // Curved Bezier walk off the rooftop lift onto the open-air party terrace
            const terraceT = smootherstep01((rp - 0.24) / 0.22);
            desiredLiftCabY = rooftopBaseY;
            evalQuadBezier(_targetCamPos, _liftCamPos, _liftWayPos, _terracePos, terraceT);
            _targetLookAt.copy(_liftLookAt).lerp(_terraceLook, terraceT);
          } else if (rp < 0.67) {
            // Step behind the observatory telescope and glide straight into its optical moon axis
            desiredLiftCabY = rooftopBaseY;
            const teleT = smootherstep01((rp - 0.46) / 0.21);
            if (teleT < 0.55) {
              const enterT = smootherstep01(teleT / 0.55);
              _targetCamPos.copy(_terracePos).lerp(_teleBehind, enterT);
              _targetLookAt.copy(_terraceLook).lerp(MOON_WORLD_POS, enterT);
            } else {
              const boreT = smootherstep01((teleT - 0.55) / 0.45);
              _targetCamPos.copy(_teleBehind).lerp(_teleFront, boreT);
              _targetLookAt.copy(MOON_WORLD_POS);
            }
          } else {
            // Optical zoom across night sky toward cratered Full Moon
            desiredLiftCabY = rooftopBaseY;
            const moonT = smootherstep01((rp - 0.67) / 0.33);
            _targetCamPos.copy(_teleFront).lerp(_moonZoomPos, moonT);
            _targetLookAt.copy(MOON_WORLD_POS);
          }
        } else {
          const focusedRoom = builtRooms[activeTour.activeRoomIndex];
          if (focusedRoom) {
            const ry = focusedRoom.anchorGroup.position.y;
            const rz = focusedRoom.anchorGroup.position.z;
            const baseDist = 14.2 * aspectScale;
            desiredLiftCabY = ry - 1.36;

            _roomThresholdPos.set(0, ry + 1.95, rz + baseDist);
            _roomThresholdLook.set(0, ry + 0.85, rz - 1.2);
            _liftWayPos.set(-9.6, ry + 1.05, 5.4);
            _liftCamPos.set(shaftX, ry + 0.58, shaftZ);
            _liftLookAt.set(-5.5, ry + 0.85, 0.2);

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
              const anchor = focusedRoom.wallFrames[0];
              if (anchor) {
                _camRight.set(anchor.worldNormal.z, 0, -anchor.worldNormal.x).normalize();
                const focusShift = sideShift * 0.7;
                const zoomDist = isPortrait
                  ? portraitWallDist
                  : interactiveProjectIdRef.current
                    ? 5.05
                    : 5.55;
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
              // Auto scroll-driven choreography + Smooth C2 Curved Glass Lift between floors
              const projCount = focusedRoom.profile.projects.length;
              const rp = activeTour.roomProgress;
              const heroAnchor = focusedRoom.wallFrames[0] ?? null;

              if (rp < 0.18) {
                if (activeTour.activeRoomIndex > 0) {
                  const prevRy = (activeTour.activeRoomIndex - 1) * FLOOR_HEIGHT;
                  if (rp < 0.11) {
                    const liftT = smootherstep01(rp / 0.11);
                    const curLiftY = THREE.MathUtils.lerp(prevRy, ry, liftT);
                    desiredLiftCabY = curLiftY - 1.36;
                    _targetCamPos.set(shaftX, curLiftY + 0.58, shaftZ);
                    _targetLookAt.set(
                      -5.5,
                      curLiftY + 0.85 + Math.sin(liftT * Math.PI) * 0.35,
                      0.2,
                    );
                  } else {
                    const stepOutT = smootherstep01((rp - 0.11) / 0.07);
                    desiredLiftCabY = ry - 1.36;
                    evalQuadBezier(_targetCamPos, _liftCamPos, _liftWayPos, _roomThresholdPos, stepOutT);
                    _targetLookAt.copy(_liftLookAt).lerp(_roomThresholdLook, stepOutT);
                  }
                } else {
                  const arriveT = smootherstep01(rp / 0.18);
                  _entryPos.set(0, ry + 2.6, rz + baseDist + 3.2);
                  _targetCamPos.copy(_entryPos).lerp(_roomThresholdPos, arriveT);
                  _targetLookAt.copy(_roomThresholdLook);
                }
              } else if (projCount === 0 && rp < 0.86) {
                const pan = ((rp - 0.18) / 0.68 - 0.5) * 3.8;
                const emptyShift = isPortrait ? 0 : 1.1;
                _targetCamPos.set(emptyShift + pan * 0.5, ry + 2.0, rz + baseDist);
                _targetLookAt.set(emptyShift + pan * 0.25, ry + 0.85, rz - 1.2);
              } else if (rp < 0.86) {
                if (heroAnchor) {
                  _camRight.set(heroAnchor.worldNormal.z, 0, -heroAnchor.worldNormal.x).normalize();
                  const pcDist = isPortrait ? Math.max(portraitWallDist, 6.4) : 5.95;
                  const pushPull = (1 - smoothstep01(activeTour.projectProgress / 0.36)) * 0.7;
                  const subtleDrift = Math.sin(activeTour.projectProgress * Math.PI) * 0.18;

                  _frameCamLook.copy(heroAnchor.worldPos).addScaledVector(_camRight, sideShift * 0.75 + subtleDrift * 0.25);
                  _frameCamPos
                    .copy(_frameCamLook)
                    .addScaledVector(heroAnchor.worldNormal, pcDist + pushPull);
                  _frameCamPos.y = heroAnchor.worldPos.y + 0.14;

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
                if (heroAnchor && projCount > 0) {
                  _camRight.set(heroAnchor.worldNormal.z, 0, -heroAnchor.worldNormal.x).normalize();
                  const pcDist = isPortrait ? Math.max(portraitWallDist, 6.4) : 5.95;
                  _frameCamLook.copy(heroAnchor.worldPos).addScaledVector(_camRight, sideShift * 0.75);
                  _frameCamPos.copy(_frameCamLook).addScaledVector(heroAnchor.worldNormal, pcDist);
                  _frameCamPos.y = heroAnchor.worldPos.y + 0.14;
                } else {
                  _frameCamPos.copy(_roomThresholdPos);
                  _frameCamLook.copy(_roomThresholdLook);
                }

                if (rp < 0.91) {
                  const pullT = smootherstep01((rp - 0.86) / 0.05);
                  _targetCamPos.copy(_frameCamPos).lerp(_roomThresholdPos, pullT);
                  _targetLookAt.copy(_frameCamLook).lerp(_roomThresholdLook, pullT);
                } else {
                  const walkLiftT = smootherstep01((rp - 0.91) / 0.09);
                  evalQuadBezier(_targetCamPos, _roomThresholdPos, _liftWayPos, _liftCamPos, walkLiftT);
                  if (walkLiftT < 0.45) {
                    _targetLookAt.copy(_roomThresholdLook).lerp(_liftCamPos, walkLiftT / 0.45);
                  } else {
                    _targetLookAt.copy(_liftCamPos).lerp(_liftLookAt, (walkLiftT - 0.45) / 0.55);
                  }
                }
              }
            }
          }
        }

        const isLiftingOrRooftop =
          insideRooftopPhase ||
          (insideRoomPhase &&
            activeTour != null &&
            (activeTour.roomProgress < 0.18 || activeTour.roomProgress >= 0.86));
        const camRate =
          insideRooftopPhase && rooftopProg >= 0.45
            ? 5.0
            : isLiftingOrRooftop
              ? 6.4
              : preset !== 'auto'
                ? 5.2
                : 4.6;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, camRate, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, camRate, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, camRate, delta);

        const lookRate = isLiftingOrRooftop ? 6.2 : 5.0;
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLookAt.x, lookRate, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLookAt.y, lookRate, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLookAt.z, lookRate, delta);
      }

      if (hq) {
        currentLiftFloorY = THREE.MathUtils.damp(currentLiftFloorY, desiredLiftCabY, 16, delta);
        hq.elevatorCar.position.y = currentLiftFloorY;
      }

      // Telescope telephoto optical magnification (frames full cratered Moon inside reticle)
      const wantFov =
        insideRooftopPhase && rooftopProg > 0.52
          ? baseAspectFov - smootherstep01((rooftopProg - 0.52) / 0.48) * 8
          : baseAspectFov;
      if (Math.abs(camera.fov - wantFov) > 0.02) {
        camera.fov = THREE.MathUtils.damp(camera.fov, wantFov, 5.2, delta);
        camera.updateProjectionMatrix();
      }

      // Fade crisp engraved lunar tribute cleanly as telescope focuses onto the Moon
      const targetTributeOpacity =
        insideRooftopPhase && rooftopProg >= 0.56
          ? smootherstep01((rooftopProg - 0.56) / 0.24) * 0.98
          : 0;
      island.moonTributeMat.opacity = THREE.MathUtils.damp(
        island.moonTributeMat.opacity,
        targetTributeOpacity,
        7,
        delta,
      );

      // Brief optical defocus -> autofocus lock strictly during initial telescope Moon zoom
      let blurPx = 0;
      if (insideRooftopPhase && rooftopProg >= 0.65 && rooftopProg < 0.85) {
        const u = (rooftopProg - 0.65) / 0.2;
        blurPx =
          u < 0.45
            ? 8.5 * (1 - u * 0.72)
            : u < 0.72
              ? 4.2
              : 4.2 * (1 - (u - 0.72) / 0.28);
      }
      const nextFilter = blurPx > 0.25 ? `blur(${blurPx.toFixed(1)}px)` : '';
      if (nextFilter !== lastFilterBlur) {
        lastFilterBlur = nextFilter;
        renderer.domElement.style.filter = nextFilter;
      }

      const wantOffset = isPortrait && activeTour?.phase === 'room' ? 0.04 : 0;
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
        const focusedRoom = builtRooms[activeTour.activeRoomIndex];
        const activeProjIdx = focusedRoom
          ? Math.min(
              activeTour.activeProjectIndex,
              Math.max(focusedRoom.profile.projects.length - 1, 0),
            )
          : 0;
        const activeProj = focusedRoom?.profile.projects[activeProjIdx] ?? null;

        const prevMountedRoom = mountedCssRoomIdx;
        mountWallOverlaysForRoom(activeTour.activeRoomIndex, activeProjIdx);
        if (prevMountedRoom !== activeTour.activeRoomIndex) {
          warmIframeQueue.length = 0;
          lastCssRenderSig = '';
        }
        if (cssRenderer.domElement.style.display !== 'block') {
          cssRenderer.domElement.style.display = 'block';
          lastCssRenderSig = '';
        }

        const displayMode = wallDisplayModeRef.current;
        const interactiveId = interactiveProjectIdRef.current;
        const focusedLiveProjectId = interactiveId ?? activeProj?.id ?? null;

        if (focusedLiveProjectId !== lastFocusedProjectId) {
          lastFocusedProjectId = focusedLiveProjectId;
          focusedProjectChangedAt = nowMs;
        }

        const settleReady =
          Boolean(interactiveId) ||
          (Math.abs(scrollVelocity) < 0.22 && nowMs - focusedProjectChangedAt >= 180);

        let overlayStateChanged = false;

        for (let i = 0; i < activeWallOverlays.length; i++) {
          const ov = activeWallOverlays[i];
          if (activeProj && ov.currentProjectId !== activeProj.id) {
            applyOverlayProject(ov, activeProj, activeProjIdx);
            overlayStateChanged = true;
          }

          _toCam.copy(camera.position).sub(ov.anchor.screenWorldPos);
          const dist = _toCam.length();
          const facingFront = _toCam.dot(ov.anchor.worldNormal) > 0.25;
          const nextVis = Boolean(activeProj) && facingFront && dist < 24;
          if (ov.cssObj.visible !== nextVis) {
            ov.cssObj.visible = nextVis;
            overlayStateChanged = true;
          }

          const isTargetProject = Boolean(
            ov.liveUrl &&
              displayMode === 'live' &&
              nextVis &&
              ov.currentProjectId === focusedLiveProjectId,
          );

          if (isTargetProject && settleReady) {
            if (ov.iframeLoadedSrc !== ov.liveUrl) {
              ov.iframe.src = ov.liveUrl;
              ov.iframeLoadedSrc = ov.liveUrl;
            }
            if (ov.lastMode !== 'live') {
              ov.iframe.style.display = 'block';
              ov.lastMode = 'live';
              overlayStateChanged = true;
            }
          } else {
            if (displayMode !== 'live' && ov.iframeLoadedSrc) {
              ov.iframe.src = 'about:blank';
              ov.iframeLoadedSrc = '';
            }
            if (ov.lastMode !== 'thumbnail') {
              ov.iframe.style.display = 'none';
              ov.lastMode = 'thumbnail';
              overlayStateChanged = true;
            }
          }

          const isInteractive = Boolean(
            interactiveId &&
              displayMode === 'live' &&
              ov.currentProjectId === interactiveId &&
              nextVis,
          );
          if (ov.lastInteractive !== isInteractive) {
            ov.wrapper.style.pointerEvents = isInteractive ? 'auto' : 'none';
            ov.iframe.style.pointerEvents = isInteractive ? 'auto' : 'none';
            ov.lastInteractive = isInteractive;
            overlayStateChanged = true;
          }
        }

        const cssCamSig = `${camera.position.x.toFixed(3)}:${camera.position.y.toFixed(3)}:${camera.position.z.toFixed(3)}:${controls.target.x.toFixed(3)}:${controls.target.y.toFixed(3)}:${controls.target.z.toFixed(3)}:${vesselGroup.position.y.toFixed(3)}:${vesselGroup.rotation.z.toFixed(4)}:${viewOffsetFrac.toFixed(3)}`;
        if (overlayStateChanged || cssCamSig !== lastCssRenderSig) {
          cssRenderer.render(cssScene, camera);
          lastCssRenderSig = cssCamSig;
        }
      } else if (cssRenderer.domElement.style.display !== 'none') {
        cssRenderer.domElement.style.display = 'none';
        lastCssRenderSig = '';
        warmIframeQueue.length = 0;
        for (let i = 0; i < activeWallOverlays.length; i++) {
          const ov = activeWallOverlays[i];
          ov.cssObj.visible = false;
          if (ov.iframeLoadedSrc) {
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
        (insideRoomPhase || (insideRooftopPhase && rooftopProg >= 0.86)) &&
        currentMotionScale < 0.01 &&
        Math.abs(scrollVelocity) < 0.01 &&
        Math.abs(rawScrollProgress - smoothScrollProgress) < 0.0004 &&
        !userDraggingRef.current &&
        camSettled &&
        !lastFilterBlur &&
        nowMs - focusedProjectChangedAt > 650 &&
        nowMs - lastInteractionAt > 1200;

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
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => {
              if (!m.userData?.shared) m.dispose();
            });
          } else if (mesh.material && !mesh.material.userData?.shared) {
            mesh.material.dispose();
          }
        }
      });
      if (island.hasWaterReflection) {
        const waterMat = island.oceanMesh.material as THREE.ShaderMaterial;
        waterMat.uniforms?.['mirrorSampler']?.value?.dispose?.();
      }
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
