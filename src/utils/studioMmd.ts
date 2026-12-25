import * as THREE from 'three';
import type { MMDLoader } from 'three-stdlib';
import { attachSparseExpressions, type PmxMorph } from './pmxMorphPlayback';
import { Parser } from 'three-stdlib-mmdparser';
import { isMobileRuntime } from './platform';

interface ModelData {
  metadata: { format: string; vertexCount: number; faceCount: number; morphCount: number; boneCount: number };
  morphs: PmxMorph[];
}

type Builder = {
  materialBuilder?: { _checkImageTransparency?: (...args: unknown[]) => void };
  build(data: ModelData, path: string): THREE.SkinnedMesh;
};

// Serialize the memory-intensive parse + geometry build, even for multi-model ZIPs.
let pending = Promise.resolve();
export function loadStudioMmd(
  loader: MMDLoader, url: string, signal: AbortSignal, notify: (msg: string) => void
): Promise<THREE.SkinnedMesh> {
  const job = pending.then(async () => {
    const mobile = isMobileRuntime();
    const limits = { vertex: mobile ? 350000 : 1200000, face: mobile ? 700000 : 2400000, morph: 8192 };
    const pause = async () => {
      signal.throwIfAborted();
      await new Promise(resolve => setTimeout(resolve, 0));
      signal.throwIfAborted();
    };
    await pause();
    const source = loader.manager.resolveURL(url);
    const response = await fetch(source, { signal });
    if (!response.ok) throw new Error('Cannot open MMD file (' + response.status + ')');
    const bytes = await response.arrayBuffer();
    const parser = new Parser();
    const data = (/\.pmd$/i.test(url)
      ? parser.parsePmd(bytes, true)
      : await parser.parsePmx(bytes, true, pause, limits)) as ModelData;
    const { vertexCount, faceCount, boneCount, morphCount } = data.metadata;
    if (!vertexCount || !faceCount || !Number.isInteger(faceCount) || !boneCount) {
      throw new Error('No renderable geometry or skeleton in this model.');
    }
    if (vertexCount > limits.vertex || faceCount > limits.face || boneCount > 16384) {
      throw new Error('Model exceeds the preview memory budget.');
    }
    // Each dense morph needs XYZ on CPU plus RGBA on GPU. Keep the original
    // sparse list for group references and the original indices for VMD.
    const maxLayers = Math.min(256, Math.floor((mobile ? 80 : 320) * 1024 ** 2 / (28 * vertexCount)));
    const sparse = data.metadata.format === 'pmx' && (morphCount > 8 || morphCount > maxLayers);
    if (sparse) {
      data.metadata.morphCount = 0;
    } else if (morphCount > maxLayers) {
      data.metadata.morphCount = maxLayers;
      notify('Preview memory limit — ' + maxLayers + ' / ' + morphCount + ' morphs.');
    }
    await pause();
    const builder = loader.meshBuilder as Builder;
    // The stock loader synchronously draws the full atlas to a canvas for
    // each material group to set a non-standard Texture.transparent property.
    // Our shaders already use the sampled alpha and PMX material opacity.
    if (builder.materialBuilder) builder.materialBuilder._checkImageTransparency = () => {};
    const mesh = builder.build(data, THREE.LoaderUtils.extractUrlBase(url));
    if (sparse) attachSparseExpressions(mesh, data.morphs);
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    mesh.frustumCulled = false;
    return mesh;
  });
  pending = job.then(() => {}, () => {});
  return job;
}

export function disposeStudioMmd(mesh: THREE.SkinnedMesh) {
  mesh.skeleton?.dispose();
  mesh.geometry.dispose();
  const textures = new Set<THREE.Texture>();
  for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
    for (const value of Object.values(mat)) {
      if (value instanceof THREE.Texture && value.userData.studioTexture) textures.add(value);
    }
    mat.dispose();
  }
  for (const tex of textures) tex.dispose();
}
