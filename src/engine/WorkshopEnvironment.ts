import * as THREE from 'three';
import { WORKBENCH_STATIONS, WORKSHOP_DIMENSIONS } from '../config/workshopConfig';
import { WorkshopMaterials } from './MaterialLibrary';
import {
  createSafetySignTexture,
  createToolPosterTexture,
  createWallClockTexture,
  ToolPosterEntry,
} from './ProceduralTextures';

export interface WorkshopEnvironmentHandle {
  group: THREE.Group;
  update: (dt: number) => void;
  dispose: () => void;
}

export function buildWorkshopEnvironment(
  materials: WorkshopMaterials,
  maxAnisotropy: number,
): WorkshopEnvironmentHandle {
  const group = new THREE.Group();
  group.name = 'WorkshopEnvironment';

  const geometries: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];
  const extraTextures: THREE.Texture[] = [];
  const ceilingFans: THREE.Group[] = [];
  let clockSecondHand: THREE.Mesh | null = null;
  let clockMinuteHand: THREE.Mesh | null = null;
  let clockHourHand: THREE.Mesh | null = null;
  let clockElapsed = 0;

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const { width, length, height } = WORKSHOP_DIMENSIONS;
  const halfW = width / 2;
  const halfL = length / 2;

  // 1. Weathered Concrete Floor
  const floorGeo = trackGeo(new THREE.PlaneGeometry(width, length));
  const floorMesh = new THREE.Mesh(floorGeo, materials.floorMaterial);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Anti-fatigue black rubber floor mats in front of each workbench (grounds benches realistically!)
  const matGeo = trackGeo(new THREE.BoxGeometry(0.92, 0.014, 1.82));
  const matEdgeGeo = trackGeo(new THREE.BoxGeometry(0.03, 0.015, 1.82));
  for (const st of WORKBENCH_STATIONS) {
    const isLeft = st.center.x < 0;
    const matX = st.center.x + (isLeft ? 1.15 : -1.15);
    const mat = new THREE.Mesh(matGeo, materials.rubber);
    mat.position.set(matX, 0.007, st.center.z);
    mat.receiveShadow = true;
    group.add(mat);

    const yellowEdge = new THREE.Mesh(matEdgeGeo, materials.paintedMetalSafetyYellow);
    yellowEdge.position.set(matX + (isLeft ? 0.45 : -0.45), 0.0075, st.center.z);
    group.add(yellowEdge);
  }

  // Exterior sunlit sandy-earth courtyard outside lattice windows
  const exteriorGroundGeo = trackGeo(new THREE.PlaneGeometry(80, 80));
  const exteriorMat = new THREE.MeshStandardMaterial({ color: 0xb49b76, roughness: 0.94 });
  extraMaterials.push(exteriorMat);
  const exteriorGround = new THREE.Mesh(exteriorGroundGeo, exteriorMat);
  exteriorGround.rotation.x = -Math.PI / 2;
  exteriorGround.position.set(0, -0.06, 0);
  group.add(exteriorGround);

  // 2. Warm Weathered Ceiling Deck
  const ceilingGeo = trackGeo(new THREE.PlaneGeometry(width, length));
  const ceilingMesh = new THREE.Mesh(ceilingGeo, materials.corrugatedCeiling);
  ceilingMesh.rotation.x = Math.PI / 2;
  ceilingMesh.position.y = height;
  group.add(ceilingMesh);

  // 3. Two-Tone Perimeter Walls + Baseboard Skirting + Dado Cap Rail Molding
  const dadoH = 1.52;
  const wallBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
  ) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };

  // North Wall (z = -halfL)
  wallBox(width, height - dadoH, 0.28, 0, dadoH + (height - dadoH) / 2, -halfL, materials.wallMaterial);
  wallBox(width, dadoH, 0.3, 0, dadoH / 2, -halfL + 0.02, materials.wallDadoMaterial);
  // Dado cap rail & baseboard skirting (North)
  wallBox(width, 0.045, 0.36, 0, dadoH, -halfL + 0.04, materials.paintedMetalDarkSlate);
  wallBox(width, 0.14, 0.34, 0, 0.07, -halfL + 0.03, materials.paintedMetalDarkSlate);

  // South Wall (z = +halfL)
  wallBox(width, height - dadoH, 0.28, 0, dadoH + (height - dadoH) / 2, halfL, materials.wallMaterial);
  wallBox(width, dadoH, 0.3, 0, dadoH / 2, halfL - 0.02, materials.wallDadoMaterial);
  wallBox(width, 0.045, 0.36, 0, dadoH, halfL - 0.04, materials.paintedMetalDarkSlate);
  wallBox(width, 0.14, 0.34, 0, 0.07, halfL - 0.03, materials.paintedMetalDarkSlate);

  // West & East Side Walls — Solid Industrial Walls (windows removed for large readable tool posters!)
  const pillarZs = [-14, -6.35, 0, 6.35, 14];

  for (const sideX of [-halfW, halfW]) {
    const isWest = sideX < 0;
    const inward = isWest ? 1 : -1;

    wallBox(0.28, dadoH, length, sideX, dadoH / 2, 0, materials.wallDadoMaterial);
    wallBox(0.32, 0.14, length, sideX + inward * 0.02, 0.07, 0, materials.paintedMetalDarkSlate);
    wallBox(0.36, 0.045, length, sideX + inward * 0.04, dadoH, 0, materials.paintedMetalDarkSlate);

    // Full solid upper wall replacing former window openings
    wallBox(
      0.28,
      height - dadoH,
      length,
      sideX,
      dadoH + (height - dadoH) / 2,
      0,
      materials.wallMaterial,
    );

    // Wall pillars + electrical switch boxes & steel conduit runs
    for (const pz of pillarZs) {
      wallBox(0.38, height - dadoH, 1.15, sideX + inward * 0.04, dadoH + (height - dadoH) / 2, pz, materials.wallMaterial);
      wallBox(0.4, dadoH, 1.15, sideX + inward * 0.05, dadoH / 2, pz, materials.wallDadoMaterial);

      if (Math.abs(pz) < 10) {
        const swBox = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.08, 0.24, 0.17)),
          materials.paintedMetalGrey,
        );
        swBox.position.set(sideX + inward * 0.25, 1.82, pz);
        group.add(swBox);

        const conduit = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 2.85, 8)),
          materials.paintedMetalDarkSlate,
        );
        conduit.position.set(sideX + inward * 0.24, 3.25, pz + 0.04);
        group.add(conduit);

        const wire = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 1.65, 8)),
          materials.plasticBlack,
        );
        wire.position.set(sideX + inward * 0.24, 0.96, pz + 0.04);
        group.add(wire);
      }
    }

    // Horizontal steel conduit running high above the eye-level tool posters
    const topConduit = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.016, 0.016, length - 1, 8)),
      materials.paintedMetalGrey,
    );
    topConduit.rotation.x = Math.PI / 2;
    topConduit.position.set(sideX + inward * 0.2, height - 0.65, 0);
    group.add(topConduit);
  }

  // 4. Steel Ceiling Rafters & Hanging Ceiling Fans
  const beamGeo = trackGeo(new THREE.BoxGeometry(width - 0.2, 0.3, 0.24));
  for (const z of [-10, -5, 0, 5, 10]) {
    const beam = new THREE.Mesh(beamGeo, materials.paintedMetalDarkSlate);
    beam.position.set(0, height - 0.25, z);
    beam.castShadow = true;
    group.add(beam);
  }

  const fanRodGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 10));
  const fanHubGeo = trackGeo(new THREE.CylinderGeometry(0.115, 0.115, 0.085, 16));
  const fanBladeGeo = trackGeo(new THREE.BoxGeometry(0.7, 0.015, 0.14));
  for (const fz of [-7.5, 0, 7.5]) {
    const fanAssembly = new THREE.Group();
    fanAssembly.position.set(0, height - 0.32, fz);

    const rod = new THREE.Mesh(fanRodGeo, materials.paintedMetalDarkSlate);
    rod.position.y = -0.31;
    fanAssembly.add(rod);

    const spinner = new THREE.Group();
    spinner.position.y = -0.62;
    const hub = new THREE.Mesh(fanHubGeo, materials.paintedMetalDarkSlate);
    spinner.add(hub);

    for (let b = 0; b < 3; b++) {
      const ang = (b * Math.PI * 2) / 3;
      const bladeWrap = new THREE.Group();
      bladeWrap.rotation.y = ang;
      const blade = new THREE.Mesh(fanBladeGeo, materials.woodHandle);
      blade.position.x = 0.42;
      blade.rotation.x = 0.12;
      blade.castShadow = true;
      bladeWrap.add(blade);
      spinner.add(bladeWrap);
    }
    fanAssembly.add(spinner);
    ceilingFans.push(spinner);
    group.add(fanAssembly);
  }

  // 5. Overhead HVAC Ducts, Red Fire Pipe & Industrial Suspended Light Fixtures
  const mainDuct = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.58, 0.38, length - 2)),
    materials.aluminium,
  );
  mainDuct.position.set(-4.8, height - 0.65, 0);
  group.add(mainDuct);

  const firePipe = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.036, 0.036, length - 1.5, 10)),
    materials.paintedMetalRed,
  );
  firePipe.rotation.x = Math.PI / 2;
  firePipe.position.set(2.3, height - 0.44, 0);
  group.add(firePipe);

  const fixtureHousingGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.085, 1.55));
  const fixtureLensGeo = trackGeo(new THREE.PlaneGeometry(0.38, 1.44));
  const fixtureCordGeo = trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.92, 6));
  for (const lx of [-3.6, 3.6]) {
    for (const lz of [-9, -3, 3, 9]) {
      const housing = new THREE.Mesh(fixtureHousingGeo, materials.paintedMetalDarkSlate);
      housing.position.set(lx, height - 0.94, lz);
      housing.castShadow = true;
      group.add(housing);

      const lens = new THREE.Mesh(fixtureLensGeo, materials.ledEmissive);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(lx, height - 0.985, lz);
      group.add(lens);

      for (const cz of [-0.55, 0.55]) {
        const cord = new THREE.Mesh(fixtureCordGeo, materials.paintedMetalDarkSlate);
        cord.position.set(lx, height - 0.46, lz + cz);
        group.add(cord);
      }
    }
  }

  // 6. North Back Wall: Large Chalkboard + Live Analog Wall Clock + Green Pillar Drill + Maroon Tool Cabinet
  const chalkFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.2, 1.75, 0.08)),
    materials.woodHandle,
  );
  chalkFrame.position.set(0, 2.3, -halfL + 0.2);
  chalkFrame.castShadow = true;
  group.add(chalkFrame);

  // Chalkboard tray ledge + tiny chalk pieces & duster
  const chalkTray = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.0, 0.04, 0.14)),
    materials.woodHandle,
  );
  chalkTray.position.set(0, 1.44, -halfL + 0.26);
  group.add(chalkTray);

  const chalkBoard = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(4.95, 1.55)),
    materials.chalkboard,
  );
  chalkBoard.position.set(0, 2.32, -halfL + 0.245);
  group.add(chalkBoard);

  // Analog Workshop Wall Clock centered above the chalkboard (live ticking hands!)
  const clockGroup = new THREE.Group();
  clockGroup.position.set(0, 3.85, -halfL + 0.21);
  const clockRim = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 28)),
    materials.paintedMetalDarkSlate,
  );
  clockRim.rotation.x = Math.PI / 2;
  clockGroup.add(clockRim);

  const clockTex = createWallClockTexture(maxAnisotropy);
  extraTextures.push(clockTex);
  const clockFaceMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: clockTex,
    roughness: 0.45,
  });
  extraMaterials.push(clockFaceMat);
  const clockFace = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.285, 28)), clockFaceMat);
  clockFace.position.z = 0.032;
  clockGroup.add(clockFace);

  const handMatDark = materials.paintedMetalDarkSlate;
  clockHourHand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.13, 0.008)), handMatDark);
  clockHourHand.geometry.translate(0, 0.055, 0);
  clockHourHand.position.z = 0.038;

  clockMinuteHand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.012, 0.19, 0.008)), handMatDark);
  clockMinuteHand.geometry.translate(0, 0.085, 0);
  clockMinuteHand.position.z = 0.042;

  clockSecondHand = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.006, 0.22, 0.006)),
    materials.paintedMetalRed,
  );
  clockSecondHand.geometry.translate(0, 0.095, 0);
  clockSecondHand.position.z = 0.046;

  clockGroup.add(clockHourHand, clockMinuteHand, clockSecondHand);
  group.add(clockGroup);

  // Tool Storage Cabinet (North-West)
  const cabGroup = new THREE.Group();
  cabGroup.position.set(-5.1, 0, -13.15);
  const cabBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.6, 1.95, 0.72)),
    materials.paintedMetalMaroon,
  );
  cabBody.position.y = 0.975;
  cabBody.castShadow = true;
  cabBody.receiveShadow = true;
  const cabSeam = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.03, 1.8, 0.04)),
    materials.paintedMetalDarkSlate,
  );
  cabSeam.position.set(0, 0.97, 0.36);
  const cabHandleL = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.024, 0.16, 0.04)),
    materials.stainlessSteel,
  );
  cabHandleL.position.set(-0.1, 1.05, 0.375);
  const cabHandleR = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.024, 0.16, 0.04)),
    materials.stainlessSteel,
  );
  cabHandleR.position.set(0.1, 1.05, 0.375);
  cabGroup.add(cabBody, cabSeam, cabHandleL, cabHandleR);
  group.add(cabGroup);

  // Upright Green Pillar Drill Press (North-East corner)
  const drillGroup = new THREE.Group();
  drillGroup.position.set(5.3, 0, -12.85);
  drillGroup.rotation.y = -0.35;

  const dBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.1, 0.86)), materials.paintedMetalGreen);
  dBase.position.y = 0.05;
  dBase.castShadow = true;
  const dCol = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 2.1, 16)), materials.mildSteel);
  dCol.position.set(0, 1.1, -0.18);
  dCol.castShadow = true;
  const dTable = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.06, 0.46)), materials.castIronDarkPlate);
  dTable.position.set(0, 1.05, 0.08);
  dTable.castShadow = true;
  const dHead = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.44, 0.76)), materials.paintedMetalGreen);
  dHead.position.set(0, 2.05, -0.02);
  dHead.castShadow = true;
  const dMotor = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.32, 16)), materials.castIron);
  dMotor.position.set(0, 2.05, -0.45);
  const dQuill = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.28, 12)), materials.stainlessSteel);
  dQuill.position.set(0, 1.72, 0.22);
  const dChuck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.024, 0.1, 12)), materials.castIronDarkPlate);
  dChuck.position.set(0, 1.54, 0.22);
  const dLever = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 8)), materials.stainlessSteel);
  dLever.rotation.x = Math.PI / 3;
  dLever.position.set(0.24, 1.98, 0.22);
  drillGroup.add(dBase, dCol, dTable, dHead, dMotor, dQuill, dChuck, dLever);
  group.add(drillGroup);

  // Wall-mounted Red Fire Extinguisher beside South-East entrance pillar
  const feGroup = new THREE.Group();
  feGroup.position.set(halfW - 0.35, 1.05, 12.1);
  const feBody = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.52, 16)),
    materials.paintedMetalRed,
  );
  feBody.castShadow = true;
  const feShoulder = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.095, 14, 10)),
    materials.paintedMetalRed,
  );
  feShoulder.position.y = 0.26;
  const feValve = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.028, 0.032, 0.08, 10)),
    materials.brass,
  );
  feValve.position.y = 0.36;
  const feNozzle = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.014, 0.022, 0.16, 8)),
    materials.plasticBlack,
  );
  feNozzle.rotation.z = 0.55;
  feNozzle.position.set(-0.08, 0.34, 0);
  feGroup.add(feBody, feShoulder, feValve, feNozzle);
  group.add(feGroup);

  // 7. East Wall: Double-Wheel Bench Grinder on Maroon Stand + Wooden Side Stool
  const grinderStand = new THREE.Group();
  grinderStand.position.set(7.2, 0, 8.5);
  grinderStand.rotation.y = -Math.PI / 2;

  const standLegGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.88, 0.06));
  for (const [lx, lz] of [[-0.32, -0.24], [0.32, -0.24], [-0.32, 0.24], [0.32, 0.24]]) {
    const leg = new THREE.Mesh(standLegGeo, materials.paintedMetalMaroon);
    leg.position.set(lx, 0.44, lz);
    leg.castShadow = true;
    grinderStand.add(leg);
  }
  const standTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.05, 0.58)), materials.wood);
  standTop.position.y = 0.9;
  standTop.castShadow = true;
  grinderStand.add(standTop);

  const gMotor = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.34, 18)), materials.paintedMetalGrey);
  gMotor.rotation.z = Math.PI / 2;
  gMotor.position.y = 1.07;
  gMotor.castShadow = true;
  const gWheelL = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 20)), materials.castIron);
  gWheelL.rotation.z = Math.PI / 2;
  gWheelL.position.set(-0.24, 1.07, 0);
  const gWheelR = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 20)), materials.castIron);
  gWheelR.rotation.z = Math.PI / 2;
  gWheelR.position.set(0.24, 1.07, 0);
  grinderStand.add(gMotor, gWheelL, gWheelR);
  group.add(grinderStand);

  const stoolGroup = new THREE.Group();
  stoolGroup.position.set(6.9, 0, 6.65);
  const sLegGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.72, 0.05));
  for (const [lx, lz] of [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.2], [0.22, 0.2]]) {
    const leg = new THREE.Mesh(sLegGeo, materials.woodHandle);
    leg.position.set(lx, 0.36, lz);
    leg.castShadow = true;
    stoolGroup.add(leg);
  }
  const sTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.045, 0.52)), materials.wood);
  sTop.position.y = 0.74;
  sTop.castShadow = true;
  stoolGroup.add(sTop);
  group.add(stoolGroup);

  // 8. West Wall: Molded Brown Shop Chairs
  const buildShopChair = (cx: number, cz: number, rotY: number) => {
    const cGroup = new THREE.Group();
    cGroup.position.set(cx, 0, cz);
    cGroup.rotation.y = rotY;
    const cLegGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.014, 0.44, 8));
    for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
      const leg = new THREE.Mesh(cLegGeo, materials.plasticBrown);
      leg.position.set(lx, 0.22, lz);
      cGroup.add(leg);
    }
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.04, 0.42)), materials.plasticBrown);
    seat.position.y = 0.45;
    seat.castShadow = true;
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.42, 0.04)), materials.plasticBrown);
    back.position.set(0, 0.68, -0.19);
    back.castShadow = true;
    cGroup.add(seat, back);
    group.add(cGroup);
  };
  buildShopChair(-7.2, 8.35, 0.45);
  buildShopChair(-7.2, 2.05, 0.8);

  // 9. South Entrance Metal Double Doors with Solid Jambs
  const doorFrameGroup = new THREE.Group();
  doorFrameGroup.position.set(0, 0, halfL - 0.16);
  const jambGeo = trackGeo(new THREE.BoxGeometry(0.14, 2.55, 0.24));
  const lintelGeo = trackGeo(new THREE.BoxGeometry(2.38, 0.16, 0.24));
  const doorLeafGeo = trackGeo(new THREE.BoxGeometry(1.02, 2.42, 0.07));
  const pushBarGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 10));

  const jambL = new THREE.Mesh(jambGeo, materials.paintedMetalDarkSlate);
  jambL.position.set(-1.12, 1.275, 0);
  const jambR = new THREE.Mesh(jambGeo, materials.paintedMetalDarkSlate);
  jambR.position.set(1.12, 1.275, 0);
  const lintel = new THREE.Mesh(lintelGeo, materials.paintedMetalDarkSlate);
  lintel.position.set(0, 2.52, 0);
  const doorL = new THREE.Mesh(doorLeafGeo, materials.paintedMetalMaroon);
  doorL.position.set(-0.52, 1.21, -0.02);
  const doorR = new THREE.Mesh(doorLeafGeo, materials.paintedMetalMaroon);
  doorR.position.set(0.52, 1.21, -0.02);
  const pushL = new THREE.Mesh(pushBarGeo, materials.stainlessSteel);
  pushL.rotation.z = Math.PI / 2;
  pushL.position.set(-0.52, 1.05, -0.08);
  const pushR = new THREE.Mesh(pushBarGeo, materials.stainlessSteel);
  pushR.rotation.z = Math.PI / 2;
  pushR.position.set(0.52, 1.05, -0.08);
  doorFrameGroup.add(jambL, jambR, lintel, doorL, doorR, pushL, pushR);
  group.add(doorFrameGroup);

  // 10. Safety Signage Posters along East Wall
  const signs: Array<{
    title: string;
    lines: string[];
    accent: string;
    pos: [number, number, number];
    rotY: number;
  }> = [
    {
      title: 'WORKSHOP SAFETY RULES',
      lines: [
        'Wear safety goggles & closed-toe shoes',
        'Secure workpiece firmly in bench vice',
        'Never blow metal filings by mouth',
        'Keep measuring tools clean & calibrated',
      ],
      accent: '#991b1b',
      pos: [halfW - 0.17, 2.15, 6.4],
      rotY: -Math.PI / 2,
    },
    {
      title: '5S FITTING LAB STANDARD',
      lines: [
        'Sort: Only required tools on benchtop',
        'Set in Order: Return files to tool rack',
        'Shine: Brush off chips after filing',
        'Standardize: Zero error tolerance check',
      ],
      accent: '#1e3a8a',
      pos: [halfW - 0.17, 2.15, -0.2],
      rotY: -Math.PI / 2,
    },
    {
      title: 'PRECISION METROLOGY CARE',
      lines: [
        'Wipe anvil faces before zeroing',
        'Use ratchet stop on outside micrometer',
        'Avoid parallax error on steel rule',
        'Store calipers on clean surface pad',
      ],
      accent: '#065f46',
      pos: [halfW - 0.17, 2.15, -6.4],
      rotY: -Math.PI / 2,
    },
  ];

  const signGeo = trackGeo(new THREE.PlaneGeometry(1.42, 1.05));
  for (const s of signs) {
    const tex = createSafetySignTexture(s.title, s.lines, s.accent, maxAnisotropy);
    extraTextures.push(tex);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex,
      roughness: 0.65,
      metalness: 0.02,
    });
    extraMaterials.push(mat);
    const poster = new THREE.Mesh(signGeo, mat);
    poster.position.set(...s.pos);
    poster.rotation.y = s.rotY;
    group.add(poster);
  }

  // 11. Complete Illustrated Operation Tool Reference Posters (1.5X size & detailed specs across ALL 4 walls!)
  const toolPosters: Array<{
    title: string;
    subtitle: string;
    accent: string;
    tools: ToolPosterEntry[];
    pos: [number, number, number];
    rotY: number;
    size?: [number, number];
    imageUrl?: string;
  }> = [
    // North wall (front of workshop)
    {
      title: 'OP 01 — WORKPIECE PREPARATION (11/11)',
      subtitle: 'ALL TOOLS · FIXTURES · WORKPIECES · DISTRACTORS',
      accent: '#b45309',
      imageUrl: '/posters/wb01.jpg',
      tools: [
        { icon: 'vice', name: 'Bench Vice (150 mm)', detail: 'Cast iron body · Hardened knurled jaws | Clamps 100×60×8 mm MS job rigidly' },
        { icon: 'anvil', name: 'Workpiece Support', detail: 'Flat steel resting base block | Prevents benchtop dents & vibration' },
        { icon: 'workpiece', name: 'MS Workpiece (Canonical)', detail: '100×60×8 mm · IS 2062 E250 Steel | Carried forward across OP 01–OP 05' },
        { icon: 'workpiece', name: 'Short Block (Reject)', detail: '80×50×12 mm · Undersize distractor | Reject during blank verification' },
        { icon: 'round_bar', name: 'Round Bar (Reject)', detail: 'Ø65×15 mm · Cylindrical distractor | Reject — wrong stock profile' },
        { icon: 'file', name: 'Flat Bastard File', detail: '250 mm · Double-cut rough grade | Heavy stock & burr removal stroke' },
        { icon: 'file', name: 'Flat Smooth File', detail: '250 mm · Fine finishing grade | Produces smooth flat datum edge' },
        { icon: 'brush', name: 'Steel Wire Brush', detail: 'Hardened steel bristles · Wood handle | Scrub loose rust, oil & mill scale' },
        { icon: 'cloth', name: 'Cleaning Cloth', detail: 'Lint-free shop cotton rag | Wipes filings, oil & dust dry' },
        { icon: 'rule', name: 'Steel Rule (300 mm)', detail: 'Stainless · LC 0.5 mm graduation | Checks edge straightness & flatness' },
        { icon: 'square', name: 'Try Square (150 mm)', detail: 'Brass-bound stock · Steel blade | Verifies exact 90° datum squareness' },
      ],
      pos: [-5.5, 2.75, -halfL + 0.22],
      rotY: 0,
    },
    {
      title: 'OP 02 — MEASURING TECHNIQUES (9/9)',
      subtitle: 'ALL METROLOGY TOOLS · SPECIMEN · LOG SHEET',
      accent: '#1e3a8a',
      imageUrl: '/posters/wb02.jpg',
      tools: [
        { icon: 'rule', name: 'Precision Steel Rule', detail: '0–300 mm · LC 0.5 mm | Align zero flush; avoid parallax' },
        { icon: 'caliper', name: 'Vernier Caliper', detail: '0–150 mm · LC 0.02 mm · +0.04 err | Lock slider before taking reading' },
        { icon: 'micrometer', name: 'Outside Micrometer', detail: '0–25 mm · LC 0.01 mm · Sleeve 0.5 | Use ratchet stop for equal force' },
        { icon: 'inside', name: 'Inside Bore Gauge', detail: 'Expanding legs · Internal contact | Measures slot width 28.4 mm' },
        { icon: 'depth', name: 'Depth Micrometer', detail: '0–100 mm · LC 0.01 mm bridge | Measures pocket depth 14.6 mm' },
        { icon: 'anvil', name: 'Support Block', detail: 'Ground flat reference base | Holds job stable while measuring' },
        { icon: 'workpiece', name: 'Slotted Specimen', detail: '80×52×24 mm training block | Slot 28.4 mm · Pocket 14.6 mm' },
        { icon: 'workpiece', name: 'Ref Steel Block', detail: 'Secondary calibration block | Cross-check instrument zero error' },
        { icon: 'document', name: 'Recording Sheet (LAB-02)', detail: 'Formal metrology observation log | Enter observed & corrected values' },
      ],
      pos: [5.5, 2.75, -halfL + 0.22],
      rotY: 0,
    },
    // South wall (rear of workshop)
    {
      title: 'OP 03 — SURFACE MARKING (8/8)',
      subtitle: 'ALL MARKING TOOLS · PLATE · COATED SPECIMEN',
      accent: '#0f766e',
      imageUrl: '/posters/wb03.jpg',
      tools: [
        { icon: 'plate', name: 'Surface Plate', detail: 'Precision lapped cast-iron plate | Master flat reference datum plane' },
        { icon: 'height_gauge', name: 'Vernier Height Gauge', detail: '0–300 mm · LC 0.02 mm | Scribes parallel line at 25.0 mm' },
        { icon: 'surface_gauge', name: 'Surface Gauge', detail: 'Weighted base · Adjustable scribe arm | Transfers parallel line at 45.0 mm' },
        { icon: 'dye', name: 'Prussian Blue Dye', detail: 'Quick-dry high-contrast marking blue | Coat thin & wait till matte dry' },
        { icon: 'scriber', name: "Engineer's Scriber", detail: 'Hardened knurled steel · 90° tip | Etches baseline clearly at 8.0 mm' },
        { icon: 'rule', name: 'Steel Rule (300 mm)', detail: 'Stainless straightedge · LC 0.5 mm | Datum confirmation & edge guide' },
        { icon: 'cloth', name: 'Cleaning Cloth', detail: 'Dry lint-free cotton cloth | Clean plate dust before marking' },
        { icon: 'workpiece', name: 'Ref Coated Block', detail: 'Prussian-blue coated sample | Shows ideal thin uniform finish' },
      ],
      pos: [-5.1, 2.55, halfL - 0.22],
      rotY: Math.PI,
    },
    {
      title: 'OP 04 — LAYOUT & PUNCHING (8/8)',
      subtitle: 'ALL LAYOUT TOOLS · ANVIL · REFERENCE BLOCK',
      accent: '#7c2d12',
      imageUrl: '/posters/wb04.jpg',
      tools: [
        { icon: 'square', name: 'Try Square (150 mm)', detail: 'Hardened blade · Exact 90° | Scribes X=22 & X=78 mm lines' },
        { icon: 'divider', name: 'Spring Divider', detail: 'Fine bow screw adjustment | Circle R14 mm · Arc R10 mm' },
        { icon: 'protractor', name: 'Bevel Protractor', detail: '360° engraved dial · Lock nut | Sets & scribes 45° bevel line' },
        { icon: 'scriber', name: 'Scriber', detail: 'Sharp carbide/steel needle tip | Draws crisp single-pass lines' },
        { icon: 'punch', name: 'Centre Punch (90°)', detail: 'Hex knurled shank · Hold vertical | Creates C1, C2, C3 guide marks' },
        { icon: 'hammer', name: 'Ball-Peen Hammer', detail: '250 g forged head · Hickory handle | One controlled crisp blow/point' },
        { icon: 'anvil', name: 'Horn Anvil Block', detail: 'Heavy cast-iron rigid backing | Absorbs punch shock cleanly' },
        { icon: 'workpiece', name: 'Ref Layout Block', detail: 'Completed layout reference | Verify geometry before punching' },
      ],
      pos: [5.1, 2.55, halfL - 0.22],
      rotY: Math.PI,
    },
    {
      title: 'OP 05 — FINAL INSPECTION & QA (10/10)',
      subtitle: 'ALL QA TOOLS · PAD · DRAWING · LAB-05 REPORT',
      accent: '#14532d',
      imageUrl: '/posters/wb05.jpg',
      tools: [
        { icon: 'pad', name: 'Inspection Table Pad', detail: 'Non-scratch flat QA mat | Protects finished steel surfaces' },
        { icon: 'workpiece', name: 'Master Specimen', detail: 'Approved reference plate | Compare finish & dimensions' },
        { icon: 'rule', name: 'Steel Rule', detail: 'Stainless · 0.5 mm graduation | Fast outer dimension sanity check' },
        { icon: 'caliper', name: 'Vernier Caliper', detail: 'LC 0.02 mm · Precision jaws | Verifies 100×60×8 mm tolerance' },
        { icon: 'outside_caliper', name: 'Outside Caliper', detail: 'Firm-joint curved steel legs | Comparative diameter/width check' },
        { icon: 'square', name: 'Try Square', detail: '90° precision right-angle | Checks perpendicular layout lines' },
        { icon: 'protractor', name: 'Inspection Protractor', detail: 'Half-circle 0–180° dial | Confirms 45° diagonal angle' },
        { icon: 'loupe', name: 'Magnifying Glass (3.5×)', detail: 'Optical glass · Stainless rim | Inspects C1–C3 craters & lines' },
        { icon: 'document', name: 'Technical Drawing', detail: 'DWG-01 master blueprint | All nominal specs & tolerances' },
        { icon: 'document', name: 'Inspection Report', detail: 'LAB-05 QA sign-off form | PASS/FAIL audit & grading' },
      ],
      pos: [0, 3.9, halfL - 0.22],
      rotY: Math.PI,
    },
    // West Wall — HUGE eye-level posters replacing former windows (facing +X into the aisle!)
    {
      title: 'OP 01 — FILING & PREPARATION TOOLS',
      subtitle: 'WORKBENCH 01 · COMPLETE SPECIFICATION CHART',
      accent: '#b45309',
      imageUrl: '/posters/wb01.jpg',
      tools: [
        { icon: 'vice', name: 'Bench Vice (150 mm)', detail: 'Cast iron body · Knurled jaws | Clamps 100×60×8 mm MS job rigidly' },
        { icon: 'file', name: 'Flat Bastard File', detail: '250 mm · Rough double-cut | Fast burr & scale removal stroke' },
        { icon: 'file', name: 'Flat Smooth File', detail: '250 mm · Fine double-cut | Produces smooth flat datum edge' },
        { icon: 'brush', name: 'Steel Wire Brush', detail: 'Stiff steel bristle rows | Cleans rust, oil & loose filings' },
        { icon: 'cloth', name: 'Cleaning Cloth', detail: 'Dry lint-free cotton rag | Wipes oil, filings & dust dry' },
        { icon: 'workpiece', name: 'MS Workpiece', detail: '100×60×8 mm · IS 2062 E250 | Main job carried across OP 01–05' },
      ],
      pos: [-halfW + 0.22, 2.98, 9.5],
      rotY: Math.PI / 2,
      size: [4.25, 2.55],
    },
    {
      title: 'WORKSHOP HALL & SAFETY EQUIPMENT',
      subtitle: 'MACHINES · STORAGE · SAFETY · SEATING',
      accent: '#44403c',
      imageUrl: '/posters/equipment.jpg',
      tools: [
        { icon: 'vice', name: 'Storage Drawers (×5)', detail: 'Slideable steel under-bench drawers' },
        { icon: 'punch', name: 'Pillar Drill Press', detail: 'NE corner green industrial drill' },
        { icon: 'anvil', name: 'Bench Grinder', detail: 'East wall double-wheel grinder' },
        { icon: 'plate', name: 'Tool Cabinet', detail: 'NW maroon double-door cabinet' },
        { icon: 'dye', name: 'Fire Extinguisher', detail: 'SE entrance pillar safety unit' },
        { icon: 'pad', name: 'Floor Mats (×5)', detail: 'Anti-fatigue yellow-trim mats' },
      ],
      pos: [-halfW + 0.22, 2.98, 3.2],
      rotY: Math.PI / 2,
      size: [4.25, 2.55],
    },
    {
      title: 'OP 03 — SURFACE MARKING TOOLS',
      subtitle: 'WORKBENCH 03 · COMPLETE SPECIFICATION CHART',
      accent: '#0f766e',
      imageUrl: '/posters/wb03.jpg',
      tools: [
        { icon: 'plate', name: 'Surface Plate', detail: 'Precision lapped cast-iron | Master flat reference datum plane' },
        { icon: 'height_gauge', name: 'Vernier Height Gauge', detail: '0–300 mm · LC 0.02 mm | Scribes parallel line at 25.0 mm' },
        { icon: 'surface_gauge', name: 'Surface Gauge', detail: 'Weighted base · Pivot arm | Transfers parallel line at 45.0 mm' },
        { icon: 'dye', name: 'Prussian Blue Dye', detail: 'Uniform matte blue coat | High contrast for scribed lines' },
        { icon: 'scriber', name: "Engineer's Scriber", detail: '90° hooked hardened tip | Draws baseline clearly at 8.0 mm' },
        { icon: 'rule', name: 'Steel Rule (300 mm)', detail: 'LC 0.5 mm · Straightedge | Datum confirmation & edge guide' },
      ],
      pos: [-halfW + 0.22, 2.98, -3.2],
      rotY: Math.PI / 2,
      size: [4.25, 2.55],
    },
    {
      title: 'OP 05 — INSPECTION & QA TOOLS',
      subtitle: 'WORKBENCH 05 · COMPLETE SPECIFICATION CHART',
      accent: '#14532d',
      imageUrl: '/posters/wb05.jpg',
      tools: [
        { icon: 'pad', name: 'Inspection Table Pad', detail: 'Non-scratch flat QA mat | Protects finished steel surfaces' },
        { icon: 'caliper', name: 'Vernier Caliper', detail: 'LC 0.02 mm · Outer jaws | Verifies 100×60×8 mm tolerance' },
        { icon: 'outside_caliper', name: 'Outside Caliper', detail: 'Firm-joint curved steel legs | Comparative fit comparison' },
        { icon: 'square', name: 'Try Square', detail: 'Exact 90° master edge | Checks squareness tolerance' },
        { icon: 'protractor', name: 'Inspection Protractor', detail: '0–180° engraved scale | Checks 45° diagonal angle' },
        { icon: 'loupe', name: 'Magnifying Glass (3.5×)', detail: 'Optical glass · Stainless rim | Inspects C1–C3 craters & lines' },
      ],
      pos: [-halfW + 0.22, 2.98, -9.5],
      rotY: Math.PI / 2,
      size: [4.25, 2.55],
    },
    // East Wall — HUGE eye-level posters replacing former windows (facing -X into the aisle!)
    {
      title: 'OP 02 — PRECISION MEASURING TOOLS',
      subtitle: 'WORKBENCH 02 · COMPLETE SPECIFICATION CHART',
      accent: '#1e3a8a',
      imageUrl: '/posters/wb02.jpg',
      tools: [
        { icon: 'rule', name: 'Precision Steel Rule', detail: '0–300 mm · LC 0.5 mm | Align zero flush; avoid parallax' },
        { icon: 'caliper', name: 'Vernier Caliper', detail: '0–150 mm · LC 0.02 mm | +0.04 mm zero error check' },
        { icon: 'micrometer', name: 'Outside Micrometer', detail: '0–25 mm · LC 0.01 mm | Use ratchet stop · 8.00 mm' },
        { icon: 'inside', name: 'Inside Bore Gauge', detail: 'Expanding legs · Internal | Measures slot width 28.4 mm' },
        { icon: 'depth', name: 'Depth Micrometer', detail: '0–100 mm · LC 0.01 mm | Measures pocket depth 14.6 mm' },
        { icon: 'document', name: 'LAB-02 Log Sheet', detail: 'Formal metrology record | Store observed & corrected values' },
      ],
      pos: [halfW - 0.22, 2.98, 9.5],
      rotY: -Math.PI / 2,
      size: [4.25, 2.55],
    },
    {
      title: 'OP 02 — SPECIMENS & CALIBRATION',
      subtitle: 'WORKBENCH 02 · METROLOGY BASES & TEST BLOCKS',
      accent: '#1d4ed8',
      imageUrl: '/posters/wb02.jpg',
      tools: [
        { icon: 'anvil', name: 'Support Block', detail: 'Ground flat steel base | Keeps job steady during measuring' },
        { icon: 'workpiece', name: 'Slotted Specimen', detail: '80×52×24 mm test block | Slot 28.4 mm · Pocket 14.6 mm' },
        { icon: 'workpiece', name: 'Ref Steel Block', detail: 'Calibration check block | Cross-check instrument zero error' },
        { icon: 'document', name: 'Recording Sheet', detail: 'LAB-02 observation table | Check tolerance & zero correction' },
      ],
      pos: [halfW - 0.22, 2.98, 3.2],
      rotY: -Math.PI / 2,
      size: [4.25, 2.55],
    },
    {
      title: 'OP 04 — LAYOUT & ANGLE TOOLS',
      subtitle: 'WORKBENCH 04 · COMPLETE SPECIFICATION CHART',
      accent: '#7c2d12',
      imageUrl: '/posters/wb04.jpg',
      tools: [
        { icon: 'square', name: 'Try Square (150 mm)', detail: 'Hardened blade · Exact 90° | Scribes X=22 & X=78 mm lines' },
        { icon: 'divider', name: 'Spring Divider', detail: 'Bow-screw needle legs | Circle R14 mm · Arc R10 mm' },
        { icon: 'protractor', name: 'Bevel Protractor', detail: '360° dial · Lock screw | Sets & scribes 45° bevel line' },
        { icon: 'scriber', name: 'Scriber', detail: 'Hardened needle tip | Draws crisp single-pass lines' },
        { icon: 'workpiece', name: 'Ref Layout Block', detail: 'Completed layout sample | Verify geometry before punching' },
      ],
      pos: [halfW - 0.22, 2.98, -3.2],
      rotY: -Math.PI / 2,
      size: [4.25, 2.55],
    },
    {
      title: 'OP 04 — CENTRE PUNCHING & ANVIL',
      subtitle: 'WORKBENCH 04 · STRIKING & SUPPORT TOOLS',
      accent: '#9a3412',
      imageUrl: '/posters/wb04.jpg',
      tools: [
        { icon: 'punch', name: 'Centre Punch (90°)', detail: 'Hex knurled shank · ≤5° tilt | Creates C1, C2, C3 guide marks' },
        { icon: 'hammer', name: 'Ball-Peen Hammer', detail: '250 g forged head · Hickory | One controlled crisp blow/point' },
        { icon: 'anvil', name: 'Horn Anvil Block', detail: 'Heavy cast-iron rigid base | Absorbs punch shock cleanly' },
        { icon: 'document', name: 'Technical Drawing', detail: 'DWG-01 master blueprint | All nominal specs & tolerances' },
        { icon: 'document', name: 'LAB-05 QA Report', detail: 'Final inspection form | PASS/FAIL audit & sign-off' },
      ],
      pos: [halfW - 0.22, 2.98, -9.5],
      rotY: -Math.PI / 2,
      size: [4.25, 2.55],
    },
  ];

  for (const tp of toolPosters) {
    const [pw, ph] = tp.size ?? [3.52, 2.64];
    const tex = createToolPosterTexture(
      tp.title,
      tp.subtitle,
      tp.accent,
      tp.tools,
      maxAnisotropy,
      tp.imageUrl,
    );
    extraTextures.push(tex);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.16,
      roughness: 0.56,
      metalness: 0.0,
    });
    extraMaterials.push(mat);

    // Outward normal direction so poster plane ALWAYS sits 14 mm in front of frame (fixes black occluded posters!)
    const nx = Math.sin(tp.rotY);
    const nz = Math.cos(tp.rotY);

    const frame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(pw + 0.12, ph + 0.12, 0.04)),
      materials.paintedMetalDarkSlate,
    );
    frame.position.set(tp.pos[0] - nx * 0.02, tp.pos[1], tp.pos[2] - nz * 0.02);
    frame.rotation.y = tp.rotY;
    group.add(frame);

    const mesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(pw, ph)), mat);
    mesh.position.set(tp.pos[0] + nx * 0.014, tp.pos[1], tp.pos[2] + nz * 0.014);
    mesh.rotation.y = tp.rotY;
    group.add(mesh);
  }

  // 12. Procedural Instancing (2 single-draw-call InstancedMesh systems for rich grounded realism!)
  const dummy = new THREE.Object3D();

  // 12A. Scattered metallic floor shavings / swarf chips near workbenches, pillar drill & bench grinder
  const chipGeo = trackGeo(new THREE.BoxGeometry(0.018, 0.004, 0.008));
  const chipCount = 120;
  const chipInst = new THREE.InstancedMesh(chipGeo, materials.mildSteel, chipCount);
  chipInst.name = 'InstancedFloorSwarf';
  for (let i = 0; i < chipCount; i++) {
    const cluster = i % 7;
    let cx = 0;
    let cz = 0;
    if (cluster < 5) {
      const st = WORKBENCH_STATIONS[cluster];
      cx = st.center.x + (st.center.x < 0 ? 0.85 : -0.85);
      cz = st.center.z;
    } else if (cluster === 5) {
      cx = 5.1;
      cz = -12.3; // pillar drill
    } else {
      cx = 6.7;
      cz = 8.4; // bench grinder
    }
    const seedA = Math.sin(i * 12.9898) * 43758.5453;
    const seedB = Math.sin(i * 78.233) * 43758.5453;
    const rA = seedA - Math.floor(seedA);
    const rB = seedB - Math.floor(seedB);
    dummy.position.set(cx + (rA - 0.5) * 1.3, 0.0025, cz + (rB - 0.5) * 1.9);
    dummy.rotation.set(0, rA * Math.PI * 2, 0);
    const sc = 0.65 + rB * 0.9;
    dummy.scale.set(sc, 1, sc);
    dummy.updateMatrix();
    chipInst.setMatrixAt(i, dummy.matrix);
  }
  chipInst.instanceMatrix.needsUpdate = true;
  group.add(chipInst);

  // 12B. Overhead steel rafter structural hex bolts/rivets (1 draw call!)
  const boltGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.032, 6));
  const boltZs = [-10, -5, 0, 5, 10];
  const boltXs = [-7, -5, -3, -1, 1, 3, 5, 7];
  const boltInst = new THREE.InstancedMesh(
    boltGeo,
    materials.stainlessSteel,
    boltZs.length * boltXs.length * 2,
  );
  boltInst.name = 'InstancedRafterBolts';
  let bIdx = 0;
  for (const bz of boltZs) {
    for (const bx of boltXs) {
      for (const side of [-0.11, 0.11]) {
        dummy.position.set(bx, height - 0.39, bz + side);
        dummy.rotation.set(Math.PI / 2, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        boltInst.setMatrixAt(bIdx++, dummy.matrix);
      }
    }
  }
  boltInst.instanceMatrix.needsUpdate = true;
  group.add(boltInst);

  return {
    group,
    update: (dt: number) => {
      for (let i = 0; i < ceilingFans.length; i++) {
        ceilingFans[i].rotation.y += dt * (2.15 + i * 0.12);
      }
      // Real ticking analog wall clock
      clockElapsed += dt;
      const now = new Date();
      const sec = now.getSeconds() + (clockElapsed % 1);
      const min = now.getMinutes() + sec / 60;
      const hr = (now.getHours() % 12) + min / 60;
      if (clockSecondHand) clockSecondHand.rotation.z = -(Math.floor(sec) / 60) * Math.PI * 2;
      if (clockMinuteHand) clockMinuteHand.rotation.z = -(min / 60) * Math.PI * 2;
      if (clockHourHand) clockHourHand.rotation.z = -(hr / 12) * Math.PI * 2;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      extraMaterials.forEach((m) => m.dispose());
      extraTextures.forEach((t) => t.dispose());
    },
  };
}
