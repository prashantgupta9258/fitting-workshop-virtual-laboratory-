import * as THREE from 'three';
import { WorkshopMaterials } from './MaterialLibrary';

/** Generates cross-hatched steel file teeth texture (coarse bastard vs fine smooth). */
function createFileTeethTexture(coarse: boolean): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = coarse ? '#6b7075' : '#858b92';
  ctx.fillRect(0, 0, size, size);

  const step = coarse ? 9 : 4.5;
  ctx.strokeStyle = 'rgba(22, 26, 30, 0.72)';
  ctx.lineWidth = coarse ? 2.1 : 1.0;
  for (let i = -size; i < size * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size * 0.62, size);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(235, 240, 245, 0.25)';
  ctx.lineWidth = coarse ? 1.0 : 0.6;
  for (let i = -size; i < size * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i + size * 0.62, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3.5);
  tex.needsUpdate = true;
  return tex;
}

/** Generates diamond-knurled metal grip texture (micrometer thimble, scriber, punch). */
function createKnurlTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#aeb5bc';
  ctx.fillRect(0, 0, size, size);

  const step = 8;
  ctx.strokeStyle = 'rgba(28, 32, 36, 0.68)';
  ctx.lineWidth = 1.4;
  for (let i = -size; i < size * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + size, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.needsUpdate = true;
  return tex;
}

