import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TextureBundle } from './ProceduralTextures';

export interface WorkshopLightingRig {
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  bayLights: THREE.PointLight[];
  updateAtmosphere: (dt: number) => void;
  setShadowsEnabled: (enabled: boolean) => void;
  dispose: () => void;
}

/** Creates a soft vertical + horizontal feathered volumetric god-ray gradient texture. */
function createSunbeamGradientTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const hGrad = ctx.createLinearGradient(0, 0, 256, 0);
  hGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.22, 'rgba(255,255,255,0.85)');
  hGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
  hGrad.addColorStop(0.78, 'rgba(255,255,255,0.85)');
  hGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.globalCompositeOperation = 'destination-in';
  const vGrad = ctx.createLinearGradient(0, 0, 0, 256);
  vGrad.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  vGrad.addColorStop(0.55, 'rgba(255,255,255,0.45)');
  vGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a rich procedural industrial HDRI-style lighting dome for PMREM reflections:
 * warm golden window portals (west), cool sky bounce (east), overhead fluorescent tubes,
 * and earthy warm concrete bounce floor — gives steel, chrome, and brass lifelike highlights.
 */
function buildWorkshopEnvScene(): THREE.Scene {
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x2d2a26);

  // Clone base RoomEnvironment structure for balanced wrap bounce
  env.add(new RoomEnvironment());

  const panelGeo = new THREE.PlaneGeometry(1, 1);

  // Overhead warm fluorescent tube banks
  const tubeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 4.1, 3.3) });
  for (const x of [-4, 4]) {
    for (const z of [-6, 0, 6]) {
      const m = new THREE.Mesh(panelGeo, tubeMat);
      m.position.set(x, 6.2, z);
      m.rotation.x = Math.PI / 2;
      m.scale.set(0.9, 3.6, 1);
      env.add(m);
    }
  }

  // West golden-hour window portals
  const sunWinMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(6.2, 4.8, 2.8) });
  for (const z of [-5, 0, 5]) {
    const w = new THREE.Mesh(panelGeo, sunWinMat);
    w.position.set(-9, 2.5, z);
    w.rotation.y = Math.PI / 2;
    w.scale.set(3.4, 2.4, 1);
    env.add(w);
  }

  // East cool sky fill portals
  const coolWinMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 2.6, 3.6) });
  for (const z of [-5, 5]) {
    const w = new THREE.Mesh(panelGeo, coolWinMat);
    w.position.set(9, 2.5, z);
    w.rotation.y = -Math.PI / 2;
    w.scale.set(3.2, 2.2, 1);
    env.add(w);
  }

  // Warm earthy workshop floor bounce
  const floorMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.32, 0.27, 0.22) });
  const floor = new THREE.Mesh(panelGeo, floorMat);
  floor.position.set(0, -1, 0);
  floor.rotation.x = -Math.PI / 2;
  floor.scale.set(24, 30, 1);
  env.add(floor);

  return env;
}

