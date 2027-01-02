import * as THREE from 'three';
import { TextureBundle } from './ProceduralTextures';

export interface WorkshopMaterials {
  mildSteel: THREE.MeshStandardMaterial;
  castIron: THREE.MeshStandardMaterial;
  castIronDarkPlate: THREE.MeshStandardMaterial;
  aluminium: THREE.MeshStandardMaterial;
  stainlessSteel: THREE.MeshPhysicalMaterial;
  wood: THREE.MeshStandardMaterial;
  woodHandle: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  floorMaterial: THREE.MeshStandardMaterial;
  wallMaterial: THREE.MeshStandardMaterial;
  wallDadoMaterial: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  paintedMetalBlue: THREE.MeshStandardMaterial;
  paintedMetalMaroon: THREE.MeshStandardMaterial;
  paintedMetalGrey: THREE.MeshStandardMaterial;
  paintedMetalGreen: THREE.MeshStandardMaterial;
  paintedMetalSafetyYellow: THREE.MeshStandardMaterial;
  paintedMetalRed: THREE.MeshStandardMaterial;
  paintedMetalDarkSlate: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  jaliScreen: THREE.MeshStandardMaterial;
  chalkboard: THREE.MeshStandardMaterial;
  plasticBlack: THREE.MeshStandardMaterial;
  plasticRed: THREE.MeshStandardMaterial;
  plasticAmber: THREE.MeshStandardMaterial;
  plasticBrown: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  clothBlue: THREE.MeshStandardMaterial;
  prussianBlueLiquid: THREE.MeshStandardMaterial;
  ledEmissive: THREE.MeshStandardMaterial;
  pegboard: THREE.MeshStandardMaterial;
  steelRule: THREE.MeshStandardMaterial;
  technicalDrawing: THREE.MeshStandardMaterial;
  recordingSheet: THREE.MeshStandardMaterial;
  inspectionReport: THREE.MeshStandardMaterial;
  laminateBenchTop: THREE.MeshStandardMaterial;
  corrugatedCeiling: THREE.MeshStandardMaterial;
  skinMaterial: THREE.MeshPhysicalMaterial;
  skinShadeMaterial: THREE.MeshPhysicalMaterial;
  sleeveFabricMaterial: THREE.MeshStandardMaterial;
  cuffFabricMaterial: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createMaterialLibrary(
  textures: TextureBundle,
  isSoftwareGl: boolean,
): WorkshopMaterials {
  const allMaterials: THREE.Material[] = [];
  const track = <T extends THREE.Material>(m: T): T => {
    allMaterials.push(m);
    return m;
  };

  // 1. Mild Steel (true anisotropic brushed reflections + normal & roughness map)
  const mildSteel = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.brushedMetalColor,
      roughnessMap: textures.brushedMetalRoughness,
      normalMap: textures.brushedMetalNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      metalness: 0.92,
      roughness: 0.28,
      envMapIntensity: 1.48,
    }),
  );

  // 2. Cast Iron (sand-cast granular normal + roughness variation)
  const castIron = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b4046,
      normalMap: textures.castIronNormal,
      roughnessMap: textures.floorRoughness,
      normalScale: new THREE.Vector2(0.95, 0.95),
      metalness: 0.78,
      roughness: 0.58,
      envMapIntensity: 1.18,
    }),
  );

  const castIronDarkPlate = track(
    new THREE.MeshStandardMaterial({
      color: 0x262b30,
      normalMap: textures.castIronNormal,
      roughnessMap: textures.brushedMetalRoughness,
      normalScale: new THREE.Vector2(0.32, 0.32),
      metalness: 0.86,
      roughness: 0.26,
      envMapIntensity: 1.32,
    }),
  );

  // 3. Aluminium
  const aluminium = track(
    new THREE.MeshStandardMaterial({
      color: 0xccd2d8,
      roughnessMap: textures.brushedMetalRoughness,
      normalMap: textures.brushedMetalNormal,
      normalScale: new THREE.Vector2(0.28, 0.28),
      metalness: 0.92,
      roughness: 0.26,
      envMapIntensity: 1.25,
    }),
  );

  // 4. Stainless Steel
  const stainlessSteel = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe1e6ec,
      roughnessMap: textures.brushedMetalRoughness,
      normalMap: textures.brushedMetalNormal,
      normalScale: new THREE.Vector2(0.2, 0.2),
      metalness: 0.96,
      roughness: 0.16,
      anisotropy: 0.8,
      anisotropyRotation: 0,
      clearcoat: 0.15,
      envMapIntensity: 1.35,
    }),
  );

  // 5. Weathered Hardwood Bench Top & Tool Handles (real normal + oil-worn roughness variation)
  const wood = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.woodColor,
      roughnessMap: textures.woodRoughness,
      normalMap: textures.woodNormal,
      normalScale: new THREE.Vector2(0.65, 0.65),
      metalness: 0.0,
      roughness: 0.72,
      envMapIntensity: 0.75,
    }),
  );

  const woodHandle = track(
    new THREE.MeshStandardMaterial({
      color: 0x9b6b3e,
      normalMap: textures.woodNormal,
      roughnessMap: textures.woodRoughness,
      normalScale: new THREE.Vector2(0.55, 0.55),
      metalness: 0.0,
      roughness: 0.48,
      envMapIntensity: 0.9,
    }),
  );

  // 6. Concrete & Two-Tone Plaster Walls
  const concrete = track(
    new THREE.MeshStandardMaterial({
      color: 0x9e9282,
      bumpMap: textures.concreteBump,
      bumpScale: 0.012,
      metalness: 0.0,
      roughness: 0.88,
    }),
  );

  const floorMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.floorColor,
      roughnessMap: textures.floorRoughness,
      normalMap: textures.floorNormal,
      normalScale: new THREE.Vector2(0.68, 0.68),
      metalness: 0.04,
      roughness: 0.84,
      envMapIntensity: 0.75,
    }),
  );

  const wallMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.wallUpperColor,
      normalMap: textures.wallNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      metalness: 0.0,
      roughness: 0.9,
      envMapIntensity: 0.6,
    }),
  );

  const wallDadoMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.wallDadoColor,
      normalMap: textures.wallNormal,
      normalScale: new THREE.Vector2(0.38, 0.38),
      metalness: 0.05,
      roughness: 0.68,
      envMapIntensity: 0.75,
    }),
  );

  // 7. Rubber
  const rubber = track(
    new THREE.MeshStandardMaterial({
      color: 0x1a1917,
      bumpMap: textures.concreteBump,
      bumpScale: 0.008,
      metalness: 0.0,
      roughness: 0.92,
    }),
  );

  // 8. Painted Industrial Enamel Metals (richer clearcoat & cast-iron texture!)
  const paintedMetalBlue = track(
    new THREE.MeshStandardMaterial({
      color: 0x144888,
      normalMap: textures.castIronNormal,
      normalScale: new THREE.Vector2(0.52, 0.52),
      metalness: 0.38,
      roughness: 0.38,
      envMapIntensity: 1.15,
    }),
  );

  const paintedMetalMaroon = track(
    new THREE.MeshStandardMaterial({
      color: 0x541b1e,
      normalMap: textures.wallNormal,
      normalScale: new THREE.Vector2(0.18, 0.18),
      metalness: 0.36,
      roughness: 0.44,
      envMapIntensity: 0.9,
    }),
  );

  const paintedMetalGrey = track(
    new THREE.MeshStandardMaterial({
      color: 0x9aa2aa,
      metalness: 0.42,
      roughness: 0.44,
      envMapIntensity: 0.95,
    }),
  );

  const paintedMetalGreen = track(
    new THREE.MeshStandardMaterial({
      color: 0x35533a,
      normalMap: textures.castIronNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      metalness: 0.4,
      roughness: 0.42,
      envMapIntensity: 1.0,
    }),
  );

  const paintedMetalSafetyYellow = track(
    new THREE.MeshStandardMaterial({
      color: 0xdca01c,
      metalness: 0.3,
      roughness: 0.38,
    }),
  );

  const paintedMetalRed = track(
    new THREE.MeshStandardMaterial({
      color: 0xad2220,
      metalness: 0.34,
      roughness: 0.36,
      envMapIntensity: 1.0,
    }),
  );

  const paintedMetalDarkSlate = track(
    new THREE.MeshStandardMaterial({
      color: 0x20242a,
      metalness: 0.48,
      roughness: 0.44,
    }),
  );

  // 9. Fast Reflective Glass (avoids expensive extra full-scene transmission render pass for ~2x FPS!)
  const glass = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xfff5de,
      metalness: 0.05,
      roughness: 0.07,
      transparent: true,
      opacity: isSoftwareGl ? 0.26 : 0.24,
      ior: 1.5,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.4,
      depthWrite: false,
    }),
  );

  const jaliScreen = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.jaliColor,
      alphaMap: textures.jaliAlpha,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.86,
      metalness: 0.0,
    }),
  );

  const chalkboard = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.chalkboardColor,
      roughness: 0.86,
      metalness: 0.02,
    }),
  );

  // 10. Molded Tool-Grip Plastics (subtle micro-grain PBR normal + satin sheen)
  const plasticBlack = track(
    new THREE.MeshStandardMaterial({
      color: 0x1d1f23,
      normalMap: textures.wallNormal,
      normalScale: new THREE.Vector2(0.16, 0.16),
      metalness: 0.02,
      roughness: 0.36,
      envMapIntensity: 0.85,
    }),
  );

  const plasticRed = track(
    new THREE.MeshStandardMaterial({
      color: 0xc22f26,
      normalMap: textures.wallNormal,
      normalScale: new THREE.Vector2(0.14, 0.14),
      metalness: 0.02,
      roughness: 0.32,
      envMapIntensity: 0.9,
    }),
  );

  const plasticAmber = track(
    new THREE.MeshStandardMaterial({
      color: 0xde9e18,
      normalMap: textures.wallNormal,
      normalScale: new THREE.Vector2(0.14, 0.14),
      metalness: 0.02,
      roughness: 0.28,
      envMapIntensity: 0.95,
    }),
  );

  const plasticBrown = track(
    new THREE.MeshStandardMaterial({
      color: 0x5c3c28,
      normalMap: textures.woodNormal,
      normalScale: new THREE.Vector2(0.22, 0.22),
      metalness: 0.0,
      roughness: 0.4,
      envMapIntensity: 0.8,
    }),
  );

  const brass = track(
    new THREE.MeshStandardMaterial({
      color: 0xd4a644,
      normalMap: textures.brushedMetalNormal,
      roughnessMap: textures.brushedMetalRoughness,
      normalScale: new THREE.Vector2(0.26, 0.26),
      metalness: 0.96,
      roughness: 0.2,
      envMapIntensity: 1.55,
    }),
  );

  const clothBlue = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b6998,
      bumpMap: textures.sleeveFabricBump,
      bumpScale: 0.014,
      metalness: 0.0,
      roughness: 0.95,
    }),
  );

  const prussianBlueLiquid = track(
    new THREE.MeshStandardMaterial({
      color: 0x0e33ad,
      metalness: 0.08,
      roughness: 0.2,
    }),
  );

  const ledEmissive = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff6e3,
      emissive: new THREE.Color(0xffe4b3),
      emissiveIntensity: 2.2,
      roughness: 0.2,
    }),
  );

  const pegboard = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.pegboardColor,
      metalness: 0.36,
      roughness: 0.46,
    }),
  );

  const steelRule = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.steelRuleColor,
      normalMap: textures.brushedMetalNormal,
      roughnessMap: textures.brushedMetalRoughness,
      normalScale: new THREE.Vector2(0.16, 0.16),
      metalness: 0.92,
      roughness: 0.18,
      envMapIntensity: 1.42,
    }),
  );

  const technicalDrawing = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.technicalDrawingColor,
      roughness: 0.72,
      metalness: 0.0,
    }),
  );

  const recordingSheet = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.recordingSheetColor,
      roughness: 0.72,
      metalness: 0.0,
    }),
  );

  const inspectionReport = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.inspectionReportColor,
      roughness: 0.72,
      metalness: 0.0,
    }),
  );

  const laminateBenchTop = track(
    new THREE.MeshStandardMaterial({
      color: 0xc8c0b2,
      bumpMap: textures.concreteBump,
      bumpScale: 0.0025,
      metalness: 0.06,
      roughness: 0.46,
    }),
  );

  const corrugatedCeiling = track(
    new THREE.MeshStandardMaterial({
      color: 0x9b8c74,
      bumpMap: textures.corrugatedBump,
      bumpScale: 0.03,
      metalness: 0.32,
      roughness: 0.62,
    }),
  );

  // 11. Realistic Skin & Woven Fabric for First-Person Hands
  const skinMaterial = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.skinColor,
      bumpMap: textures.skinBump,
      bumpScale: 0.0018,
      roughness: 0.56,
      metalness: 0.0,
      sheen: 0.28,
      sheenRoughness: 0.68,
      sheenColor: new THREE.Color(0xf2b596),
      clearcoat: 0.08,
      clearcoatRoughness: 0.62,
    }),
  );

  const skinShadeMaterial = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe3baa0,
      map: textures.skinColor,
      bumpMap: textures.skinBump,
      bumpScale: 0.0022,
      roughness: 0.64,
      metalness: 0.0,
      sheen: 0.22,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0xe6a382),
    }),
  );

  const sleeveFabricMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.sleeveFabricColor,
      bumpMap: textures.sleeveFabricBump,
      bumpScale: 0.008,
      roughness: 0.92,
      metalness: 0.02,
    }),
  );

  const cuffFabricMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0xc2ccd6,
      map: textures.sleeveFabricColor,
      bumpMap: textures.sleeveFabricBump,
      bumpScale: 0.01,
      roughness: 0.94,
      metalness: 0.02,
    }),
  );

  return {
    mildSteel,
    castIron,
    castIronDarkPlate,
    aluminium,
    stainlessSteel,
    wood,
    woodHandle,
    concrete,
    floorMaterial,
    wallMaterial,
    wallDadoMaterial,
    rubber,
    paintedMetalBlue,
    paintedMetalMaroon,
    paintedMetalGrey,
    paintedMetalGreen,
    paintedMetalSafetyYellow,
    paintedMetalRed,
    paintedMetalDarkSlate,
    glass,
    jaliScreen,
    chalkboard,
    plasticBlack,
    plasticRed,
    plasticAmber,
    plasticBrown,
    brass,
    clothBlue,
    prussianBlueLiquid,
    ledEmissive,
    pegboard,
    steelRule,
    technicalDrawing,
    recordingSheet,
    inspectionReport,
    laminateBenchTop,
    corrugatedCeiling,
    skinMaterial,
    skinShadeMaterial,
    sleeveFabricMaterial,
    cuffFabricMaterial,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
