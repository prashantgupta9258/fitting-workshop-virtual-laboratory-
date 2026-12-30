import * as THREE from 'three';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic fast pseudo-random for repeatable rich organic patina. */
function hash2(x: number, y: number, seed = 1337): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/** Converts a grayscale height canvas into a crisp tangent-space RGB normal map. */
function createNormalFromHeight(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const [outCanvas, outCtx] = createCanvas(w, h);
  const out = outCtx.createImageData(w, h);
  const dst = out.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const u = sample(x, y - 1);
      const d = sample(x, y + 1);

      const dx = (l - r) * strength;
      const dy = (u - d) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(out, 0, 0);
  return finalizeTexture(outCanvas, false, anisotropy, repeatX, repeatY);
}

/** Creates a soft glowing radial circle sprite for dust motes, sparks, and puffs. */
export function createSoftParticleTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.82)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.22)');
  g.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface TextureBundle {
  floorColor: THREE.CanvasTexture;
  floorRoughness: THREE.CanvasTexture;
  floorNormal: THREE.CanvasTexture;
  wallUpperColor: THREE.CanvasTexture;
  wallDadoColor: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  wallNormal: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  woodColor: THREE.CanvasTexture;
  woodRoughness: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  woodNormal: THREE.CanvasTexture;
  brushedMetalColor: THREE.CanvasTexture;
  brushedMetalRoughness: THREE.CanvasTexture;
  brushedMetalBump: THREE.CanvasTexture;
  brushedMetalNormal: THREE.CanvasTexture;
  castIronBump: THREE.CanvasTexture;
  castIronNormal: THREE.CanvasTexture;
  pegboardColor: THREE.CanvasTexture;
  corrugatedBump: THREE.CanvasTexture;
  jaliColor: THREE.CanvasTexture;
  jaliAlpha: THREE.CanvasTexture;
  chalkboardColor: THREE.CanvasTexture;
  steelRuleColor: THREE.CanvasTexture;
  technicalDrawingColor: THREE.CanvasTexture;
  recordingSheetColor: THREE.CanvasTexture;
  inspectionReportColor: THREE.CanvasTexture;
  skinColor: THREE.CanvasTexture;
  skinBump: THREE.CanvasTexture;
  sleeveFabricColor: THREE.CanvasTexture;
  sleeveFabricBump: THREE.CanvasTexture;
  softMoteTexture: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): TextureBundle {
  const aniso = Math.max(1, Math.min(maxAnisotropy, 16));
  const created: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    created.push(t);
    return t;
  };

  // 1. Weathered Industrial Concrete Workshop Floor (rich oil stains, scuffs, slabs, chipped yellow aisle lines)
  const [floorCanvas, fCtx] = createCanvas(1024, 1024);
  const floorGrad = fCtx.createLinearGradient(0, 0, 1024, 0);
  floorGrad.addColorStop(0, '#5f5245');
  floorGrad.addColorStop(0.28, '#796a59');
  floorGrad.addColorStop(0.5, '#8a7b67');
  floorGrad.addColorStop(0.72, '#786958');
  floorGrad.addColorStop(1, '#5d5043');
  fCtx.fillStyle = floorGrad;
  fCtx.fillRect(0, 0, 1024, 1024);

  // Subtle concrete slab tonal variation
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const tint = (hash2(col, row, 12) - 0.5) * 18;
      fCtx.fillStyle = tint > 0 ? `rgba(230,210,180,${(tint / 220).toFixed(3)})` : `rgba(25,20,16,${(-tint / 180).toFixed(3)})`;
      fCtx.fillRect(col * 256, row * 256, 256, 256);
    }
  }

  // Mottled trowel clouds, worn walkway brightening, and dark oil spots near benches
  for (let i = 0; i < 650; i++) {
    const px = hash2(i, 1, 7) * 1024;
    const py = hash2(i, 2, 7) * 1024;
    const rad = 14 + hash2(i, 3, 7) * 58;
    const g = fCtx.createRadialGradient(px, py, 2, px, py, rad);
    const kind = i % 7;
    if (kind === 0 && (px < 360 || px > 664)) {
      g.addColorStop(0, 'rgba(26, 21, 17, 0.22)');
      g.addColorStop(0.55, 'rgba(38, 30, 22, 0.08)');
      g.addColorStop(1, 'rgba(26, 21, 17, 0)');
    } else if (kind < 3) {
      g.addColorStop(0, 'rgba(186, 166, 136, 0.14)');
      g.addColorStop(1, 'rgba(186, 166, 136, 0)');
    } else {
      g.addColorStop(0, 'rgba(72, 60, 48, 0.12)');
      g.addColorStop(1, 'rgba(72, 60, 48, 0)');
    }
    fCtx.fillStyle = g;
    fCtx.beginPath();
    fCtx.arc(px, py, rad, 0, Math.PI * 2);
    fCtx.fill();
  }

  // Concrete aggregate grit & micro-specks
  for (let i = 0; i < 18000; i++) {
    const sx = hash2(i, 4, 21) * 1024;
    const sy = hash2(i, 5, 21) * 1024;
    const sz = hash2(i, 6, 21) > 0.8 ? 3 : 2;
    fCtx.fillStyle = i % 2 === 0 ? 'rgba(225,208,180,0.065)' : 'rgba(24,18,14,0.095)';
    fCtx.fillRect(sx, sy, sz, sz);
  }

  // Subtle boot scuffs along central walkway
  fCtx.strokeStyle = 'rgba(35, 28, 22, 0.11)';
  fCtx.lineWidth = 2;
  for (let i = 0; i < 90; i++) {
    const x = 395 + hash2(i, 9, 44) * 234;
    const y = hash2(i, 10, 44) * 1024;
    fCtx.beginPath();
    fCtx.moveTo(x, y);
    fCtx.lineTo(x + (hash2(i, 11, 44) - 0.5) * 22, y + 12 + hash2(i, 12, 44) * 18);
    fCtx.stroke();
  }

  // Worn painted yellow aisle safety lane stripes (chipped & weathered!)
  const walkLeft = 385;
  const walkWidth = 254;
  for (const stripeX of [walkLeft - 14, walkLeft + walkWidth + 4]) {
    fCtx.fillStyle = 'rgba(218, 162, 34, 0.62)';
    fCtx.fillRect(stripeX, 0, 10, 1024);
    for (let y = 0; y < 1024; y += 6) {
      if (hash2(stripeX, y, 99) > 0.72) {
        fCtx.fillStyle = 'rgba(115, 100, 82, 0.55)';
        fCtx.fillRect(stripeX + hash2(y, 2, 99) * 6, y, 4, 3 + hash2(y, 3, 99) * 6);
      }
    }
  }

  // Expansion joints & subtle beveled shadows
  const [floorHeightCanvas, fhCtx] = createCanvas(512, 512);
  fhCtx.fillStyle = '#888888';
  fhCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const x = hash2(i, 1, 55) * 512;
    const y = hash2(i, 2, 55) * 512;
    const v = 112 + Math.floor(hash2(i, 3, 55) * 48);
    fhCtx.fillStyle = `rgb(${v},${v},${v})`;
    fhCtx.fillRect(x, y, 2, 2);
  }

  fCtx.strokeStyle = 'rgba(28, 22, 18, 0.52)';
  fCtx.lineWidth = 3;
  fhCtx.strokeStyle = '#323232';
  fhCtx.lineWidth = 3;
  for (let y = 0; y <= 1024; y += 256) {
    fCtx.beginPath(); fCtx.moveTo(0, y); fCtx.lineTo(1024, y); fCtx.stroke();
    fCtx.strokeStyle = 'rgba(215, 198, 174, 0.16)';
    fCtx.beginPath(); fCtx.moveTo(0, y + 3); fCtx.lineTo(1024, y + 3); fCtx.stroke();
    fCtx.strokeStyle = 'rgba(28, 22, 18, 0.52)';
  }
  for (let x = 0; x <= 1024; x += 256) {
    fCtx.beginPath(); fCtx.moveTo(x, 0); fCtx.lineTo(x, 1024); fCtx.stroke();
  }
  for (let y = 0; y <= 512; y += 128) {
    fhCtx.beginPath(); fhCtx.moveTo(0, y); fhCtx.lineTo(512, y); fhCtx.stroke();
  }
  for (let x = 0; x <= 512; x += 128) {
    fhCtx.beginPath(); fhCtx.moveTo(x, 0); fhCtx.lineTo(x, 512); fhCtx.stroke();
  }

  const floorColor = track(finalizeTexture(floorCanvas, true, aniso, 1, 2));
  const floorNormal = track(createNormalFromHeight(floorHeightCanvas, 2.2, aniso, 1, 2));

  // Floor roughness map (oil spots shiny ~0.35, dusty edges matte ~0.92, worn walkway ~0.68)
  const [floorRoughCanvas, frCtx] = createCanvas(512, 512);
  frCtx.fillStyle = 'rgb(214,214,214)';
  frCtx.fillRect(0, 0, 512, 512);
  const walkGradR = frCtx.createLinearGradient(170, 0, 342, 0);
  walkGradR.addColorStop(0, 'rgba(214,214,214,0)');
  walkGradR.addColorStop(0.5, 'rgba(155,155,155,0.65)');
  walkGradR.addColorStop(1, 'rgba(214,214,214,0)');
  frCtx.fillStyle = walkGradR;
  frCtx.fillRect(170, 0, 172, 512);
  for (let i = 0; i < 6500; i++) {
    const sx = hash2(i, 7, 77) * 512;
    const sy = hash2(i, 8, 77) * 512;
    const v = 155 + Math.floor(hash2(i, 9, 77) * 90);
    frCtx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    frCtx.fillRect(sx, sy, 4, 4);
  }
  const floorRoughness = track(finalizeTexture(floorRoughCanvas, false, aniso, 1, 2));

  // 2A. Upper Warm Cream-Ochre Weathered Plaster Wall
  const [wallUpCanvas, wuCtx] = createCanvas(512, 512);
  wuCtx.fillStyle = '#e7d2a4';
  wuCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 420; i++) {
    const px = hash2(i, 1, 31) * 512;
    const py = hash2(i, 2, 31) * 512;
    const r = 14 + hash2(i, 3, 31) * 38;
    const g = wuCtx.createRadialGradient(px, py, 2, px, py, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(162, 134, 88, 0.14)' : 'rgba(255, 244, 214, 0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    wuCtx.fillStyle = g;
    wuCtx.beginPath();
    wuCtx.arc(px, py, r, 0, Math.PI * 2);
    wuCtx.fill();
  }
  // Faint plaster roller stipple
  for (let i = 0; i < 6000; i++) {
    const x = hash2(i, 4, 31) * 512;
    const y = hash2(i, 5, 31) * 512;
    wuCtx.fillStyle = i % 2 === 0 ? 'rgba(255,250,235,0.06)' : 'rgba(120,98,64,0.06)';
    wuCtx.fillRect(x, y, 2, 2);
  }
  const wallUpperColor = track(finalizeTexture(wallUpCanvas, true, aniso, 4, 1));

  // 2B. Lower Weathered Slate-Blue Dado Wall with subtle brush streaks & floor wear
  const [wallDadoCanvas, wdDadoCtx] = createCanvas(512, 512);
  const dadoGrad = wdDadoCtx.createLinearGradient(0, 0, 0, 512);
  dadoGrad.addColorStop(0, '#364b5b');
  dadoGrad.addColorStop(0.58, '#2e414f');
  dadoGrad.addColorStop(0.88, '#3f4749');
  dadoGrad.addColorStop(1, '#58534a');
  wdDadoCtx.fillStyle = dadoGrad;
  wdDadoCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 480; i++) {
    const px = hash2(i, 1, 61) * 512;
    const py = hash2(i, 2, 61) * 512;
    const r = 10 + hash2(i, 3, 61) * 32;
    const g = wdDadoCtx.createRadialGradient(px, py, 2, px, py, r);
    g.addColorStop(0, i % 3 === 0 ? 'rgba(205, 196, 174, 0.14)' : 'rgba(18, 28, 36, 0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    wdDadoCtx.fillStyle = g;
    wdDadoCtx.beginPath();
    wdDadoCtx.arc(px, py, r, 0, Math.PI * 2);
    wdDadoCtx.fill();
  }
  // Subtle dado top shadow band
  wdDadoCtx.fillStyle = 'rgba(18, 24, 28, 0.25)';
  wdDadoCtx.fillRect(0, 0, 512, 10);
  const wallDadoColor = track(finalizeTexture(wallDadoCanvas, true, aniso, 6, 1));

  const [wallBumpCanvas, wbCtx] = createCanvas(512, 512);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9500; i++) {
    const x = hash2(i, 1, 88) * 512;
    const y = hash2(i, 2, 88) * 512;
    const shade = 92 + Math.floor(hash2(i, 3, 88) * 72);
    wbCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    wbCtx.fillRect(x, y, 3, 3);
  }
  const wallBump = track(finalizeTexture(wallBumpCanvas, false, aniso, 4, 2));
  const wallNormal = track(createNormalFromHeight(wallBumpCanvas, 1.5, aniso, 4, 2));

  // 3. Concrete / Plaster Micro-bump
  const [concCanvas, cCtx] = createCanvas(256, 256);
  cCtx.fillStyle = '#808080';
  cCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const x = hash2(i, 1, 103) * 256;
    const y = hash2(i, 2, 103) * 256;
    const shade = 88 + Math.floor(hash2(i, 3, 103) * 78);
    cCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    cCtx.fillRect(x, y, 2, 2);
  }
  const concreteBump = track(finalizeTexture(concCanvas, false, aniso, 4, 4));

  // 4. Rich Seasoned Hardwood Bench Top (organic wavy grain, plank bevels, knots, oil/wear patina)
  const [woodCanvas, wdCtx] = createCanvas(1024, 512);
  const [woodRoughCanvas, wdrCtx] = createCanvas(512, 256);
  const [woodBumpCanvas, wdbCtx] = createCanvas(512, 256);

  const plankColors = ['#a67847', '#96693c', '#b48655', '#8d6237', '#a97b4a', '#9c7041'];
  const plankCount = 12;
  const plankH = 512 / plankCount;

  wdrCtx.fillStyle = '#a8a8a8';
  wdrCtx.fillRect(0, 0, 512, 256);
  wdbCtx.fillStyle = '#929292';
  wdbCtx.fillRect(0, 0, 512, 256);

  for (let row = 0; row < plankCount; row++) {
    const y0 = row * plankH;
    wdCtx.fillStyle = plankColors[row % plankColors.length];
    wdCtx.fillRect(0, y0, 1024, plankH + 1);

    // Subtle lengthwise tonal gradient per board
    const pg = wdCtx.createLinearGradient(0, y0, 1024, y0);
    pg.addColorStop(0, 'rgba(35,20,8,0.12)');
    pg.addColorStop(0.5, 'rgba(255,220,175,0.08)');
    pg.addColorStop(1, 'rgba(35,20,8,0.14)');
    wdCtx.fillStyle = pg;
    wdCtx.fillRect(0, y0, 1024, plankH);

    // Wavy wood grain fibers
    for (let g = 0; g < 22; g++) {
      const baseY = y0 + 2 + (g / 22) * (plankH - 4);
      const amp = 1.2 + hash2(row, g, 17) * 3.0;
      const freq = 0.008 + hash2(row, g, 23) * 0.012;
      const phase = hash2(row, g, 29) * Math.PI * 2;
      wdCtx.strokeStyle = g % 3 === 0 ? 'rgba(46, 26, 10, 0.28)' : 'rgba(232, 198, 150, 0.14)';
      wdCtx.lineWidth = g % 4 === 0 ? 1.8 : 1.0;
      wdCtx.beginPath();
      for (let x = 0; x <= 1024; x += 24) {
        const wy = baseY + Math.sin(x * freq + phase) * amp;
        if (x === 0) wdCtx.moveTo(x, wy);
        else wdCtx.lineTo(x, wy);
      }
      wdCtx.stroke();

      // Mirror subtle grain in bump map
      wdbCtx.strokeStyle = g % 2 === 0 ? '#767676' : '#a8a8a8';
      wdbCtx.lineWidth = 1;
      wdbCtx.beginPath();
      wdbCtx.moveTo(0, (baseY / 512) * 256);
      wdbCtx.lineTo(512, (baseY / 512) * 256);
      wdbCtx.stroke();
    }

    // Occasional organic wood knot
    if (hash2(row, 4, 71) > 0.55) {
      const kx = 140 + hash2(row, 5, 71) * 760;
      const ky = y0 + plankH * (0.3 + hash2(row, 6, 71) * 0.4);
      const kg = wdCtx.createRadialGradient(kx, ky, 2, kx, ky, 14);
      kg.addColorStop(0, 'rgba(38, 22, 10, 0.72)');
      kg.addColorStop(0.55, 'rgba(72, 42, 20, 0.35)');
      kg.addColorStop(1, 'rgba(72, 42, 20, 0)');
      wdCtx.fillStyle = kg;
      wdCtx.beginPath();
      wdCtx.ellipse(kx, ky, 18, 8, 0.08, 0, Math.PI * 2);
      wdCtx.fill();
    }

    // Dark recessed plank seam bevel
    wdCtx.fillStyle = 'rgba(28, 16, 6, 0.62)';
    wdCtx.fillRect(0, y0, 1024, 2.5);
    wdCtx.fillStyle = 'rgba(245, 210, 168, 0.16)';
    wdCtx.fillRect(0, y0 + 2.5, 1024, 1.2);
    wdbCtx.fillStyle = '#383838';
    wdbCtx.fillRect(0, (y0 / 512) * 256, 512, 2);
  }

  // Workshop wear: oil stains, hammer dings & filing scratches
  for (let i = 0; i < 42; i++) {
    const sx = hash2(i, 1, 91) * 1024;
    const sy = hash2(i, 2, 91) * 512;
    const sr = 22 + hash2(i, 3, 91) * 48;
    const sg = wdCtx.createRadialGradient(sx, sy, 2, sx, sy, sr);
    sg.addColorStop(0, 'rgba(26, 20, 14, 0.16)');
    sg.addColorStop(1, 'rgba(26, 20, 14, 0)');
    wdCtx.fillStyle = sg;
    wdCtx.beginPath();
    wdCtx.arc(sx, sy, sr, 0, Math.PI * 2);
    wdCtx.fill();

    // Oil patches are slightly glossier on roughness map
    const rg = wdrCtx.createRadialGradient(sx / 2, sy / 2, 2, sx / 2, sy / 2, sr / 2);
    rg.addColorStop(0, 'rgba(110,110,110,0.45)');
    rg.addColorStop(1, 'rgba(168,168,168,0)');
    wdrCtx.fillStyle = rg;
    wdrCtx.beginPath();
    wdrCtx.arc(sx / 2, sy / 2, sr / 2, 0, Math.PI * 2);
    wdrCtx.fill();
  }
  for (let i = 0; i < 190; i++) {
    const x = hash2(i, 4, 92) * 990;
    const y = hash2(i, 5, 92) * 500;
    wdCtx.strokeStyle = i % 3 === 0 ? 'rgba(240,210,165,0.18)' : 'rgba(38,24,12,0.22)';
    wdCtx.lineWidth = 1.2;
    wdCtx.beginPath();
    wdCtx.moveTo(x, y);
    wdCtx.lineTo(x + 12 + hash2(i, 6, 92) * 32, y + (hash2(i, 7, 92) - 0.5) * 6);
    wdCtx.stroke();
  }

  const woodColor = track(finalizeTexture(woodCanvas, true, aniso, 2, 1));
  const woodRoughness = track(finalizeTexture(woodRoughCanvas, false, aniso, 2, 1));
  const woodBump = track(finalizeTexture(woodBumpCanvas, false, aniso, 2, 1));
  const woodNormal = track(createNormalFromHeight(woodBumpCanvas, 2.0, aniso, 2, 1));

  // 5. Realistic Brushed Steel (anisotropic sheen streaks + micro-scratches + roughness map)
  const [metalCanvas, mCtx] = createCanvas(512, 512);
  const [metalRoughCanvas, mrCtx] = createCanvas(512, 512);
  const [metalBumpCanvas, mbCtx] = createCanvas(512, 512);
  mCtx.fillStyle = '#aeb6bf';
  mCtx.fillRect(0, 0, 512, 512);
  mrCtx.fillStyle = 'rgb(96,96,96)';
  mrCtx.fillRect(0, 0, 512, 512);
  mbCtx.fillStyle = '#808080';
  mbCtx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y++) {
    const delta = Math.floor((hash2(y, 1, 14) - 0.5) * 28);
    const v = 172 + delta;
    mCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    mCtx.fillRect(0, y, 512, 1);

    const rv = 76 + Math.floor(hash2(y, 2, 14) * 48);
    mrCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    mrCtx.fillRect(0, y, 512, 1);

    const bv = 108 + Math.floor(hash2(y, 3, 14) * 40);
    mbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    mbCtx.fillRect(0, y, 512, 1);
  }
  for (let i = 0; i < 850; i++) {
    const x = hash2(i, 4, 15) * 512;
    const y = hash2(i, 5, 15) * 512;
    const len = 28 + hash2(i, 6, 15) * 90;
    mCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.085)' : 'rgba(32,40,48,0.095)';
    mCtx.fillRect(x, y, len, 1);
    mrCtx.fillStyle = i % 2 === 0 ? 'rgba(55,55,55,0.22)' : 'rgba(150,150,150,0.22)';
    mrCtx.fillRect(x, y, len, 1);
  }
  const brushedMetalColor = track(finalizeTexture(metalCanvas, true, aniso, 2, 2));
  const brushedMetalRoughness = track(finalizeTexture(metalRoughCanvas, false, aniso, 2, 2));
  const brushedMetalBump = track(finalizeTexture(metalBumpCanvas, false, aniso, 2, 2));
  const brushedMetalNormal = track(createNormalFromHeight(metalBumpCanvas, 1.3, aniso, 2, 2));

  // 6. Cast Iron Granular Bump & Normal (sand-cast metal texture!)
  const [ciCanvas, ciCtx] = createCanvas(256, 256);
  ciCtx.fillStyle = '#7c7c7c';
  ciCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 12000; i++) {
    const x = hash2(i, 1, 33) * 256;
    const y = hash2(i, 2, 33) * 256;
    const v = 78 + Math.floor(hash2(i, 3, 33) * 98);
    ciCtx.fillStyle = `rgb(${v},${v},${v})`;
    ciCtx.fillRect(x, y, 2, 2);
  }
  const castIronBump = track(finalizeTexture(ciCanvas, false, aniso, 3, 3));
  const castIronNormal = track(createNormalFromHeight(ciCanvas, 2.4, aniso, 3, 3));

  // 7. Perforated Blue Tool Pegboard
  const [pegCanvas, pCtx] = createCanvas(512, 256);
  pCtx.fillStyle = '#173f70';
  pCtx.fillRect(0, 0, 512, 256);
  pCtx.strokeStyle = '#0c2445';
  pCtx.lineWidth = 6;
  pCtx.strokeRect(3, 3, 506, 250);
  for (let y = 16; y < 248; y += 18) {
    for (let x = 16; x < 500; x += 18) {
      pCtx.fillStyle = 'rgba(255,255,255,0.12)';
      pCtx.beginPath();
      pCtx.arc(x, y + 1, 3.8, 0, Math.PI * 2);
      pCtx.fill();
      pCtx.fillStyle = '#071222';
      pCtx.beginPath();
      pCtx.arc(x, y, 3.2, 0, Math.PI * 2);
      pCtx.fill();
    }
  }
  const pegboardColor = track(finalizeTexture(pegCanvas, true, aniso, 2, 1));

  // 8. Corrugated Ceiling Bump
  const [corrCanvas, coCtx] = createCanvas(256, 256);
  for (let x = 0; x < 256; x++) {
    const wave = Math.round(128 + Math.sin((x / 256) * Math.PI * 16) * 85);
    coCtx.fillStyle = `rgb(${wave},${wave},${wave})`;
    coCtx.fillRect(x, 0, 1, 256);
  }
  const corrugatedBump = track(finalizeTexture(corrCanvas, false, aniso, 12, 8));

  // 9. Perforated Concrete Jali / Lattice Window Screen
  const [jaliCanvas, jCtx] = createCanvas(256, 256);
  const [jaliAlphaCanvas, jaCtx] = createCanvas(256, 256);
  jCtx.fillStyle = '#d8ceba';
  jCtx.fillRect(0, 0, 256, 256);
  jaCtx.fillStyle = '#ffffff';
  jaCtx.fillRect(0, 0, 256, 256);

  const cell = 32;
  jaCtx.fillStyle = '#000000';
  for (let y = 0; y < 256; y += cell) {
    for (let x = 0; x < 256; x += cell) {
      const cx = x + cell / 2;
      const cy = y + cell / 2;
      jaCtx.beginPath();
      jaCtx.moveTo(cx, cy - 11);
      jaCtx.lineTo(cx + 11, cy);
      jaCtx.lineTo(cx, cy + 11);
      jaCtx.lineTo(cx - 11, cy);
      jaCtx.closePath();
      jaCtx.fill();
    }
  }
  const jaliColor = track(finalizeTexture(jaliCanvas, true, aniso, 6, 3));
  const jaliAlpha = track(finalizeTexture(jaliAlphaCanvas, false, aniso, 6, 3));

  // 10. Workshop Chalkboard
  const [chalkCanvas, chCtx] = createCanvas(1024, 512);
  chCtx.fillStyle = '#222f35';
  chCtx.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 220; i++) {
    const px = hash2(i, 1, 41) * 1024;
    const py = hash2(i, 2, 41) * 512;
    const r = 18 + hash2(i, 3, 41) * 50;
    const g = chCtx.createRadialGradient(px, py, 2, px, py, r);
    g.addColorStop(0, 'rgba(225, 232, 235, 0.055)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    chCtx.fillStyle = g;
    chCtx.beginPath();
    chCtx.arc(px, py, r, 0, Math.PI * 2);
    chCtx.fill();
  }
  chCtx.strokeStyle = 'rgba(235, 240, 242, 0.78)';
  chCtx.fillStyle = 'rgba(240, 244, 246, 0.86)';
  chCtx.lineWidth = 3;
  chCtx.font = 'bold 34px Arial, sans-serif';
  chCtx.fillText('FITTING SHOP PRACTICAL — JOB 01: MARKING & LAYOUT', 54, 72);
  chCtx.beginPath();
  chCtx.moveTo(54, 92);
  chCtx.lineTo(960, 92);
  chCtx.stroke();
  chCtx.font = '24px monospace';
  chCtx.fillText('1. FILE DATUM EDGE SQUARE (TRY SQUARE CHECK)', 64, 152);
  chCtx.fillText('2. APPLY PRUSSIAN BLUE ON SURFACE PLATE', 64, 202);
  chCtx.fillText('3. SCRIBE LAYOUT LINES WITH HEIGHT GAUGE', 64, 252);
  chCtx.fillText('4. PUNCH WITNESS MARKS AT 90° INTERSECTIONS', 64, 302);
  chCtx.fillText('5. VERIFY TOLERANCE ±0.20 mm AT STATION 05', 64, 352);
  chCtx.fillStyle = 'rgba(250, 204, 21, 0.75)';
  chCtx.font = 'bold 20px monospace';
  chCtx.fillText('WORKPIECE: 100 × 60 × 8 mm  IS 2062 E250', 64, 428);
  chCtx.strokeStyle = 'rgba(235, 240, 242, 0.78)';
  chCtx.strokeRect(720, 140, 220, 160);
  chCtx.beginPath();
  chCtx.arc(830, 220, 38, 0, Math.PI * 2);
  chCtx.stroke();
  chCtx.setLineDash([6, 4]);
  chCtx.beginPath();
  chCtx.moveTo(780, 220); chCtx.lineTo(880, 220);
  chCtx.moveTo(830, 170); chCtx.lineTo(830, 270);
  chCtx.stroke();
  chCtx.setLineDash([]);
  const chalkboardColor = track(finalizeTexture(chalkCanvas, true, aniso, 1, 1));

  // 11. Precision Steel Rule / Vernier Scale (ultra-crisp 2048x256 with EVERY cm numbered!)
  const [ruleCanvas, rCtx] = createCanvas(2048, 256);
  rCtx.fillStyle = '#dde3ea';
  rCtx.fillRect(0, 0, 2048, 256);
  // Subtle brushed metal highlight bands for real stainless contrast
  for (let y = 0; y < 256; y += 3) {
    rCtx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.03)';
    rCtx.fillRect(0, y, 2048, 1);
  }
  rCtx.fillStyle = '#090d12';
  rCtx.textAlign = 'center';
  for (let mm = 0; mm <= 300; mm++) {
    const x = 36 + (mm / 300) * 1976;
    const isCm = mm % 10 === 0;
    const isHalfCm = mm % 5 === 0 && !isCm;
    const tickW = isCm ? 4.2 : isHalfCm ? 2.6 : 1.8;
    const tickH = isCm ? 72 : isHalfCm ? 48 : 30;
    // Highlight 0 mm datum line in amber
    if (mm === 0) {
      rCtx.fillStyle = '#d97706';
      rCtx.fillRect(x - 3, 0, 6, 256);
      rCtx.fillStyle = '#090d12';
    } else {
      rCtx.fillRect(x - tickW / 2, 0, tickW, tickH);
    }
    // Mirror bottom edge graduation ticks for double-sided readability
    rCtx.fillRect(x - tickW / 2, 256 - Math.round(tickH * 0.55), tickW, Math.round(tickH * 0.55));
    if (isCm) {
      rCtx.font = 'bold 34px monospace';
      rCtx.fillText(String(mm / 10), x, 114);
    }
  }
  rCtx.textAlign = 'left';
  rCtx.font = 'bold 28px sans-serif';
  rCtx.fillStyle = '#0f172a';
  rCtx.fillText('STAINLESS STEEL  ·  300 mm  ·  L.C. 0.5 mm  (cm)', 640, 178);
  const steelRuleColor = track(finalizeTexture(ruleCanvas, true, aniso, 1, 1));

  // 12. Technical Drawing Blueprint Sheet (WB-05)
  const [drawCanvas, dCtx] = createCanvas(512, 384);
  dCtx.fillStyle = '#f4f7fb';
  dCtx.fillRect(0, 0, 512, 384);
  dCtx.strokeStyle = '#1e3a5f';
  dCtx.lineWidth = 3;
  dCtx.strokeRect(14, 14, 484, 356);
  dCtx.strokeRect(300, 290, 198, 80);
  dCtx.font = 'bold 13px monospace';
  dCtx.fillStyle = '#1e3a5f';
  dCtx.fillText('FITTING LAB - DWG 01', 310, 314);
  dCtx.font = '11px monospace';
  dCtx.fillText('MATL: MILD STEEL', 310, 336);
  dCtx.fillText('TOL: ±0.20 mm', 310, 356);
  dCtx.lineWidth = 2.5;
  dCtx.strokeRect(65, 65, 220, 130);
  dCtx.beginPath();
  dCtx.moveTo(65, 110);
  dCtx.lineTo(135, 110);
  dCtx.lineTo(135, 65);
  dCtx.stroke();
  dCtx.beginPath();
  dCtx.arc(215, 130, 24, 0, Math.PI * 2);
  dCtx.stroke();
  dCtx.setLineDash([8, 4, 2, 4]);
  dCtx.strokeStyle = '#c94a38';
  dCtx.beginPath();
  dCtx.moveTo(175, 130);
  dCtx.lineTo(255, 130);
  dCtx.moveTo(215, 90);
  dCtx.lineTo(215, 170);
  dCtx.stroke();
  dCtx.setLineDash([]);
  dCtx.fillStyle = '#1e3a5f';
  dCtx.font = '12px monospace';
  dCtx.fillText('100.0 mm', 142, 218);
  dCtx.fillText('R14.0 mm', 246, 128);
  const technicalDrawingColor = track(finalizeTexture(drawCanvas, true, aniso, 1, 1));

  // 13. Measurement Recording Sheet (WB-02)
  const [recCanvas, recCtx] = createCanvas(384, 512);
  recCtx.fillStyle = '#fcfcfd';
  recCtx.fillRect(0, 0, 384, 512);
  recCtx.fillStyle = '#1b365d';
  recCtx.fillRect(0, 0, 384, 56);
  recCtx.fillStyle = '#ffffff';
  recCtx.font = 'bold 16px sans-serif';
  recCtx.fillText('MEASUREMENT LOG SHEET', 22, 34);
  recCtx.strokeStyle = '#94a3b8';
  recCtx.lineWidth = 1.5;
  for (let r = 0; r < 9; r++) {
    const y = 84 + r * 42;
    recCtx.strokeRect(20, y, 344, 42);
    recCtx.beginPath();
    recCtx.moveTo(160, y);
    recCtx.lineTo(160, y + 42);
    recCtx.moveTo(265, y);
    recCtx.lineTo(265, y + 42);
    recCtx.stroke();
  }
  recCtx.fillStyle = '#334155';
  recCtx.font = 'bold 12px monospace';
  recCtx.fillText('DIMENSION', 28, 108);
  recCtx.fillText('INSTRUMENT', 168, 108);
  recCtx.fillText('READING', 274, 108);
  const recordingSheetColor = track(finalizeTexture(recCanvas, true, aniso, 1, 1));

  // 14. Final Inspection Report (WB-05)
  const [inspCanvas, iCtx] = createCanvas(384, 512);
  iCtx.fillStyle = '#fbfcfa';
  iCtx.fillRect(0, 0, 384, 512);
  iCtx.fillStyle = '#14532d';
  iCtx.fillRect(0, 0, 384, 58);
  iCtx.fillStyle = '#ffffff';
  iCtx.font = 'bold 16px sans-serif';
  iCtx.fillText('FINAL INSPECTION REPORT', 22, 35);
  iCtx.strokeStyle = '#cbd5e1';
  iCtx.lineWidth = 1.5;
  for (let r = 0; r < 8; r++) {
    const y = 88 + r * 44;
    iCtx.strokeRect(22, y, 340, 44);
    iCtx.beginPath();
    iCtx.moveTo(230, y);
    iCtx.lineTo(230, y + 44);
    iCtx.stroke();
  }
  iCtx.fillStyle = '#1e293b';
  iCtx.font = 'bold 12px monospace';
  iCtx.fillText('CHECK PARAMETER', 30, 114);
  iCtx.fillText('STATUS / DEV', 240, 114);
  const inspectionReportColor = track(finalizeTexture(inspCanvas, true, aniso, 1, 1));

  // 15. Realistic Skin Texture & Micro-pore Bump (first-person hands)
  const [skinCanvas, skCtx] = createCanvas(256, 256);
  skCtx.fillStyle = '#c98e68';
  skCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    const x = hash2(i, 1, 201) * 256;
    const y = hash2(i, 2, 201) * 256;
    const r = 8 + hash2(i, 3, 201) * 22;
    const g = skCtx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, i % 3 === 0 ? 'rgba(218, 166, 134, 0.16)' : i % 3 === 1 ? 'rgba(156, 94, 68, 0.14)' : 'rgba(128, 72, 54, 0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    skCtx.fillStyle = g;
    skCtx.beginPath();
    skCtx.arc(x, y, r, 0, Math.PI * 2);
    skCtx.fill();
  }
  // Subtle skin pore & fine knuckle lines
  const [skinBumpCanvas, skbCtx] = createCanvas(256, 256);
  skbCtx.fillStyle = '#808080';
  skbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3800; i++) {
    const x = hash2(i, 4, 202) * 256;
    const y = hash2(i, 5, 202) * 256;
    const v = 114 + Math.floor(hash2(i, 6, 202) * 28);
    skbCtx.fillStyle = `rgb(${v},${v},${v})`;
    skbCtx.fillRect(x, y, 2, 1);
  }
  const skinColor = track(finalizeTexture(skinCanvas, true, aniso, 1, 1));
  const skinBump = track(finalizeTexture(skinBumpCanvas, false, aniso, 1, 1));

  // 16. Woven Workshop Shirt / Lab Coat Fabric (chambray navy cotton weave)
  const [fabCanvas, fabCtx] = createCanvas(256, 256);
  const [fabBumpCanvas, fabbCtx] = createCanvas(256, 256);
  fabCtx.fillStyle = '#24364a';
  fabCtx.fillRect(0, 0, 256, 256);
  fabbCtx.fillStyle = '#787878';
  fabbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    fabCtx.fillStyle = y % 8 === 0 ? 'rgba(54, 78, 106, 0.38)' : 'rgba(20, 30, 42, 0.32)';
    fabCtx.fillRect(0, y, 256, 2);
    fabbCtx.fillStyle = '#929292';
    fabbCtx.fillRect(0, y, 256, 2);
  }
  for (let x = 0; x < 256; x += 4) {
    fabCtx.fillStyle = x % 8 === 0 ? 'rgba(72, 98, 128, 0.25)' : 'rgba(18, 28, 38, 0.22)';
    fabCtx.fillRect(x, 0, 2, 256);
    fabbCtx.fillStyle = '#686868';
    fabbCtx.fillRect(x, 0, 2, 256);
  }
  const sleeveFabricColor = track(finalizeTexture(fabCanvas, true, aniso, 2, 2));
  const sleeveFabricBump = track(finalizeTexture(fabBumpCanvas, false, aniso, 2, 2));

  const softMoteTexture = track(createSoftParticleTexture());

  return {
    floorColor,
    floorRoughness,
    floorNormal,
    wallUpperColor,
    wallDadoColor,
    wallBump,
    wallNormal,
    concreteBump,
    woodColor,
    woodRoughness,
    woodBump,
    woodNormal,
    brushedMetalColor,
    brushedMetalRoughness,
    brushedMetalBump,
    brushedMetalNormal,
    castIronBump,
    castIronNormal,
    pegboardColor,
    corrugatedBump,
    jaliColor,
    jaliAlpha,
    chalkboardColor,
    steelRuleColor,
    technicalDrawingColor,
    recordingSheetColor,
    inspectionReportColor,
    skinColor,
    skinBump,
    sleeveFabricColor,
    sleeveFabricBump,
    softMoteTexture,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}

