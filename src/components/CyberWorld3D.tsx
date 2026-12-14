import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  buildDeveloperRoomMesh,
  buildHeadquartersBuilding,
  type BuiltDeveloperRoom,
  type DeveloperRoomProfile,
} from '../three/developerRooms';
import { buildIslandEnvironment } from '../three/islandEnvironment';
import { evaluateTourScroll } from '../lib/worldScrollTour';

export type WorldCameraMode = 'gate' | 'hq' | 'room';

interface CyberWorld3DProps {
  isHomeTour: boolean;
  onEnterGate: () => void;
  developers: DeveloperRoomProfile[];
  onSelectDeveloper: (devId: string) => void;
  onSelectProjectWallFrame?: (projectId: string) => void;
  breachActive: boolean;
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

function smoothstep01(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

export function CyberWorld3D({
  isHomeTour,
  onEnterGate,
  developers,
  onSelectDeveloper,
  onSelectProjectWallFrame,
  breachActive,
}: CyberWorld3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [fallbackActive, setFallbackActive] = useState(false);

  const isHomeTourRef = useRef(isHomeTour);
  const breachRef = useRef(breachActive);
  const onEnterGateRef = useRef(onEnterGate);
  const onSelectDevRef = useRef(onSelectDeveloper);
  const onSelectWallFrameRef = useRef(onSelectProjectWallFrame);
  const userDraggingRef = useRef(false);
  const gateOpenRef = useRef(false);

  useEffect(() => {
    isHomeTourRef.current = isHomeTour;
  }, [isHomeTour]);

  useEffect(() => {
    breachRef.current = breachActive;
  }, [breachActive]);

  useEffect(() => {
    onEnterGateRef.current = onEnterGate;
    onSelectDevRef.current = onSelectDeveloper;
    onSelectWallFrameRef.current = onSelectProjectWallFrame;
  }, [onEnterGate, onSelectDeveloper, onSelectProjectWallFrame]);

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
    renderer.toneMappingExposure = 1.28;
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
    // Phones render fewer pixels: big battery/thermal win with almost no visible loss.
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

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1a30);
    scene.fog = new THREE.FogExp2(0x0b1a30, 0.0042);

    const camera = new THREE.PerspectiveCamera(
      52,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.15,
      480,
    );
    // Start in Drone View above the island overlooking mountains, ocean, jungle, and the lone HQ
    camera.position.set(0, 34, 80);

    // Drag to orbit 360° while mouse-wheel scroll flies from Drone View down to the HQ Gate
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.minDistance = 1.5;
    controls.maxDistance = 135;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minPolarAngle = 0.18;
    controls.target.set(0, 3.2, -4);
    controls.update();

    // The whole experience is driven by page scroll. OrbitControls sets `touch-action: none`,
    // which on phones swallows every swipe and makes the page impossible to scroll.
    // `pan-y` hands vertical swipes back to the browser and keeps horizontal drag-to-orbit.
    renderer.domElement.style.touchAction = 'pan-y';

    // Portrait screens are narrow: widen the vertical FOV so the building and wall frames stay in view.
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

    // Island Daylight / Coastal Dusk Architectural Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1a3829, 1.55);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xf8fafc, 2.55);
    keyLight.position.set(28, 48, 36);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 160;
    const d = 56;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00f0ff, 1.35);
    rimLight.position.set(-28, 20, -28);
    scene.add(rimLight);

    const atriumSkyLight = new THREE.PointLight(0xdbeafe, 6.0, 56, 1.1);
    atriumSkyLight.position.set(0, 9.5, -2.0);
    scene.add(atriumSkyLight);

    // Sculpted Private Island Terrain, Ocean, Mountains & Lush Jungle (Sole HQ Building on the Island)
    const island = buildIslandEnvironment(isSoftwareGl);
    scene.add(island.root);

    // High-Class Team Terminators Office Headquarters Building
    const hq = buildHeadquartersBuilding(isSoftwareGl);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    hq.disposableTextures.forEach((tex) => {
      tex.anisotropy = maxAniso;
    });
    scene.add(hq.root);

    // Grounded Architectural Developer Suites Inside the HQ
    const suitesGroup = new THREE.Group();
    scene.add(suitesGroup);

