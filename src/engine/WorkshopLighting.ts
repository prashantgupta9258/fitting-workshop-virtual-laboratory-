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

export function setupWorkshopLighting(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  textures: TextureBundle,
): WorkshopLightingRig {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.035);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.82;
  pmremGenerator.dispose();

  // Warm sunlit golden-hour atmospheric interior haze
  const bgColor = new THREE.Color(0xd9c29c);
  scene.background = bgColor;
  scene.fog = new THREE.FogExp2(0xd5be97, 0.022);

  // Warm golden skylight bounce vs deep cool-slate workshop floor bounce (real cinematic contrast)
  const hemiLight = new THREE.HemisphereLight(0xffedd0, 0x30363e, 0.82);
  hemiLight.position.set(0, 5.2, 0);
  scene.add(hemiLight);

  // Primary directional golden sunlight streaming through west lattice windows
  const sunLight = new THREE.DirectionalLight(0xffd594, 2.35);
  sunLight.position.set(-15, 9.2, 4.2);
  sunLight.target.position.set(1.2, 0.4, -0.5);
  scene.add(sunLight.target);

  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 40;
  sunLight.shadow.camera.left = -14;
  sunLight.shadow.camera.right = 14;
  sunLight.shadow.camera.top = 17;
  sunLight.shadow.camera.bottom = -17;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.022;
  sunLight.shadow.radius = 2.4;
  scene.add(sunLight);

  // Cool sky counter-rim light from east side so steel tools & edges catch crisp dual-tone highlights
  const skyFill = new THREE.DirectionalLight(0xc2dcf5, 0.55);
  skyFill.position.set(12, 6.5, -5.0);
  skyFill.castShadow = false;
  scene.add(skyFill);

  // 4 warm fluorescent-daylight overhead task pools positioned above the workbenches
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

  // Subtle volumetric golden sunbeam shafts slanting through west jali lattice windows
  const beamGeos: THREE.BufferGeometry[] = [];
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe4aa,
    transparent: true,
    opacity: isSoftwareGl ? 0.03 : 0.052,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const patchMat = new THREE.MeshBasicMaterial({
    color: 0xffe9ba,
    transparent: true,
    opacity: isSoftwareGl ? 0.06 : 0.11,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const windowZs = [-9.5, -3.2, 3.2, 9.5];
  const shaftGeo = new THREE.PlaneGeometry(4.4, 6.8);
  const patchGeo = new THREE.PlaneGeometry(4.2, 3.6);
  beamGeos.push(shaftGeo, patchGeo);

  const shafts: THREE.Mesh[] = [];
  for (const wz of windowZs) {
    const shaft = new THREE.Mesh(shaftGeo, beamMat);
    shaft.position.set(-4.6, 2.05, wz);
    shaft.rotation.set(0, Math.PI / 2, -0.58);
    scene.add(shaft);
    shafts.push(shaft);

    // Subtle sunlit diamond patch resting on the dusty floor inside the window
    const patch = new THREE.Mesh(patchGeo, patchMat);
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(-3.1, 0.012, wz + 0.35);
    scene.add(patch);
  }

  // Zero-GC floating soft circular sunlit dust motes drifting across the workshop air
  const moteCount = isSoftwareGl ? 100 : 220;
  const motePos = new Float32Array(moteCount * 3);
  const moteBaseY = new Float32Array(moteCount);
  const motePhase = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const x = (((i * 73) % 100) / 100 - 0.5) * 13.5;
    const y = 0.65 + (((i * 41) % 100) / 100) * 3.85;
    const z = (((i * 97) % 100) / 100 - 0.5) * 24;
    motePos[i * 3] = x;
    motePos[i * 3 + 1] = y;
    motePos[i * 3 + 2] = z;
    moteBaseY[i] = y;
    motePhase[i] = (i * 1.37) % (Math.PI * 2);
  }
  const moteGeo = new THREE.BufferGeometry();
  const moteAttr = new THREE.BufferAttribute(motePos, 3);
  moteGeo.setAttribute('position', moteAttr);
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
      // Gentle individual floating drift for natural sun-filled shop air
      const arr = moteAttr.array as Float32Array;
      for (let i = 0; i < moteCount; i++) {
        const ph = motePhase[i];
        arr[i * 3 + 1] = moteBaseY[i] + Math.sin(moteTime * 0.45 + ph) * 0.09;
      }
      moteAttr.needsUpdate = true;
      motes.position.x = Math.cos(moteTime * 0.18) * 0.14;

      // Subtle atmospheric shimmer in sunbeams
      beamMat.opacity = (isSoftwareGl ? 0.028 : 0.048) + Math.sin(moteTime * 0.55) * 0.006;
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
      envTarget.dispose();
    },
  };
}