export function createStationBoardTexture(
  heading: string,
  subheading: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 256);

  ctx.fillStyle = '#191613';
  ctx.fillRect(0, 0, 1024, 256);

  ctx.fillStyle = '#e5a918';
  ctx.fillRect(0, 0, 1024, 18);
  ctx.fillRect(0, 238, 1024, 18);

  ctx.fillStyle = '#8b7e6d';
  for (const [bx, by] of [
    [28, 38],
    [996, 38],
    [28, 218],
    [996, 218],
  ]) {
    ctx.beginPath();
    ctx.arc(bx, by, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#4a3d2d';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 28, 984, 200);

  ctx.fillStyle = '#e5a918';
  ctx.font = 'bold 54px "IBM Plex Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(heading, 512, 102);

  ctx.fillStyle = '#5c4d3c';
  ctx.fillRect(140, 122, 744, 3);

  ctx.fillStyle = '#fef3c7';
  const fontSize = subheading.length > 32 ? 34 : 42;
  ctx.font = `bold ${fontSize}px "IBM Plex Sans", Arial, sans-serif`;
  ctx.fillText(subheading, 512, 184);

  return finalizeTexture(canvas, true, Math.max(1, Math.min(maxAnisotropy, 16)), 1, 1);
}

export function createSafetySignTexture(
  title: string,
  lines: string[],
  accentColor: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 384);
  ctx.fillStyle = '#f5efe2';
  ctx.fillRect(0, 0, 512, 384);

  ctx.strokeStyle = '#29231d';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 364);

  ctx.fillStyle = accentColor;
  ctx.fillRect(18, 18, 476, 86);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 72);

  ctx.fillStyle = '#1c1917';
  ctx.textAlign = 'left';
  ctx.font = 'bold 22px Arial, sans-serif';
  lines.forEach((line, idx) => {
    ctx.fillText(`• ${line}`, 42, 152 + idx * 46);
  });

  return finalizeTexture(canvas, true, Math.max(1, Math.min(maxAnisotropy, 16)), 1, 1);
}

