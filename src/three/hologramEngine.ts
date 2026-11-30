import * as THREE from 'three';

export interface HologramController {
  group: THREE.Group;
  setTarget: (
    originWorld: THREE.Vector3,
    imageUrl: string,
    accentHex: string,
    anisotropy: number
  ) => void;
  hide: () => void;
  update: (delta: number, elapsed: number, camera: THREE.Camera) => boolean;
  isActive: () => boolean;
  getInteractiveMesh: () => THREE.Mesh;
  dispose: () => void;
}

const BEAM_VERTEX_SHADER = `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const BEAM_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uProgress;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - abs(dot(viewDir, vNormal)), 1.4);

    // Vertical fade from emitter up to floating plate
    float vertFade = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));

    // Upward flowing holographic scan bands
    float scan = sin((vUv.y * 28.0) - uTime * 4.5) * 0.5 + 0.5;
    float rays = sin(vUv.x * 32.0 + uTime * 0.8) * 0.5 + 0.5;

    float alpha = vertFade * (0.28 + 0.35 * fresnel) * (0.65 + 0.35 * scan) * (0.75 + 0.25 * rays) * uProgress;
    vec3 col = mix(uColor, vec3(0.85, 0.98, 1.0), fresnel * 0.45);

    gl_FragColor = vec4(col, alpha * 0.58);
  }
`;