export function setupWorkshopLighting(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  textures: TextureBundle,
): WorkshopLightingRig {
  // 3. HDRI-style Multi-Portal PMREM Environment
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envScene = buildWorkshopEnvScene();
  const envTarget = pmremGenerator.fromScene(envScene, 0.032);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.88;
  pmremGenerator.dispose();

  // 5. Volumetric Fog / Atmosphere
  const bgColor = new THREE.Color(0xd9c29c);
  scene.background = bgColor;
  scene.fog = new THREE.FogExp2(0xd5be97, 0.02);

  // Warm golden skylight bounce vs deep cool-slate workshop floor bounce
  const hemiLight = new THREE.HemisphereLight(0xffedd0, 0x30363e, 0.82);
  hemiLight.position.set(0, 5.2, 0);
  scene.add(hemiLight);

  // 2. Soft Directional Golden Sunlight Shadows
  const sunLight = new THREE.DirectionalLight(0xffd594, 2.35);
  sunLight.position.set(-15, 9.2, 4.2);
  sunLight.target.position.set(1.2, 0.4, -0.5);
  scene.add(sunLight.target);

  sunLight.castShadow = !isSoftwareGl;
  const isTouchDevice =
    typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  const shadowSize = isSoftwareGl || isTouchDevice ? 1024 : 1536;
  sunLight.shadow.mapSize.set(shadowSize, shadowSize);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 40;
  sunLight.shadow.camera.left = -14;
  sunLight.shadow.camera.right = 14;
  sunLight.shadow.camera.top = 17;
  sunLight.shadow.camera.bottom = -17;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.022;
  sunLight.shadow.radius = 2.6;
  scene.add(sunLight);

  // Cool sky counter-rim light from east side for dual-tone metallic edge highlights
  const skyFill = new THREE.DirectionalLight(0xc2dcf5, 0.58);
  skyFill.position.set(12, 6.5, -5.0);
  skyFill.castShadow = false;
  scene.add(skyFill);

  // 4 warm overhead fluorescent task pools above the workbenches
  const bayLights: THREE.PointLight[] = [];
  const bayPositions: [number, number, number][] = [
    [-3.4, 3.6, 6.4],
    [3.4, 3.6, 3.2],
    [-3.4, 3.6, 0.0],
    [3.4, 3.6, -4.2],
  ];

  for (const [x, y, z] of bayPositions) {
    const pt = new THREE.PointLight(0xffe6bf, 10.5, 16, 1.65);
    pt.position.set(x, y, z);
    pt.castShadow = false;
    scene.add(pt);
    bayLights.push(pt);
  }

  // 5. Feathered Volumetric Golden Sunbeam Shafts (zero hard rectangular edges!)
  const beamTex = createSunbeamGradientTexture();
  const beamGeos: THREE.BufferGeometry[] = [];
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe4aa,
    alphaMap: beamTex,
    transparent: true,
    opacity: isSoftwareGl ? 0.045 : 0.085,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const patchMat = new THREE.MeshBasicMaterial({
    color: 0xffe9ba,
    alphaMap: beamTex,
    transparent: true,
    opacity: isSoftwareGl ? 0.07 : 0.13,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const windowZs = [-9.5, -3.2, 3.2, 9.5];
  const shaftGeo = new THREE.PlaneGeometry(4.6, 6.8);
  const patchGeo = new THREE.PlaneGeometry(4.6, 4.0);
  beamGeos.push(shaftGeo, patchGeo);

  for (const wz of windowZs) {
    const shaft = new THREE.Mesh(shaftGeo, beamMat);
    shaft.position.set(-4.6, 2.05, wz);
    shaft.rotation.set(0, Math.PI / 2, -0.58);
    scene.add(shaft);

    const patch = new THREE.Mesh(patchGeo, patchMat);
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(-3.1, 0.012, wz + 0.35);
    scene.add(patch);
  }

  // Zero-GC floating soft circular sunlit dust motes
  const moteCount = isSoftwareGl || isTouchDevice ? 90 : 160;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (((i * 73) % 100) / 100 - 0.5) * 13.5;
    motePos[i * 3 + 1] = 0.65 + (((i * 41) % 100) / 100) * 3.85;
    motePos[i * 3 + 2] = (((i * 97) % 100) / 100 - 0.5) * 24;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xffecc4,
    map: textures.softMoteTexture,
    size: 0.048,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  let moteTime = 0;

  return {
    sunLight,
    hemiLight,
    bayLights,
    updateAtmosphere: (dt: number) => {
      moteTime += dt;
      motes.position.y = Math.sin(moteTime * 0.45) * 0.085;
      motes.position.x = Math.cos(moteTime * 0.2) * 0.14;
      beamMat.opacity = (isSoftwareGl ? 0.042 : 0.08) + Math.sin(moteTime * 0.55) * 0.008;
    },
    setShadowsEnabled: (enabled: boolean) => {
      const active = enabled && !isSoftwareGl;
      sunLight.castShadow = active;
      renderer.shadowMap.enabled = active;
      renderer.shadowMap.needsUpdate = true;
    },
    dispose: () => {
      moteGeo.dispose();
      moteMat.dispose();
      beamGeos.forEach((g) => g.dispose());
      beamMat.dispose();
      patchMat.dispose();
      beamTex.dispose();
      envTarget.dispose();
    },
  };
}