/** Generates crisp engraved 360° degree scale dial texture with bold degree numbers for Bevel Protractor. */
function createProtractorDialTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e2e7ed';
  ctx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 238, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const isCardinal = deg % 90 === 0;
    const isMid = deg % 10 === 0;
    const rOuter = 230;
    const rInner = isCardinal ? 176 : isMajor ? 186 : isMid ? 202 : 214;
    ctx.strokeStyle = isCardinal ? '#b45309' : '#0f172a';
    ctx.lineWidth = isCardinal ? 5.5 : isMajor ? 4 : isMid ? 2.4 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * rInner, cy + Math.sin(rad) * rInner);
    ctx.lineTo(cx + Math.cos(rad) * rOuter, cy + Math.sin(rad) * rOuter);
    ctx.stroke();

    if (isMajor) {
      const rText = 148;
      ctx.fillStyle = isCardinal ? '#b45309' : '#0f172a';
      ctx.font = isCardinal ? 'bold 30px monospace' : 'bold 24px monospace';
      ctx.fillText(`${deg}°`, cx + Math.cos(rad) * rText, cy + Math.sin(rad) * rText);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-detail procedural THREE.Group models for all Fitting Workshop tools,
 * crafted to match the 3D Visual Catalog reference PDF proportions & finishes.
 * Every model pivots at bottom-center (y = 0) so it rests flush on workbench surfaces.
 */
export class ToolModelFactory {
  private geos: THREE.BufferGeometry[] = [];
  private ownMats: THREE.Material[] = [];
  private ownTex: THREE.Texture[] = [];
  private materials: WorkshopMaterials;

  private bastardMat: THREE.MeshStandardMaterial;
  private smoothMat: THREE.MeshStandardMaterial;
  private knurlMat: THREE.MeshStandardMaterial;
  private protractorDialMat: THREE.MeshStandardMaterial;
  private glassJarMat: THREE.MeshPhysicalMaterial;
  private prussianBlueGlowMat: THREE.MeshStandardMaterial;

  constructor(materials: WorkshopMaterials) {
    this.materials = materials;

    const bastardTex = this.trackTex(createFileTeethTexture(true));
    const smoothTex = this.trackTex(createFileTeethTexture(false));
    const knurlTex = this.trackTex(createKnurlTexture());
    const dialTex = this.trackTex(createProtractorDialTexture());

    this.bastardMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: bastardTex,
        bumpMap: bastardTex,
        bumpScale: 0.008,
        metalness: 0.78,
        roughness: 0.56,
      }),
    );
    this.smoothMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: smoothTex,
        bumpMap: smoothTex,
        bumpScale: 0.0035,
        metalness: 0.86,
        roughness: 0.36,
      }),
    );
    this.knurlMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd0d6dc,
        map: knurlTex,
        bumpMap: knurlTex,
        bumpScale: 0.006,
        metalness: 0.92,
        roughness: 0.3,
      }),
    );
    this.protractorDialMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: dialTex,
        metalness: 0.88,
        roughness: 0.24,
      }),
    );
    this.glassJarMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xeef4ff,
        metalness: 0.0,
        roughness: 0.08,
        transparent: true,
        opacity: 0.34,
        ior: 1.5,
        clearcoat: 1.0,
        depthWrite: false,
      }),
    );
    this.prussianBlueGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x102fa8,
        roughness: 0.16,
        metalness: 0.12,
        emissive: new THREE.Color(0x06154e),
        emissiveIntensity: 0.28,
      }),
    );
  }

  private track<T extends THREE.BufferGeometry>(geo: T): T {
    this.geos.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.ownMats.push(mat);
    return mat;
  }

  private trackTex<T extends THREE.Texture>(tex: T): T {
    this.ownTex.push(tex);
    return tex;
  }

  public dispose(): void {
    this.geos.forEach((g) => g.dispose());
    this.ownMats.forEach((m) => m.dispose());
    this.ownTex.forEach((t) => t.dispose());
    this.geos = [];
    this.ownMats = [];
    this.ownTex = [];
  }

  /**
   * Heavy industrial swivel-base Bench Vice (matching PDF Page 1 cobalt-blue casting + chrome jaws/screw).
   */
  public createBenchVice(): THREE.Group {
    const g = new THREE.Group();

    const base = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.135, 0.148, 0.026, 24)),
      this.materials.paintedMetalBlue,
    );
    base.position.y = 0.013;
    base.castShadow = true;
    base.receiveShadow = true;

    const lugGeo = this.track(new THREE.CylinderGeometry(0.015, 0.015, 0.024, 6));
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + 0.78;
      const lug = new THREE.Mesh(lugGeo, this.materials.stainlessSteel);
      lug.position.set(Math.cos(ang) * 0.122, 0.024, Math.sin(ang) * 0.122);
      g.add(lug);
    }

    const body = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.14, 0.135, 0.21)),
      this.materials.paintedMetalBlue,
    );
    body.position.set(0, 0.092, -0.02);
    body.castShadow = true;

    const anvilPad = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.114, 0.02, 0.094)),
      this.materials.mildSteel,
    );
    anvilPad.position.set(0, 0.166, -0.074);

    const fixedJaw = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.142, 0.098, 0.056)),
      this.materials.paintedMetalBlue,
    );
    fixedJaw.position.set(0, 0.195, 0.015);
    fixedJaw.castShadow = true;

    // Cross-hatched hardened jaw insert plate
    const fixedPlate = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.138, 0.044, 0.014)),
      this.knurlMat,
    );
    fixedPlate.position.set(0, 0.22, 0.046);

    const movableJawGroup = new THREE.Group();
    movableJawGroup.name = 'movable_jaw_group';
    const slideBar = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.068, 0.055, 0.24)),
      this.materials.mildSteel,
    );
    slideBar.position.set(0, 0.105, 0.04);

    const movableJaw = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.142, 0.112, 0.056)),
      this.materials.paintedMetalBlue,
    );
    movableJaw.position.set(0, 0.185, 0.125);
    movableJaw.castShadow = true;

    const movablePlate = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.138, 0.044, 0.014)),
      this.knurlMat,
    );
    movablePlate.position.set(0, 0.22, 0.094);
    movableJawGroup.add(slideBar, movableJaw, movablePlate);

    const spindleGroup = new THREE.Group();
    spindleGroup.name = 'spindle_group';
    spindleGroup.position.set(0, 0.105, 0.18);

    const screwCollar = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.024, 0.024, 0.07, 16)),
      this.materials.stainlessSteel,
    );
    screwCollar.rotation.x = Math.PI / 2;

    const handlePivot = new THREE.Group();
    handlePivot.name = 'vice_handle_pivot';
    handlePivot.position.set(0, 0, 0.025);
    handlePivot.rotation.z = Math.PI / 5;

    const tommyBar = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.009, 0.009, 0.24, 12)),
      this.materials.stainlessSteel,
    );
    tommyBar.position.set(0, -0.065, 0);

    const knobGeo = this.track(new THREE.SphereGeometry(0.0145, 12, 12));
    const knobTop = new THREE.Mesh(knobGeo, this.materials.stainlessSteel);
    knobTop.position.set(0, 0.055, 0);
    const knobBot = new THREE.Mesh(knobGeo, this.materials.stainlessSteel);
    knobBot.position.set(0, -0.185, 0);
    handlePivot.add(tommyBar, knobTop, knobBot);
    spindleGroup.add(screwCollar, handlePivot);

    g.add(base, body, anvilPad, fixedJaw, fixedPlate, movableJawGroup, spindleGroup);
    return g;
  }

  /**
   * Machined Mild Steel Workpiece billet (100 × 60 mm footprint with dynamic surface support).
   */
  public createSteelWorkpiece(
    prussianCoated = false,
    topSurfaceMaterial?: THREE.Material,
  ): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.1, 0.016, 0.06)),
      this.materials.mildSteel,
    );
    body.position.y = 0.008;
    body.castShadow = true;
    body.receiveShadow = true;

    const topFinish = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.098, 0.0025, 0.058)),
      topSurfaceMaterial ??
        (prussianCoated ? this.prussianBlueGlowMat : this.materials.stainlessSteel),
    );
    topFinish.name = 'workpiece_top_face';
    topFinish.position.y = 0.017;
    topFinish.receiveShadow = true;

    const chamferRim = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.1015, 0.003, 0.0615)),
      this.materials.castIron,
    );
    chamferRim.position.y = 0.0015;

    // Generous horizontal invisible raycast proxy so picking up the flat steel plate is effortless
    const hitProxy = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.15, 0.022, 0.11)),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitProxy.userData.isRaycastProxy = true;
    hitProxy.position.y = 0.011;

    g.add(body, topFinish, chamferRim, hitProxy);
    return g;
  }

  /**
   * Distractor blank: undersized rectangular steel block (80 × 50 × 12 mm).
   */
  public createWorkpieceShortBlock(): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.08, 0.022, 0.05)),
      this.materials.castIron,
    );
    body.position.y = 0.011;
    body.castShadow = true;
    const cap = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.078, 0.002, 0.048)),
      this.materials.mildSteel,
    );
    cap.position.y = 0.0225;
    g.add(body, cap);
    return g;
  }

  /**
   * Distractor blank: cylindrical mild-steel bar stock (Ø65 × 15 mm).
   */
  public createWorkpieceRoundBar(): THREE.Group {
    const g = new THREE.Group();
    const cyl = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0325, 0.0325, 0.022, 24)),
      this.materials.castIron,
    );
    cyl.position.y = 0.011;
    cyl.castShadow = true;
    const topFace = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.03, 0.03, 0.002, 24)),
      this.materials.aluminium,
    );
    topFace.position.y = 0.0225;
    g.add(cyl, topFace);
    return g;
  }

  /**
   * Flat Bastard / Smooth File (matching PDF Page 1: cross-hatched steel blade, brass ferrule, turned hardwood handle).
   */
  public createFlatFile(isSmooth = false): THREE.Group {
    const g = new THREE.Group();
    const blade = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.028, 0.006, 0.25)),
      isSmooth ? this.smoothMat : this.bastardMat,
    );
    blade.position.set(0, 0.009, 0.052);
    blade.castShadow = true;

    // Slight tapered heel shoulder
    const tang = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.014, 0.005, 0.032)),
      this.materials.mildSteel,
    );
    tang.position.set(0, 0.009, -0.088);

    const ferrule = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0135, 0.0135, 0.018, 16)),
      this.materials.brass,
    );
    ferrule.rotation.x = Math.PI / 2;
    ferrule.position.set(0, 0.013, -0.11);

    const handlePts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.0145, 0.025),
      new THREE.Vector2(0.0175, 0.064),
      new THREE.Vector2(0.0155, 0.095),
      new THREE.Vector2(0.007, 0.112),
      new THREE.Vector2(0, 0.115),
    ];
    const handle = new THREE.Mesh(
      this.track(new THREE.LatheGeometry(handlePts, 16)),
      this.materials.woodHandle,
    );
    handle.rotation.x = -Math.PI / 2;
    handle.position.set(0, 0.015, -0.118);
    handle.castShadow = true;

    g.add(blade, tang, ferrule, handle);
    return g;
  }

  /**
   * Steel Wire Brush (matching PDF Page 1: contoured hardwood handle + dense rows of steel bristle tufts).
   */
  public createSteelBrush(): THREE.Group {
    const g = new THREE.Group();
    const block = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.034, 0.016, 0.138)),
      this.materials.woodHandle,
    );
    block.position.set(0, 0.027, 0.02);
    block.castShadow = true;

    const neck = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.022, 0.013, 0.055)),
      this.materials.woodHandle,
    );
    neck.position.set(0, 0.025, -0.072);
    neck.rotation.x = -0.12;

    const handle = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.01, 0.012, 0.092, 12)),
      this.materials.woodHandle,
    );
    handle.rotation.x = Math.PI / 2;
    handle.scale.set(1.1, 0.65, 1.0);
    handle.position.set(0, 0.021, -0.136);
    handle.castShadow = true;

    // Individual rows of metallic steel bristle tufts (matches PDF Page 1!)
    const tuftGeo = this.track(new THREE.CylinderGeometry(0.0022, 0.0026, 0.021, 5));
    const rows = 3;
    const cols = 12;
    const inst = new THREE.InstancedMesh(tuftGeo, this.materials.mildSteel, rows * cols);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        dummy.position.set(
          (r - 1) * 0.009,
          0.0105,
          -0.034 + c * 0.0098,
        );
        dummy.rotation.set(0, 0, (r - 1) * 0.08);
        dummy.updateMatrix();
        inst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    inst.instanceMatrix.needsUpdate = true;

    g.add(block, neck, handle, inst);
    return g;
  }

  /**
   * Folded Workshop Cleaning Cloth (matching PDF Page 1: soft layered rounded navy cotton rag).
   */
  public createCleaningCloth(): THREE.Group {
    const g = new THREE.Group();
    const layer1 = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.155, 0.011, 0.13)),
      this.materials.clothBlue,
    );
    layer1.position.y = 0.0055;
    layer1.castShadow = true;

    const layer2 = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.145, 0.01, 0.118)),
      this.materials.clothBlue,
    );
    layer2.position.set(0.004, 0.0145, 0.002);
    layer2.rotation.y = 0.05;
    layer2.castShadow = true;

    // Soft rounded edge folds
    const edgeGeo = this.track(new THREE.CylinderGeometry(0.008, 0.008, 0.15, 10));
    const frontFold = new THREE.Mesh(edgeGeo, this.materials.clothBlue);
    frontFold.rotation.z = Math.PI / 2;
    frontFold.position.set(0, 0.012, 0.062);

    const backFold = new THREE.Mesh(edgeGeo, this.materials.clothBlue);
    backFold.rotation.z = Math.PI / 2;
    backFold.position.set(0, 0.014, -0.058);

    const ridge = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.006, 0.006, 0.125, 10)),
      this.materials.clothBlue,
    );
    ridge.rotation.x = Math.PI / 2;
    ridge.position.set(-0.025, 0.02, 0);

    g.add(layer1, layer2, frontFold, backFold, ridge);
    return g;
  }

  /**
   * Graduated 300mm Stainless Steel Rule.
   */
  public createSteelRule(): THREE.Group {
    const g = new THREE.Group();
    const strip = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.32, 0.003, 0.034)),
      this.materials.steelRule,
    );
    strip.position.y = 0.0015;
    strip.castShadow = true;

    const backPlate = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.318, 0.0015, 0.032)),
      this.materials.stainlessSteel,
    );
    backPlate.position.y = 0.0008;

    const hole = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0045, 0.0045, 0.004, 12)),
      this.materials.castIron,
    );
    hole.position.set(-0.145, 0.002, 0);

    g.add(strip, backPlate, hole);
    return g;
  }

  /**
   * Engineer's Try Square (heavy dark stock, inlaid brass edge strip, brushed stainless blade, brass rivets).
   */
  public createTrySquare(): THREE.Group {
    const g = new THREE.Group();
    const stock = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.034, 0.017, 0.132)),
      this.materials.castIronDarkPlate,
    );
    stock.position.set(-0.065, 0.0085, 0);
    stock.castShadow = true;

    const brassStrip = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.006, 0.016, 0.13)),
      this.materials.brass,
    );
    brassStrip.position.set(-0.047, 0.0085, 0);

    const blade = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.165, 0.003, 0.028)),
      this.materials.stainlessSteel,
    );
    blade.position.set(0.022, 0.0085, -0.051);
    blade.castShadow = true;

    const rivetGeo = this.track(new THREE.CylinderGeometry(0.0032, 0.0032, 0.018, 10));
    for (const rz of [-0.042, -0.058]) {
      const r = new THREE.Mesh(rivetGeo, this.materials.brass);
      r.position.set(-0.065, 0.0085, rz);
      g.add(r);
    }

    g.add(stock, brassStrip, blade);
    return g;
  }

  /**
   * Vernier Caliper (matching PDF Page 2 & 5: engraved beam, precision external/internal jaws, slider, brass lock).
   */
  public createVernierCaliper(): THREE.Group {
    const g = new THREE.Group();
    const beam = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.265, 0.0042, 0.022)),
      this.materials.steelRule,
    );
    beam.position.y = 0.004;
    beam.castShadow = true;

    const fixedExtJaw = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.016, 0.0042, 0.054)),
      this.materials.stainlessSteel,
    );
    fixedExtJaw.position.set(-0.124, 0.004, 0.027);

    const fixedIntJaw = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.012, 0.0042, 0.025)),
      this.materials.stainlessSteel,
    );
    fixedIntJaw.position.set(-0.122, 0.004, -0.018);

    const sliderGroup = new THREE.Group();
    sliderGroup.name = 'caliper_slider_group';
    sliderGroup.position.set(-0.04, 0, 0);

    const slider = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.056, 0.0085, 0.029)),
      this.materials.stainlessSteel,
    );
    slider.position.set(0, 0.005, 0);

    const movExtJaw = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.016, 0.0042, 0.054)),
      this.materials.stainlessSteel,
    );
    movExtJaw.position.set(-0.018, 0.004, 0.027);

    const movIntJaw = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.012, 0.0042, 0.025)),
      this.materials.stainlessSteel,
    );
    movIntJaw.position.set(-0.018, 0.004, -0.018);

    const lockScrew = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0048, 0.0048, 0.012, 12)),
      this.materials.brass,
    );
    lockScrew.name = 'lock_screw';
    lockScrew.position.set(0.01, 0.011, -0.01);

    const thumbRoller = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.006, 0.006, 0.006, 12)),
      this.knurlMat,
    );
    thumbRoller.position.set(0.022, 0.006, 0.015);

    sliderGroup.add(slider, movExtJaw, movIntJaw, lockScrew, thumbRoller);
    g.add(beam, fixedExtJaw, fixedIntJaw, sliderGroup);
    return g;
  }

  /**
   * Outside Micrometer (matching PDF Page 2: true curved C-frame arc, knurled thimble, ratchet stop).
   */
  public createOutsideMicrometer(): THREE.Group {
    const g = new THREE.Group();

    // True curved forged C-frame (TubeGeometry matching real micrometer bow!)
    const bowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.048, 0.008, -0.022),
      new THREE.Vector3(-0.054, 0.008, 0.008),
      new THREE.Vector3(-0.02, 0.008, 0.036),
      new THREE.Vector3(0.016, 0.008, 0.008),
      new THREE.Vector3(0.022, 0.008, -0.022),
    ]);
    const cFrame = new THREE.Mesh(
      this.track(new THREE.TubeGeometry(bowCurve, 26, 0.0095, 10, false)),
      this.materials.paintedMetalDarkSlate,
    );
    cFrame.castShadow = true;

    const anvil = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0042, 0.0042, 0.02, 12)),
      this.materials.stainlessSteel,
    );
    anvil.rotation.z = Math.PI / 2;
    anvil.position.set(-0.04, 0.008, -0.022);

    const sleeve = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.009, 0.009, 0.048, 16)),
      this.materials.stainlessSteel,
    );
    sleeve.rotation.z = Math.PI / 2;
    sleeve.position.set(0.042, 0.009, -0.022);

    const spindle = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0038, 0.0038, 0.048, 12)),
      this.materials.stainlessSteel,
    );
    spindle.name = 'micrometer_spindle';
    spindle.rotation.z = Math.PI / 2;
    spindle.position.set(0.0, 0.008, -0.022);

    const lockLever = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0038, 0.0038, 0.014, 10)),
      this.materials.brass,
    );
    lockLever.name = 'lock_screw';
    lockLever.position.set(0.018, 0.014, -0.022);

    const thimbleGroup = new THREE.Group();
    thimbleGroup.name = 'micrometer_thimble_group';
    thimbleGroup.position.set(0.078, 0.012, -0.022);

    const thimble = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0125, 0.0125, 0.044, 18)),
      this.knurlMat,
    );
    thimble.rotation.z = Math.PI / 2;

    const ratchet = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.007, 0.007, 0.017, 14)),
      this.materials.brass,
    );
    ratchet.name = 'micrometer_ratchet';
    ratchet.rotation.z = Math.PI / 2;
    ratchet.position.set(0.028, 0, 0);

    thimbleGroup.add(thimble, ratchet);
    g.add(cFrame, anvil, spindle, sleeve, lockLever, thimbleGroup);
    return g;
  }

  /**
   * Inside Measuring Caliper / Telescoping Bore Gauge (matching PDF Page 2: stainless T-gauge with brass lock/tips).
   */
  public createInsideMeasuringGauge(): THREE.Group {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0052, 0.0052, 0.14, 12)),
      this.materials.stainlessSteel,
    );
    stem.rotation.x = Math.PI / 2;
    stem.position.set(0, 0.008, 0);
    stem.castShadow = true;

    const crossHead = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.006, 0.006, 0.088, 12)),
      this.materials.stainlessSteel,
    );
    crossHead.name = 'inside_cross_head';
    crossHead.rotation.z = Math.PI / 2;
    crossHead.position.set(0, 0.008, 0.065);

    const tipGeo = this.track(new THREE.SphereGeometry(0.0062, 10, 10));
    const tL = new THREE.Mesh(tipGeo, this.materials.brass);
    tL.position.set(-0.044, 0.008, 0.065);
    const tR = new THREE.Mesh(tipGeo, this.materials.brass);
    tR.position.set(0.044, 0.008, 0.065);

    const lockKnob = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0105, 0.0105, 0.018, 14)),
      this.materials.brass,
    );
    lockKnob.name = 'lock_screw';
    lockKnob.rotation.x = Math.PI / 2;
    lockKnob.position.set(0, 0.01, -0.07);

    g.add(stem, crossHead, tL, tR, lockKnob);
    return g;
  }

  /**
   * Depth Measurement Micrometer (matching PDF Page 2: hardened base bridge, knurled thimble, measuring rod).
   */
  public createDepthMicrometer(): THREE.Group {
    const g = new THREE.Group();
    const baseBar = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.125, 0.017, 0.022)),
      this.materials.castIronDarkPlate,
    );
    baseBar.position.y = 0.0085;
    baseBar.castShadow = true;

    const sleeve = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.009, 0.009, 0.056, 16)),
      this.materials.stainlessSteel,
    );
    sleeve.position.y = 0.044;

    const thimble = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0125, 0.0125, 0.046, 18)),
      this.knurlMat,
    );
    thimble.name = 'depth_thimble';
    thimble.position.y = 0.084;

    const cap = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.007, 0.007, 0.014, 12)),
      this.materials.brass,
    );
    cap.position.y = 0.112;

    const tipRod = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0025, 0.0025, 0.036, 10)),
      this.materials.mildSteel,
    );
    tipRod.name = 'depth_rod';
    tipRod.position.set(0.055, 0.004, 0.03);
    tipRod.rotation.z = Math.PI / 2;

    g.add(baseBar, sleeve, thimble, cap, tipRod);
    return g;
  }

  /**
   * Precision Cast-Iron Surface Plate.
   */
  public createSurfacePlate(): THREE.Group {
    const g = new THREE.Group();
    const skirt = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.56, 0.05, 0.44)),
      this.materials.castIron,
    );
    skirt.position.y = 0.025;
    skirt.castShadow = true;

    const topPlate = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.6, 0.032, 0.48)),
      this.materials.castIronDarkPlate,
    );
    topPlate.position.y = 0.066;
    topPlate.castShadow = true;
    topPlate.receiveShadow = true;

    const handleGeo = this.track(new THREE.CylinderGeometry(0.007, 0.007, 0.14, 12));
    const hL = new THREE.Mesh(handleGeo, this.materials.mildSteel);
    hL.rotation.x = Math.PI / 2;
    hL.position.set(-0.31, 0.055, 0);
    const hR = new THREE.Mesh(handleGeo, this.materials.mildSteel);
    hR.rotation.x = Math.PI / 2;
    hR.position.set(0.31, 0.055, 0);

    g.add(skirt, topPlate, hL, hR);
    return g;
  }

  /**
   * Prussian Blue Marking Medium Jar (matching PDF Page 3: transparent glass jar filled with rich royal blue ink!).
   */
  public createMarkingMedium(): THREE.Group {
    const g = new THREE.Group();

    const liquid = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0285, 0.029, 0.06, 20)),
      this.prussianBlueGlowMat,
    );
    liquid.position.y = 0.034;

    const jar = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.033, 0.033, 0.078, 22)),
      this.glassJarMat,
    );
    jar.position.y = 0.039;
    jar.castShadow = true;

    const shoulder = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.024, 0.032, 0.012, 20)),
      this.glassJarMat,
    );
    shoulder.position.y = 0.083;

    const cap = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.025, 0.025, 0.018, 20)),
      this.materials.stainlessSteel,
    );
    cap.name = 'bottle_cap';
    cap.position.y = 0.095;

    g.add(liquid, jar, shoulder, cap);
    return g;
  }

  /**
   * Hardened Engineer's Scriber (matching uploaded ref photo: black diamond-knurled dual-band grip + straight & 90° hooked tips).
   */
  public createScriber(): THREE.Group {
    const g = new THREE.Group();
    const gripBack = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0052, 0.0052, 0.056, 14)),
      this.materials.plasticBlack,
    );
    gripBack.rotation.x = Math.PI / 2;
    gripBack.position.set(0, 0.0055, -0.032);
    gripBack.castShadow = true;

    const waist = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0044, 0.0044, 0.016, 14)),
      this.materials.castIronDarkPlate,
    );
    waist.rotation.x = Math.PI / 2;
    waist.position.set(0, 0.0055, 0.004);

    const gripFront = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0052, 0.0052, 0.056, 14)),
      this.knurlMat,
    );
    gripFront.rotation.x = Math.PI / 2;
    gripFront.position.set(0, 0.0055, 0.04);

    const tip1 = new THREE.Mesh(
      this.track(new THREE.ConeGeometry(0.004, 0.052, 12)),
      this.materials.stainlessSteel,
    );
    tip1.rotation.x = Math.PI / 2;
    tip1.position.set(0, 0.0055, 0.094);

    const rearShaft = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0028, 0.0036, 0.042, 10)),
      this.materials.stainlessSteel,
    );
    rearShaft.rotation.x = Math.PI / 2;
    rearShaft.position.set(0, 0.0055, -0.08);

    const tip2 = new THREE.Mesh(
      this.track(new THREE.ConeGeometry(0.0032, 0.028, 10)),
      this.materials.stainlessSteel,
    );
    tip2.rotation.x = -Math.PI / 2;
    tip2.position.set(0, 0.017, -0.101);

    g.add(gripBack, waist, gripFront, tip1, rearShaft, tip2);
    return g;
  }

  /**
   * Universal Surface Gauge (matching PDF Page 3: stepped cast base, vertical pillar, brass clamps, scriber rod).
   */
  public createSurfaceGauge(): THREE.Group {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.085, 0.034, 0.062)),
      this.materials.castIron,
    );
    base.position.y = 0.017;
    base.castShadow = true;

    const rocker = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.014, 0.014, 0.038, 14)),
      this.materials.mildSteel,
    );
    rocker.position.set(0, 0.035, -0.01);

    const spindle = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0055, 0.0055, 0.24, 14)),
      this.materials.stainlessSteel,
    );
    spindle.position.set(0, 0.14, -0.01);
    spindle.castShadow = true;

    const armGroup = new THREE.Group();
    armGroup.name = 'surface_gauge_arm_group';
    armGroup.position.set(0, 0.155, -0.01);

    const clamp = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0135, 0.0135, 0.024, 14)),
      this.materials.brass,
    );
    clamp.name = 'lock_screw';
    clamp.rotation.z = Math.PI / 2;

    const needle = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0028, 0.0014, 0.165, 10)),
      this.materials.mildSteel,
    );
    needle.rotation.x = Math.PI / 2;
    needle.position.set(0.01, 0, 0.045);

    armGroup.add(clamp, needle);
    g.add(base, rocker, spindle, armGroup);
    return g;
  }

  /**
   * Vernier Height Gauge (matching PDF Page 3).
   */
  public createVernierHeightGauge(): THREE.Group {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.11, 0.036, 0.078)),
      this.materials.castIronDarkPlate,
    );
    base.position.y = 0.018;
    base.castShadow = true;
    base.receiveShadow = true;

    const column = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.022, 0.32, 0.008)),
      this.materials.stainlessSteel,
    );
    column.position.set(0, 0.178, -0.015);
    column.castShadow = true;

    const scaleFace = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.014, 0.30, 0.002)),
      this.materials.steelRule,
    );
    scaleFace.position.set(0, 0.18, -0.0105);

    const sliderGroup = new THREE.Group();
    sliderGroup.name = 'height_gauge_slider_group';
    sliderGroup.position.set(0, 0.18, -0.014);

    const slider = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.044, 0.056, 0.024)),
      this.materials.stainlessSteel,
    );

    const vernierPlate = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.026, 0.024, 0.004)),
      this.materials.paintedMetalDarkSlate,
    );
    vernierPlate.position.set(0, 0, 0.0125);

    const scriberArm = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.016, 0.012, 0.095)),
      this.materials.mildSteel,
    );
    scriberArm.name = 'scriber_attachment';
    scriberArm.position.set(0, -0.012, 0.049);

    const scriberTip = new THREE.Mesh(
      this.track(new THREE.ConeGeometry(0.004, 0.022, 10)),
      this.materials.castIron,
    );
    scriberTip.rotation.x = Math.PI / 2;
    scriberTip.position.set(0, -0.012, 0.104);

    const lockKnob = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.008, 0.008, 0.016, 12)),
      this.materials.brass,
    );
    lockKnob.name = 'lock_screw';
    lockKnob.rotation.x = Math.PI / 2;
    lockKnob.position.set(0.02, 0.015, -0.012);

    const fineAdjustKnob = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.007, 0.007, 0.014, 12)),
      this.materials.brass,
    );
    fineAdjustKnob.name = 'fine_adjust_knob';
    fineAdjustKnob.position.set(-0.024, 0.026, -0.012);

    sliderGroup.add(slider, vernierPlate, scriberArm, scriberTip, lockKnob, fineAdjustKnob);
    g.add(base, column, scaleFace, sliderGroup);
    return g;
  }

  /**
   * Spring Divider (matching PDF Page 4).
   */
  public createDivider(): THREE.Group {
    const g = new THREE.Group();
    const springRing = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.013, 0.0038, 10, 20)),
      this.materials.castIron,
    );
    springRing.rotation.x = Math.PI / 2;
    springRing.position.set(0, 0.007, -0.075);

    const legGeo = this.track(new THREE.ConeGeometry(0.0042, 0.16, 10));

    const legLPivot = new THREE.Group();
    legLPivot.name = 'divider_leg_l_pivot';
    legLPivot.position.set(0, 0.006, -0.075);
    legLPivot.rotation.y = -0.14;
    const legL = new THREE.Mesh(legGeo, this.materials.stainlessSteel);
    legL.rotation.x = Math.PI / 2;
    legL.position.set(0, 0, 0.08);
    legLPivot.add(legL);

    const legRPivot = new THREE.Group();
    legRPivot.name = 'divider_leg_r_pivot';
    legRPivot.position.set(0, 0.006, -0.075);
    legRPivot.rotation.y = 0.14;
    const legR = new THREE.Mesh(legGeo, this.materials.stainlessSteel);
    legR.rotation.x = Math.PI / 2;
    legR.position.set(0, 0, 0.08);
    legRPivot.add(legR);

    const screwBar = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0024, 0.0024, 0.06, 10)),
      this.materials.brass,
    );
    screwBar.rotation.z = Math.PI / 2;
    screwBar.position.set(0, 0.007, -0.02);

    const adjWheel = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0085, 0.0085, 0.006, 16)),
      this.knurlMat,
    );
    adjWheel.rotation.z = Math.PI / 2;
    adjWheel.position.set(0.028, 0.007, -0.02);

    g.add(springRing, legLPivot, legRPivot, screwBar, adjWheel);
    return g;
  }

  /**
   * Universal Bevel Protractor (matching PDF Page 4 & 5: engraved radial degree dial + stainless blade).
   */
  public createBevelProtractor(): THREE.Group {
    const g = new THREE.Group();
    const dial = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.054, 0.054, 0.008, 32)),
      this.protractorDialMat,
    );
    dial.position.y = 0.005;
    dial.castShadow = true;

    const ring = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.036, 0.036, 0.011, 24)),
      this.materials.aluminium,
    );
    ring.position.y = 0.007;

    const bladePivot = new THREE.Group();
    bladePivot.name = 'protractor_blade_pivot';
    bladePivot.position.set(0, 0.012, 0);
    bladePivot.rotation.y = 0.35;

    const blade = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.245, 0.0032, 0.018)),
      this.materials.stainlessSteel,
    );
    blade.position.set(0.032, 0, 0);
    bladePivot.add(blade);

    const knob = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0095, 0.0095, 0.014, 14)),
      this.materials.brass,
    );
    knob.name = 'lock_screw';
    knob.position.set(0, 0.016, 0);

    g.add(dial, ring, bladePivot, knob);
    return g;
  }

  /**
   * Centre Punch 90° (matching uploaded ref photo: hexagonal striking head + deep knurled shank + long tapered nose).
   */
  public createCentrePunch(): THREE.Group {
    const g = new THREE.Group();
    const hexHead = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0092, 0.0092, 0.034, 6)),
      this.materials.castIronDarkPlate,
    );
    hexHead.rotation.x = Math.PI / 2;
    hexHead.position.set(0, 0.0092, -0.056);
    hexHead.castShadow = true;

    const shank = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0086, 0.0086, 0.068, 16)),
      this.knurlMat,
    );
    shank.rotation.x = Math.PI / 2;
    shank.position.set(0, 0.0088, -0.005);
    shank.castShadow = true;

    const neck = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0036, 0.0082, 0.038, 14)),
      this.materials.mildSteel,
    );
    neck.rotation.x = Math.PI / 2;
    neck.position.set(0, 0.0085, 0.048);

    const point = new THREE.Mesh(
      this.track(new THREE.ConeGeometry(0.0038, 0.01, 14)),
      this.materials.castIronDarkPlate,
    );
    point.rotation.x = Math.PI / 2;
    point.position.set(0, 0.0085, 0.072);

    g.add(hexHead, shank, neck, point);
    return g;
  }

  /**
   * Workpiece Support / Sculpted Cast-Iron Horn Anvil (matching PDF Page 4!).
   */
  public createWorkpieceSupport(): THREE.Group {
    const g = new THREE.Group();
    const baseFoot = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.115, 0.018, 0.088)),
      this.materials.castIron,
    );
    baseFoot.position.y = 0.009;
    baseFoot.castShadow = true;

    const waist = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.072, 0.032, 0.062)),
      this.materials.castIron,
    );
    waist.position.y = 0.033;
    waist.castShadow = true;

    const face = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.128, 0.022, 0.078)),
      this.materials.mildSteel,
    );
    face.position.set(0.01, 0.058, 0);
    face.castShadow = true;
    face.receiveShadow = true;

    // Classic tapered conical anvil horn
    const horn = new THREE.Mesh(
      this.track(new THREE.ConeGeometry(0.028, 0.072, 16)),
      this.materials.castIronDarkPlate,
    );
    horn.rotation.z = Math.PI / 2;
    horn.position.set(-0.086, 0.054, 0);
    horn.castShadow = true;

    g.add(baseFoot, waist, face, horn);
    return g;
  }

  /**
   * Ball-Peen Hammer (matching PDF Page 4: contoured hickory handle, forged steel head, polished flat face & ball peen).
   */
  public createBallPeenHammer(): THREE.Group {
    const g = new THREE.Group();
    const handlePts = [
      new THREE.Vector2(0.0115, 0),
      new THREE.Vector2(0.0145, 0.05),
      new THREE.Vector2(0.011, 0.14),
      new THREE.Vector2(0.01, 0.22),
      new THREE.Vector2(0.013, 0.27),
      new THREE.Vector2(0, 0.275),
    ];
    const handle = new THREE.Mesh(
      this.track(new THREE.LatheGeometry(handlePts, 14)),
      this.materials.woodHandle,
    );
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0.016, -0.14);
    handle.castShadow = true;

    const headCore = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0185, 0.0185, 0.07, 14)),
      this.materials.castIronDarkPlate,
    );
    headCore.rotation.z = Math.PI / 2;
    headCore.position.set(0, 0.018, 0.11);
    headCore.castShadow = true;

    const flatFace = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0195, 0.0175, 0.018, 16)),
      this.materials.stainlessSteel,
    );
    flatFace.rotation.z = Math.PI / 2;
    flatFace.position.set(-0.041, 0.018, 0.11);

    const ballPeen = new THREE.Mesh(
      this.track(new THREE.SphereGeometry(0.0165, 14, 14)),
      this.materials.stainlessSteel,
    );
    ballPeen.position.set(0.043, 0.018, 0.11);

    g.add(handle, headCore, flatFace, ballPeen);
    return g;
  }

  /**
   * Clipboard / Technical Drawing / Inspection Report Sheet.
   */
  public createDocumentSheet(
    type: 'drawing' | 'recording' | 'inspection',
  ): THREE.Group {
    const g = new THREE.Group();
    const isLandscape = type === 'drawing';
    const w = isLandscape ? 0.34 : 0.24;
    const d = isLandscape ? 0.25 : 0.31;

    const board = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(w + 0.02, 0.006, d + 0.02)),
      this.materials.woodHandle,
    );
    board.position.y = 0.003;
    board.castShadow = true;

    const sheetMat =
      type === 'drawing'
        ? this.materials.technicalDrawing
        : type === 'recording'
          ? this.materials.recordingSheet
          : this.materials.inspectionReport;

    const sheet = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(w, d)),
      sheetMat,
    );
    sheet.rotation.x = -Math.PI / 2;
    sheet.position.y = 0.007;

    const clip = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.075, 0.01, 0.024)),
      this.materials.stainlessSteel,
    );
    clip.position.set(0, 0.01, -d / 2 + 0.008);

    g.add(board, sheet, clip);
    return g;
  }

  /**
   * Slotted & Stepped Calibration Specimen (80 × 52 × 24 mm) for WB-02.
   * Built with non-overlapping wall segments (seated cleanly above base, zero Z-fighting).
   */
  public createTrainingSpecimen(): THREE.Group {
    const g = new THREE.Group();
    const steel = this.materials.stainlessSteel;
    const darkCavity = this.materials.castIronDarkPlate;

    // Solid bottom base (y: 0 -> 0.012)
    const base = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.088, 0.012, 0.056)),
      darkCavity,
    );
    base.position.set(0, 0.006, 0);
    base.castShadow = true;
    base.receiveShadow = true;

    // Upper steel walls seated strictly ON TOP of base (y: 0.012 -> 0.028, height 0.016)
    const leftWall = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.022, 0.016, 0.056)),
      steel,
    );
    leftWall.position.set(-0.033, 0.02, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;

    const midBridge = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.014, 0.016, 0.056)),
      steel,
    );
    midBridge.position.set(0.012, 0.02, 0);
    midBridge.castShadow = true;
    midBridge.receiveShadow = true;

    const rightWall = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.016, 0.016, 0.056)),
      steel,
    );
    rightWall.position.set(0.036, 0.02, 0);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;

    // Back wall fitted tightly BETWEEN leftWall (-0.022) and midBridge (+0.005)
    const slotBack = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.027, 0.016, 0.009)),
      steel,
    );
    slotBack.position.set(-0.0085, 0.02, -0.0235);
    slotBack.castShadow = true;

    const datumStrip = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.038, 0.0018, 0.005)),
      this.materials.brass,
    );
    datumStrip.position.set(0.024, 0.029, 0.022);

    g.add(base, leftWall, midBridge, rightWall, slotBack, datumStrip);
    return g;
  }

  /**
   * Magnifying Inspection Glass (matching PDF Page 5: brushed stainless handle, thick bezel ring, convex glass lens).
   */
  public createMagnifyingGlass(): THREE.Group {
    const g = new THREE.Group();

    const handlePts = [
      new THREE.Vector2(0.0085, 0),
      new THREE.Vector2(0.0105, 0.025),
      new THREE.Vector2(0.0115, 0.068),
      new THREE.Vector2(0.0095, 0.098),
      new THREE.Vector2(0.0075, 0.112),
      new THREE.Vector2(0, 0.114),
    ];
    const handle = new THREE.Mesh(
      this.track(new THREE.LatheGeometry(handlePts, 16)),
      this.materials.stainlessSteel,
    );
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0.012, -0.095);
    handle.castShadow = true;

    const ferrule = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0095, 0.0105, 0.02, 16)),
      this.materials.aluminium,
    );
    ferrule.rotation.x = Math.PI / 2;
    ferrule.position.set(0, 0.012, 0.016);
    ferrule.castShadow = true;

    const stem = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0052, 0.0062, 0.024, 14)),
      this.materials.stainlessSteel,
    );
    stem.rotation.x = Math.PI / 2;
    stem.position.set(0, 0.012, 0.036);

    const frameRing = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.044, 0.0055, 14, 34)),
      this.materials.stainlessSteel,
    );
    frameRing.rotation.x = Math.PI / 2;
    frameRing.position.set(0, 0.013, 0.088);
    frameRing.castShadow = true;

    const innerRetainer = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.04, 0.0022, 8, 28)),
      this.materials.aluminium,
    );
    innerRetainer.rotation.x = Math.PI / 2;
    innerRetainer.position.set(0, 0.0145, 0.088);

    const lens = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0405, 0.0405, 0.0075, 30)),
      this.materials.glass,
    );
    lens.position.set(0, 0.013, 0.088);

    g.add(handle, ferrule, stem, frameRing, innerRetainer, lens);
    return g;
  }

  /**
   * Spring-Bow Outside Caliper (matching PDF Page 5).
   */
  public createOutsideCaliper(): THREE.Group {
    const g = new THREE.Group();

    const springRing = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.0135, 0.0034, 10, 20)),
      this.materials.castIron,
    );
    springRing.rotation.x = Math.PI / 2;
    springRing.position.set(0, 0.008, -0.072);
    springRing.castShadow = true;

    const pivotBoss = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0082, 0.0082, 0.009, 14)),
      this.materials.brass,
    );
    pivotBoss.position.set(0, 0.007, -0.056);

    const legCurveL = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.005, 0.006, -0.056),
      new THREE.Vector3(-0.042, 0.006, -0.012),
      new THREE.Vector3(-0.054, 0.006, 0.036),
      new THREE.Vector3(-0.032, 0.006, 0.074),
    ]);
    const legL = new THREE.Mesh(
      this.track(new THREE.TubeGeometry(legCurveL, 20, 0.0035, 8, false)),
      this.materials.stainlessSteel,
    );
    legL.name = 'outside_caliper_leg_l';
    legL.castShadow = true;

    const legCurveR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.005, 0.006, -0.056),
      new THREE.Vector3(0.042, 0.006, -0.012),
      new THREE.Vector3(0.054, 0.006, 0.036),
      new THREE.Vector3(0.032, 0.006, 0.074),
    ]);
    const legR = new THREE.Mesh(
      this.track(new THREE.TubeGeometry(legCurveR, 20, 0.0035, 8, false)),
      this.materials.stainlessSteel,
    );
    legR.name = 'outside_caliper_leg_r';
    legR.castShadow = true;

    const screwBar = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0022, 0.0022, 0.092, 10)),
      this.materials.brass,
    );
    screwBar.rotation.z = Math.PI / 2;
    screwBar.position.set(0, 0.007, -0.004);

    const thumbNut = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0062, 0.0062, 0.007, 14)),
      this.knurlMat,
    );
    thumbNut.rotation.z = Math.PI / 2;
    thumbNut.position.set(0.048, 0.007, -0.004);

    g.add(springRing, pivotBoss, legL, legR, screwBar, thumbNut);
    return g;
  }
}
