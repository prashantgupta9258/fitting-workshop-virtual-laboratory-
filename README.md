# Fitting Workshop Virtual Laboratory

An interactive, offline-first **3D first-person Fitting Workshop Virtual Laboratory Simulator** built with **React 19**, **TypeScript**, **Vite 8**, **Tailwind CSS v4**, and **Three.js (`0.188`)**.

## Features

- **5 Connected Workbenches** (OP 01 Workpiece Preparation → OP 02 Measuring Techniques → OP 03 Surface Marking → OP 04 Geometrical Layout & Centre Punching → OP 05 Final Inspection & QA) using one carried-forward Mild Steel workpiece (`100 × 60 × 8 mm`).
- **Procedural PBR Graphics:** Normal & roughness maps for concrete, hardwood, brushed steel, cast iron, plaster walls, woven sleeves, and human skin; golden volumetric sunbeams, floating dust motes, and `2048×2048` shadows with automatic software WebGL fallback.
- **Realistic 3D Hands, Particles & Audio:** Articulated dual 5-finger hands with sway inertia, biomechanic work strokes, zero-GC particle VFX (filing chips, rust dust, cloth wisps, Prussian blue droplets, scribe glints, punch sparks), camera micro-recoil, and procedural Web Audio synthesis.
- **Manual + Automatic 3D Task Execution (`22` tasks):** Synchronized world-space hand-to-tool animations across 8 execution phases with real state updates and atomic cancel rollback.
- **Pure Client-Side SPA:** All progress persists locally in `localStorage`. No backend, database, or API keys required.

## Local Development

**Prerequisites:** Node.js `>= 20`

```bash
npm install
npm run dev
```

Useful scripts:

```bash
npm run lint      # TypeScript check (tsc --noEmit)
npm test      # Pure-logic node:test suites
npm run build     # Production build to dist/
npm run preview   # Preview dist/ locally
```

Tip: Add `?autostart=1` to the URL to skip the title screen and enter the workshop directly.

## Deploy to GitHub & Vercel

1. **Push to GitHub:**
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Fitting Workshop Virtual Laboratory"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. **Import on Vercel:**
   - Go to [vercel.com/new](https://vercel.com/new) and import your GitHub repository.
   - Vercel automatically picks up `vercel.json`:
     - **Framework Preset:** Vite
     - **Install Command:** `npm install`
     - **Build Command:** `npm run build`
     - **Output Directory:** `dist`
   - **Environment Variables:** None required.
   - Click **Deploy**.