const HOLO_OVERLAY_VERTEX = `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const HOLO_OVERLAY_FRAGMENT = `
  uniform float uTime;
  uniform float uProgress;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    // Crisp glowing edge border
    float edgeX = min(vUv.x, 1.0 - vUv.x);
    float edgeY = min(vUv.y, 1.0 - vUv.y);
    float edgeDist = min(edgeX, edgeY);
    float border = 1.0 - smoothstep(0.0, 0.032, edgeDist);

    // Subtle moving scanline across glass surface (kept light so photo stays vivid)
    float scanline = sin(vUv.y * 140.0 - uTime * 3.2) * 0.5 + 0.5;
    float sweep = smoothstep(0.08, 0.0, abs(fract(vUv.y - uTime * 0.32) - 0.5));

    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - abs(dot(viewDir, vNormal)), 2.2);

    float alpha = (border * 0.85 + scanline * 0.045 + sweep * 0.16 + fresnel * 0.18) * uProgress;
    vec3 col = mix(uColor, vec3(0.9, 0.99, 1.0), border * 0.5 + sweep * 0.5);
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createHologramController(scene: THREE.Scene): HologramController {
  const rootGroup = new THREE.Group();
  rootGroup.visible = false;
  scene.add(rootGroup);

  const textureLoader = new THREE.TextureLoader();
  const loadedTextures = new Map<string, THREE.Texture>();

  const currentOrigin = new THREE.Vector3(0, 0.2, 0);
  const accentColor = new THREE.Color('#22d3ee');
  let targetProgress = 0;
  let progress = 0;
  let active = false;

  // 1. Page Emitter Ring (stays at page origin)
  const emitterGroup = new THREE.Group();
  rootGroup.add(emitterGroup);

  const emitterRingGeo = new THREE.RingGeometry(0.46, 0.54, 48);
  emitterRingGeo.rotateX(-Math.PI / 2);
  const emitterRingMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const emitterRing = new THREE.Mesh(emitterRingGeo, emitterRingMat);
  emitterGroup.add(emitterRing);

  const innerReticleGeo = new THREE.RingGeometry(0.28, 0.31, 32, 1, 0, Math.PI * 1.4);
  innerReticleGeo.rotateX(-Math.PI / 2);
  const innerReticleMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const innerReticle = new THREE.Mesh(innerReticleGeo, innerReticleMat);
  innerReticle.position.y = 0.005;
  emitterGroup.add(innerReticle);

  // 2. Volumetric Projection Beam Cone
  const beamHeight = 2.05;
  const beamGeo = new THREE.CylinderGeometry(1.22, 0.44, beamHeight, 48, 1, true);
  beamGeo.translate(0, beamHeight / 2, 0);
  const beamMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uColor: { value: new THREE.Color('#22d3ee') },
    },
    vertexShader: BEAM_VERTEX_SHADER,
    fragmentShader: BEAM_FRAGMENT_SHADER,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.renderOrder = 2;
  emitterGroup.add(beamMesh);

  // 3. Rising Light Particles inside Beam
  const particleCount = 48;
  const particlePositions = new Float32Array(particleCount * 3);
  const particleSeeds = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    particleSeeds[i * 3] = Math.random(); // phase
    particleSeeds[i * 3 + 1] = Math.random() * Math.PI * 2; // angle
    particleSeeds[i * 3 + 2] = 0.25 + Math.random() * 0.75; // radial factor
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  const particleMat = new THREE.PointsMaterial({
    color: 0x7dd3fc,
    size: 0.055,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  emitterGroup.add(particles);

  // 4. Floating Holographic Photo Display Assembly
  const displayGroup = new THREE.Group();
  rootGroup.add(displayGroup);

  const photoW = 2.55;
  const photoH = 1.91; // 4:3 exact aspect ratio

  // Real photograph plane
  const photoGeo = new THREE.PlaneGeometry(photoW, photoH);
  const photoMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    side: THREE.DoubleSide,
  });
  const photoMesh = new THREE.Mesh(photoGeo, photoMat);
  photoMesh.renderOrder = 3;
  displayGroup.add(photoMesh);

  // Holographic scanline & Fresnel glass overlay slightly in front
  const overlayGeo = new THREE.PlaneGeometry(photoW + 0.06, photoH + 0.06);
  const overlayMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uColor: { value: new THREE.Color('#22d3ee') },
    },
    vertexShader: HOLO_OVERLAY_VERTEX,
    fragmentShader: HOLO_OVERLAY_FRAGMENT,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const overlayMesh = new THREE.Mesh(overlayGeo, overlayMat);
  overlayMesh.position.z = 0.015;
  overlayMesh.renderOrder = 4;
  displayGroup.add(overlayMesh);

  // Translucent 3D holographic depth ghost plane behind photo
  const backPlaneGeo = new THREE.PlaneGeometry(photoW + 0.12, photoH + 0.12);
  const backPlaneMat = new THREE.MeshBasicMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const backPlaneMesh = new THREE.Mesh(backPlaneGeo, backPlaneMat);
  backPlaneMesh.position.z = -0.08;
  displayGroup.add(backPlaneMesh);

  // 4 Metallic/Emissive Corner Framing Brackets
  const bracketMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.9,
    metalness: 0.7,
    roughness: 0.25,
  });
  const bracketArmH = new THREE.BoxGeometry(0.28, 0.035, 0.04);
  const bracketArmV = new THREE.BoxGeometry(0.035, 0.28, 0.04);
  const bracketOffsets = [
    [-photoW / 2 - 0.04, photoH / 2 + 0.04, 1, -1],
    [photoW / 2 + 0.04, photoH / 2 + 0.04, -1, -1],
    [-photoW / 2 - 0.04, -photoH / 2 - 0.04, 1, 1],
    [photoW / 2 + 0.04, -photoH / 2 - 0.04, -1, 1],
  ];
  bracketOffsets.forEach(([bx, by, sx, sy]) => {
    const hArm = new THREE.Mesh(bracketArmH, bracketMat);
    hArm.position.set(bx + sx * 0.12, by, 0.02);
    const vArm = new THREE.Mesh(bracketArmV, bracketMat);
    vArm.position.set(bx, by + sy * 0.12, 0.02);
    displayGroup.add(hArm, vArm);
  });

  // Orbiting telemetry rings under the floating hologram
  const orbitRing1Geo = new THREE.TorusGeometry(0.88, 0.012, 12, 64);
  orbitRing1Geo.rotateX(Math.PI / 2);
  const orbitRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const orbitRing1 = new THREE.Mesh(orbitRing1Geo, orbitRingMat);
  orbitRing1.position.y = -photoH / 2 - 0.24;
  displayGroup.add(orbitRing1);

  const orbitRing2Geo = new THREE.TorusGeometry(0.64, 0.01, 12, 48);
  orbitRing2Geo.rotateX(Math.PI / 2.2);
  const orbitRing2 = new THREE.Mesh(orbitRing2Geo, innerReticleMat);
  orbitRing2.position.y = -photoH / 2 - 0.34;
  displayGroup.add(orbitRing2);

  // Reusable math objects (zero GC in loop)
  const _targetPos = new THREE.Vector3();
  const _lookPos = new THREE.Vector3();

  function setTarget(
    originWorld: THREE.Vector3,
    imageUrl: string,
    accentHex: string,
    anisotropy: number
  ) {
    currentOrigin.copy(originWorld);
    accentColor.set(accentHex);

    emitterRingMat.color.copy(accentColor);
    beamMat.uniforms.uColor.value.copy(accentColor);
    overlayMat.uniforms.uColor.value.copy(accentColor);
    bracketMat.color.copy(accentColor);
    bracketMat.emissive.copy(accentColor);
    orbitRingMat.color.copy(accentColor);
    particleMat.color.copy(accentColor);

    const cachedTex = loadedTextures.get(imageUrl);
    if (cachedTex) {
      photoMat.map = cachedTex;
      photoMat.needsUpdate = true;
    } else {
      textureLoader.load(imageUrl, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = anisotropy;
        loadedTextures.set(imageUrl, tex);
        photoMat.map = tex;
        photoMat.needsUpdate = true;
      });
    }

    // Start emergence from page surface
    if (!active) {
      progress = 0.05;
    } else {
      progress = 0.25;
    }
    targetProgress = 1;
    active = true;
    rootGroup.visible = true;
  }

  function hide() {
    targetProgress = 0;
    active = false;
  }

  function update(delta: number, elapsed: number, camera: THREE.Camera): boolean {
    if (!rootGroup.visible && targetProgress === 0) return false;

    const prev = progress;
    progress = THREE.MathUtils.damp(progress, targetProgress, 7.5, delta);

    if (targetProgress === 0 && progress < 0.015) {
      progress = 0;
      rootGroup.visible = false;
      return false;
    }

    // Position emitter at exact touched point on page
    emitterGroup.position.copy(currentOrigin);
    emitterRing.scale.setScalar(0.5 + progress * 0.5);
    innerReticle.rotation.y = elapsed * 1.4;
    emitterRing.rotation.y = -elapsed * 0.7;

    // Update shader uniforms
    beamMat.uniforms.uTime.value = elapsed;
    beamMat.uniforms.uProgress.value = progress;
    overlayMat.uniforms.uTime.value = elapsed;
    overlayMat.uniforms.uProgress.value = progress;

    // Update rising particle positions
    const posAttr = particleGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < particleCount; i++) {
      const phase = particleSeeds[i * 3];
      const angle = particleSeeds[i * 3 + 1] + elapsed * 0.55;
      const radial = particleSeeds[i * 3 + 2];
      const t = (phase + elapsed * 0.36) % 1;
      const y = t * beamHeight * progress;
      const r = THREE.MathUtils.lerp(0.32, 1.05, t) * radial;
      posAttr.setXYZ(i, Math.cos(angle) * r, y, Math.sin(angle) * r);
    }
    posAttr.needsUpdate = true;
    particleMat.opacity = progress * 0.85;

    // Levitate floating photo smoothly above the page
    const floatBob = Math.sin(elapsed * 2.1) * 0.055;
    _targetPos.set(
      currentOrigin.x * 0.72,
      currentOrigin.y + 2.38 * progress + floatBob * progress,
      currentOrigin.z * 0.75 + 0.15
    );
    displayGroup.position.copy(_targetPos);

    const scale = 0.25 + 0.75 * progress;
    displayGroup.scale.setScalar(scale);

    photoMat.opacity = Math.min(1, progress * 1.15);
    backPlaneMat.opacity = 0.15 * progress;
    orbitRingMat.opacity = 0.55 * progress;

    // Gentle camera-facing billboard tilt (preserves 3D depth feel)
    _lookPos.set(camera.position.x * 0.45, displayGroup.position.y + 0.15, camera.position.z);
    displayGroup.lookAt(_lookPos);

    orbitRing1.rotation.z = elapsed * 0.65;
    orbitRing2.rotation.z = -elapsed * 0.95;

    return active || Math.abs(progress - prev) > 0.0005;
  }

  function dispose() {
    emitterRingGeo.dispose();
    emitterRingMat.dispose();
    innerReticleGeo.dispose();
    innerReticleMat.dispose();
    beamGeo.dispose();
    beamMat.dispose();
    particleGeo.dispose();
    particleMat.dispose();
    photoGeo.dispose();
    photoMat.dispose();
    overlayGeo.dispose();
    overlayMat.dispose();
    backPlaneGeo.dispose();
    backPlaneMat.dispose();
    bracketArmH.dispose();
    bracketArmV.dispose();
    bracketMat.dispose();
    orbitRing1Geo.dispose();
    orbitRing2Geo.dispose();
    orbitRingMat.dispose();
    loadedTextures.forEach((t) => t.dispose());
    scene.remove(rootGroup);
  }

  return {
    group: rootGroup,
    setTarget,
    hide,
    update,
    isActive: () => active,
    getInteractiveMesh: () => photoMesh,
    dispose,
  };
}
