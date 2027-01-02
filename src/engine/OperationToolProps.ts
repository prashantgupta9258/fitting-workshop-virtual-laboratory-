import * as THREE from 'three';
import { TenOperationId } from '../config/tenOperationsConfig';

export interface OperationToolRig {
  group: THREE.Group;
  update: (opId: TenOperationId, progress: number, dt: number, manualOffsetMm: number, isManual: boolean, selectedInstrumentIdx: number, instrumentAngleDeg: number) => void;
  dispose: () => void;
}

export interface ToolRigConstants {
  wpCenterX: number;
  wpCenterZ: number;
  wpLength: number;
  wpWidth: number;
  wpTopY: number;
  wpDatumX: number;
  ruleLength: number;
  ruleAlignedCenterX: number;
  mmPerMeter: number;
}

function createSteelRuleTexture(wpLength: number, ruleLength: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < c.height; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.04)';
    ctx.fillRect(0, y, c.width, 1);
  }

  const pxPerMm = (c.width * (wpLength / ruleLength)) / 100;
  const zeroPx = Math.round(c.width * (0.015 / ruleLength));
  ctx.strokeStyle = '#090d12';
  ctx.fillStyle = '#090d12';
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';

  for (let mm = 0; mm <= 130; mm++) {
    const x = zeroPx + mm * pxPerMm;
    if (x > c.width - 6) break;
    const isMajor = mm % 10 === 0;
    const isHalf = mm % 5 === 0 && !isMajor;
    ctx.lineWidth = isMajor ? 3.5 : isHalf ? 2.2 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, isMajor ? 60 : isHalf ? 40 : 24);
    ctx.stroke();
    if (isMajor && mm <= 120) ctx.fillText(String(mm), x, 96);
  }
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(zeroPx, 0);
  ctx.lineTo(zeroPx, c.height);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.fillText('METRIC STEEL RULE (mm)  ·  L.C. 0.5 mm', 340, 158);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds REAL 3D PBR tool meshes for all 10 operations so selecting an operation
 * changes actual tool geometry, physical placement, and working behavior — never
 * an abstract floating marker.
 */