/** Analog workshop wall clock texture (dial face with tick marks & numerals). */
export function createWallClockTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#f6f2e8';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 60; i++) {
    const ang = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isHour = i % 5 === 0;
    const rOuter = 114;
    const rInner = isHour ? 96 : 106;
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = isHour ? 4 : 1.5;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(ang) * rInner, 128 + Math.sin(ang) * rInner);
    ctx.lineTo(128 + Math.cos(ang) * rOuter, 128 + Math.sin(ang) * rOuter);
    ctx.stroke();
  }
  ctx.fillStyle = '#1c1917';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let h = 1; h <= 12; h++) {
    const ang = (h / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(String(h), 128 + Math.cos(ang) * 78, 128 + Math.sin(ang) * 78);
  }
  ctx.font = 'bold 11px monospace';
  ctx.fillStyle = '#78716c';
  ctx.fillText('FITTING LAB', 128, 168);

  return finalizeTexture(canvas, true, Math.max(1, Math.min(maxAnisotropy, 8)), 1, 1);
}

export interface ToolPosterEntry {
  icon:
    | 'vice'
    | 'file'
    | 'brush'
    | 'cloth'
    | 'rule'
    | 'square'
    | 'caliper'
    | 'micrometer'
    | 'inside'
    | 'depth'
    | 'plate'
    | 'dye'
    | 'scriber'
    | 'surface_gauge'
    | 'height_gauge'
    | 'divider'
    | 'protractor'
    | 'punch'
    | 'hammer'
    | 'anvil'
    | 'outside_caliper'
    | 'loupe'
    | 'workpiece'
    | 'round_bar'
    | 'document'
    | 'pad';
  name: string;
  detail: string;
}

