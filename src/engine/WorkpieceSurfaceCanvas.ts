import * as THREE from 'three';
import { SURFACE_GRID_SIZE, WorkpieceEdgeId } from '../config/operation01Config';
import { DYE_GRID_SIZE, MarkingPoint } from '../config/operation03Config';
import { Op04Snapshot } from '../simulation/GeometricalLayoutState';
import { Op03Snapshot } from '../simulation/SurfaceMarkingState';
import { Op01Snapshot } from '../simulation/WorkpiecePreparationState';

/**
 * High-resolution procedural CanvasTexture (512×308 matching exact 100×60 mm aspect)
 * rendering live Op 01 preparation, Op 03 Prussian-blue dye & scribed lines,
 * Op 04 geometrical layout (perpendicular, angular, circle, arc), and conical
 * centre-punch indentations directly onto the canonical mild-steel workpiece.
 */
export class WorkpieceSurfaceCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  public readonly texture: THREE.CanvasTexture;
  private lastSignature = '';

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 308;
    const ctx = this.canvas.getContext('2d')!;
    this.ctx = ctx;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.paintInitialDirty();
  }

  private paintInitialDirty(): void {
    const { ctx, canvas } = this;
    ctx.fillStyle = '#5f646a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < 640; i++) {
      const x = (i * 97) % canvas.width;
      const y = (i * 151) % canvas.height;
      const r = 1 + (i % 5);
      ctx.fillStyle =
        i % 3 === 0 ? 'rgba(92, 54, 34, 0.38)' : 'rgba(34, 36, 40, 0.35)';
      ctx.fillRect(x, y, r * 2, r);
    }
    this.texture.needsUpdate = true;
  }

  private strokePolyline(points: MarkingPoint[], strokeStyle: string, width: number): void {
    if (points.length < 2) return;
    const { ctx, canvas } = this;
    ctx.save();
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(points[0].u * canvas.width, points[0].v * canvas.height);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].u * canvas.width, points[i].v * canvas.height);
    }
    ctx.stroke();
    ctx.restore();
  }

  public syncFromSnapshot(
    op01: Op01Snapshot,
    op03?: Op03Snapshot | null,
    op04?: Op04Snapshot | null,
  ): void {
    const sig = [
      op01.brushProgress,
      op01.clothProgress,
      op01.edges.front.filingProgress,
      op01.edges.right.filingProgress,
      op01.edges.back.filingProgress,
      op01.edges.left.filingProgress,
      op01.referenceEdge ?? '',
      op03?.markingMediumCoverage ?? 0,
      Math.round(op03?.dyeDryingProgress ?? 0),
      op03?.markingGeometry.length ?? 0,
      op03?.scriberPath.length ?? 0,
      op03?.datumEdge ?? '',
      op04?.perpendicularLines.length ?? 0,
      op04?.angularLines.length ?? 0,
      op04?.circleGeometry.length ?? 0,
      op04?.arcGeometry.length ?? 0,
      op04?.liveStrokePath.length ?? 0,
      op04?.punchMarkGeometry.length ?? 0,
      op04?.lastUpdatedAt ?? 0,
      op03?.lastUpdatedAt ?? 0,
    ].join('|');
    if (sig === this.lastSignature) return;
    this.lastSignature = sig;

    const { ctx, canvas } = this;
    const cw = canvas.width / SURFACE_GRID_SIZE;
    const ch = canvas.height / SURFACE_GRID_SIZE;

    // 1. Base brushed clean steel
    ctx.fillStyle = '#aeb6bf';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let y = 0; y < canvas.height; y += 4) {
      ctx.fillRect(0, y, canvas.width, 1);
    }

    // 2. Op 01 per-cell progressive cleaning overlay (4x4 grid)
    for (let row = 0; row < SURFACE_GRID_SIZE; row++) {
      for (let col = 0; col < SURFACE_GRID_SIZE; col++) {
        const idx = row * SURFACE_GRID_SIZE + col;
        const brush = op01.brushGrid[idx] / 100;
        const cloth = op01.clothGrid[idx] / 100;
        const x = col * cw;
        const y = row * ch;

        const rustAlpha = Math.max(0, 1 - brush) * 0.88;
        if (rustAlpha > 0.02) {
          ctx.fillStyle = `rgba(68, 52, 42, ${rustAlpha.toFixed(2)})`;
          ctx.fillRect(x, y, cw + 1, ch + 1);
          ctx.fillStyle = `rgba(116, 62, 34, ${(rustAlpha * 0.65).toFixed(2)})`;
          ctx.fillRect(x + 12, y + 10, cw * 0.55, ch * 0.45);
          ctx.fillRect(x + cw * 0.35, y + ch * 0.48, cw * 0.48, ch * 0.32);
        }

        const oilAlpha = Math.max(0, 1 - cloth) * 0.42;
        if (oilAlpha > 0.02) {
          ctx.fillStyle = `rgba(38, 42, 48, ${oilAlpha.toFixed(2)})`;
          ctx.fillRect(x, y, cw + 1, ch + 1);
        }

        if (brush > 0.25 && cloth < 0.9) {
          ctx.strokeStyle = `rgba(220, 228, 236, ${(brush * 0.24).toFixed(2)})`;
          ctx.lineWidth = 1;
          for (let s = 6; s < ch; s += 10) {
            ctx.beginPath();
            ctx.moveTo(x + 4, y + s);
            ctx.lineTo(x + cw - 4, y + s + 1);
            ctx.stroke();
          }
        }
      }
    }

    // 3. Op 03 Prussian-blue marking dye 4x4 grid (matte darkens subtly as it dries)
    if (op03 && op03.markingMediumCoverage > 0) {
      const dw = canvas.width / DYE_GRID_SIZE;
      const dh = canvas.height / DYE_GRID_SIZE;
      const dryRatio = Math.max(0, Math.min(1, op03.dyeDryingProgress / 100));
      const rCol = Math.round(18 + (1 - dryRatio) * 14);
      const gCol = Math.round(52 + (1 - dryRatio) * 32);
      const bCol = Math.round(138 + (1 - dryRatio) * 36);
      for (let row = 0; row < DYE_GRID_SIZE; row++) {
        for (let col = 0; col < DYE_GRID_SIZE; col++) {
          const val = (op03.dyeGrid[row * DYE_GRID_SIZE + col] ?? 0) / 100;
          if (val <= 0.02) continue;
          ctx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${(val * 0.86).toFixed(2)})`;
          ctx.fillRect(col * dw, row * dh, dw + 1, dh + 1);
          if (dryRatio < 0.98 && val > 0.3) {
            ctx.fillStyle = `rgba(180, 210, 255, ${((1 - dryRatio) * 0.14 * val).toFixed(2)})`;
            ctx.fillRect(col * dw + 8, row * dh + 8, dw * 0.65, dh * 0.2);
          }
        }
      }
    }

    // 4. Op 03 Scribed Parallel Lines (etched bright silver cutting through dye)
    if (op03) {
      for (const rec of op03.markingGeometry) {
        const isPass = rec.status === 'pass';
        this.strokePolyline(rec.points, isPass ? 'rgba(20,26,34,0.65)' : 'rgba(120,40,30,0.6)', 3.6);
        this.strokePolyline(rec.points, isPass ? '#eef6ff' : '#fca5a5', isPass ? 1.8 : 1.4);
      }
      if (op03.scriberPath.length > 1) {
        this.strokePolyline(op03.scriberPath, '#fde047', 2.0);
      }
    }

    // 5. Op 04 Geometrical Layout Lines, Circles, Arcs & Live Stroke Path
    if (op04) {
      for (const p of op04.perpendicularLines) {
        const ok = p.status === 'pass';
        this.strokePolyline(p.points, ok ? 'rgba(15,23,42,0.65)' : 'rgba(127,29,29,0.6)', 3.5);
        this.strokePolyline(p.points, ok ? '#f1f5f9' : '#fca5a5', ok ? 1.8 : 1.4);
      }
      for (const a of op04.angularLines) {
        const ok = a.status === 'pass';
        this.strokePolyline(a.points, ok ? 'rgba(15,23,42,0.65)' : 'rgba(127,29,29,0.6)', 3.5);
        this.strokePolyline(a.points, ok ? '#e2f1ff' : '#fca5a5', ok ? 1.8 : 1.4);
      }
      for (const c of [...op04.circleGeometry, ...op04.arcGeometry]) {
        const ok = c.status === 'pass';
        if (c.points.length >= 2) {
          this.strokePolyline(c.points, ok ? 'rgba(15,23,42,0.65)' : 'rgba(127,29,29,0.55)', 3.2);
          this.strokePolyline(c.points, ok ? '#e0f2fe' : '#fda4af', ok ? 1.7 : 1.3);
        } else {
          // Fallback arc stroke around centre
          const cx = (c.centre.xMm / 100) * canvas.width;
          const cy = (c.centre.yMm / 60) * canvas.height;
          const rx = (c.radiusMm / 100) * canvas.width;
          const ry = (c.radiusMm / 60) * canvas.height;
          ctx.save();
          ctx.strokeStyle = ok ? '#e0f2fe' : '#fda4af';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, 0, 0, (Math.max(10, c.sweepDeg) * Math.PI) / 180);
          ctx.stroke();
          ctx.restore();
        }
      }
      if (op04.liveStrokePath.length > 1) {
        this.strokePolyline(op04.liveStrokePath, '#fde047', 2.2);
      }

      // 6. Realistic conical centre-punch indentations (dark crater + silver chamfer rim)
      for (const m of op04.punchMarkGeometry) {
        const px = m.u * canvas.width;
        const py = m.v * canvas.height;
        const r = Math.max(5.5, (m.radiusMm / 100) * canvas.width);

        // Raised metallic displaced rim highlight
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, r + 2.2, 0, Math.PI * 2);
        ctx.fillStyle = m.valid ? 'rgba(241, 245, 249, 0.92)' : 'rgba(252, 165, 165, 0.8)';
        ctx.fill();

        // Conical shaded dimple crater
        const grad = ctx.createRadialGradient(px - r * 0.25, py - r * 0.25, r * 0.1, px, py, r);
        grad.addColorStop(0, '#090d12');
        grad.addColorStop(0.65, '#1e293b');
        grad.addColorStop(1, '#64748b');
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();

        // Tiny bright specular pinprick at bottom-right rim bevel
        ctx.beginPath();
        ctx.arc(px + r * 0.45, py + r * 0.45, 1.3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fill();
        ctx.restore();
      }
    }

    // 7. Edge burr / filed chamfer rendering along all 4 edges
    const drawEdge = (edge: WorkpieceEdgeId) => {
      const e = op01.edges[edge];
      const isRef = op01.referenceEdge === edge;
      const color = isRef
        ? '#f5b81e'
        : e.burrStatus === 'burred'
          ? '#6b3b25'
          : e.burrStatus === 'filing'
            ? '#9aa3ac'
            : '#e2e8f0';
      ctx.fillStyle = color;
      const t = isRef ? 10 : 7;
      if (edge === 'front') ctx.fillRect(0, canvas.height - t, canvas.width, t);
      if (edge === 'back') ctx.fillRect(0, 0, canvas.width, t);
      if (edge === 'left') ctx.fillRect(0, 0, t, canvas.height);
      if (edge === 'right') ctx.fillRect(canvas.width - t, 0, t, canvas.height);
    };
    drawEdge('front');
    drawEdge('back');
    drawEdge('left');
    drawEdge('right');

    // Datum stamp badge
    if (op01.referenceEdge) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(14, 14, 138, 28);
      ctx.fillStyle = '#f5b81e';
      ctx.font = 'bold 15px monospace';
      ctx.fillText(`DATUM: ${op01.referenceEdge.toUpperCase()}`, 22, 33);
    }

    this.texture.needsUpdate = true;
  }

  public dispose(): void {
    this.texture.dispose();
  }
}