export function createOperationToolRig(
  cfg: ToolRigConstants,
  steelMat: THREE.MeshStandardMaterial,
  castIronMat: THREE.MeshStandardMaterial,
): OperationToolRig {
  const group = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xdba940,
    roughness: 0.2,
    metalness: 0.95,
    envMapIntensity: 1.5,
  });
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.36,
    metalness: 0.08,
    envMapIntensity: 0.9,
  });
  const woodHandleMat = new THREE.MeshStandardMaterial({
    color: 0x8a5218,
    roughness: 0.5,
    metalness: 0.02,
    envMapIntensity: 0.85,
  });
  const blueCoatMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.18,
    metalness: 0.12,
    transparent: true,
    opacity: 0.78,
  });
  const scribeLineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const accentLineMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const greenMarkMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });

  // 1. STEEL RULE (real graduated blade)
  const ruleTex = createSteelRuleTexture(cfg.wpLength, cfg.ruleLength);
  const ruleGroup = new THREE.Group();
  const ruleMesh = new THREE.Mesh(
    new THREE.BoxGeometry(cfg.ruleLength, 0.004, 0.056),
    [steelMat, steelMat, new THREE.MeshStandardMaterial({ map: ruleTex, roughness: 0.32, metalness: 0.72 }), steelMat, steelMat, steelMat],
  );
  ruleMesh.castShadow = true;
  ruleGroup.add(ruleMesh);
  const ruleRestPos = new THREE.Vector3(0.56, 0.882, 0.16);
  group.add(ruleGroup);

  // Length mark at 100 mm edge
  const lengthMark = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.003, cfg.wpWidth + 0.004), greenMarkMat);
  lengthMark.position.set(cfg.wpDatumX + cfg.wpLength, cfg.wpTopY + 0.002, cfg.wpCenterZ);
  lengthMark.visible = false;
  group.add(lengthMark);

  // 2. SURFACE MARKING: Prussian Blue coat + Brush
  const blueCoat = new THREE.Mesh(new THREE.BoxGeometry(cfg.wpLength - 0.004, 0.0018, cfg.wpWidth - 0.004), blueCoatMat);
  blueCoat.position.set(cfg.wpCenterX, cfg.wpTopY + 0.001, cfg.wpCenterZ);
  blueCoat.scale.set(0.001, 1, 1);
  blueCoat.visible = false;
  group.add(blueCoat);

  const brushGroup = new THREE.Group();
  const brushHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.011, 0.16, 10), woodHandleMat);
  brushHandle.position.y = 0.1;
  const brushFerrule = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.018, 0.016), steelMat);
  brushFerrule.position.y = 0.025;
  const brushBristle = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.024, 0.014), new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.9 }));
  brushBristle.position.y = 0.012;
  brushGroup.add(brushHandle, brushFerrule, brushBristle);
  brushGroup.visible = false;
  group.add(brushGroup);

  // 3. SCRIBER: Real pointed steel rod + knurled brass grip + growing scribed line
  const scriberGroup = new THREE.Group();
  const scriberBody = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.18, 10), steelMat);
  scriberBody.position.y = 0.09;
  const scriberGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.06, 12), brassMat);
  scriberGrip.position.y = 0.095;
  const scriberTip = new THREE.Mesh(new THREE.ConeGeometry(0.0045, 0.022, 10), steelMat);
  scriberTip.rotation.x = Math.PI;
  scriberTip.position.y = 0.011;
  scriberGroup.add(scriberBody, scriberGrip, scriberTip);
  scriberGroup.visible = false;
  group.add(scriberGroup);

  const scribedLine = new THREE.Mesh(new THREE.BoxGeometry(cfg.wpLength - 0.03, 0.002, 0.003), scribeLineMat);
  scribedLine.position.set(cfg.wpCenterX, cfg.wpTopY + 0.0015, cfg.wpCenterZ - 0.02);
  scribedLine.visible = false;
  group.add(scribedLine);

  // 4. TRY SQUARE: Heavy cast stock + perpendicular steel blade + 90° line
  const trySquareGroup = new THREE.Group();
  const tsStock = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.024, 0.13), castIronMat);
  tsStock.position.set(-0.015, 0.012, 0);
  tsStock.castShadow = true;
  const tsBlade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.004, 0.036), steelMat);
  tsBlade.position.set(0.075, 0.004, -0.042);
  tsBlade.castShadow = true;
  trySquareGroup.add(tsStock, tsBlade);
  trySquareGroup.visible = false;
  group.add(trySquareGroup);

  const perpLine = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.002, cfg.wpWidth - 0.016), accentLineMat);
  perpLine.position.set(cfg.wpDatumX + 0.09, cfg.wpTopY + 0.0018, cfg.wpCenterZ);
  perpLine.visible = false;
  group.add(perpLine);

  // 5. SPRING DIVIDER: Two angled legs + spring bow + live arc ring
  const dividerGroup = new THREE.Group();
  const legGeo = new THREE.ConeGeometry(0.0045, 0.15, 8);
  const legL = new THREE.Mesh(legGeo, steelMat);
  legL.rotation.x = Math.PI;
  legL.position.set(-0.018, 0.075, 0);
  legL.rotation.z = -0.18;
  const legR = new THREE.Mesh(legGeo, steelMat);
  legR.rotation.x = Math.PI;
  legR.position.set(0.018, 0.075, 0);
  legR.rotation.z = 0.18;
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 8, 16), brassMat);
  bow.position.set(0, 0.15, 0);
  dividerGroup.add(legL, legR, bow);
  dividerGroup.visible = false;
  group.add(dividerGroup);

  const arcMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.034, 0.038, 48),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }),
  );
  arcMesh.rotation.x = -Math.PI / 2;
  arcMesh.position.set(cfg.wpCenterX, cfg.wpTopY + 0.002, cfg.wpCenterZ);
  arcMesh.visible = false;
  group.add(arcMesh);

  // 6. V-BLOCK + ROUND BAR + U-CLAMP (shared with Centre Finding!)
  const vBlockGroup = new THREE.Group();
  const vBase = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.11), castIronMat);
  vBase.position.y = 0.0225;
  const vWallL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.06, 0.11), castIronMat);
  vWallL.position.set(-0.052, 0.06, 0);
  vWallL.rotation.z = -Math.PI / 4;
  const vWallR = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.06, 0.11), castIronMat);
  vWallR.position.set(0.052, 0.06, 0);
  vWallR.rotation.z = Math.PI / 4;
  const roundBar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.18, 24), steelMat);
  roundBar.rotation.x = Math.PI / 2;
  roundBar.position.set(0, 0.09, 0);
  const clampBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.016, 0.025), handleMat);
  clampBar.position.set(0, 0.145, 0);
  vBlockGroup.add(vBase, vWallL, vWallR, roundBar, clampBar);
  vBlockGroup.position.set(cfg.wpCenterX + 0.24, 0.88, cfg.wpCenterZ);
  vBlockGroup.visible = false;
  group.add(vBlockGroup);

  // 7. CENTRE PUNCH (shared with Centre Finding & Layout)
  const punchGroup = new THREE.Group();
  const punchBody = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.13, 10), castIronMat);
  punchBody.position.y = 0.075;
  const punchCone = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.02, 10), steelMat);
  punchCone.rotation.x = Math.PI;
  punchCone.position.y = 0.01;
  punchGroup.add(punchBody, punchCone);
  punchGroup.visible = false;
  group.add(punchGroup);

  // 8. LAYOUT / DRAWING OVERLAY LINES on workpiece
  const layoutGroup = new THREE.Group();
  const makeLine = (w: number, d: number, x: number, z: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.0022, d), mat);
    m.position.set(x, cfg.wpTopY + 0.0018, z);
    return m;
  };
  const hLine1 = makeLine(cfg.wpLength - 0.01, 0.0025, cfg.wpCenterX, cfg.wpCenterZ - 0.04, scribeLineMat);
  const hLine2 = makeLine(cfg.wpLength - 0.01, 0.0025, cfg.wpCenterX, cfg.wpCenterZ + 0.02, scribeLineMat);
  const vLine1 = makeLine(0.0025, cfg.wpWidth - 0.01, cfg.wpCenterX - 0.06, cfg.wpCenterZ, accentLineMat);
  const vLine2 = makeLine(0.0025, cfg.wpWidth - 0.01, cfg.wpCenterX + 0.06, cfg.wpCenterZ, accentLineMat);
  const holeDot1 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.003, 16), greenMarkMat);
  holeDot1.position.set(cfg.wpCenterX - 0.06, cfg.wpTopY + 0.002, cfg.wpCenterZ);
  const holeDot2 = holeDot1.clone();
  holeDot2.position.set(cfg.wpCenterX + 0.06, cfg.wpTopY + 0.002, cfg.wpCenterZ);
  layoutGroup.add(hLine1, hLine2, vLine1, vLine2, holeDot1, holeDot2);
  layoutGroup.visible = false;
  group.add(layoutGroup);

  // 9. SHOWCASE turntable for Marking Instruments (real 3D tools rotated directly!)
  const showcaseGroup = new THREE.Group();
  showcaseGroup.position.set(cfg.wpCenterX, cfg.wpTopY + 0.01, cfg.wpCenterZ);
  showcaseGroup.visible = false;
  group.add(showcaseGroup);

  const surfacePlateProp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.036, 0.16), castIronMat);
  surfacePlateProp.position.y = 0.018;
  const heightGaugeProp = new THREE.Group();
  heightGaugeProp.add(
    new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.024, 0.06), castIronMat),
    (() => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.24, 0.012), steelMat);
      m.position.set(-0.02, 0.13, 0);
      return m;
    })(),
    (() => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 0.014), brassMat);
      m.position.set(0.01, 0.14, 0);
      return m;
    })(),
  );
  const oddLegProp = dividerGroup.clone();
  const showcaseTools = [
    surfacePlateProp,
    heightGaugeProp,
    heightGaugeProp.clone(),
    scriberGroup.clone(),
    dividerGroup.clone(),
    oddLegProp,
    punchGroup.clone(),
  ];
  showcaseTools.forEach((tool) => {
    tool.visible = false;
    showcaseGroup.add(tool);
  });

  const hideAll = () => {
    ruleGroup.visible = true;
    ruleGroup.position.copy(ruleRestPos);
    lengthMark.visible = false;
    blueCoat.visible = false;
    brushGroup.visible = false;
    scriberGroup.visible = false;
    scribedLine.visible = false;
    trySquareGroup.visible = false;
    perpLine.visible = false;
    dividerGroup.visible = false;
    arcMesh.visible = false;
    vBlockGroup.visible = false;
    punchGroup.visible = false;
    layoutGroup.visible = false;
    showcaseGroup.visible = false;
  };

  let time = 0;

  return {
    group,
    update(opId, p, dt, manualOffsetMm, isManual, selectedInstrumentIdx, instrumentAngleDeg) {
      time += dt;
      hideAll();

      if (opId === 'steel_rule') {
        const flushY = cfg.wpTopY + 0.002;
        if (isManual) {
          ruleGroup.position.set(cfg.ruleAlignedCenterX + manualOffsetMm / cfg.mmPerMeter, flushY, cfg.wpCenterZ + 0.01);
          lengthMark.visible = Math.abs(manualOffsetMm) <= 1.5;
        } else if (p < 0.28) {
          const u = 1 - Math.pow(1 - p / 0.28, 3);
          ruleGroup.position.set(ruleRestPos.x, ruleRestPos.y + u * 0.1, ruleRestPos.z);
        } else if (p < 0.62) {
          const u = (p - 0.28) / 0.34;
          ruleGroup.position.set(
            THREE.MathUtils.lerp(ruleRestPos.x, cfg.ruleAlignedCenterX, u),
            THREE.MathUtils.lerp(ruleRestPos.y + 0.1, flushY, u) + Math.sin(u * Math.PI) * 0.04,
            THREE.MathUtils.lerp(ruleRestPos.z, cfg.wpCenterZ + 0.01, u),
          );
        } else {
          ruleGroup.position.set(cfg.ruleAlignedCenterX, flushY, cfg.wpCenterZ + 0.01);
          lengthMark.visible = p >= 0.85;
        }
      } else if (opId === 'surface_marking') {
        blueCoat.visible = true;
        blueCoat.scale.set(Math.max(0.01, p), 1, 1);
        blueCoatMat.roughness = THREE.MathUtils.lerp(0.15, 0.82, p); // wet glossy → matte dry!
        brushGroup.visible = p > 0.05 && p < 0.92;
        brushGroup.position.set(
          cfg.wpDatumX + p * cfg.wpLength,
          cfg.wpTopY + 0.002,
          cfg.wpCenterZ + Math.sin(time * 8) * 0.035,
        );
        brushGroup.rotation.z = -0.18 + Math.sin(time * 8) * 0.12;
      } else if (opId === 'scriber') {
        ruleGroup.position.set(cfg.ruleAlignedCenterX, cfg.wpTopY + 0.002, cfg.wpCenterZ + 0.015);
        scriberGroup.visible = true;
        scriberGroup.rotation.z = THREE.MathUtils.degToRad(-15); // authentic 15° tilt
        const strokeX = cfg.wpDatumX + 0.015 + p * (cfg.wpLength - 0.03);
        scriberGroup.position.set(strokeX, cfg.wpTopY + 0.002, cfg.wpCenterZ - 0.02);
        scribedLine.visible = p > 0.05;
        scribedLine.scale.set(Math.max(0.01, p), 1, 1);
        scribedLine.position.x = cfg.wpDatumX + 0.015 + (p * (cfg.wpLength - 0.03)) / 2;
      } else if (opId === 'try_square') {
        trySquareGroup.visible = true;
        const slideX = THREE.MathUtils.lerp(cfg.wpDatumX - 0.04, cfg.wpDatumX + 0.012, Math.min(1, p * 2));
        trySquareGroup.position.set(slideX, cfg.wpTopY, cfg.wpCenterZ + 0.042);
        perpLine.visible = p > 0.45;
        perpLine.scale.set(1, 1, Math.min(1, (p - 0.45) / 0.5));
      } else if (opId === 'divider') {
        dividerGroup.visible = true;
        arcMesh.visible = p > 0.15;
        const ang = p * Math.PI * 2;
        dividerGroup.position.set(cfg.wpCenterX, cfg.wpTopY, cfg.wpCenterZ);
        dividerGroup.rotation.y = ang;
        arcMesh.scale.setScalar(Math.min(1, 0.4 + p * 0.6));
      } else if (opId === 'v_block') {
        vBlockGroup.visible = true;
        roundBar.position.y = THREE.MathUtils.lerp(0.18, 0.09, Math.min(1, p * 1.6));
        clampBar.position.y = THREE.MathUtils.lerp(0.24, 0.145, Math.min(1, Math.max(0, (p - 0.4) * 2)));
      } else if (opId === 'centre_finding') {
        vBlockGroup.visible = true;
        roundBar.rotation.z = Math.floor(p * 4) * (Math.PI / 2);
        punchGroup.visible = p > 0.72;
        punchGroup.position.set(cfg.wpCenterX + 0.24, 0.99 + Math.sin(time * 12) * 0.015, cfg.wpCenterZ + 0.09);
      } else if (opId === 'drawing_interpretation' || opId === 'layout') {
        layoutGroup.visible = true;
        hLine1.visible = p > 0.1;
        hLine2.visible = p > 0.25;
        vLine1.visible = p > 0.4;
        vLine2.visible = p > 0.55;
        holeDot1.visible = p > 0.72;
        holeDot2.visible = p > 0.85;
        punchGroup.visible = opId === 'layout' && p > 0.7;
        punchGroup.position.set(cfg.wpCenterX + 0.06, cfg.wpTopY + 0.002 + (p > 0.85 ? 0 : 0.05), cfg.wpCenterZ);
      } else if (opId === 'marking_instruments') {
        ruleGroup.visible = false;
        showcaseGroup.visible = true;
        showcaseGroup.rotation.y = THREE.MathUtils.degToRad(instrumentAngleDeg);
        showcaseTools.forEach((tool, idx) => {
          tool.visible = idx === Math.min(showcaseTools.length - 1, selectedInstrumentIdx);
        });
      }
    },
    dispose() {
      ruleTex.dispose();
    },
  };
}
