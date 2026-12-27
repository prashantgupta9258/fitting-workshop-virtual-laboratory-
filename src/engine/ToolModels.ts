import * as THREE from 'three';
import { WorkshopMaterials } from './MaterialLibrary';

/**
 * Procedural 3–12 part THREE.Group models for all Fitting Workshop tools.
 * Every model pivots at bottom-center (y = 0) so it rests flush on workbench surfaces.
 */
export class ToolModelFactory {
  private geos: THREE.BufferGeometry[] = [];
  private materials: WorkshopMaterials;

  constructor(materials: WorkshopMaterials) {
    this.materials = materials;
  }

  private track<T extends THREE.BufferGeometry>(geo: T): T {
    this.geos.push(geo);
    return geo;
  }

  public dispose(): void {
    this.geos.forEach((g) => g.dispose());
    this.geos = [];
  }

  /**
   * Heavy industrial swivel-base Bench Vice (9 parts, matches reference photos).
   */
  public createBenchVice(): THREE.Group {
    const g = new THREE.Group();

    // 1. Swivel mounting base flange
    const base = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.135, 0.148, 0.026, 20)),
      this.materials.paintedMetalBlue,
    );
    base.position.y = 0.013;
    base.castShadow = true;

    // 2. Bolt lugs (3 around flange)
    const lugGeo = this.track(new THREE.CylinderGeometry(0.016, 0.016, 0.022, 10));
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3 + 0.4;
      const lug = new THREE.Mesh(lugGeo, this.materials.stainlessSteel);
      lug.position.set(Math.cos(ang) * 0.125, 0.024, Math.sin(ang) * 0.125);
      g.add(lug);
    }

    // 3. Fixed body casting + anvil pad
    const body = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.14, 0.135, 0.21)),
      this.materials.paintedMetalBlue,
    );
    body.position.set(0, 0.092, -0.02);
    body.castShadow = true;

    const anvilPad = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.11, 0.018, 0.09)),
      this.materials.mildSteel,
    );
    anvilPad.position.set(0, 0.165, -0.075);

    // 4. Fixed jaw tower & hardened jaw plate
    const fixedJaw = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.14, 0.095, 0.055)),
      this.materials.paintedMetalBlue,
    );
    fixedJaw.position.set(0, 0.195, 0.015);
    fixedJaw.castShadow = true;

    const fixedPlate = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.136, 0.042, 0.014)),
      this.materials.castIron,
    );
    fixedPlate.position.set(0, 0.218, 0.046);

    // 5. Sliding jaw + slide beam (articulated group)
    const movableJawGroup = new THREE.Group();
    movableJawGroup.name = 'movable_jaw_group';
    const slideBar = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.068, 0.055, 0.24)),
      this.materials.mildSteel,
    );
    slideBar.position.set(0, 0.105, 0.04);

    const movableJaw = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.14, 0.11, 0.055)),
      this.materials.paintedMetalBlue,
    );
    movableJaw.position.set(0, 0.185, 0.125);
    movableJaw.castShadow = true;

    const movablePlate = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.136, 0.042, 0.014)),
      this.materials.castIron,
    );
    movablePlate.position.set(0, 0.218, 0.094);
    movableJawGroup.add(slideBar, movableJaw, movablePlate);

    // 6. Lead screw collar & tommy-bar handle (centered on lead screw axis y=0.105 for true spin)
    const spindleGroup = new THREE.Group();
    spindleGroup.name = 'spindle_group';
    spindleGroup.position.set(0, 0.105, 0.18);

    const screwCollar = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.024, 0.024, 0.07, 14)),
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

    const knobGeo = this.track(new THREE.SphereGeometry(0.014, 10, 10));
    const knobTop = new THREE.Mesh(knobGeo, this.materials.stainlessSteel);
    knobTop.position.set(0, 0.055, 0);
    const knobBot = new THREE.Mesh(knobGeo, this.materials.stainlessSteel);
    knobBot.position.set(0, -0.185, 0);
    handlePivot.add(tommyBar, knobTop, knobBot);
    spindleGroup.add(screwCollar, handlePivot);

    g.add(
      base,
      body,
      anvilPad,
      fixedJaw,
      fixedPlate,
      movableJawGroup,
      spindleGroup,
    );
    return g;
  }

  /**
   * Machined Mild Steel Workpiece billet (100 × 60 mm nominal footprint with dynamic surface support).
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
        (prussianCoated ? this.materials.prussianBlueLiquid : this.materials.stainlessSteel),
    );
    topFinish.name = 'workpiece_top_face';
    topFinish.position.y = 0.017;
    topFinish.receiveShadow = true;

    const chamferRim = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.102, 0.004, 0.062)),
      this.materials.castIron,
    );
    chamferRim.position.y = 0.002;

    g.add(body, topFinish, chamferRim);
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
      this.track(new THREE.CylinderGeometry(0.0325, 0.0325, 0.022, 20)),
      this.materials.castIron,
    );
    cyl.position.y = 0.011;
    cyl.castShadow = true;
    const topFace = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.03, 0.03, 0.002, 20)),
      this.materials.aluminium,
    );
    topFace.position.y = 0.0225;
    g.add(cyl, topFace);
    return g;
  }

  /**
   * Flat Bastard / Smooth File (4 parts: serrated blade, tang, brass ferrule, handle).
   */
  public createFlatFile(redHandle = false): THREE.Group {
    const g = new THREE.Group();
    const blade = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.028, 0.006, 0.26)),
      this.materials.castIron,
    );
    blade.position.set(0, 0.009, 0.05);
    blade.castShadow = true;

    const tang = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.012, 0.005, 0.035)),
      this.materials.mildSteel,
    );
    tang.position.set(0, 0.009, -0.09);

    const ferrule = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.013, 0.013, 0.016, 12)),
      this.materials.brass,
    );
    ferrule.rotation.x = Math.PI / 2;
    ferrule.position.set(0, 0.013, -0.112);

    const handlePts = [
      new THREE.Vector2(0.009, 0),
      new THREE.Vector2(0.014, 0.025),
      new THREE.Vector2(0.017, 0.065),
      new THREE.Vector2(0.015, 0.095),
      new THREE.Vector2(0.006, 0.11),
      new THREE.Vector2(0, 0.112),
    ];
    const handle = new THREE.Mesh(
      this.track(new THREE.LatheGeometry(handlePts, 14)),
      redHandle ? this.materials.plasticRed : this.materials.plasticBlack,
    );
    handle.rotation.x = -Math.PI / 2;
    handle.position.set(0, 0.015, -0.12);
    handle.castShadow = true;

    g.add(blade, tang, ferrule, handle);
    return g;
  }

  /**
   * Steel Wire Brush (3 parts: wooden grip, neck, brass/steel bristle rows).
   */
  public createSteelBrush(): THREE.Group {
    const g = new THREE.Group();
    const block = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.032, 0.016, 0.14)),
      this.materials.woodHandle,
    );
    block.position.set(0, 0.024, 0.02);
    block.castShadow = true;

    const handle = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.022, 0.014, 0.12)),
      this.materials.woodHandle,
    );
    handle.position.set(0, 0.024, -0.105);

    const bristles = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.026, 0.018, 0.115)),
      this.materials.brass,
    );
    bristles.position.set(0, 0.009, 0.025);

    g.add(block, handle, bristles);
    return g;
  }

  /**
   * Folded Workshop Cleaning Cloth (3 layered fabric folds).
   */
  public createCleaningCloth(): THREE.Group {
    const g = new THREE.Group();
    const layer1 = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.16, 0.01, 0.13)),
      this.materials.clothBlue,
    );
    layer1.position.y = 0.005;
    layer1.castShadow = true;

    const layer2 = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.145, 0.009, 0.115)),
      this.materials.clothBlue,
    );
    layer2.position.set(0.004, 0.013, 0.003);
    layer2.rotation.y = 0.06;

    const fold = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.009, 0.009, 0.15, 10)),
      this.materials.clothBlue,
    );
    fold.rotation.z = Math.PI / 2;
    fold.position.set(0, 0.015, -0.055);

    g.add(layer1, layer2, fold);
    return g;
  }

  /**
   * Graduated 300mm Stainless Steel Rule (3 parts: main rule, beveled edge, hanging hole).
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

    const endCap = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.005, 0.005, 0.004, 10)),
      this.materials.castIron,
    );
    endCap.position.set(-0.145, 0.002, 0);

    g.add(strip, backPlate, endCap);
    return g;
  }

  /**
   * Engineer's Try Square (4 parts: heavy stock, brass face strip, stainless blade, rivets).
   */
  public createTrySquare(): THREE.Group {
    const g = new THREE.Group();
    const stock = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.034, 0.016, 0.13)),
      this.materials.castIronDarkPlate,
    );
    stock.position.set(-0.065, 0.008, 0);
    stock.castShadow = true;

    const brassStrip = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.006, 0.015, 0.128)),
      this.materials.brass,
    );
    brassStrip.position.set(-0.047, 0.008, 0);

    const blade = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.16, 0.003, 0.028)),
      this.materials.stainlessSteel,
    );
    blade.position.set(0.02, 0.008, -0.051);
    blade.castShadow = true;

    const rivetGeo = this.track(new THREE.CylinderGeometry(0.003, 0.003, 0.017, 8));
    for (const rz of [-0.042, -0.058]) {
      const r = new THREE.Mesh(rivetGeo, this.materials.brass);
      r.position.set(-0.065, 0.0085, rz);
      g.add(r);
    }

    g.add(stock, brassStrip, blade);
    return g;
  }

  /**
   * Vernier Caliper (6 parts: main beam, fixed external/internal jaws, slider, movable jaws, thumb roller).
   */
  public createVernierCaliper(): THREE.Group {
    const g = new THREE.Group();
    const beam = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.26, 0.004, 0.022)),
      this.materials.steelRule,
    );
    beam.position.y = 0.004;
    beam.castShadow = true;

    const fixedExtJaw = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.016, 0.004, 0.052)),
      this.materials.stainlessSteel,
    );
    fixedExtJaw.position.set(-0.122, 0.004, 0.026);

    const fixedIntJaw = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.012, 0.004, 0.024)),
      this.materials.stainlessSteel,
    );
    fixedIntJaw.position.set(-0.12, 0.004, -0.018);

    const sliderGroup = new THREE.Group();
    sliderGroup.name = 'caliper_slider_group';
    sliderGroup.position.set(-0.04, 0, 0);

    const slider = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.054, 0.008, 0.028)),
      this.materials.stainlessSteel,
    );
    slider.position.set(0, 0.005, 0);

    const movExtJaw = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.016, 0.004, 0.052)),
      this.materials.stainlessSteel,
    );
    movExtJaw.position.set(-0.018, 0.004, 0.026);

    const movIntJaw = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.012, 0.004, 0.024)),
      this.materials.stainlessSteel,
    );
    movIntJaw.position.set(-0.018, 0.004, -0.018);

    const lockScrew = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0045, 0.0045, 0.012, 10)),
      this.materials.brass,
    );
    lockScrew.name = 'lock_screw';
    lockScrew.position.set(0.01, 0.011, -0.01);

    sliderGroup.add(slider, movExtJaw, movIntJaw, lockScrew);
    g.add(beam, fixedExtJaw, fixedIntJaw, sliderGroup);
    return g;
  }

  /**
   * Outside Micrometer (6 parts: C-frame, anvil, spindle, graduated sleeve, knurled thimble, ratchet stop).
   */
  public createOutsideMicrometer(): THREE.Group {
    const g = new THREE.Group();
    // C-frame built from 3 angled/curved bars
    const frameBack = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.08, 0.008, 0.018)),
      this.materials.paintedMetalDarkSlate,
    );
    frameBack.position.set(-0.02, 0.006, 0.032);
    frameBack.castShadow = true;

    const frameLeft = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.018, 0.008, 0.065)),
      this.materials.paintedMetalDarkSlate,
    );
    frameLeft.position.set(-0.055, 0.006, 0.002);

    const frameRight = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.018, 0.008, 0.065)),
      this.materials.paintedMetalDarkSlate,
    );
    frameRight.position.set(0.015, 0.006, 0.002);

    const anvil = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.004, 0.004, 0.018, 10)),
      this.materials.stainlessSteel,
    );
    anvil.rotation.z = Math.PI / 2;
    anvil.position.set(-0.04, 0.007, -0.022);

    const sleeve = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.009, 0.009, 0.048, 14)),
      this.materials.stainlessSteel,
    );
    sleeve.rotation.z = Math.PI / 2;
    sleeve.position.set(0.042, 0.009, -0.022);

    const spindle = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0038, 0.0038, 0.048, 10)),
      this.materials.stainlessSteel,
    );
    spindle.name = 'micrometer_spindle';
    spindle.rotation.z = Math.PI / 2;
    spindle.position.set(0.0, 0.007, -0.022);

    const lockLever = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0035, 0.0035, 0.012, 8)),
      this.materials.brass,
    );
    lockLever.name = 'lock_screw';
    lockLever.position.set(0.018, 0.013, -0.022);

    const thimbleGroup = new THREE.Group();
    thimbleGroup.name = 'micrometer_thimble_group';
    thimbleGroup.position.set(0.078, 0.012, -0.022);

    const thimble = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.012, 0.012, 0.042, 16)),
      this.materials.aluminium,
    );
    thimble.rotation.z = Math.PI / 2;

    const ratchet = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.007, 0.007, 0.016, 12)),
      this.materials.brass,
    );
    ratchet.name = 'micrometer_ratchet';
    ratchet.rotation.z = Math.PI / 2;
    ratchet.position.set(0.027, 0, 0);

    thimbleGroup.add(thimble, ratchet);
    g.add(frameBack, frameLeft, frameRight, anvil, spindle, sleeve, lockLever, thimbleGroup);
    return g;
  }

  /**
   * Inside Measuring Caliper / Telescoping Bore Gauge (4 parts).
   */
  public createInsideMeasuringGauge(): THREE.Group {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 10)),
      this.materials.stainlessSteel,
    );
    stem.rotation.x = Math.PI / 2;
    stem.position.set(0, 0.007, 0);

    const crossHead = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.006, 0.006, 0.085, 10)),
      this.materials.stainlessSteel,
    );
    crossHead.name = 'inside_cross_head';
    crossHead.rotation.z = Math.PI / 2;
    crossHead.position.set(0, 0.007, 0.065);

    const lockKnob = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.01, 0.01, 0.018, 12)),
      this.materials.brass,
    );
    lockKnob.name = 'lock_screw';
    lockKnob.rotation.x = Math.PI / 2;
    lockKnob.position.set(0, 0.01, -0.07);

    g.add(stem, crossHead, lockKnob);
    return g;
  }

  /**
   * Depth Measurement Micrometer (4 parts: precision base bridge, spindle rod, sleeve, thimble).
   */
  public createDepthMicrometer(): THREE.Group {
    const g = new THREE.Group();
    const baseBar = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.12, 0.016, 0.02)),
      this.materials.castIronDarkPlate,
    );
    baseBar.position.y = 0.008;
    baseBar.castShadow = true;

    const sleeve = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.009, 0.009, 0.055, 14)),
      this.materials.stainlessSteel,
    );
    sleeve.position.y = 0.043;

    const thimble = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.012, 0.012, 0.045, 14)),
      this.materials.aluminium,
    );
    thimble.name = 'depth_thimble';
    thimble.position.y = 0.082;

    const tipRod = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0025, 0.0025, 0.035, 10)),
      this.materials.mildSteel,
    );
    tipRod.name = 'depth_rod';
    tipRod.position.set(0.055, 0.004, 0.03);
    tipRod.rotation.z = Math.PI / 2;

    g.add(baseBar, sleeve, thimble, tipRod);
    return g;
  }

  /**
   * Precision Cast-Iron Surface Plate (4 parts: ribbed under-frame, lapped plate, 2 brass handles).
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

    const handleGeo = this.track(new THREE.CylinderGeometry(0.007, 0.007, 0.14, 10));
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
   * Prussian Blue Marking Medium Bottle (3 parts: bottle, label band, applicator cap).
   */
  public createMarkingMedium(): THREE.Group {
    const g = new THREE.Group();
    const bottle = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.028, 0.03, 0.082, 16)),
      this.materials.plasticBlack,
    );
    bottle.position.y = 0.041;
    bottle.castShadow = true;

    const label = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0305, 0.0305, 0.042, 16)),
      this.materials.prussianBlueLiquid,
    );
    label.position.y = 0.042;

    const cap = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.016, 0.018, 0.026, 12)),
      this.materials.plasticRed,
    );
    cap.name = 'bottle_cap';
    cap.position.y = 0.095;

    g.add(bottle, label, cap);
    return g;
  }

  /**
   * Hardened Engineer's Scriber (3 parts: knurled body, straight point, bent point).
   */
  public createScriber(): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0045, 0.0045, 0.14, 12)),
      this.materials.stainlessSteel,
    );
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.005;

    const tip1 = new THREE.Mesh(
      this.track(new THREE.ConeGeometry(0.004, 0.045, 10)),
      this.materials.castIron,
    );
    tip1.rotation.x = Math.PI / 2;
    tip1.position.set(0, 0.005, 0.092);

    const tip2 = new THREE.Mesh(
      this.track(new THREE.ConeGeometry(0.0035, 0.035, 10)),
      this.materials.castIron,
    );
    tip2.rotation.x = -Math.PI / 3;
    tip2.position.set(0, 0.012, -0.082);

    g.add(body, tip1, tip2);
    return g;
  }

  /**
   * Universal Surface Gauge (5 parts: stepped cast base, vertical pillar, clamp collar, scriber rod).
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
      this.track(new THREE.CylinderGeometry(0.014, 0.014, 0.038, 12)),
      this.materials.mildSteel,
    );
    rocker.position.set(0, 0.035, -0.01);

    const spindle = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0055, 0.0055, 0.24, 12)),
      this.materials.stainlessSteel,
    );
    spindle.position.set(0, 0.14, -0.01);
    spindle.castShadow = true;

    const armGroup = new THREE.Group();
    armGroup.name = 'surface_gauge_arm_group';
    armGroup.position.set(0, 0.155, -0.01);

    const clamp = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.013, 0.013, 0.024, 12)),
      this.materials.brass,
    );
    clamp.name = 'lock_screw';
    clamp.rotation.z = Math.PI / 2;

    const needle = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0028, 0.0015, 0.16, 8)),
      this.materials.mildSteel,
    );
    needle.rotation.x = Math.PI / 2;
    needle.position.set(0.01, 0, 0.045);

    armGroup.add(clamp, needle);
    g.add(base, rocker, spindle, armGroup);
    return g;
  }

  /**
   * Vernier Height Gauge (5 parts: heavy base, graduated upright beam, slider, clamp screw, carbide scriber).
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

    // Graduated main-scale reading face along the vertical column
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
      this.track(new THREE.ConeGeometry(0.004, 0.022, 8)),
      this.materials.castIron,
    );
    scriberTip.rotation.x = Math.PI / 2;
    scriberTip.position.set(0, -0.012, 0.104);

    const lockKnob = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.008, 0.008, 0.016, 10)),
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
   * Spring Divider (4 parts: spring head, hinge pin, twin tapered legs).
   */
  public createDivider(): THREE.Group {
    const g = new THREE.Group();
    const springRing = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.012, 0.0035, 8, 16)),
      this.materials.castIron,
    );
    springRing.rotation.x = Math.PI / 2;
    springRing.position.set(0, 0.007, -0.075);

    const legGeo = this.track(new THREE.ConeGeometry(0.004, 0.16, 8));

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
      this.track(new THREE.CylinderGeometry(0.0022, 0.0022, 0.055, 8)),
      this.materials.brass,
    );
    screwBar.rotation.z = Math.PI / 2;
    screwBar.position.set(0, 0.007, -0.02);

    g.add(springRing, legLPivot, legRPivot, screwBar);
    return g;
  }

  /**
   * Universal Bevel Protractor (4 parts: circular dial, turret ring, clamp knob, stainless blade).
   */
  public createBevelProtractor(): THREE.Group {
    const g = new THREE.Group();
    const dial = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.052, 0.052, 0.008, 24)),
      this.materials.stainlessSteel,
    );
    dial.position.y = 0.005;
    dial.castShadow = true;

    const ring = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.036, 0.036, 0.011, 20)),
      this.materials.aluminium,
    );
    ring.position.y = 0.007;

    const bladePivot = new THREE.Group();
    bladePivot.name = 'protractor_blade_pivot';
    bladePivot.position.set(0, 0.012, 0);
    bladePivot.rotation.y = 0.35;

    const blade = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.24, 0.003, 0.018)),
      this.materials.stainlessSteel,
    );
    blade.position.set(0.03, 0, 0);
    bladePivot.add(blade);

    const knob = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.009, 0.009, 0.014, 12)),
      this.materials.brass,
    );
    knob.name = 'lock_screw';
    knob.position.set(0, 0.016, 0);

    g.add(dial, ring, bladePivot, knob);
    return g;
  }

  /**
   * Centre Punch (3 parts: octagonal shank, tapered neck, 90° conical point).
   */
  public createCentrePunch(): THREE.Group {
    const g = new THREE.Group();
    const shank = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0075, 0.0075, 0.095, 8)),
      this.materials.castIron,
    );
    shank.rotation.x = Math.PI / 2;
    shank.position.set(0, 0.0075, -0.015);
    shank.castShadow = true;

    const neck = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0035, 0.0075, 0.028, 12)),
      this.materials.mildSteel,
    );
    neck.rotation.x = Math.PI / 2;
    neck.position.set(0, 0.0075, 0.046);

    const point = new THREE.Mesh(
      this.track(new THREE.ConeGeometry(0.0035, 0.01, 12)),
      this.materials.stainlessSteel,
    );
    point.rotation.x = Math.PI / 2;
    point.position.set(0, 0.0075, 0.065);

    g.add(shank, neck, point);
    return g;
  }

  /**
   * Workpiece Support / Precision Cast-Iron V-Block & Anvil Pad (4 parts).
   */
  public createWorkpieceSupport(): THREE.Group {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.11, 0.038, 0.09)),
      this.materials.castIronDarkPlate,
    );
    base.position.y = 0.019;
    base.castShadow = true;
    base.receiveShadow = true;

    // Left & right V-shoulders
    const shoulderGeo = this.track(new THREE.BoxGeometry(0.032, 0.022, 0.09));
    const shL = new THREE.Mesh(shoulderGeo, this.materials.mildSteel);
    shL.position.set(-0.038, 0.048, 0);
    const shR = new THREE.Mesh(shoulderGeo, this.materials.mildSteel);
    shR.position.set(0.038, 0.048, 0);

    const rubberMat = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.13, 0.005, 0.11)),
      this.materials.rubber,
    );
    rubberMat.position.y = 0.0025;

    g.add(rubberMat, base, shL, shR);
    return g;
  }

  /**
   * Ball-Peen Hammer (4 parts: contoured hickory wood handle, forged steel head, flat face, spherical peen).
   */
  public createBallPeenHammer(): THREE.Group {
    const g = new THREE.Group();
    const handlePts = [
      new THREE.Vector2(0.011, 0),
      new THREE.Vector2(0.014, 0.05),
      new THREE.Vector2(0.011, 0.14),
      new THREE.Vector2(0.01, 0.22),
      new THREE.Vector2(0.013, 0.27),
      new THREE.Vector2(0, 0.275),
    ];
    const handle = new THREE.Mesh(
      this.track(new THREE.LatheGeometry(handlePts, 12)),
      this.materials.woodHandle,
    );
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0.016, -0.14);
    handle.castShadow = true;

    const headCore = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.018, 0.018, 0.068, 12)),
      this.materials.castIron,
    );
    headCore.rotation.z = Math.PI / 2;
    headCore.position.set(0, 0.018, 0.11);
    headCore.castShadow = true;

    const flatFace = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.019, 0.017, 0.018, 14)),
      this.materials.mildSteel,
    );
    flatFace.rotation.z = Math.PI / 2;
    flatFace.position.set(-0.04, 0.018, 0.11);

    const ballPeen = new THREE.Mesh(
      this.track(new THREE.SphereGeometry(0.016, 12, 12)),
      this.materials.mildSteel,
    );
    ballPeen.position.set(0.042, 0.018, 0.11);

    g.add(handle, headCore, flatFace, ballPeen);
    return g;
  }

  /**
   * Clipboard / Technical Drawing / Inspection Report Sheet (3 parts: board, paper sheet, metal clip).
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
   * Dedicated Slotted & Stepped Calibration Specimen (80 × 52 × 24 mm) for WB-02
   * internal slot width (28.40 mm) and blind pocket depth (14.60 mm) exercises.
   */
  public createTrainingSpecimen(): THREE.Group {
    const g = new THREE.Group();
    const steel = this.materials.stainlessSteel;
    const darkCavity = this.materials.castIronDarkPlate;

    // Base plate floor under the blind pocket (9.4 mm visual height under 14.6 mm step)
    const base = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.088, 0.012, 0.056)),
      darkCavity,
    );
    base.position.set(0, 0.006, 0);
    base.castShadow = true;
    base.receiveShadow = true;

    // Left outer wall forming the internal through-slot (28.4 mm clear gap)
    const leftWall = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.022, 0.028, 0.056)),
      steel,
    );
    leftWall.position.set(-0.033, 0.014, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;

    // Center divider bridge separating the 28.4 mm internal slot from the stepped blind pocket
    const midBridge = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.014, 0.028, 0.056)),
      steel,
    );
    midBridge.position.set(0.012, 0.014, 0);
    midBridge.castShadow = true;
    midBridge.receiveShadow = true;

    // Right wall framing the stepped blind pocket
    const rightWall = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.016, 0.028, 0.056)),
      steel,
    );
    rightWall.position.set(0.036, 0.014, 0);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;

    // Back tie bar keeping the slot edges crisp
    const slotBack = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.03, 0.028, 0.009)),
      steel,
    );
    slotBack.position.set(-0.009, 0.014, -0.0235);
    slotBack.castShadow = true;

    // Subtle brass reference strip marking the top datum rim for depth gauge seating
    const datumStrip = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.038, 0.0018, 0.005)),
      this.materials.brass,
    );
    datumStrip.position.set(0.024, 0.0288, 0.022);

    g.add(base, leftWall, midBridge, rightWall, slotBack, datumStrip);
    return g;
  }

  /**
   * Workshop Magnifying Inspection Glass (6 parts: turned wood handle, brass ferrule,
   * stainless steel bezel ring, convex optical lens, inner retaining ring, glare rim).
   */
  public createMagnifyingGlass(): THREE.Group {
    const g = new THREE.Group();

    const handlePts = [
      new THREE.Vector2(0.0085, 0),
      new THREE.Vector2(0.011, 0.025),
      new THREE.Vector2(0.012, 0.065),
      new THREE.Vector2(0.0105, 0.095),
      new THREE.Vector2(0.008, 0.11),
      new THREE.Vector2(0, 0.112),
    ];
    const handle = new THREE.Mesh(
      this.track(new THREE.LatheGeometry(handlePts, 14)),
      this.materials.woodHandle,
    );
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0.012, -0.095);
    handle.castShadow = true;

    const ferrule = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0095, 0.0105, 0.02, 14)),
      this.materials.brass,
    );
    ferrule.rotation.x = Math.PI / 2;
    ferrule.position.set(0, 0.012, 0.016);
    ferrule.castShadow = true;

    const stem = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.005, 0.006, 0.024, 12)),
      this.materials.stainlessSteel,
    );
    stem.rotation.x = Math.PI / 2;
    stem.position.set(0, 0.012, 0.036);

    const frameRing = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.044, 0.0052, 12, 32)),
      this.materials.stainlessSteel,
    );
    frameRing.rotation.x = Math.PI / 2;
    frameRing.position.set(0, 0.013, 0.088);
    frameRing.castShadow = true;

    const innerRetainer = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.04, 0.0022, 8, 28)),
      this.materials.brass,
    );
    innerRetainer.rotation.x = Math.PI / 2;
    innerRetainer.position.set(0, 0.0145, 0.088);

    const lens = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.0405, 0.0405, 0.007, 28)),
      this.materials.glass,
    );
    lens.position.set(0, 0.013, 0.088);

    g.add(handle, ferrule, stem, frameRing, innerRetainer, lens);
    return g;
  }

  /**
   * Spring-Bow Outside Caliper (5 parts: spring ring, pivot boss, two curved bow legs, adjusting screw).
   */
  public createOutsideCaliper(): THREE.Group {
    const g = new THREE.Group();

    const springRing = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.013, 0.0032, 10, 18)),
      this.materials.castIron,
    );
    springRing.rotation.x = Math.PI / 2;
    springRing.position.set(0, 0.008, -0.072);
    springRing.castShadow = true;

    const pivotBoss = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.008, 0.008, 0.009, 14)),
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
      this.track(new THREE.TubeGeometry(legCurveL, 18, 0.0034, 8, false)),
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
      this.track(new THREE.TubeGeometry(legCurveR, 18, 0.0034, 8, false)),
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
      this.track(new THREE.CylinderGeometry(0.006, 0.006, 0.007, 12)),
      this.materials.brass,
    );
    thumbNut.rotation.z = Math.PI / 2;
    thumbNut.position.set(0.048, 0.007, -0.004);

    g.add(springRing, pivotBoss, legL, legR, screwBar, thumbNut);
    return g;
  }
}