    let builtRooms: BuiltDeveloperRoom[] = [];

    const syncRooms = (devs: DeveloperRoomProfile[]) => {
      builtRooms.forEach((r) => {
        r.disposableTextures.forEach((tex) => tex.dispose());
        r.anchorGroup.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.geometry.dispose();
            if (Array.isArray(mesh.material)) mesh.material.forEach((mat) => mat.dispose());
            else mesh.material.dispose();
          }
        });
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

    // Continuous 60fps Scroll Coupling so Scrolling Interacts With Everything in 3D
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

    // Raycaster for Interactive Gate, Developer Rooms, & Wall-Mounted Framed Project Previews
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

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
      if (dist > 6) return;

      updatePointer(e);
      raycaster.setFromCamera(pointerNdc, camera);

      if (!gateOpenRef.current) {
        const gateHits = raycaster.intersectObjects(hq.gateHitTargets, true);
        if (gateHits.length > 0) {
          onEnterGateRef.current();
          return;
        }
      } else {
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
      if (now - lastHoverCheck < 45) return;
      lastHoverCheck = now;

      updatePointer(e);
      raycaster.setFromCamera(pointerNdc, camera);
      if (!gateOpenRef.current) {
        const hits = raycaster.intersectObjects(hq.gateHitTargets, true);
        renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
      } else {
        const wallFrames = builtRooms.flatMap((r) => r.projectFrameTargets);
        const frameHits = wallFrames.length ? raycaster.intersectObjects(wallFrames, false) : [];
        if (frameHits.length > 0) {
          renderer.domElement.style.cursor = 'pointer';
          return;
        }
        const proxies = builtRooms.map((r) => r.hitProxy);
        const hits = raycaster.intersectObjects(proxies, false);
        renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
      }
    };

