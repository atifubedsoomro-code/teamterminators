import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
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
}

interface WallCssOverlay {
  anchor: WallFrameAnchor;
  cssObj: CSS3DObject;
  wrapper: HTMLDivElement;
  iframe: HTMLIFrameElement | null;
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
}: CyberWorld3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [fallbackActive, setFallbackActive] = useState(false);

  const isHomeTourRef = useRef(isHomeTour);
  const breachRef = useRef(breachActive);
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

  useEffect(() => {
    isHomeTourRef.current = isHomeTour;
  }, [isHomeTour]);

  useEffect(() => {
    breachRef.current = breachActive;
  }, [breachActive]);

  useEffect(() => {
    cameraPresetRef.current = cameraPreset;
    if (cameraPreset !== 'auto') {
      userDraggingRef.current = false;
    }
  }, [cameraPreset]);

  useEffect(() => {
    wallDisplayModeRef.current = wallDisplayMode;
  }, [wallDisplayMode]);

  useEffect(() => {
    interactiveProjectIdRef.current = interactiveProjectId;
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

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isCoarsePointer ? 1.5 : 2),
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, Math.max(container.clientHeight, 1));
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
    scene.background = new THREE.Color(0x0b1a30);
    scene.fog = new THREE.FogExp2(0x0b1a30, 0.004);

    const cssScene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      52,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.15,
      500,
    );
    camera.position.set(0, 32, 82);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.minDistance = 1.5;
    controls.maxDistance = 155;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minPolarAngle = 0.18;
    controls.target.set(0, 4.5, -3);
    controls.update();

    renderer.domElement.style.touchAction = 'pan-y';

    const BASE_FOV = 52;
    const applyAspect = (w: number, h: number) => {
      const aspect = w / Math.max(h, 1);
      camera.aspect = aspect;
      camera.fov = aspect < 1.2 ? Math.min(88, BASE_FOV + (1.2 - aspect) * 55) : BASE_FOV;
      camera.updateProjectionMatrix();
    };
    applyAspect(container.clientWidth, container.clientHeight);

    controls.addEventListener('start', () => {
      userDraggingRef.current = true;
    });
    controls.addEventListener('end', () => {
      userDraggingRef.current = false;
    });

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1a3829, 1.55);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xf8fafc, 2.5);
    keyLight.position.set(28, 52, 38);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 175;
    const d = 58;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00f0ff, 1.25);
    rimLight.position.set(-28, 22, -28);
    scene.add(rimLight);

    const atriumSkyLight = new THREE.PointLight(0xdbeafe, 5.5, 58, 1.1);
    atriumSkyLight.position.set(0, 8.5, 11.0);
    scene.add(atriumSkyLight);

    const island = buildIslandEnvironment(isSoftwareGl);
    scene.add(island.root);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const hqContainer = new THREE.Group();
    scene.add(hqContainer);

    const suitesGroup = new THREE.Group();
    scene.add(suitesGroup);

    let hq: HeadquartersBuildingAssembly | null = null;
    let builtRooms: BuiltDeveloperRoom[] = [];
    let mountedCssRoomIdx = -1;
    let activeWallOverlays: WallCssOverlay[] = [];

    const clearWallOverlays = () => {
      for (const ov of activeWallOverlays) {
        cssScene.remove(ov.cssObj);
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
        if (isSafeEmbedUrl(proj.liveUrl)) {
          iframeEl = document.createElement('iframe');
          iframeEl.src = proj.liveUrl;
          iframeEl.title = `${proj.title} live wall preview`;
          iframeEl.loading = 'lazy';
          iframeEl.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups');
          iframeEl.style.position = 'absolute';
          iframeEl.style.inset = '0';
          iframeEl.style.width = '100%';
          iframeEl.style.height = '100%';
          iframeEl.style.border = '0';
          iframeEl.style.backgroundColor = shot ? 'transparent' : '#080E1B';
          iframeEl.style.pointerEvents = 'none';
          wrapper.appendChild(iframeEl);
        }

        const cssObj = new CSS3DObject(wrapper);
        cssObj.position.copy(anchor.screenWorldPos);
        cssObj.rotation.set(0, anchor.screenYaw, 0);
        cssObj.scale.set(anchor.screenWidth / domW, anchor.screenHeight / domH, 1);
        cssObj.visible = false;
        cssScene.add(cssObj);

        activeWallOverlays.push({
          anchor,
          cssObj,
          wrapper,
          iframe: iframeEl,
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
    let currentDoorSlide = gateOpenRef.current ? 5.6 : 0;
    let currentBreachMix = 0;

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

      if (!isHomeTourRef.current && !isSoftwareGl) {
        const nowMs = performance.now();
        if (nowMs - lastRenderAt < 33) {
          frameId = requestAnimationFrame(tick);
          return;
        }
        lastRenderAt = nowMs;
      }

      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      const isPortrait = camera.aspect < 1;
      const aspectScale = isPortrait ? 1 + (1 - camera.aspect) * 0.45 : 1;
      const sideShift = isPortrait ? 0 : 0.72;

      island.update(elapsed);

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

      atriumSkyLight.color.copy(cSky).lerp(cAccent, currentBreachMix);
      atriumSkyLight.intensity = 5.5 + currentBreachMix * 2.5 + scrollVelocity * 1.4;

      const activeRoomIdx = activeTour?.phase === 'room' ? activeTour.activeRoomIndex : 0;
      const hoveredId = hoveredProjectIdRef.current;

      for (let i = 0; i < builtRooms.length; i++) {
        const room = builtRooms[i];
        const isSelected = activeTour?.phase === 'room' && i === activeRoomIdx;
        room.roomLight.visible = Math.abs(i - activeRoomIdx) <= 2;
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
          _dronePos.set(
            Math.sin(elapsed * 0.14) * 20,
            24 + towerHeight * 0.42 + Math.cos(elapsed * 0.22) * 0.9,
            66 + towerHeight * 0.52,
          );
          _droneLook.set(0, Math.max(towerHeight * 0.36, 3.8), 1);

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
                const zoomDist = (interactiveProjectIdRef.current ? 3.85 : 4.25) * aspectScale;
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
                  const zoomDist = 4.55 * aspectScale;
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
                  const zoomDist = 4.55 * aspectScale;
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

      const wantOffset = isPortrait && activeTour?.phase === 'room' ? 0.2 : 0;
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

        for (let i = 0; i < activeWallOverlays.length; i++) {
          const ov = activeWallOverlays[i];
          _toCam.copy(camera.position).sub(ov.anchor.screenWorldPos);
          const dist = _toCam.length();
          const facingFront = _toCam.dot(ov.anchor.worldNormal) > 0.25;
          ov.cssObj.visible = facingFront && dist < 24;

          if (ov.iframe && ov.lastMode !== displayMode) {
            ov.iframe.style.display = displayMode === 'live' ? 'block' : 'none';
            ov.lastMode = displayMode;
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
          activeWallOverlays[i].cssObj.visible = false;
        }
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      clearWallOverlays();
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', updateScrollMetrics);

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