function drawToolIcon(
  ctx: CanvasRenderingContext2D,
  icon: ToolPosterEntry['icon'],
  cx: number,
  cy: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (icon) {
    case 'vice':
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(-30, -8, 20, 26);
      ctx.fillRect(6, -8, 20, 26);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-36, 16, 72, 9);
      ctx.fillRect(-10, -10, 16, 14);
      ctx.strokeRect(-30, -8, 20, 26);
      ctx.strokeRect(6, -8, 20, 26);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-22, 4); ctx.lineTo(-42, 4); ctx.moveTo(-42, -10); ctx.lineTo(-42, 18); ctx.stroke();
      break;
    case 'file':
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-14, -7, 52, 14);
      ctx.strokeRect(-14, -7, 52, 14);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.2;
      for (let x = -8; x < 34; x += 6) {
        ctx.beginPath(); ctx.moveTo(x, -7); ctx.lineTo(x + 5, 7); ctx.stroke();
      }
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-42, -8, 24, 16);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-18, -8, 5, 16);
      break;
    case 'brush':
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-38, -6, 74, 10);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      for (let x = -2; x <= 32; x += 5) {
        ctx.beginPath(); ctx.moveTo(x, 4); ctx.lineTo(x + 2, 19); ctx.stroke();
      }
      break;
    case 'cloth':
      ctx.fillStyle = '#3b6998';
      ctx.fillRect(-26, -14, 52, 28);
      ctx.fillStyle = '#2b4f73';
      ctx.fillRect(-22, -6, 44, 14);
      ctx.strokeRect(-26, -14, 52, 28);
      break;
    case 'rule':
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-40, -9, 80, 18);
      ctx.strokeRect(-40, -9, 80, 18);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      for (let x = -34; x <= 34; x += 6) {
        ctx.beginPath(); ctx.moveTo(x, -9); ctx.lineTo(x, x % 12 === 0 ? 2 : -2); ctx.stroke();
      }
      break;
    case 'square':
      ctx.fillStyle = '#334155';
      ctx.fillRect(-28, -22, 14, 44);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-14, -22, 4, 44);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-10, -22, 42, 11);
      ctx.strokeRect(-28, -22, 14, 44);
      ctx.strokeRect(-10, -22, 42, 11);
      break;
    case 'caliper':
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-38, -5, 76, 10);
      ctx.fillRect(-32, 5, 9, 20);
      ctx.fillRect(-8, 5, 9, 20);
      ctx.fillRect(-30, -18, 6, 13);
      ctx.fillRect(-6, -18, 6, 13);
      ctx.strokeRect(-38, -5, 76, 10);
      break;
    case 'micrometer':
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(-16, 4, 18, Math.PI * 0.45, Math.PI * 1.55); ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, -4, 34, 10);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(20, -7, 18, 16);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(38, -4, 6, 10);
      break;
    case 'inside':
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-3, -18, 6, 36);
      ctx.fillRect(-28, 12, 56, 7);
      ctx.strokeRect(-3, -18, 6, 36);
      ctx.strokeRect(-28, 12, 56, 7);
      break;
    case 'depth':
      ctx.fillStyle = '#334155';
      ctx.fillRect(-30, 8, 60, 10);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-7, -20, 14, 28);
      ctx.strokeStyle = '#475569';
      ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(0, 26); ctx.stroke();
      break;
    case 'plate':
      ctx.fillStyle = '#475569';
      ctx.fillRect(-36, -6, 72, 16);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-32, 10, 64, 10);
      ctx.strokeRect(-36, -6, 72, 16);
      break;
    case 'dye':
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(-16, -6, 32, 26);
      ctx.strokeStyle = '#94a3b8';
      ctx.strokeRect(-18, -10, 36, 30);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-14, -20, 28, 10);
      break;
    case 'scriber':
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-34, 12); ctx.lineTo(30, -14); ctx.stroke();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(-14, 4); ctx.lineTo(12, -7); ctx.stroke();
      break;
    case 'surface_gauge':
      ctx.fillStyle = '#475569';
      ctx.fillRect(-20, 10, 40, 12);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-3, -22, 6, 34);
      ctx.strokeStyle = '#1e293b';
      ctx.beginPath(); ctx.moveTo(-26, -8); ctx.lineTo(28, -8); ctx.stroke();
      ctx.fillStyle = '#d97706';
      ctx.beginPath(); ctx.arc(0, -8, 6, 0, Math.PI * 2); ctx.fill();
      break;
    case 'height_gauge':
      ctx.fillStyle = '#334155';
      ctx.fillRect(-22, 12, 44, 12);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-8, -24, 10, 36);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-10, -8, 16, 10);
      ctx.fillStyle = '#475569';
      ctx.fillRect(4, -5, 22, 4);
      break;
    case 'divider':
      ctx.beginPath(); ctx.arc(0, -18, 6, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(-20, 22); ctx.moveTo(0, -12); ctx.lineTo(20, 22); ctx.stroke();
      ctx.strokeStyle = '#d97706';
      ctx.beginPath(); ctx.moveTo(-12, 4); ctx.lineTo(16, 4); ctx.stroke();
      break;
    case 'protractor':
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath(); ctx.arc(0, 6, 22, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-26, 6); ctx.lineTo(26, 6); ctx.moveTo(0, 6); ctx.lineTo(24, -18); ctx.stroke();
      break;
    case 'punch':
      ctx.fillStyle = '#64748b';
      ctx.fillRect(-34, -5, 16, 10);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-18, -5, 30, 10);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath(); ctx.moveTo(12, -5); ctx.lineTo(36, 0); ctx.lineTo(12, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    case 'hammer':
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-34, -3, 52, 8);
      ctx.fillStyle = '#334155';
      ctx.fillRect(14, -18, 12, 34);
      ctx.beginPath(); ctx.arc(20, 16, 7, 0, Math.PI * 2); ctx.fill();
      break;
    case 'anvil':
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(-36, -6); ctx.lineTo(22, -6); ctx.lineTo(22, 10);
      ctx.lineTo(28, 20); ctx.lineTo(-22, 20); ctx.lineTo(-14, 6); ctx.closePath();
      ctx.fill(); ctx.stroke();
      break;
    case 'outside_caliper':
      ctx.beginPath(); ctx.arc(0, -18, 5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -13); ctx.quadraticCurveTo(-30, 2, -10, 22);
      ctx.moveTo(0, -13); ctx.quadraticCurveTo(30, 2, 10, 22);
      ctx.stroke();
      break;
    case 'loupe':
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath(); ctx.arc(-6, -4, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(6, 8); ctx.lineTo(24, 24); ctx.stroke();
      break;
    case 'workpiece':
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-30, -14, 60, 28);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-26, -10, 52, 20);
      ctx.strokeRect(-30, -14, 60, 28);
      break;
    case 'round_bar':
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-28, -10, 56, 20);
      ctx.strokeRect(-28, -10, 56, 20);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath(); ctx.ellipse(-28, 0, 7, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      break;
    case 'document':
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-20, -22, 40, 44);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-16, -16, 32, 34);
      ctx.strokeRect(-16, -16, 32, 34);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(-8, -24, 16, 6);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.6;
      for (let ly = -8; ly <= 10; ly += 6) {
        ctx.beginPath(); ctx.moveTo(-10, ly); ctx.lineTo(10, ly); ctx.stroke();
      }
      break;
    case 'pad':
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-34, -12, 68, 24);
      ctx.strokeStyle = '#e5a918';
      ctx.lineWidth = 3;
      ctx.strokeRect(-32, -10, 64, 20);
      break;
  }

  ctx.restore();
}

