import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface GLBSwapSpec {
  id: string;
  url: string;
  targetMaxDimM: number;
  rotY?: number;
}

const GLB_SWAPS: GLBSwapSpec[] = [
  { id: 'wb01_steel_brush', url: '/models/wire_brush.glb', targetMaxDimM: 0.25, rotY: Math.PI / 2 },
  { id: 'wb01_steel_rule', url: '/models/steel_rule_150mm.glb', targetMaxDimM: 0.30, rotY: 0 },
  { id: 'wb02_steel_rule', url: '/models/steel_rule_150mm.glb', targetMaxDimM: 0.30, rotY: 0 },
  { id: 'wb03_steel_rule', url: '/models/steel_rule_150mm.glb', targetMaxDimM: 0.30, rotY: 0 },
  { id: 'wb05_steel_rule', url: '/models/steel_rule_150mm.glb', targetMaxDimM: 0.30, rotY: 0 },
];

/**
 * Asynchronously upgrades procedural placeholder meshes with the user's real
 * uploaded `.glb` 3D tool assets (`public/models/*.glb`).
 * Normalizes scale, seats bottom-center flush at y = 0, preserves raycast IDs,
 * and falls back silently to the procedural model if loading fails.
 */
export function loadAndApplyGLBTools(
  getObject: (id: string) => THREE.Object3D | undefined,
): () => void {
  const loader = new GLTFLoader();
  const cache = new Map<string, THREE.Object3D>();
  let cancelled = false;

  const applyClone = (spec: GLBSwapSpec, proto: THREE.Object3D) => {
    if (cancelled) return;
    const host = getObject(spec.id);
    if (!host) return;

    const clone = proto.clone(true);
    if (spec.rotY) clone.rotation.y = spec.rotY;

    // Normalize bounding box to exact workshop metric scale, bottom-center at (0,0,0)
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
    const scale = spec.targetMaxDimM / maxDim;
    clone.scale.setScalar(scale);

    // Re-measure after scaling to seat flush at y = 0
    clone.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(clone);
    scaledBox.getCenter(center);
    clone.position.set(-center.x, -scaledBox.min.y, -center.z);

    clone.traverse((node) => {
      if ((node as THREE.Mesh).isMesh) {
        const mesh = node as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.interactableId = spec.id;
      }
    });

    // Preserve interactableId and replace placeholder children inside the root group
    const prevChildren = [...host.children];
    for (const ch of prevChildren) {
      if (!ch.userData?.isRaycastProxy) {
        ch.visible = false;
      }
    }
    clone.userData.interactableId = spec.id;
    host.add(clone);
  };

  for (const spec of GLB_SWAPS) {
    const cached = cache.get(spec.url);
    if (cached) {
      applyClone(spec, cached);
      continue;
    }

    loader.load(
      spec.url,
      (gltf) => {
        if (cancelled) return;
        const root = gltf.scene;
        cache.set(spec.url, root);
        // Apply to every spec sharing this GLB url
        for (const s of GLB_SWAPS) {
          if (s.url === spec.url) applyClone(s, root);
        }
      },
      undefined,
      () => {
        // Silent fallback: procedural tool stays visible
      },
    );
  }

  return () => {
    cancelled = true;
  };
}