    let lastW = container.clientWidth;
    let lastH = container.clientHeight;
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      // Mobile browsers fire resize on every scroll as the address bar slides in and out.
      // Re-allocating the WebGL drawing buffer each time causes visible stutter, so ignore
      // small height-only changes (the canvas is CSS-stretched, so nothing looks different).
      if (w === lastW && Math.abs(h - lastH) < 160) return;
      lastW = w;
      lastH = h;
      applyAspect(w, h);
      // `false` keeps the canvas CSS size at 100% instead of freezing it to pixel values.
      renderer.setSize(w, h, false);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setFallbackActive(true);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove, { passive: true });
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let currentDoorSlide = gateOpenRef.current ? 5.8 : 0;
    let currentBreachMix = 0;

    const cSky = new THREE.Color(0xdbeafe);
    const cCrimson = new THREE.Color(0xff2a6d);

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

      // On secondary pages (/projects, /team, ...) the scene is only a slow backdrop:
      // render at ~30fps there to save battery and keep forms and lists responsive.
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

      // Portrait phones: pull cameras back a little and frame subjects in the upper half
      // (the project sheet occupies the lower half), instead of the desktop right-hand panel layout.
      const isPortrait = camera.aspect < 1;
      const aspectScale = isPortrait ? 1 + (1 - camera.aspect) * 0.5 : 1;
      const sideShift = isPortrait ? 0 : 0.78;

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

      // Smoothly slide monumental HQ Hall Blast Doors wide open/closed on scroll
      const targetSlide = isGateOpen ? 5.8 : 0;
      currentDoorSlide = THREE.MathUtils.damp(currentDoorSlide, targetSlide, 4.6, delta);
      hq.leftDoor.position.x = -2.9 - currentDoorSlide;
      hq.rightDoor.position.x = 2.9 + currentDoorSlide;
      hq.gateLight.intensity = isGateOpen
        ? 3.4 + smoothScrollProgress * 1.6
        : 6.2 + Math.sin(elapsed * 2.2) * 0.8 + scrollVelocity * 2.5;

      atriumSkyLight.color.copy(cSky).lerp(cCrimson, currentBreachMix);
      atriumSkyLight.intensity = 6.0 + currentBreachMix * 3.5 + scrollVelocity * 1.6;
      atriumSkyLight.position.z = -2.0 - smoothScrollProgress * 8.5;

      // Animate every grounded suite's props and lights
      const activeRoomIdx = activeTour?.phase === 'room' ? activeTour.activeRoomIndex : -1;
      for (let i = 0; i < builtRooms.length; i++) {
        const room = builtRooms[i];
        const isSelected = i === activeRoomIdx;

        room.roomLight.intensity = isSelected
          ? (room.profile.role === 'admin' ? 6.8 : 5.4) + scrollVelocity * 1.1
          : 2.8 + scrollVelocity * 0.8;

        for (let j = 0; j < room.animatedParts.length; j++) {
          room.animatedParts[j].rotation.y += delta * (0.65 + j * 0.25 + scrollVelocity * 3.2);
        }
      }

      // Smooth scroll-coupled camera flights: Drone View -> Gate -> Atrium -> Room -> Wall Frame Zoom
      if (!userDraggingRef.current) {
        if (!activeTour) {
          // Serene Atrium backdrop on secondary routes (/projects, /team, /register, /studio, /admin)
          _targetCamPos.set(Math.sin(elapsed * 0.16) * 2.2, 4.6, 13.5);
          _targetLookAt.set(0, 1.0, -12.0);
        } else if (activeTour.phase === 'drone') {
          const approachT = smoothstep01(activeTour.phaseProgress);
          _dronePos.set(
            Math.sin(elapsed * 0.14) * 20,
            33.5 + Math.cos(elapsed * 0.24) * 1.0,
            78,
          );
          _droneLook.set(0, 3.2, -4);

          _gatePos.set(0, 6.2, 40.5);
          _gateLook.set(0, 7.6, 20.8);

          _targetCamPos.copy(_dronePos).lerp(_gatePos, approachT);
          _targetLookAt.copy(_droneLook).lerp(_gateLook, approachT);
        } else if (activeTour.phase === 'gate') {
          const gp = activeTour.phaseProgress;
          if (gp < 0.36) {
            // Pause smoothly in front of Team Terminators / OFFICE signage as the doors slide open
            const openWaitT = smoothstep01(gp / 0.36);
            _targetCamPos.set(0, 6.2 - openWaitT * 0.9, 40.5 - openWaitT * 5.5);
            _targetLookAt.set(0, 7.6 - openWaitT * 2.4, 20.8 - openWaitT * 6.0);
          } else {
            // Glide smoothly right through the open gate into the Atrium
            const passT = smoothstep01((gp - 0.36) / 0.64);
            _gatePos.set(0, 5.3, 35.0);
            _gateLook.set(0, 5.2, 14.8);

            _entryPos.set(0, 4.5, 16.5);
            _entryLook.set(0, 1.6, -8.5);

            _targetCamPos.copy(_gatePos).lerp(_entryPos, passT);
            _targetLookAt.copy(_gateLook).lerp(_entryLook, passT);
          }
        } else if (activeTour.phase === 'atrium') {
          const atriumT = smoothstep01(activeTour.phaseProgress);
          const firstRoom = builtRooms[0];
          _entryPos.set(0, 4.5, 16.5);
          _entryLook.set(0, 1.6, -8.5);

          if (firstRoom) {
            const rx = firstRoom.anchorGroup.position.x;
            const rz = firstRoom.anchorGroup.position.z;
            const fwd = firstRoom.worldForward;
            const baseDist = (firstRoom.profile.role === 'admin' ? 8.2 : 6.8) * aspectScale;
            _roomThresholdPos.set(rx + fwd.x * baseDist, 2.0, rz + fwd.z * baseDist);
            _roomThresholdLook.set(rx, 0.75, rz);
            _targetCamPos.copy(_entryPos).lerp(_roomThresholdPos, atriumT);
            _targetLookAt.copy(_entryLook).lerp(_roomThresholdLook, atriumT);
          } else {
            _targetCamPos.copy(_entryPos);
            _targetLookAt.copy(_entryLook);
          }
        } else {
          // Sequential Developer Room Tour with Wall Frame Project Zooming
          const focusedRoom = builtRooms[activeTour.activeRoomIndex];
          if (focusedRoom) {
            const rx = focusedRoom.anchorGroup.position.x;
            const rz = focusedRoom.anchorGroup.position.z;
            const fwd = focusedRoom.worldForward;
            const baseDist = (focusedRoom.profile.role === 'admin' ? 8.0 : 6.6) * aspectScale;

            _roomThresholdPos.set(rx + fwd.x * baseDist, 1.95, rz + fwd.z * baseDist);
            _roomThresholdLook.set(rx, 0.75, rz);

            const projCount = focusedRoom.profile.projects.length;
            const rp = activeTour.roomProgress;

            if (projCount === 0) {
              // Orbit gently across empty themed studio, offset left so side info card stays clear
              _camRight.set(fwd.z, 0, -fwd.x).normalize();
              const pan = (rp - 0.5) * 2.2;
              const emptyShift = isPortrait ? 0 : 0.9;
              _targetCamPos.copy(_roomThresholdPos).addScaledVector(_camRight, emptyShift + pan * 0.4);
              _targetLookAt.copy(_roomThresholdLook).addScaledVector(_camRight, emptyShift);
            } else if (rp < 0.14) {
              // Glide smoothly into room threshold
              const arriveT = smoothstep01(rp / 0.14);
              _entryPos.set(rx + fwd.x * (baseDist + 3.2), 2.75, rz + fwd.z * (baseDist + 3.2));
              _targetCamPos.copy(_entryPos).lerp(_roomThresholdPos, arriveT);
              _targetLookAt.copy(_roomThresholdLook);
            } else if (rp < 0.92) {
              // Zoom sequentially onto each wall-mounted framed project display
              const frameIdx = Math.min(
                activeTour.activeProjectIndex,
                Math.max(focusedRoom.wallFrames.length - 1, 0),
              );
              const anchor = focusedRoom.wallFrames[frameIdx];
              if (anchor) {
                // Shift focus right so the zoomed 3D wall frame lands left-of-center alongside the right Project Details panel
                _camRight.set(anchor.worldNormal.z, 0, -anchor.worldNormal.x).normalize();
                const zoomDist = (focusedRoom.profile.role === 'admin' ? 3.25 : 2.62) * aspectScale;
                const pushPull = (1 - smoothstep01(activeTour.projectProgress / 0.36)) * 1.1;

                _frameCamLook.copy(anchor.worldPos).addScaledVector(_camRight, sideShift);
                _frameCamPos
                  .copy(_frameCamLook)
                  .addScaledVector(anchor.worldNormal, zoomDist + pushPull);
                _frameCamPos.y = anchor.worldPos.y + 0.12;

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
              // Pull back cleanly ready to glide to the next developer room
              const exitT = smoothstep01((rp - 0.92) / 0.08);
              const lastFrameIdx = Math.min(
                Math.max(projCount - 1, 0),
                Math.max(focusedRoom.wallFrames.length - 1, 0),
              );
              const anchor = focusedRoom.wallFrames[lastFrameIdx];
              if (anchor) {
                _camRight.set(anchor.worldNormal.z, 0, -anchor.worldNormal.x).normalize();
                const zoomDist = (focusedRoom.profile.role === 'admin' ? 3.25 : 2.62) * aspectScale;
                _frameCamLook.copy(anchor.worldPos).addScaledVector(_camRight, sideShift);
                _frameCamPos.copy(_frameCamLook).addScaledVector(anchor.worldNormal, zoomDist);
                _frameCamPos.y = anchor.worldPos.y + 0.12;
                _targetCamPos.copy(_frameCamPos).lerp(_roomThresholdPos, exitT);
                _targetLookAt.copy(_frameCamLook).lerp(_roomThresholdLook, exitT);
              } else {
                _targetCamPos.copy(_roomThresholdPos);
                _targetLookAt.copy(_roomThresholdLook);
              }
            }
          }
        }

        const camRate = 4.2;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, camRate, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, camRate, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, camRate, delta);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLookAt.x, 4.8, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLookAt.y, 4.8, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLookAt.z, 4.8, delta);
      }

      // Slide the rendered view up in portrait room views so the subject clears the bottom sheet.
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

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', updateScrollMetrics);

      island.disposableTextures.forEach((t) => t.dispose());
      hq.disposableTextures.forEach((t) => t.dispose());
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
          alt="Team Terminators Office HQ"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B1120]/60 via-[#0B1120]/75 to-[#0B1120]" />
      </div>
    );
  }

  return <div ref={mountRef} className="fixed inset-0 z-0 h-full w-full" />;
}
