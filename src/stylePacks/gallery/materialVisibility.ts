import * as THREE from 'three';

/** Live show/hide/solo for PMX materials by name. */
export function applyMaterialVisibility(
  root: THREE.Object3D,
  hiddenNames: readonly string[],
  soloName: string | null
): void {
  const hidden = new Set(hiddenNames.map((n) => n.toLowerCase()));
  const solo = soloName?.toLowerCase() ?? null;

  root.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    // PMX stores the entire character in a single mesh with material groups.
    // Toggling the mesh itself would hide all remaining parts as well.
    for (const mat of mats) {
      if (!mat) continue;
      const name = mat.name.toLowerCase();
      const show = (!solo || name.includes(solo)) && !hidden.has(name);
      if (!show && mat.visible) {
        mat.userData.hiddenByStudio = true;
        mat.visible = false;
      } else if (show && mat.userData.hiddenByStudio) {
        mat.visible = true;
        delete mat.userData.hiddenByStudio;
      }
    }
  });
}

export function hideMaterialsMatching(root: THREE.Object3D, pattern: RegExp): string[] {
  const hidden: string[] = [];
  root.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      const name = mat?.name ?? '';
      if (pattern.test(name) && !hidden.includes(name)) hidden.push(name);
    }
  });
  return hidden;
}
