import assert from 'node:assert/strict';
import { Bone, SkinnedMesh, BufferGeometry, Float32BufferAttribute, Skeleton } from 'three';
import { createSecondaryMotion } from '../src/physics/pmxSecondaryMotion';
import { attachSparseExpressions, applyPmxExpressions } from '../src/utils/pmxMorphPlayback';
import { applyMaterialVisibility } from '../src/stylePacks/gallery/materialVisibility';
import { MeshToonMaterial } from 'three';

const geometry = new BufferGeometry();
geometry.setAttribute('position', new Float32BufferAttribute([0, 1, 0, 1, 0, 0], 3));
const mats = ['eyes', 'hair'].map(name => new MeshToonMaterial({name}));
const mesh = new SkinnedMesh(geometry, mats);
applyMaterialVisibility(mesh, ['hair'], null);
assert.ok(mesh.visible && mats[0].visible && !mats[1].visible);
applyMaterialVisibility(mesh, [], 'hair');
assert.ok(!mats[0].visible && mats[1].visible);
applyMaterialVisibility(mesh, [], null);
assert.ok(mats.every(m=>m.visible));

const bones = Array.from({length: 65}, () => new Bone());
bones.forEach((bone,i) => {
  mesh.add(bone);
  bone.position.set(i * 0.1, 0, 0);
});
mesh.bind(new Skeleton(bones));
const bodies = bones.map((_,i) => ({
  boneIndex: i, type: i === 0 ? 0 : 1, position:[0,0,0], rotation:[0,0,0],
  shapeType:0, width:0.01, height:0, depth:0, groupIndex:0, groupTarget:1,
  positionDamping:0.1, weight:1,
}));
const constraints = bodies.slice(1).map((_,i) => ({rigidBodyIndex1:i,rigidBodyIndex2:i+1}));
geometry.userData.MMD = {rigidBodies:bodies.slice(0,64), constraints};
assert.equal(createSecondaryMotion(mesh), null);
geometry.userData.MMD = {rigidBodies:bodies, constraints};
const solver = createSecondaryMotion(mesh)!;
assert.equal(solver.count,64);
for(let i=0; i<180; i++) {
  solver.restore();
  assert.equal(bones[64].position.y,0);
  solver.step(1/30,i,1,0);
  assert.ok(bones[64].position.y<0 && bones[64].position.y>=-0.78);
  assert.ok(bones.every(bone=>Number.isFinite(bone.position.length())));
}
solver.restore();
solver.step(1/30,0,1,0);
const rewound = bones[64].position.clone();
solver.reset();
solver.step(1/30,0,1,0);
assert.ok(rewound.equals(bones[64].position));
solver.reset();
assert.equal(bones[64].position.y,0);

attachSparseExpressions(mesh, [
  {name:'smile', type:1, elements:[{index:1,position:[0,0.5,0]}]},
  {name:'group', type:0, elements:[{index:0,ratio:0.5}]}
]);
const weights = mesh.morphTargetInfluences!;
weights[1] = 1;
applyPmxExpressions(mesh);
assert.equal(geometry.attributes.position.getY(1),0.25);
weights[0]=0.5;
applyPmxExpressions(mesh);
assert.equal(geometry.attributes.position.getY(1),0.5);
weights.fill(0);
applyPmxExpressions(mesh);
assert.equal(geometry.attributes.position.getY(1),0);
console.log('PASS secondary motion, rewind, sparse morph groups, material visibility');