function paintToolPosterCanvas(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  title: string,
  subtitle: string,
  accentColor: string,
  tools: ToolPosterEntry[],
  photo: HTMLImageElement | null,
): void {
  // Clean warm cream drafting chart paper
  ctx.fillStyle = '#f6efe0';
  ctx.fillRect(0, 0, W, H);

  // Outer charcoal border
  ctx.strokeStyle = '#201c18';
  ctx.lineWidth = 14;
  ctx.strokeRect(14, 14, W - 28, H - 28);

  // Top bold header banner (enlarged 2X readable typography)
  ctx.fillStyle = accentColor;
  ctx.fillRect(24, 24, W - 48, 152);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 82px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, W / 2, 102, W - 80);

  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = 'bold 38px monospace';
  ctx.fillText(subtitle, W / 2, 154, W - 80);

  if (photo && photo.naturalWidth > 0 && photo.naturalHeight > 0) {
    // Upper panel: REAL photorealistic 3D tool render image from catalog PDF
    const imgBoxX = 36;
    const imgBoxY = 190;
    const imgBoxW = W - 72;
    const imgBoxH = 420;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(imgBoxX, imgBoxY, imgBoxW, imgBoxH);
    ctx.strokeStyle = '#a8a29e';
    ctx.lineWidth = 4;
    ctx.strokeRect(imgBoxX, imgBoxY, imgBoxW, imgBoxH);

    // Contain-fit preserving exact aspect ratio
    const pad = 8;
    const maxW = imgBoxW - pad * 2;
    const maxH = imgBoxH - pad * 2;
    const scale = Math.min(maxW / photo.naturalWidth, maxH / photo.naturalHeight);
    const drawW = photo.naturalWidth * scale;
    const drawH = photo.naturalHeight * scale;
    const drawX = imgBoxX + (imgBoxW - drawW) / 2;
    const drawY = imgBoxY + (imgBoxH - drawH) / 2;
    ctx.drawImage(photo, drawX, drawY, drawW, drawH);

    // Bottom panel: 2X larger, crystal-clear 2-column detailed tool spec table
    const cols = 2;
    const rows = Math.ceil(tools.length / cols);
    const padX = 36;
    const startY = imgBoxY + imgBoxH + 16;
    const availH = H - startY - 54;
    const gapX = 20;
    const gapY = 8;
    const cardW = (W - padX * 2 - gapX) / cols;
    const cardH = Math.max(66, (availH - gapY * (rows - 1)) / rows);
    const titleSize = rows >= 5 ? 36 : rows >= 4 ? 40 : 46;
    const detailSize = rows >= 5 ? 25 : rows >= 4 ? 28 : 32;

    tools.forEach((tool, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = padX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, cardW, cardH);
      ctx.strokeStyle = '#d6d3d1';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cardW, cardH);

      ctx.fillStyle = accentColor;
      ctx.fillRect(x, y, 10, cardH);

      const textX = x + 22;
      const maxTextW = cardW - 32;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#171411';
      ctx.font = `bold ${titleSize}px Arial, sans-serif`;
      ctx.fillText(`${i + 1}. ${tool.name}`, textX, y + cardH * 0.44, maxTextW);

      ctx.fillStyle = '#292524';
      ctx.font = `bold ${detailSize}px monospace`;
      const compactDetail = tool.detail.replace(' | ', ' · ');
      ctx.fillText(compactDetail, textX, y + cardH * 0.82, maxTextW);
    });
  } else {
    // Instant fallback: 2-column grid with procedural icons while photo loads
    const cols = 2;
    const rows = Math.ceil(tools.length / cols);
    const padX = 36;
    const startY = 192;
    const gapX = 22;
    const gapY = 12;
    const cardW = (W - padX * 2 - gapX) / cols;
    const cardH = Math.min(182, (H - startY - 58 - gapY * (rows - 1)) / rows);
    const iconBoxW = Math.min(144, Math.max(108, cardH * 0.96));
    const titleSize = cardH < 142 ? 36 : 42;
    const detailSize = cardH < 142 ? 26 : 30;

    tools.forEach((tool, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = padX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, cardW, cardH);
      ctx.strokeStyle = '#d6d3d1';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, cardW, cardH);

      ctx.fillStyle = accentColor;
      ctx.fillRect(x, y, 10, cardH);

      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(x + 16, y + 10, iconBoxW, cardH - 20);
      ctx.save();
      ctx.translate(x + 16 + iconBoxW / 2, y + cardH / 2);
      const iconScale = Math.min(1.38, (cardH - 24) / 72);
      ctx.scale(iconScale, iconScale);
      drawToolIcon(ctx, tool.icon, 0, 0);
      ctx.restore();

      const textX = x + 30 + iconBoxW;
      const maxTextW = cardW - (textX - x) - 16;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#171411';
      ctx.font = `bold ${titleSize}px Arial, sans-serif`;
      ctx.fillText(tool.name, textX, y + cardH * 0.36, maxTextW);

      ctx.fillStyle = '#292524';
      ctx.font = `bold ${detailSize}px monospace`;
      const parts = tool.detail.split(' | ');
      if (parts.length > 1) {
        ctx.fillText(parts[0], textX, y + cardH * 0.65, maxTextW);
        ctx.fillStyle = '#44403c';
        ctx.font = `bold ${detailSize - 2}px monospace`;
        ctx.fillText(parts.slice(1).join(' · '), textX, y + cardH * 0.88, maxTextW);
      } else {
        ctx.fillText(tool.detail, textX, y + cardH * 0.72, maxTextW);
      }
    });
  }

  // Footer
  ctx.fillStyle = '#44403c';
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px monospace';
  ctx.fillText('FITTING WORKSHOP VIRTUAL LABORATORY  ·  STANDARD TOOL REFERENCE CHART', W / 2, H - 20, W - 80);
}

/** Fast high-contrast illustrated workshop tool chart poster texture for walls (identical 2X layout at lower GPU memory). */
export function createToolPosterTexture(
  title: string,
  subtitle: string,
  accentColor: string,
  tools: ToolPosterEntry[],
  maxAnisotropy: number,
  imageUrl?: string,
): THREE.CanvasTexture {
  const virtualW = 1536;
  const virtualH = 1152;
  const outW = 1024;
  const outH = 768;
  const [canvas, ctx] = createCanvas(outW, outH);
  const draw = (photo: HTMLImageElement | null) => {
    ctx.save();
    ctx.setTransform(outW / virtualW, 0, 0, outH / virtualH, 0, 0);
    paintToolPosterCanvas(ctx, virtualW, virtualH, title, subtitle, accentColor, tools, photo);
    ctx.restore();
  };
  draw(null);

  const tex = finalizeTexture(canvas, true, Math.max(1, Math.min(maxAnisotropy, 4)), 1, 1);

  if (imageUrl && typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      draw(img);
      tex.needsUpdate = true;
    };
    img.src = imageUrl;
  }

  return tex;
}
