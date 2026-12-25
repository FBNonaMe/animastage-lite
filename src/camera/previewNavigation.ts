import { Box3, Vector3, type Object3D, type Mesh } from 'three';
import type { CameraSnapshot } from '../types';

export type PreviewView = 'front' | 'side' | 'top' | 'home';
export const SPEED_EVENT = 'animastage:orbit-speed';
export function getOrbitSpeed() {
  try {
    const stored = Number(localStorage.getItem('as_orbit_speed'));
    if (stored >= 0.2 && stored <= 1.5) return stored;
  } catch { /* private browser */ }
  return 0.65;
}
export function setOrbitSpeed(speed: number) {
  try { localStorage.setItem('as_orbit_speed', String(speed)); } catch { /* session only */ }
  window.dispatchEvent(new CustomEvent(SPEED_EVENT, { detail: speed }));
}

// Frame the actual geometry in world space. Keep the gizmos, ground and
// camera helpers out of the bounds. A single pass avoids per-frame skinning.
export function previewFrame(object: Object3D | null, aspect: number, view: PreviewView): CameraSnapshot {
  const bounds = new Box3();
  if (object && view !== 'home') {
    object.updateWorldMatrix(true, true);
    object.traverseVisible(node => {
      const mesh = node as Mesh;
      if (!mesh.isMesh || !mesh.geometry?.attributes.position) return;
      const geometry = mesh.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      if (geometry.boundingBox) bounds.union(geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
    });
  }
  const center = bounds.getCenter(new Vector3());
  const size = bounds.getSize(new Vector3());
  if (bounds.isEmpty() || !Number.isFinite(center.length() + size.length()) || size.length() < 0.01) {
    center.set(0, 9, 0);
    size.set(8, 18, 4);
  }
  const width = view === 'side' ? size.z : size.x;
  const height = view === 'top' ? size.z : size.y;
  const depth = view === 'top' ? size.y : view === 'side' ? size.x : size.z;
  const distance = Math.max(0.5, Math.max(height, width / Math.max(0.1, aspect)) * 0.61 /
    Math.tan(21 * Math.PI / 180) + depth / 2);
  const eye = center.clone();
  if (view === 'side') eye.x += distance;
  else if (view === 'top') { eye.y += distance; eye.z += distance * 0.01; }
  else { eye.z += distance; if (view === 'home') eye.y += 3; }
  return { position: eye.toArray(), target: center.toArray(), rotation: [0, 0, 0], fov: 42 };
}
