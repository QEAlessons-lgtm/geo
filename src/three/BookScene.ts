import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BOOK_SPREADS, type BookSpread, type HologramHotspot } from '../data/oceaniaLesson';
import {
  createCompassDialTexture,
  createCoverTexture,
  createGlobeTexture,
  createLeftPageTexture,
  createRightPageTexture,
  createWoodDeskTexture,
  drawLeftPageCanvas,
  drawRightPageCanvas,
  preloadImage,
} from './bookTextures';
import { createHologramController } from './hologramEngine';
import { soundFX } from './soundEffects';

export interface BookSceneCallbacks {
  onSpreadChange: (spreadIndex: number) => void;
  onHotspotSelect: (hotspot: HologramHotspot | null) => void;
  onWebGLContextError: (msg: string) => void;
}

export interface BookSceneAPI {
  goToSpread: (index: number) => void;
  activateHotspotById: (hotspotId: string) => void;
  clearHologram: () => void;
  resetCamera: () => void;
  setReadingZoom: (reading: boolean) => void;
  dispose: () => void;
}

// Reusable math helpers outside render loop (zero GC)
const _pointerNdc = new THREE.Vector2();
const _worldOrigin = new THREE.Vector3();
const _defaultCamPos = new THREE.Vector3(0, 5.1, 6.2);
const _defaultTarget = new THREE.Vector3(0, 0.45, 0.1);
const _readingCamPos = new THREE.Vector3(0, 4.35, 3.65);
const _readingTarget = new THREE.Vector3(0, 0.22, 0.15);
const _hologramCamPos = new THREE.Vector3(0, 4.4, 6.8);
const _hologramTargetLeft = new THREE.Vector3(-0.55, 1.15, 0.05);
const _hologramTargetRight = new THREE.Vector3(-0.15, 1.15, 0.05);

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export function mountBookScene(
  container: HTMLElement,
  callbacks: BookSceneCallbacks
): BookSceneAPI {
  const isSoftwareGl = detectSoftwareGl();

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#08101c');
  scene.fog = new THREE.FogExp2('#08101c', 0.036);

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
  camera.position.copy(_defaultCamPos);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';

  container.appendChild(renderer.domElement);

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // Studio environment map for realistic brass & cover sheen
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmremGenerator.dispose();

  // 3-Point Warm/Cool Studio Lighting
  const hemiLight = new THREE.HemisphereLight(0xbbe6ff, 0x1e1812, 0.72);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.1);
  keyLight.position.set(4.8, 8.5, 5.2);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 22;
  keyLight.shadow.camera.left = -6;
  keyLight.shadow.camera.right = 6;
  keyLight.shadow.camera.top = 6;
  keyLight.shadow.camera.bottom = -6;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
  rimLight.position.set(-5.5, 4.5, -5.0);
  scene.add(rimLight);

  // Dynamic cyan light emitted by active hologram onto the open pages
  const hologramLight = new THREE.PointLight(0x22d3ee, 0, 7, 1.5);
  hologramLight.position.set(-1.5, 1.8, 0.5);
  scene.add(hologramLight);

  // OrbitControls
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(_defaultTarget);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.minDistance = 3.8;
  controls.maxDistance = 12.5;
  controls.minPolarAngle = 0.22;
  controls.maxPolarAngle = Math.PI / 2 - 0.14;
  controls.enablePan = false;

  // --- Desk & Grounding ---
  const deskGroup = new THREE.Group();
  scene.add(deskGroup);

  const woodTex = createWoodDeskTexture(maxAnisotropy);
  const deskMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.72,
    metalness: 0.08,
  });
  const deskMesh = new THREE.Mesh(new THREE.BoxGeometry(22, 0.4, 14), deskMat);
  deskMesh.position.y = -0.2;
  deskMesh.receiveShadow = true;
  deskGroup.add(deskMesh);

  // Brass inlay border on desk
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.88,
    roughness: 0.22,
  });
  const deskTrim = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.02, 7.6), new THREE.MeshStandardMaterial({
    color: 0x16110d,
    roughness: 0.85,
    metalness: 0.05,
  }));
  deskTrim.position.set(0, 0.005, 0);
  deskTrim.receiveShadow = true;
  deskGroup.add(deskTrim);

  // --- 3D Brass Explorer's Compass (Composite 5-part prop) ---
  const compassGroup = new THREE.Group();
  compassGroup.position.set(-4.35, 0.02, 1.45);
  compassGroup.rotation.y = 0.32;
  scene.add(compassGroup);

  const compassBase = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.14, 36), brassMat);
  compassBase.position.y = 0.07;
  compassBase.castShadow = true;
  compassBase.receiveShadow = true;
  compassGroup.add(compassBase);

  const compassDialTex = createCompassDialTexture(maxAnisotropy);
  const compassDial = new THREE.Mesh(
    new THREE.CircleGeometry(0.53, 36).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: compassDialTex, roughness: 0.45, metalness: 0.1 })
  );
  compassDial.position.y = 0.145;
  compassGroup.add(compassDial);

  const compassBezel = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.045, 14, 36).rotateX(Math.PI / 2), brassMat);
  compassBezel.position.y = 0.15;
  compassBezel.castShadow = true;
  compassGroup.add(compassBezel);

  const compassGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.53, 0.53, 0.02, 32),
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: isSoftwareGl ? 0.25 : 0.3,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
    })
  );
  compassGlass.position.y = 0.17;
  compassGroup.add(compassGlass);

  const compassRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.024, 10, 24), brassMat);
  compassRing.position.set(0, 0.12, -0.72);
  compassRing.rotation.x = Math.PI / 2;
  compassGroup.add(compassRing);

  // --- 3D Terrestrial Globe on Brass Cradle (Composite 5-part prop) ---
  const globeGroup = new THREE.Group();
  globeGroup.position.set(4.35, 0.02, -1.05);
  scene.add(globeGroup);

  const lathePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.55, 0.0),
    new THREE.Vector2(0.52, 0.08),
    new THREE.Vector2(0.22, 0.14),
    new THREE.Vector2(0.14, 0.42),
    new THREE.Vector2(0.22, 0.46),
    new THREE.Vector2(0.0, 0.46),
  ];
  const globeStand = new THREE.Mesh(
    new THREE.LatheGeometry(lathePts, 28),
    new THREE.MeshStandardMaterial({ color: 0x3b2616, roughness: 0.52, metalness: 0.1 })
  );
  globeStand.castShadow = true;
  globeStand.receiveShadow = true;
  globeGroup.add(globeStand);

  const globeMeridian = new THREE.Mesh(
    new THREE.TorusGeometry(0.92, 0.032, 12, 48, Math.PI * 1.15),
    brassMat
  );
  globeMeridian.position.set(0, 1.38, 0);
  globeMeridian.rotation.z = -Math.PI * 0.58;
  globeMeridian.castShadow = true;
  globeGroup.add(globeMeridian);

  const globeTiltGroup = new THREE.Group();
  globeTiltGroup.position.set(0, 1.38, 0);
  globeTiltGroup.rotation.z = 0.41; // 23.5 deg Earth axial tilt
  globeGroup.add(globeTiltGroup);

  const globeTex = createGlobeTexture(maxAnisotropy);
  const globeSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.80, 36, 24),
    new THREE.MeshStandardMaterial({ map: globeTex, roughness: 0.48, metalness: 0.08 })
  );
  globeSphere.castShadow = true;
  globeSphere.rotation.y = -Math.PI * 0.85; // Face Oceania toward viewer
  globeTiltGroup.add(globeSphere);

  const globeAxisPin = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.88, 12), brassMat);
  globeTiltGroup.add(globeAxisPin);

  // --- Composite 3D Interactive Book ---
  const bookGroup = new THREE.Group();
  bookGroup.position.set(-1.55, 0.03, 0.1);
  scene.add(bookGroup);

  const pageW = 3.0;
  const pageH = 4.0;
  const coverW = 3.16;
  const coverH = 4.2;
  const coverThick = 0.07;
  const halfStack = 0.14;

  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x0b223f,
    roughness: 0.55,
    metalness: 0.18,
  });

  const paperEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xe6dcc5,
    roughness: 0.86,
    metalness: 0.02,
  });

  // Right hardcover board (stationary base)
  const rightBoard = new THREE.Mesh(new THREE.BoxGeometry(coverW, coverThick, coverH), leatherMat);
  rightBoard.position.set(coverW / 2 + 0.04, coverThick / 2, 0);
  rightBoard.castShadow = true;
  rightBoard.receiveShadow = true;
  bookGroup.add(rightBoard);

  // Gold corner accents on right board
  const cornerGeo = new THREE.BoxGeometry(0.24, coverThick + 0.015, 0.24);
  const rCorner1 = new THREE.Mesh(cornerGeo, brassMat);
  rCorner1.position.set(coverW - 0.06, coverThick / 2, -coverH / 2 + 0.1);
  const rCorner2 = new THREE.Mesh(cornerGeo, brassMat);
  rCorner2.position.set(coverW - 0.06, coverThick / 2, coverH / 2 - 0.1);
  bookGroup.add(rCorner1, rCorner2);

  // Right page block stack
  const rightStack = new THREE.Mesh(new THREE.BoxGeometry(pageW, halfStack, pageH), paperEdgeMat);
  rightStack.position.set(pageW / 2 + 0.06, coverThick + halfStack / 2, 0);
  rightStack.castShadow = true;
  rightStack.receiveShadow = true;
  bookGroup.add(rightStack);

  // Right readable page plane
  const rightPageGeo = new THREE.PlaneGeometry(pageW, pageH);
  rightPageGeo.rotateX(-Math.PI / 2);
  const rightPageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.02,
  });
  const rightPageMesh = new THREE.Mesh(rightPageGeo, rightPageMat);
  rightPageMesh.position.set(pageW / 2 + 0.06, coverThick + halfStack + 0.004, 0);
  rightPageMesh.receiveShadow = true;
  bookGroup.add(rightPageMesh);

  // Spine hinge cylinder
  const spineMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.21, coverH, 24, 1, false, 0, Math.PI),
    leatherMat
  );
  spineMesh.rotation.x = Math.PI / 2;
  spineMesh.rotation.z = Math.PI / 2;
  spineMesh.position.set(0, coverThick + halfStack, 0);
  spineMesh.castShadow = true;
  bookGroup.add(spineMesh);

  // Left Cover & Left Page Pivot (swings closed <-> open around spine)
  const coverPivot = new THREE.Group();
  coverPivot.position.set(0, coverThick + halfStack, 0);
  bookGroup.add(coverPivot);

  const leftBoard = new THREE.Mesh(new THREE.BoxGeometry(coverW, coverThick, coverH), leatherMat);
  leftBoard.position.set(-coverW / 2 - 0.04, -halfStack - coverThick / 2, 0);
  leftBoard.castShadow = true;
  leftBoard.receiveShadow = true;
  coverPivot.add(leftBoard);

  // Outer cover artwork (faces +Y when coverPivot.rotation.z = -Math.PI closed)
  const coverArtTex = createCoverTexture(maxAnisotropy);
  const coverArtGeo = new THREE.PlaneGeometry(coverW - 0.04, coverH - 0.04);
  coverArtGeo.rotateX(Math.PI / 2);
  coverArtGeo.rotateY(Math.PI);
  const coverArtMat = new THREE.MeshStandardMaterial({
    map: coverArtTex,
    roughness: 0.45,
    metalness: 0.16,
  });
  const coverArtMesh = new THREE.Mesh(coverArtGeo, coverArtMat);
  coverArtMesh.position.set(-coverW / 2 - 0.04, -halfStack - coverThick - 0.003, 0);
  coverPivot.add(coverArtMesh);

  // Left page block stack
  const leftStack = new THREE.Mesh(new THREE.BoxGeometry(pageW, halfStack, pageH), paperEdgeMat);
  leftStack.position.set(-pageW / 2 - 0.06, -halfStack / 2, 0);
  leftStack.castShadow = true;
  leftStack.receiveShadow = true;
  coverPivot.add(leftStack);

  // Left interactive page plane (with real photo plates & map)
  const leftPageGeo = new THREE.PlaneGeometry(pageW, pageH);
  leftPageGeo.rotateX(-Math.PI / 2);
  const leftPageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.80,
    metalness: 0.02,
  });
  const leftPageMesh = new THREE.Mesh(leftPageGeo, leftPageMat);
  leftPageMesh.position.set(-pageW / 2 - 0.06, 0.004, 0);
  leftPageMesh.receiveShadow = true;
  coverPivot.add(leftPageMesh);

  // Glowing interactive hotspot highlight frames on left page
  const hotspotHighlightGroup = new THREE.Group();
  coverPivot.add(hotspotHighlightGroup);
  const hotspotPads: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    hotspot: HologramHotspot;
  }> = [];

  // Animated 3D Turning Page Mesh (vertex bend during flip)
  const flipGeo = new THREE.PlaneGeometry(pageW, pageH, 24, 8);
  flipGeo.translate(pageW / 2, 0, 0);
  flipGeo.rotateX(-Math.PI / 2);
  const flipBasePositions = new Float32Array(flipGeo.attributes.position.array);
  const flipMat = new THREE.MeshStandardMaterial({
    color: 0xf6eedb,
    roughness: 0.82,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const flipMesh = new THREE.Mesh(flipGeo, flipMat);
  flipMesh.position.set(0.05, coverThick + halfStack + 0.015, 0);
  flipMesh.visible = false;
  flipMesh.castShadow = true;
  bookGroup.add(flipMesh);

  // Decorative silk bookmark ribbon extending from spine
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.65,
    metalness: 0.05,
  });
  const ribbonMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.65), ribbonMat);
  ribbonMesh.position.set(0.0, coverThick + 0.02, coverH / 2 + 0.24);
  ribbonMesh.rotation.x = 0.05;
  ribbonMesh.castShadow = true;
  bookGroup.add(ribbonMesh);

  // Hologram projection controller
  const hologram = createHologramController(scene);

  // Glowing interactive hotspot highlight frames on right page too
  const rightHotspotHighlightGroup = new THREE.Group();
  bookGroup.add(rightHotspotHighlightGroup);

  // Texture caches per spread
  const rightTextures = new Map<number, { texture: THREE.CanvasTexture; canvas: HTMLCanvasElement }>();
  const leftTextures = new Map<number, { texture: THREE.CanvasTexture; canvas: HTMLCanvasElement }>();

  function ensureSpreadTextures(spread: BookSpread) {
    if (spread.id === 0) return;
    if (!rightTextures.has(spread.id)) {
      rightTextures.set(spread.id, createRightPageTexture(spread, maxAnisotropy));
    }
    if (!leftTextures.has(spread.id)) {
      leftTextures.set(spread.id, createLeftPageTexture(spread, maxAnisotropy));
    }
  }

  // Preload all real generated photos and refresh both page canvases once loaded
  const uniqueUrls = Array.from(
    new Set(BOOK_SPREADS.flatMap((s) => s.hotspots.map((h) => h.imageUrl)))
  );
  uniqueUrls.forEach((url) => {
    preloadImage(url)
      .then(() => {
        BOOK_SPREADS.forEach((spread) => {
          const leftEntry = leftTextures.get(spread.id);
          if (leftEntry && spread.hotspots.some((h) => h.pageSide === 'left' && h.imageUrl === url)) {
            drawLeftPageCanvas(leftEntry.canvas, spread);
            leftEntry.texture.needsUpdate = true;
            requestRender();
          }
          const rightEntry = rightTextures.get(spread.id);
          if (rightEntry && spread.hotspots.some((h) => h.pageSide === 'right' && h.imageUrl === url)) {
            drawRightPageCanvas(rightEntry.canvas, spread);
            rightEntry.texture.needsUpdate = true;
            requestRender();
          }
        });
      })
      .catch(() => {});
  });

  // --- Scene State ---
  let currentSpreadIdx = 0;
  let coverClosedProgress = 1; // 1 = closed (-Math.PI), 0 = open (0)
  let targetCoverClosed = 1;
  let flipActive = false;
  let flipProgress = 0;
  let flipDirection = 1; // 1 forward, -1 backward
  let activeHotspotId: string | null = null;
  let hoveredHotspotId: string | null = null;
  let cameraTransitionActive = false;
  const desiredCamPos = _defaultCamPos.clone();
  const desiredTarget = _defaultTarget.clone();

  function rebuildHotspotPads(spread: BookSpread) {
    [hotspotHighlightGroup, rightHotspotHighlightGroup].forEach((grp) => {
      while (grp.children.length > 0) {
        const child = grp.children[0] as THREE.Mesh;
        grp.remove(child);
        child.geometry.dispose();
        (child.material as THREE.Material).dispose();
      }
    });
    hotspotPads.length = 0;

    if (spread.id === 0) return;

    spread.hotspots.forEach((hotspot) => {
      const isRight = hotspot.pageSide === 'right';
      const padW = hotspot.rect.w * pageW + 0.05;
      const padH = hotspot.rect.h * pageH + 0.12;
      const uCenter = hotspot.rect.x + hotspot.rect.w / 2;
      const vCenter = 1 - (hotspot.rect.y + hotspot.rect.h / 2);
      const localX = (isRight ? pageW / 2 + 0.06 : -pageW / 2 - 0.06) + (uCenter - 0.5) * pageW;
      const localZ = (0.5 - vCenter) * pageH;
      const localY = isRight ? coverThick + halfStack + 0.01 : 0.01;

      const borderGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(padW, 0.008, padH));
      const padMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(hotspot.accentHex),
        transparent: true,
        opacity: 0.45,
      });
      const padMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(padW, padH).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(hotspot.accentHex),
          transparent: true,
          opacity: 0.08,
          depthWrite: false,
        })
      );
      padMesh.position.set(localX, localY, localZ);

      const borderLines = new THREE.LineSegments(borderGeo, padMat);
      padMesh.add(borderLines);
      (isRight ? rightHotspotHighlightGroup : hotspotHighlightGroup).add(padMesh);
      hotspotPads.push({ mesh: padMesh, mat: padMat, hotspot });
    });
  }

  function applySpreadTextures(idx: number) {
    const spread = BOOK_SPREADS[idx];
    if (!spread || spread.id === 0) return;
    ensureSpreadTextures(spread);
    rightPageMat.map = rightTextures.get(spread.id)?.texture || null;
    rightPageMat.needsUpdate = true;
    leftPageMat.map = leftTextures.get(spread.id)?.texture || null;
    leftPageMat.needsUpdate = true;
    rebuildHotspotPads(spread);
  }

  function computeHotspotWorldCenter(hotspot: HologramHotspot, out: THREE.Vector3) {
    const isRight = hotspot.pageSide === 'right';
    const uCenter = hotspot.rect.x + hotspot.rect.w / 2;
    const vCenter = 1 - (hotspot.rect.y + hotspot.rect.h / 2);
    const localX = (isRight ? pageW / 2 + 0.06 : -pageW / 2 - 0.06) + (uCenter - 0.5) * pageW;
    const localZ = (0.5 - vCenter) * pageH;
    const localY = isRight ? coverThick + halfStack + 0.015 : 0.015;
    out.set(localX, localY, localZ);
    const parent = isRight ? rightPageMesh.parent : leftPageMesh.parent;
    parent?.localToWorld(out);
    return out;
  }

  function triggerHotspot(hotspot: HologramHotspot) {
    if (currentSpreadIdx === 0) return;
    activeHotspotId = hotspot.id;
    computeHotspotWorldCenter(hotspot, _worldOrigin);
    hologram.setTarget(_worldOrigin, hotspot.imageUrl, hotspot.accentHex, maxAnisotropy);
    hologramLight.color.set(hotspot.accentHex);
    hologramLight.position.set(_worldOrigin.x, _worldOrigin.y + 1.8, _worldOrigin.z + 0.3);
    soundFX.playHologramActivate();
    callbacks.onHotspotSelect(hotspot);
    desiredCamPos.copy(_hologramCamPos);
    desiredTarget.copy(hotspot.pageSide === 'right' ? _hologramTargetRight : _hologramTargetLeft);
    cameraTransitionActive = true;
    requestRender();
  }

  function clearHologram() {
    if (!hologram.isActive() && !activeHotspotId) return;
    activeHotspotId = null;
    hologram.hide();
    soundFX.playHologramClose();
    callbacks.onHotspotSelect(null);
    desiredCamPos.copy(_defaultCamPos);
    desiredTarget.copy(_defaultTarget);
    cameraTransitionActive = true;
    requestRender();
  }

  function goToSpread(index: number) {
    const clamped = Math.max(0, Math.min(BOOK_SPREADS.length - 1, index));
    if (clamped === currentSpreadIdx) return;

    const prevIdx = currentSpreadIdx;
    currentSpreadIdx = clamped;
    clearHologram();

    if (clamped === 0) {
      targetCoverClosed = 1;
      soundFX.playPageTurn();
    } else {
      targetCoverClosed = 0;
      applySpreadTextures(clamped);
      if (prevIdx > 0) {
        flipDirection = clamped > prevIdx ? 1 : -1;
        flipProgress = 0;
        flipActive = true;
        flipMesh.visible = true;
      }
      soundFX.playPageTurn();
    }

    callbacks.onSpreadChange(clamped);
    requestRender();
  }

  function activateHotspotById(hotspotId: string) {
    const spread = BOOK_SPREADS[currentSpreadIdx];
    if (!spread) return;
    const found = spread.hotspots.find((h) => h.id === hotspotId);
    if (found) {
      if (activeHotspotId === found.id) {
        clearHologram();
      } else {
        triggerHotspot(found);
      }
    }
  }

  function getActiveHologramTarget() {
    if (!activeHotspotId) return _defaultTarget;
    const spread = BOOK_SPREADS[currentSpreadIdx];
    const spot = spread?.hotspots.find((h) => h.id === activeHotspotId);
    return spot?.pageSide === 'right' ? _hologramTargetRight : _hologramTargetLeft;
  }

  function resetCamera() {
    desiredCamPos.copy(activeHotspotId ? _hologramCamPos : _defaultCamPos);
    desiredTarget.copy(getActiveHologramTarget());
    cameraTransitionActive = true;
    requestRender();
  }

  function setReadingZoom(reading: boolean) {
    if (reading) {
      desiredCamPos.copy(_readingCamPos);
      desiredTarget.copy(_readingTarget);
    } else {
      desiredCamPos.copy(activeHotspotId ? _hologramCamPos : _defaultCamPos);
      desiredTarget.copy(getActiveHologramTarget());
    }
    cameraTransitionActive = true;
    requestRender();
  }

  // --- Raycasting (Distinguish Click/Tap from Orbit Drag) ---
  const raycaster = new THREE.Raycaster();
  let pointerDownX = 0;
  let pointerDownY = 0;
  let lastHoverCheck = 0;

  function updatePointerNdc(clientX: number, clientY: number) {
    const rect = renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  function onPointerDown(e: PointerEvent) {
    pointerDownX = e.clientX;
    pointerDownY = e.clientY;
  }

  function onPointerUp(e: PointerEvent) {
    const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
    if (dist > 8) return; // Was an orbit drag, not a tap/click

    updatePointerNdc(e.clientX, e.clientY);
    raycaster.setFromCamera(_pointerNdc, camera);

    // If book is closed, tapping cover opens Spread 1
    if (currentSpreadIdx === 0) {
      const coverHits = raycaster.intersectObjects([coverArtMesh, leftBoard], false);
      if (coverHits.length > 0) {
        goToSpread(1);
      }
      return;
    }

    // Check both left and right page photo hotspots
    const pageHits = raycaster.intersectObjects([leftPageMesh, rightPageMesh], false);
    if (pageHits.length > 0 && pageHits[0].uv) {
      const hitObj = pageHits[0].object;
      const side: 'left' | 'right' = hitObj === rightPageMesh ? 'right' : 'left';
      const uv = pageHits[0].uv;
      const canvasY = 1 - uv.y;
      const spread = BOOK_SPREADS[currentSpreadIdx];
      const hitHotspot = spread.hotspots.find(
        (h) =>
          h.pageSide === side &&
          uv.x >= h.rect.x - 0.02 &&
          uv.x <= h.rect.x + h.rect.w + 0.02 &&
          canvasY >= h.rect.y - 0.02 &&
          canvasY <= h.rect.y + h.rect.h + 0.08
      );
      if (hitHotspot) {
        if (activeHotspotId === hitHotspot.id) {
          clearHologram();
        } else {
          triggerHotspot(hitHotspot);
        }
        return;
      }
    }

    // Clicking active hologram toggles info/keeps it, clicking elsewhere on desk closes
    if (hologram.isActive()) {
      const holoHit = raycaster.intersectObject(hologram.getInteractiveMesh(), false);
      if (holoHit.length === 0 && pageHits.length === 0) {
        clearHologram();
      }
    }
  }

  function onPointerMove(e: PointerEvent) {
    const now = performance.now();
    if (now - lastHoverCheck < 45) return;
    lastHoverCheck = now;

    updatePointerNdc(e.clientX, e.clientY);
    raycaster.setFromCamera(_pointerNdc, camera);

    if (currentSpreadIdx === 0) {
      const coverHits = raycaster.intersectObjects([coverArtMesh, leftBoard], false);
      renderer.domElement.style.cursor = coverHits.length > 0 ? 'pointer' : 'grab';
      return;
    }

    const pageHits = raycaster.intersectObjects([leftPageMesh, rightPageMesh], false);
    let foundHover: string | null = null;
    if (pageHits.length > 0 && pageHits[0].uv) {
      const side: 'left' | 'right' = pageHits[0].object === rightPageMesh ? 'right' : 'left';
      const uv = pageHits[0].uv;
      const canvasY = 1 - uv.y;
      const spread = BOOK_SPREADS[currentSpreadIdx];
      const hit = spread.hotspots.find(
        (h) =>
          h.pageSide === side &&
          uv.x >= h.rect.x - 0.02 &&
          uv.x <= h.rect.x + h.rect.w + 0.02 &&
          canvasY >= h.rect.y - 0.02 &&
          canvasY <= h.rect.y + h.rect.h + 0.08
      );
      if (hit) foundHover = hit.id;
    }

    if (foundHover !== hoveredHotspotId) {
      hoveredHotspotId = foundHover;
      renderer.domElement.style.cursor = foundHover ? 'pointer' : 'grab';
      requestRender();
    }
  }

  controls.addEventListener('start', () => {
    cameraTransitionActive = false;
  });
  controls.addEventListener('change', () => {
    requestRender();
  });

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointermove', onPointerMove);

  function onContextLost(e: Event) {
    e.preventDefault();
    callbacks.onWebGLContextError('تم فقدان سياق الرسوميات ثلاثية الأبعاد.');
  }
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  // --- Resize Handling ---
  function onResize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    requestRender();
  }
  window.addEventListener('resize', onResize);

  // Pre-warm shaders on GPU
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // --- Animation & Coalesced Render Loop ---
  const clock = new THREE.Clock();
  let frameId = 0;
  let disposed = false;
  let renderScheduled = false;
  let continuousAnimating = false;

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      frameId = window.setTimeout(cb, 80);
      return;
    }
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

  function stepScene(delta: number, elapsed: number): boolean {
    let needsMore = false;

    // 1. Cover open/close damping & centering book
    const prevCover = coverClosedProgress;
    coverClosedProgress = THREE.MathUtils.damp(coverClosedProgress, targetCoverClosed, 6.2, delta);
    coverPivot.rotation.z = -Math.PI * coverClosedProgress;
    bookGroup.position.x = THREE.MathUtils.lerp(0, -1.55, coverClosedProgress);
    if (Math.abs(coverClosedProgress - prevCover) > 0.0008) needsMore = true;

    // 2. Curved 3D page-turn animation
    if (flipActive) {
      flipProgress += delta * 2.1;
      if (flipProgress >= 1) {
        flipActive = false;
        flipMesh.visible = false;
      } else {
        needsMore = true;
        const t = flipDirection > 0 ? flipProgress : 1 - flipProgress;
        const angle = -Math.PI * t;
        const posAttr = flipGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < posAttr.count; i++) {
          const bx = flipBasePositions[i * 3];
          const bz = flipBasePositions[i * 3 + 2];
          const normX = bx / pageW;
          const lift = Math.sin(normX * Math.PI) * Math.sin(t * Math.PI) * 0.55;
          const rx = bx * Math.cos(angle);
          const ry = -bx * Math.sin(angle) + lift;
          posAttr.setXYZ(i, rx, Math.max(0, ry), bz);
        }
        posAttr.needsUpdate = true;
        flipGeo.computeVertexNormals();
      }
    }

    // 3. Hotspot highlight pulse when hovered
    hotspotPads.forEach((pad) => {
      const isHovered = pad.hotspot.id === hoveredHotspotId;
      const isSelected = pad.hotspot.id === activeHotspotId;
      pad.mat.opacity = isSelected ? 0.95 : isHovered ? 0.85 : 0.35;
      (pad.mesh.material as THREE.MeshBasicMaterial).opacity = isSelected
        ? 0.22
        : isHovered
          ? 0.16
          : 0.06;
    });

    // 4. Hologram projection update
    const holoBusy = hologram.update(delta, elapsed, camera);
    hologramLight.intensity = hologram.isActive() ? 2.4 + Math.sin(elapsed * 3) * 0.3 : 0;
    if (holoBusy) needsMore = true;

    // 5. Camera smooth preset transition
    if (cameraTransitionActive) {
      camera.position.lerp(desiredCamPos, 1 - Math.exp(-5.5 * delta));
      controls.target.lerp(desiredTarget, 1 - Math.exp(-5.5 * delta));
      if (
        camera.position.distanceTo(desiredCamPos) < 0.02 &&
        controls.target.distanceTo(desiredTarget) < 0.02
      ) {
        cameraTransitionActive = false;
      } else {
        needsMore = true;
      }
    }

    // 6. Gentle globe rotation while hologram or scene animates
    globeSphere.rotation.y += delta * 0.08;

    controls.update();
    return needsMore;
  }

  function renderFrame() {
    if (disposed) return;
    renderScheduled = false;

    const delta = Math.min(clock.getDelta(), 0.08);
    const elapsed = clock.getElapsedTime();
    continuousAnimating = stepScene(delta, elapsed);

    renderer.render(scene, camera);

    const scheduleNext = () => {
      if (disposed) return;
      if (continuousAnimating || hologram.isActive()) {
        requestRender();
      }
    };

    if (isSoftwareGl) {
      afterDraw(scheduleNext);
    } else {
      scheduleNext();
    }
  }

  function requestRender() {
    if (disposed || renderScheduled) return;
    renderScheduled = true;
    frameId = requestAnimationFrame(renderFrame);
  }

  // Initial render
  requestRender();

  function dispose() {
    disposed = true;
    cancelAnimationFrame(frameId);
    clearTimeout(frameId);

    window.removeEventListener('resize', onResize);
    renderer.domElement.removeEventListener('pointerdown', onPointerDown);
    renderer.domElement.removeEventListener('pointerup', onPointerUp);
    renderer.domElement.removeEventListener('pointermove', onPointerMove);
    renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

    controls.dispose();
    hologram.dispose();

    rightTextures.forEach((e) => e.texture.dispose());
    leftTextures.forEach((e) => e.texture.dispose());
    coverArtTex.dispose();
    woodTex.dispose();
    compassDialTex.dispose();
    globeTex.dispose();
    envTex.dispose();

    scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    renderer.dispose();
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
  }

  return {
    goToSpread,
    activateHotspotById,
    clearHologram,
    resetCamera,
    setReadingZoom,
    dispose,
  };
}
