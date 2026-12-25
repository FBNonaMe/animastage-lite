import * as THREE from 'three';

export type PmxMorph = {
  name: string;
  type: number;
  elements: { index: number; position?: number[]; ratio?: number }[];
};

type Delta = { index: Uint32Array; xyz: Float32Array };
const updates = new WeakMap<THREE.SkinnedMesh, () => void>();

/**
 * PMX expression tracks usually affect only part of the face. Keep their
 * original slot numbers for the mixer, but avoid building one copy of the
 * full body per morph and a GLSL loop spanning every expression per vertex.
 */
export function attachSparseExpressions(mesh: THREE.SkinnedMesh, morphs: PmxMorph[]) {
  const positions = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const target = positions.array as Float32Array;
  const rest = target.slice();
  const weights = new Array<number>(morphs.length).fill(0);
  const previous = weights.slice();
  const dictionary: Record<string, number> = Object.create(null);
  const deltas = new Map<number, Delta>();
  const groups: { slot: number; index: number; ratio: number }[] = [];
  let first = positions.count, last = -1;
  for (let slot = 0; slot < morphs.length; slot++) {
    const morph = morphs[slot];
    dictionary[morph.name] = slot;
    if (morph.type === 0) {
      for (const part of morph.elements) {
        if (morphs[part.index]?.type === 1 && Number.isFinite(part.ratio)) {
          groups.push({slot, index: part.index, ratio: part.ratio!});
        }
      }
    }
    if (morph.type !== 1 || !morph.elements.length) continue;
    const index = new Uint32Array(morph.elements.length);
    const xyz = new Float32Array(index.length * 3);
    for (let k = 0; k < index.length; k++) {
      const p = morph.elements[k];
      if (!p.position || p.index < 0 || p.index >= positions.count) continue;
      index[k] = p.index * 3;
      first = Math.min(first, p.index);
      last = Math.max(last, p.index);
      for (let i = 0; i < 3; i++) xyz[k * 3 + i] = Number.isFinite(p.position[i]) ? p.position[i] : 0;
    }
    deltas.set(slot, {index, xyz});
  }
  mesh.morphTargetDictionary = dictionary;
  mesh.morphTargetInfluences = weights;
  if (last < first) return;
  positions.setUsage(THREE.DynamicDrawUsage);
  const effective = new Float32Array(weights.length);
  const begin = first * 3, end = (last + 1) * 3;
  const base = rest.subarray(begin, end);
  updates.set(mesh, () => {
    const live = mesh.morphTargetInfluences;
    if (!live) return;
    let changed = false;
    for (let i = 0; i < previous.length; i++) {
      const w = Number.isFinite(live[i]) ? live[i] : 0;
      if (previous[i] !== w) changed = true;
      previous[i] = effective[i] = w;
    }
    if (!changed) return;
    target.set(base, begin);
    for (const part of groups) effective[part.index] += effective[part.slot] * part.ratio;
    for (const [slot, delta] of deltas) {
      const w = effective[slot];
      if (!w) continue;
      const {index, xyz} = delta;
      for (let k = 0; k < index.length; k++) {
        const v = index[k], offset = k * 3;
        target[v] += xyz[offset] * w;
        target[v+1] += xyz[offset+1] * w;
        target[v+2] += xyz[offset+2] * w;
      }
    }
    positions.clearUpdateRanges();
    positions.addUpdateRange(begin, end - begin);
    positions.needsUpdate = true;
  });
}

export function applyPmxExpressions(mesh: THREE.SkinnedMesh) {
  updates.get(mesh)?.();
}
