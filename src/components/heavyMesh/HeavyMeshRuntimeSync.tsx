import { useFrame } from '@react-three/fiber';
import type { SkinnedMesh } from 'three';
import {
  getHeavyMeshRuntime,
  updateHeavyMeshRuntime,
} from '../../render/heavyMesh';

interface HeavyMeshRuntimeSyncProps {
  mesh: SkinnedMesh;
}

/** LOD + cluster culling without taking over the renderer. */
export default function HeavyMeshRuntimeSync({ mesh }: HeavyMeshRuntimeSyncProps) {
  const state = getHeavyMeshRuntime(mesh);

  useFrame(({ camera }) => {
    if (!state) return;
    if (!state.sourceMesh.geometry.boundingSphere) state.sourceMesh.geometry.computeBoundingSphere();
    updateHeavyMeshRuntime(state, camera);
  });

  return null;
}
