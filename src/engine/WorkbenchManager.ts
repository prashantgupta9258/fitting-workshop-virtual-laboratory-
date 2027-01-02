import * as THREE from 'three';
import {
  DISTRACTOR_WORKPIECES,
  EXERCISE_WORKPIECE_SPEC,
} from '../config/operation01Config';
import { WORKBENCH_STATIONS } from '../config/workshopConfig';
import { Op04Snapshot } from '../simulation/GeometricalLayoutState';
import { Op03Snapshot } from '../simulation/SurfaceMarkingState';
import { Op01Snapshot } from '../simulation/WorkpiecePreparationState';
import { InteractableCategory, StationId, StationZone } from '../types/workshop';
import { WorkshopMaterials } from './MaterialLibrary';
import { ObjectManager } from './ObjectManager';
import { createStationBoardTexture } from './ProceduralTextures';
import { ToolModelFactory } from './ToolModels';
import { WorkpieceManager } from './WorkpieceManager';
import { WorkpieceSurfaceCanvas } from './WorkpieceSurfaceCanvas';

export interface WorkbenchAssembly {
  station: StationZone;
  group: THREE.Group;
}

export class WorkbenchManager {
  private rootGroup = new THREE.Group();
  private assemblies: WorkbenchAssembly[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private extraMats: THREE.Material[] = [];
  private extraTextures: THREE.Texture[] = [];
  private toolFactory: ToolModelFactory;
  private op01SurfaceCanvas: WorkpieceSurfaceCanvas;
  private op01SurfaceMaterial: THREE.MeshStandardMaterial;

  constructor(
    private materials: WorkshopMaterials,
    private objectManager: ObjectManager,
    private workpieceManager: WorkpieceManager,
    private maxAnisotropy: number,
  ) {
    this.rootGroup.name = 'WorkbenchManager';
    this.toolFactory = new ToolModelFactory(materials);
    this.op01SurfaceCanvas = new WorkpieceSurfaceCanvas();
    this.op01SurfaceMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.op01SurfaceCanvas.texture,
      metalness: 0.82,
      roughness: 0.42,
      envMapIntensity: 0.95,
    });
    this.extraMats.push(this.op01SurfaceMaterial);
    this.buildAllWorkbenches();
    this.syncOp01Surface(this.workpieceManager.getOp01Snapshot());
  }

  public syncOp01Surface(snap: Op01Snapshot): void {
    this.syncWorkpieceSurface(snap, this.workpieceManager.getOp03Snapshot(), this.workpieceManager.getOp04Snapshot());
  }

  public syncWorkpieceSurface(
    op01: Op01Snapshot,
    op03?: Op03Snapshot | null,
    op04?: Op04Snapshot | null,
  ): void {
    this.op01SurfaceCanvas.syncFromSnapshot(op01, op03, op04);
    const hasDryDye = (op03?.markingMediumCoverage ?? 0) >= 80 && (op03?.dyeDryingProgress ?? 0) >= 95;
    this.op01SurfaceMaterial.roughness = hasDryDye
      ? 0.56
      : 0.62 - (op01.surfaceCleanliness / 100) * 0.36;
  }

  public getGroup(): THREE.Group {
    return this.rootGroup;
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private buildAllWorkbenches(): void {
    for (const station of WORKBENCH_STATIONS) {
      const assembly = this.createWorkbench(station);
      this.assemblies.push(assembly);
      this.rootGroup.add(assembly.group);
    }
  }

  private createWorkbench(station: StationZone): WorkbenchAssembly {
    const group = new THREE.Group();
    group.name = station.id;
    group.position.set(station.center.x, 0, station.center.z);
    // Rotate so local +Z faces into the central walkway
    group.rotation.y = station.center.x < 0 ? Math.PI / 2 : -Math.PI / 2;

    const { width: w, depth: d, height: h } = station.benchDimensions;

    // 1. Industrial Tubular Steel Frame Legs + Rubber Leveling Feet
    const legH = h - 0.055;
    const legGeo = this.trackGeo(new THREE.BoxGeometry(0.065, legH, 0.065));
    const footGeo = this.trackGeo(new THREE.CylinderGeometry(0.04, 0.045, 0.025, 12));
    const legX = w / 2 - 0.08;
    const legZ = d / 2 - 0.08;

    for (const [lx, lz] of [
      [-legX, -legZ],
      [legX, -legZ],
      [-legX, legZ],
      [legX, legZ],
    ]) {
      const leg = new THREE.Mesh(legGeo, this.materials.paintedMetalMaroon);
      leg.position.set(lx, legH / 2 + 0.015, lz);
      leg.castShadow = true;
      leg.receiveShadow = true;
      group.add(leg);

      const foot = new THREE.Mesh(footGeo, this.materials.rubber);
      foot.position.set(lx, 0.0125, lz);
      group.add(foot);
    }

    // Cross stretchers & lower steel shelf
    const shelf = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(w - 0.14, 0.028, d - 0.16)),
      this.materials.paintedMetalMaroon,
    );
    shelf.position.set(0, 0.19, 0);
    shelf.receiveShadow = true;
    group.add(shelf);

    // 2. Under-Bench Maroon Steel Storage Drawers (left drawer is articulated & slideable!)
    const drawerUnitGeo = this.trackGeo(new THREE.BoxGeometry(w * 0.42, 0.24, d - 0.18));
    const handleGeo = this.trackGeo(new THREE.BoxGeometry(0.18, 0.022, 0.025));
    const drawerOffsets: Array<{ dx: number; interactable: boolean }> = [
      { dx: -w * 0.24, interactable: true },
      { dx: w * 0.24, interactable: false },
    ];
    for (const { dx, interactable } of drawerOffsets) {
      if (interactable) {
        const drawerGroup = new THREE.Group();
        drawerGroup.name = `bench_drawer_${station.id}`;
        const drawerBox = new THREE.Mesh(drawerUnitGeo, this.materials.paintedMetalMaroon);
        drawerBox.position.set(dx, h - 0.185, 0);
        drawerBox.castShadow = true;
        drawerBox.receiveShadow = true;
        const handle = new THREE.Mesh(handleGeo, this.materials.stainlessSteel);
        handle.position.set(dx, h - 0.16, (d - 0.18) / 2 + 0.014);
        drawerGroup.add(drawerBox, handle);
        group.add(drawerGroup);

        const handleProxy = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(w * 0.4, 0.22, 0.14)),
          new THREE.MeshBasicMaterial({ visible: false }),
        );
        handleProxy.userData.isRaycastProxy = true;
        handleProxy.position.set(dx, h - 0.185, (d - 0.18) / 2 + 0.02);
        drawerGroup.add(handleProxy);

        const isLockedPrepDrawer = station.id === 'workbench_01';
        this.objectManager.register(
          {
            id: `bench_drawer_${station.id}`,
            name: `${station.shortTitle} Storage Drawer`,
            stationId: station.id,
            category: 'fixture',
            description: isLockedPrepDrawer
              ? 'Locked storage drawer on Workbench 01.'
              : 'Heavy-gauge steel under-bench drawer mounted on ball-bearing slides for storing workshop consumables and tools.',
            specification: isLockedPrepDrawer
              ? 'Locked · Access disabled'
              : 'Steel slide drawer · 340 mm travel',
            interactionDistance: 4.5,
            available: !isLockedPrepDrawer,
            pickupEligible: false,
            placementEligible: false,
            hasMechanism: !isLockedPrepDrawer,
            secondaryActionLabel: isLockedPrepDrawer ? undefined : 'Open / Close Drawer',
          },
          drawerGroup,
          handleProxy,
        );
      } else {
        const drawer = new THREE.Mesh(drawerUnitGeo, this.materials.paintedMetalMaroon);
        drawer.position.set(dx, h - 0.185, 0);
        drawer.castShadow = true;
        drawer.receiveShadow = true;
        group.add(drawer);

        const handle = new THREE.Mesh(handleGeo, this.materials.stainlessSteel);
        handle.position.set(dx, h - 0.16, (d - 0.18) / 2 + 0.014);
        group.add(handle);
      }
    }

    // 3. Worktop Surface (calibrates material to each bench's role)
    let topMat: THREE.Material;
    if (station.topSurfaceType === 'hardwood') {
      topMat = this.materials.wood;
    } else if (station.topSurfaceType === 'granite') {
      topMat = this.materials.castIronDarkPlate;
    } else if (station.topSurfaceType === 'laminate') {
      topMat = this.materials.laminateBenchTop;
    } else {
      // Satin matte brushed steel benchtop — eliminates harsh overhead glare in TOP VIEW
      // while keeping tools & workpieces gleaming high-contrast PBR!
      const matteSteelTop = this.materials.mildSteel.clone();
      matteSteelTop.color.setHex(0xadb5bd);
      matteSteelTop.metalness = 0.32;
      matteSteelTop.roughness = 0.78;
      matteSteelTop.envMapIntensity = 0.32;
      this.extraMats.push(matteSteelTop);
      topMat = matteSteelTop;
    }

    const topGeo = this.trackGeo(new THREE.BoxGeometry(w, 0.055, d));
    const benchTop = new THREE.Mesh(topGeo, topMat);
    benchTop.position.set(0, h - 0.0275, 0);
    benchTop.castShadow = true;
    benchTop.receiveShadow = true;
    group.add(benchTop);

    // Steel edge trim band around bench top
    const frontTrim = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(w + 0.01, 0.018, 0.015)),
      this.materials.paintedMetalDarkSlate,
    );
    frontTrim.position.set(0, h - 0.045, d / 2 + 0.004);
    group.add(frontTrim);

    // 4. Optional Blue Perforated Pegboard Backplate
    if (station.hasPegboard) {
      const pegW = w * 0.86;
      const pegH = 0.68;
      const peg = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(pegW, pegH, 0.024)),
        this.materials.pegboard,
      );
      peg.position.set(0, h + pegH / 2 + 0.02, -d / 2 + 0.03);
      peg.castShadow = true;
      peg.receiveShadow = true;
      group.add(peg);

      // Pegboard side brackets
      const bracketGeo = this.trackGeo(new THREE.BoxGeometry(0.035, pegH + 0.06, 0.045));
      for (const bx of [-pegW / 2, pegW / 2]) {
        const br = new THREE.Mesh(bracketGeo, this.materials.paintedMetalGrey);
        br.position.set(bx, h + pegH / 2 + 0.02, -d / 2 + 0.03);
        group.add(br);
      }

      // Decorative rack tools hanging on pegboard
      const spannerGeo = this.trackGeo(new THREE.BoxGeometry(0.02, 0.17, 0.008));
      for (let i = 0; i < 5; i++) {
        const sp = new THREE.Mesh(spannerGeo, this.materials.stainlessSteel);
        sp.position.set(-0.55 + i * 0.11, h + 0.42, -d / 2 + 0.052);
        group.add(sp);
      }
    }

    // 5. Overhead Station Identification Board ("OPERATION 0X / TITLE")
    const signPostH = 1.05;
    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.018, 0.018, signPostH, 10));
    for (const px of [-w * 0.36, w * 0.36]) {
      const post = new THREE.Mesh(postGeo, this.materials.paintedMetalDarkSlate);
      post.position.set(px, h + signPostH / 2, -d / 2 + 0.04);
      group.add(post);
    }

    const boardTex = createStationBoardTexture(
      station.boardHeading,
      station.boardSubheading,
      this.maxAnisotropy,
    );
    this.extraTextures.push(boardTex);
    const boardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: boardTex,
      roughness: 0.42,
      metalness: 0.18,
    });
    this.extraMats.push(boardMat);

    const boardBack = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(w * 0.88, 0.38, 0.035)),
      this.materials.paintedMetalDarkSlate,
    );
    boardBack.position.set(0, h + signPostH + 0.06, -d / 2 + 0.04);
    boardBack.castShadow = true;
    group.add(boardBack);

    const boardFront = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(w * 0.86, 0.36)),
      boardMat,
    );
    boardFront.position.set(0, h + signPostH + 0.06, -d / 2 + 0.06);
    group.add(boardFront);

    // 6. Workbench Zone Raycast Proxy (for looking at the bench itself -> displays station title)
    const benchProxy = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(w, 0.32, d)),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    benchProxy.userData.isRaycastProxy = true;
    benchProxy.position.set(0, h - 0.14, 0);
    group.add(benchProxy);

    this.objectManager.register(
      {
        id: station.id,
        name: station.title,
        stationId: station.id,
        category: 'workbench',
        description: `Dedicated workstation for ${station.boardSubheading.toLowerCase()}.`,
        specification: `Reserved Equipment: ${station.reservedTools.join(', ')}`,
        interactionDistance: 4.8,
        available: true,
        pickupEligible: false,
        placementEligible: true,
        isBenchZone: true,
      },
      benchTop,
      benchProxy,
    );

    this.objectManager.registerStationGroup(station.id, group);

    // 7. Populate Station-Specific Tools, Workpieces & Reserved Areas (all flush on y = h)
    this.populateStationEquipment(station, group, h);

    return { station, group };
  }

  private addTool(
    parent: THREE.Group,
    mesh: THREE.Group,
    pos: [number, number, number],
    rotY: number,
    meta: {
      id: string;
      name: string;
      stationId: StationId;
      category: InteractableCategory;
      description: string;
      specification: string;
      pickupEligible: boolean;
      placementEligible?: boolean;
      secondaryActionLabel?: string;
    },
  ): THREE.Group {
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.y = rotY;
    parent.add(mesh);

    this.objectManager.register(
      {
        id: meta.id,
        name: meta.name,
        stationId: meta.stationId,
        category: meta.category,
        description: meta.description,
        specification: meta.specification,
        interactionDistance: 4.5,
        available: true,
        pickupEligible: meta.pickupEligible,
        placementEligible: meta.placementEligible ?? false,
        secondaryActionLabel: meta.secondaryActionLabel,
      },
      mesh,
    );
    return mesh;
  }

  private populateStationEquipment(station: StationZone, g: THREE.Group, y: number): void {
    switch (station.id) {
      case 'workbench_01': {
        // Bench Vice mounted on front-left corner
        this.addTool(g, this.toolFactory.createBenchVice(), [-0.72, y, 0.28], 0, {
          id: 'wb01_bench_vice',
          name: 'Bench Vice',
          stationId: 'workbench_01',
          category: 'fixture',
          description: 'Heavy-duty cast-iron swivel bench vice bolted to the hardwood top for clamping workpieces during filing.',
          specification: '125 mm serrated hardened steel jaws · 150 mm max opening',
          pickupEligible: false,
          placementEligible: true,
          secondaryActionLabel: 'Operate Handle / Clamp Workpiece',
        });

        // Workpiece Support Block on WB-01
        this.addTool(g, this.toolFactory.createWorkpieceSupport(), [-0.38, y, -0.18], 0, {
          id: 'wb01_workpiece_support',
          name: 'Workpiece Support Block',
          stationId: 'workbench_01',
          category: 'fixture',
          description: 'Flat cast-iron support block for resting steel blanks during inspection, cleaning, and edge checks.',
          specification: 'Hardened cast-iron pad',
          pickupEligible: true,
          placementEligible: true,
          secondaryActionLabel: 'Place Workpiece on Support',
        });

        // Correct Master Mild Steel Workpiece (100 × 60 × 8 mm) with live procedural surface canvas
        this.workpieceManager.registerWorkpiece('wb01_steel_workpiece', 'workbench_01');
        this.addTool(
          g,
          this.toolFactory.createSteelWorkpiece(false, this.op01SurfaceMaterial),
          [-0.36, y, 0.16],
          0.08,
          {
            id: 'wb01_steel_workpiece',
            name: EXERCISE_WORKPIECE_SPEC.label,
            stationId: 'workbench_01',
            category: 'workpiece',
            description: 'Assigned raw mild-steel rectangular blank with mill scale, light rust, and two burred edges awaiting preparation.',
            specification: `${EXERCISE_WORKPIECE_SPEC.material} · ${EXERCISE_WORKPIECE_SPEC.lengthMm} × ${EXERCISE_WORKPIECE_SPEC.widthMm} × ${EXERCISE_WORKPIECE_SPEC.thicknessMm} mm`,
            pickupEligible: true,
          },
        );

        // Distractor Blanks on WB-01 storage zone so Step 01 requires real identification
        this.addTool(g, this.toolFactory.createWorkpieceShortBlock(), [-0.74, y, -0.18], 0.25, {
          id: DISTRACTOR_WORKPIECES.shortBlock.id,
          name: DISTRACTOR_WORKPIECES.shortBlock.name,
          stationId: 'workbench_01',
          category: 'workpiece',
          description: 'Undersized mild-steel stock block kept in the raw material tray (not the assigned practical blank).',
          specification: 'Mild Steel · 80 × 50 × 12 mm',
          pickupEligible: true,
        });

        this.addTool(g, this.toolFactory.createWorkpieceRoundBar(), [-0.94, y, -0.02], 0, {
          id: DISTRACTOR_WORKPIECES.roundBar.id,
          name: DISTRACTOR_WORKPIECES.roundBar.name,
          stationId: 'workbench_01',
          category: 'workpiece',
          description: 'Cylindrical steel bar stock kept in the raw material tray (not the assigned rectangular plate).',
          specification: 'Mild Steel · Ø65 × 15 mm',
          pickupEligible: true,
        });

        // Flat Files (Bastard & Smooth)
        this.addTool(g, this.toolFactory.createFlatFile(false), [-0.04, y, 0.12], 0.08, {
          id: 'wb01_flat_file_bastard',
          name: 'Flat Bastard File',
          stationId: 'workbench_01',
          category: 'tool',
          description: 'Double-cut flat bastard file for rapid stock removal and squaring workpiece edges.',
          specification: '250 mm blade · High-carbon steel · Ergonomic grip',
          pickupEligible: true,
        });
        this.addTool(g, this.toolFactory.createFlatFile(true), [0.1, y, 0.12], 0.04, {
          id: 'wb01_flat_file_smooth',
          name: 'Flat Smooth File',
          stationId: 'workbench_01',
          category: 'tool',
          description: 'Fine double-cut smooth file for finishing flat datum surfaces before layout.',
          specification: '250 mm blade · Smooth grade · Red handle',
          pickupEligible: true,
        });

        // Steel Wire Brush
        this.addTool(g, this.toolFactory.createSteelBrush(), [0.34, y, 0.16], -0.22, {
          id: 'wb01_steel_brush',
          name: 'Steel Wire Brush',
          stationId: 'workbench_01',
          category: 'tool',
          description: 'Used to clear metal filings from file teeth and brush loose scale off the workpiece.',
          specification: 'Hardened brass/steel bristles · Hardwood handle',
          pickupEligible: true,
        });

        // Cleaning Cloth
        this.addTool(g, this.toolFactory.createCleaningCloth(), [0.64, y, 0.22], 0.15, {
          id: 'wb01_cleaning_cloth',
          name: 'Cleaning Cloth',
          stationId: 'workbench_01',
          category: 'tool',
          description: 'Lint-free shop rag for wiping oil, dust, and filings off steel surfaces.',
          specification: 'Woven cotton shop cloth · 300 × 300 mm',
          pickupEligible: true,
        });

        // Steel Rule & Try Square
        this.addTool(g, this.toolFactory.createSteelRule(), [0.58, y, -0.14], -0.05, {
          id: 'wb01_steel_rule',
          name: 'Steel Rule (300 mm)',
          stationId: 'workbench_01',
          category: 'tool',
          description: 'Stainless steel rule for rough stock verification and edge straightness checks.',
          specification: '0.5 mm / 1.0 mm graduations · 300 mm range',
          pickupEligible: true,
        });

        this.addTool(g, this.toolFactory.createTrySquare(), [0.18, y, -0.2], 0.2, {
          id: 'wb01_try_square',
          name: 'Try Square',
          stationId: 'workbench_01',
          category: 'tool',
          description: 'Used to verify 90° squareness and flatness of filed edges against the datum face.',
          specification: '150 mm hardened blade · Cast stock with brass wear face',
          pickupEligible: true,
        });
        break;
      }

      case 'workbench_02': {
        // Steel Rule
        this.addTool(g, this.toolFactory.createSteelRule(), [-0.75, y, 0.15], 0.1, {
          id: 'wb02_steel_rule',
          name: 'Precision Steel Rule',
          stationId: 'workbench_02',
          category: 'tool',
          description: 'Graduated steel rule for direct linear measurement up to 300 mm.',
          specification: 'Least count: 0.5 mm · Satin chrome finish',
          pickupEligible: true,
        });

        // Vernier Caliper
        this.addTool(g, this.toolFactory.createVernierCaliper(), [-0.36, y, 0.16], -0.08, {
          id: 'wb02_vernier_caliper',
          name: 'Vernier Caliper',
          stationId: 'workbench_02',
          category: 'tool',
          description: 'Measures external dimensions, internal bores, and step depths with vernier precision.',
          specification: '0–150 mm range · Least count: 0.02 mm',
          pickupEligible: true,
        });

        // Outside Micrometer
        this.addTool(g, this.toolFactory.createOutsideMicrometer(), [0.02, y, 0.16], 0.15, {
          id: 'wb02_outside_micrometer',
          name: 'Outside Micrometer',
          stationId: 'workbench_02',
          category: 'tool',
          description: 'High-precision screw-thread micrometer with ratchet stop for consistent measuring pressure.',
          specification: '0–25 mm range · Least count: 0.01 mm',
          pickupEligible: true,
        });

        // Inside Measuring Gauge / Caliper
        this.addTool(g, this.toolFactory.createInsideMeasuringGauge(), [0.36, y, 0.15], 0.25, {
          id: 'wb02_inside_gauge',
          name: 'Inside Caliper / Telescoping Gauge',
          stationId: 'workbench_02',
          category: 'tool',
          description: 'Telescoping inside caliper for measuring internal slots and bores on calibration specimens.',
          specification: '12–50 mm internal span · Knurled locking stem',
          pickupEligible: true,
        });

        // Depth Micrometer
        this.addTool(g, this.toolFactory.createDepthMicrometer(), [0.64, y, 0.14], -0.1, {
          id: 'wb02_depth_micrometer',
          name: 'Depth Measurement Micrometer',
          stationId: 'workbench_02',
          category: 'tool',
          description: 'Measures blind hole depths, recessed steps, and shoulder heights accurately.',
          specification: '0–25 mm rod · Least count: 0.02 mm',
          pickupEligible: true,
        });

        // Measurement Recording Sheet
        this.addTool(g, this.toolFactory.createDocumentSheet('recording'), [0.58, y, -0.2], -0.14, {
          id: 'wb02_recording_sheet',
          name: 'Measurement Recording Sheet',
          stationId: 'workbench_02',
          category: 'document',
          description: 'Tabular laboratory log sheet (LAB-02) for recording multi-instrument dimensional measurements.',
          specification: 'Practical Form LAB-02 · Dimensions & Least Count Log',
          pickupEligible: false,
        });

        // Workpiece Support Block on WB-02 measurement zone
        this.addTool(g, this.toolFactory.createWorkpieceSupport(), [-0.18, y, -0.2], 0, {
          id: 'wb02_workpiece_support',
          name: 'Measurement Support Block',
          stationId: 'workbench_02',
          category: 'fixture',
          description: 'Precision flat steel support pad for seating the prepared mild-steel workpiece during measurement.',
          specification: 'Ground cast-iron support pad',
          pickupEligible: true,
          placementEligible: true,
          secondaryActionLabel: 'Place Workpiece on Support',
        });

        // Dedicated Slotted & Stepped Calibration Specimen (real internal slot + blind step pocket)
        this.addTool(g, this.toolFactory.createTrainingSpecimen(), [0.18, y, -0.2], 0.06, {
          id: 'wb02_training_specimen',
          name: 'Slotted Calibration Specimen',
          stationId: 'workbench_02',
          category: 'workpiece',
          description: 'Dedicated stepped steel specimen with a 28.40 mm internal slot and 14.60 mm blind pocket for internal and depth measurement exercises.',
          specification: 'Slot: 28.40 mm · Blind pocket depth: 14.60 mm',
          pickupEligible: true,
        });

        // Reference block on WB-02 (kept far left rear so player brings prepared wb01_steel_workpiece to main support pad)
        this.workpieceManager.registerWorkpiece('wb02_steel_workpiece', 'workbench_02');
        this.addTool(g, this.toolFactory.createSteelWorkpiece(false), [-0.72, y, -0.22], 0.05, {
          id: 'wb02_steel_workpiece',
          name: 'Secondary Reference Steel Block',
          stationId: 'workbench_02',
          category: 'workpiece',
          description: 'Shop reference steel block (do not confuse with your prepared wb01_steel_workpiece from Operation 01).',
          specification: 'Secondary shop check block',
          pickupEligible: true,
        });
        break;
      }

      case 'workbench_03': {
        // Precision Surface Plate (center-left)
        const plateY = y + 0.082; // top of surface plate
        this.addTool(g, this.toolFactory.createSurfacePlate(), [-0.24, y, 0.02], 0, {
          id: 'wb03_surface_plate',
          name: 'Cast-Iron Surface Plate',
          stationId: 'workbench_03',
          category: 'fixture',
          description: 'Precision-scraped cast-iron reference datum plane for height gauge and surface gauge scribing.',
          specification: '600 × 480 mm · Grade 1 Flatness (±0.008 mm)',
          pickupEligible: false,
          placementEligible: true,
          secondaryActionLabel: 'Place Workpiece on Datum',
        });

        // Vernier Height Gauge standing on the surface plate
        this.addTool(g, this.toolFactory.createVernierHeightGauge(), [-0.42, plateY, -0.08], 0.3, {
          id: 'wb03_vernier_height_gauge',
          name: 'Vernier Height Gauge',
          stationId: 'workbench_03',
          category: 'tool',
          description: 'Precision vertical scribing instrument referenced directly from the surface plate datum.',
          specification: '0–300 mm column · 0.02 mm vernier · Carbide scriber',
          pickupEligible: true,
        });

        // Surface Gauge standing on the surface plate
        this.addTool(g, this.toolFactory.createSurfaceGauge(), [-0.04, plateY, -0.06], -0.35, {
          id: 'wb03_surface_gauge',
          name: 'Universal Surface Gauge',
          stationId: 'workbench_03',
          category: 'tool',
          description: 'Scribing block with rocker-arm fine adjustment for parallel layout lines.',
          specification: 'Stepped cast base · 240 mm spindle · Hardened needle',
          pickupEligible: true,
        });

        // Secondary sample coated block kept aside so main surface plate stays clear for wb01_steel_workpiece
        this.workpieceManager.registerWorkpiece('wb03_steel_workpiece', 'workbench_03', true);
        this.addTool(g, this.toolFactory.createSteelWorkpiece(true), [0.32, y, -0.02], 0, {
          id: 'wb03_steel_workpiece',
          name: 'Reference Sample Coated Block',
          stationId: 'workbench_03',
          category: 'workpiece',
          description: 'Secondary reference block pre-coated with Prussian blue dye (bring your prepared wb01_steel_workpiece onto the main Surface Plate).',
          specification: 'Secondary demo block · 100 × 60 × 8 mm',
          pickupEligible: true,
        });

        // Marking Medium bottle
        this.addTool(g, this.toolFactory.createMarkingMedium(), [0.32, y, -0.18], 0, {
          id: 'wb03_marking_medium',
          name: 'Marking Medium (Prussian Blue)',
          stationId: 'workbench_03',
          category: 'tool',
          description: 'Fast-drying blue layout dye brushed onto steel surfaces so scribed lines stand out sharply.',
          specification: '100 ml layout fluid with brush applicator cap',
          pickupEligible: true,
        });

        // Scriber
        this.addTool(g, this.toolFactory.createScriber(), [0.36, y, 0.14], 0.2, {
          id: 'wb03_scriber',
          name: 'Engineer’s Scriber',
          stationId: 'workbench_03',
          category: 'tool',
          description: 'Hardened tool-steel scribing needle for etching crisp reference lines into marking dye.',
          specification: 'Double-ended straight & 90° bent points',
          pickupEligible: true,
        });

        // Steel Rule & Cleaning Cloth
        this.addTool(g, this.toolFactory.createSteelRule(), [0.68, y, 0.12], -0.1, {
          id: 'wb03_steel_rule',
          name: 'Steel Rule',
          stationId: 'workbench_03',
          category: 'tool',
          description: 'Used to set height gauge offsets and verify scribed layout coordinates.',
          specification: '300 mm stainless steel rule',
          pickupEligible: true,
        });

        this.addTool(g, this.toolFactory.createCleaningCloth(), [0.68, y, -0.2], 0.3, {
          id: 'wb03_cleaning_cloth',
          name: 'Cleaning Cloth',
          stationId: 'workbench_03',
          category: 'tool',
          description: 'Used to clean the cast-iron surface plate before placing gauges or workpieces.',
          specification: 'Clean lint-free cotton cloth',
          pickupEligible: true,
        });
        break;
      }

      case 'workbench_04': {
        // Left side: Geometrical Layout Sub-zone
        this.addTool(g, this.toolFactory.createTrySquare(), [-0.88, y, 0.1], 0.1, {
          id: 'wb04_try_square',
          name: 'Try Square',
          stationId: 'workbench_04',
          category: 'tool',
          description: 'Guides perpendicular scribing lines cleanly from the machined datum edge.',
          specification: '150 mm blade · Brass-faced cast stock',
          pickupEligible: true,
        });

        this.addTool(g, this.toolFactory.createDivider(), [-0.52, y, 0.14], -0.18, {
          id: 'wb04_divider',
          name: 'Spring Divider',
          stationId: 'workbench_04',
          category: 'tool',
          description: 'Transfers equal spacings and scribes circular arcs and hole pitch circles.',
          specification: '150 mm hardened spring steel legs · Screw adjustment',
          pickupEligible: true,
        });

        this.addTool(g, this.toolFactory.createBevelProtractor(), [-0.14, y, 0.12], 0.05, {
          id: 'wb04_bevel_protractor',
          name: 'Universal Bevel Protractor',
          stationId: 'workbench_04',
          category: 'tool',
          description: 'Precision angular layout instrument for setting chamfers and inclined lines.',
          specification: '0–360° dial · 5 arc-minute vernier resolution',
          pickupEligible: true,
        });

        this.addTool(g, this.toolFactory.createScriber(), [-0.32, y, -0.22], 0.35, {
          id: 'wb04_scriber',
          name: 'Scriber',
          stationId: 'workbench_04',
          category: 'tool',
          description: 'Etches intersecting geometrical layout lines along straightedges and bevel blades.',
          specification: 'Hardened high-carbon tool steel',
          pickupEligible: true,
        });

        // Right side: Distinct Physical Sub-Activity Zone — Centre Punching Station
        const punchZoneMat = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.76, 0.008, 0.68)),
          this.materials.rubber,
        );
        punchZoneMat.position.set(0.68, y + 0.004, 0.04);
        punchZoneMat.receiveShadow = true;
        g.add(punchZoneMat);

        // Safety yellow border trim around Centre Punching zone
        const punchRim = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.78, 0.004, 0.7)),
          this.materials.paintedMetalSafetyYellow,
        );
        punchRim.position.set(0.68, y + 0.002, 0.04);
        g.add(punchRim);

        // Workpiece Support (Cast-iron V-block / Anvil pad)
        this.addTool(g, this.toolFactory.createWorkpieceSupport(), [0.56, y + 0.008, 0.06], 0, {
          id: 'wb04_workpiece_support',
          name: 'Workpiece Support Block',
          stationId: 'workbench_04',
          category: 'fixture',
          description: 'Rigid cast-iron support anvil inside the dedicated centre-punching zone to absorb hammer impact.',
          specification: 'Hardened cast-iron V-block & impact pad',
          pickupEligible: true,
          placementEligible: true,
          secondaryActionLabel: 'Support Workpiece for Punching',
        });

        // Secondary sample block kept aside so WB-04 anvil pad stays clear for canonical wb01_steel_workpiece
        this.workpieceManager.registerWorkpiece('wb04_steel_workpiece', 'workbench_04', true);
        this.addTool(g, this.toolFactory.createSteelWorkpiece(true), [0.88, y + 0.008, 0.28], 0, {
          id: 'wb04_steel_workpiece',
          name: 'Reference Sample Layout Block',
          stationId: 'workbench_04',
          category: 'workpiece',
          description: 'Secondary reference plate. Bring your canonical wb01_steel_workpiece onto the anvil support block for layout and punching.',
          specification: 'Reference sample · 100 × 60 × 8 mm',
          pickupEligible: true,
        });

        // Centre Punch
        this.addTool(g, this.toolFactory.createCentrePunch(), [0.84, y + 0.008, 0.14], -0.25, {
          id: 'wb04_centre_punch',
          name: 'Centre Punch (90°)',
          stationId: 'workbench_04',
          category: 'tool',
          description: 'Creates permanent conical witness marks and drill-centering dimples at line intersections.',
          specification: '90° included point angle · Knurled octagonal shank',
          pickupEligible: true,
        });

        // Ball-Peen Hammer
        this.addTool(g, this.toolFactory.createBallPeenHammer(), [0.88, y + 0.008, -0.1], 0.42, {
          id: 'wb04_ball_peen_hammer',
          name: 'Ball-Peen Hammer',
          stationId: 'workbench_04',
          category: 'tool',
          description: 'Delivers controlled vertical strikes onto the centre punch head.',
          specification: '340 g forged steel head · Seasoned hickory shaft',
          pickupEligible: true,
        });
        break;
      }

      case 'workbench_05': {
        // Precision Inspection Pad / Table
        const padMesh = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.68, 0.022, 0.52)),
          this.materials.castIronDarkPlate,
        );
        padMesh.position.set(-0.55, y + 0.011, 0.02);
        padMesh.castShadow = true;
        padMesh.receiveShadow = true;
        const padGroup = new THREE.Group();
        padGroup.add(padMesh);
        this.addTool(g, padGroup, [0, 0, 0], 0, {
          id: 'wb05_inspection_table',
          name: 'Inspection Table Pad',
          stationId: 'workbench_05',
          category: 'fixture',
          description: 'Flat reference inspection pad for final dimensional verification and tolerance checks.',
          specification: '680 × 520 mm ground inspection surface',
          pickupEligible: false,
          placementEligible: true,
          secondaryActionLabel: 'Place Part for Inspection',
        });

        // Secondary sample block kept aside so inspection pad stays clear for canonical wb01_steel_workpiece
        this.workpieceManager.registerWorkpiece('wb05_steel_workpiece', 'workbench_05', true);
        this.addTool(g, this.toolFactory.createSteelWorkpiece(true), [-0.22, y + 0.022, -0.18], 0, {
          id: 'wb05_steel_workpiece',
          name: 'Reference Master Specimen',
          stationId: 'workbench_05',
          category: 'workpiece',
          description: 'Shop master reference plate kept beside the inspection pad (place wb01_steel_workpiece on the pad for LAB-05 inspection).',
          specification: 'Tolerance ±0.20 mm · Reference specimen',
          pickupEligible: true,
        });

        // Steel Rule
        this.addTool(g, this.toolFactory.createSteelRule(), [-0.05, y, 0.2], 0.05, {
          id: 'wb05_steel_rule',
          name: 'Steel Rule',
          stationId: 'workbench_05',
          category: 'tool',
          description: 'Verifies overall layout line spacing against technical drawing dimensions.',
          specification: '300 mm stainless steel rule',
          pickupEligible: true,
        });

        // Vernier Caliper
        this.addTool(g, this.toolFactory.createVernierCaliper(), [-0.02, y, 0.0], -0.1, {
          id: 'wb05_vernier_caliper',
          name: 'Vernier Caliper',
          stationId: 'workbench_05',
          category: 'tool',
          description: 'Verifies final slot widths, edge offsets, and overall tolerances to 0.02 mm.',
          specification: '0–150 mm range · 0.02 mm resolution',
          pickupEligible: true,
        });

        // Outside Caliper (dedicated external bow-caliper inspection)
        this.addTool(g, this.toolFactory.createOutsideCaliper(), [0.12, y, -0.24], 0.24, {
          id: 'wb05_outside_caliper',
          name: 'Outside Caliper',
          stationId: 'workbench_05',
          category: 'tool',
          description: 'Spring-bow outside caliper for transferring and verifying external length, width, and thickness.',
          specification: '150 mm curved bow legs · Brass fine-adjust screw',
          pickupEligible: true,
        });

        // Try Square
        this.addTool(g, this.toolFactory.createTrySquare(), [0.34, y, 0.18], 0.18, {
          id: 'wb05_try_square',
          name: 'Try Square',
          stationId: 'workbench_05',
          category: 'tool',
          description: 'Checks perpendicularity of scribed layout lines and machined datum edges.',
          specification: '150 mm engineer’s square',
          pickupEligible: true,
        });

        // Protractor
        this.addTool(g, this.toolFactory.createBevelProtractor(), [0.36, y, -0.18], -0.25, {
          id: 'wb05_protractor',
          name: 'Inspection Protractor',
          stationId: 'workbench_05',
          category: 'tool',
          description: 'Verifies chamfer angles and angular layout tolerances against the blueprint.',
          specification: '0–360° stainless protractor',
          pickupEligible: true,
        });

        // Magnifying Inspection Glass
        this.addTool(g, this.toolFactory.createMagnifyingGlass(), [0.56, y, 0.02], -0.45, {
          id: 'wb05_magnifying_glass',
          name: 'Magnifying Inspection Glass',
          stationId: 'workbench_05',
          category: 'tool',
          description: 'Optical 3.5× inspection loupe for closely inspecting scribed lines and conical centre-punch marks.',
          specification: '80 mm convex glass lens · 3.5× magnification',
          pickupEligible: true,
        });

        // Technical Drawing
        this.addTool(g, this.toolFactory.createDocumentSheet('drawing'), [0.78, y, -0.18], -0.06, {
          id: 'wb05_technical_drawing',
          name: 'Technical Drawing (DWG-01)',
          stationId: 'workbench_05',
          category: 'document',
          description: 'Master orthographic engineering drawing specifying nominal dimensions and ±0.20 mm tolerances.',
          specification: 'Drawing DWG-01 · Mild Steel Fitting Practical',
          pickupEligible: false,
        });

        // Inspection Report
        this.addTool(g, this.toolFactory.createDocumentSheet('inspection'), [0.78, y, 0.18], 0.08, {
          id: 'wb05_inspection_report',
          name: 'Final Inspection Report',
          stationId: 'workbench_05',
          category: 'document',
          description: 'Quality verification sheet for recording measured vs. blueprint tolerances and pass/fail status.',
          specification: 'QA Report Form LAB-05 · Final Practical Sign-off',
          pickupEligible: false,
        });
        break;
      }
    }
  }

  public dispose(): void {
    this.toolFactory.dispose();
    this.op01SurfaceCanvas.dispose();
    this.geos.forEach((g) => g.dispose());
    this.extraMats.forEach((m) => m.dispose());
    this.extraTextures.forEach((t) => t.dispose());
  }
}
