import { Bone, Euler, Matrix3, Quaternion, Vector3, type SkinnedMesh } from 'three';
import { PHYSICS_RIGID_BODY_HARD_CAP } from './physicsEligibility';

interface Body {
  boneIndex: number; type: number; position: number[]; rotation: number[];
  groupIndex: number; groupTarget: number; positionDamping: number; weight: number;
  width: number; height: number; depth: number; shapeType: number;
}
type Link = { rigidBodyIndex1: number; rigidBodyIndex2: number };
interface Rig { rigidBodies: Body[]; constraints: Link[] }

function particle(body: Body, bone: Bone) {
  const offset = new Vector3().fromArray(body.position);
  const direction = new Vector3(0, 1, 0).applyEuler(
    new Euler(body.rotation[0], body.rotation[1], body.rotation[2], 'YXZ'));
  const radius = body.shapeType === 1
    ? Math.min(body.width, body.height, body.depth) : body.width;
  return {
    body, bone, offset, direction, half: body.shapeType === 2 ? body.height * 0.5 : 0,
    radius: Math.max(0, radius), axis: new Vector3(),
    invMass: body.type === 1 ? 1 / Math.sqrt(Math.max(0.001, body.weight || 1)) : 0,
    drag: Math.min(0.99, Math.max(0, body.positionDamping || 0)),
    position: offset.clone().applyMatrix4(bone.matrixWorld),
    goal: new Vector3(), velocity: new Vector3(), previous: new Vector3(),
    correction: new Vector3(), base: new Vector3(), applied: new Vector3(),
    parent: null as { correction: Vector3 } | null,
    pin: false, moved: false,
  };
}
type Particle = ReturnType<typeof particle>;

/**
 * Position-based preview for large PMX cloth/hair rigs. The animation remains
 * authoritative for the skeleton. Distances between body centres approximate
 * the original joints. Kinematic spheres/capsules follow the animated bones.
 * No Bullet worlds or per-frame arrays are allocated here.
 */
export function createSecondaryMotion(mesh: SkinnedMesh) {
  const rig = mesh.geometry.userData.MMD as Rig | undefined;
  if (!rig?.rigidBodies || rig.rigidBodies.length <= PHYSICS_RIGID_BODY_HARD_CAP ||
      rig.rigidBodies.length > 2048 || (rig.constraints?.length ?? 0) > 6000) return null;
  mesh.updateWorldMatrix(true, true);
  const boneMap = new Map<Bone, Particle>();
  const nodes = rig.rigidBodies.map(body => {
    const bone = mesh.skeleton.bones[body.boneIndex];
    if (!bone || !body.position?.every(Number.isFinite) || !body.rotation?.every(Number.isFinite)) return null;
    const p = particle(body, bone);
    if (p.invMass && !boneMap.has(bone)) boneMap.set(bone, p);
    else p.invMass = 0;
    return p;
  });
  const free = [...boneMap.values()];
  if (!free.length) return null;
  const pins = nodes.filter((p): p is Particle => !!p && !p.invMass);
  const edges: {a: Particle; b: Particle; length: number; share: number}[] = [];
  for (const link of rig.constraints ?? []) {
    const a = nodes[link.rigidBodyIndex1], b = nodes[link.rigidBodyIndex2];
    if (!a || !b || a === b || !(a.invMass + b.invMass)) continue;
    const length = a.position.distanceTo(b.position);
    if (!Number.isFinite(length)) continue;
    edges.push({a, b, length, share: a.invMass / (a.invMass + b.invMass)});
    if (!a.invMass) b.pin = true;
    if (!b.invMass) a.pin = true;
  }
  const contacts: {p: Particle; other: Particle; distance: number}[] = [];
  for (const p of free) {
    for (let up = p.bone.parent; up && up !== mesh; up = up.parent) {
      const parent = boneMap.get(up as Bone);
      if (parent) { p.parent = parent; break; }
    }
    // Limit collider work even for imported rigs with thousands of anchors.
    for (let i = 0; i < Math.min(pins.length, 64); i++) {
      const other = pins[i];
      if (other.body.type !== 0 || !(p.body.groupTarget & (1 << other.body.groupIndex)) ||
          !(other.body.groupTarget & (1 << p.body.groupIndex))) continue;
      const distance = p.radius + other.radius;
      if (distance > 0 && Number.isFinite(distance)) contacts.push({p, other, distance});
    }
  }
  const diff = new Vector3(), scratch = new Vector3(), inv = new Matrix3();
  const rotation = new Quaternion();
  let initialized = false, frame = -1, logged = false;
  function restore() {
    for (const p of free) {
      if (p.moved && p.bone.position.equals(p.applied)) p.bone.position.copy(p.base);
      p.moved = false;
    }
  }
  function reset() {
    restore();
    initialized = false;
    frame = -1;
  }
  function step(elapsed: number, playhead: number, gravity: number, wind: number) {
    const dt = Math.min(1 / 24, Math.max(1 / 240, elapsed));
    const jump = !initialized || playhead < frame || playhead - frame > 12 || elapsed > 0.4;
    frame = playhead;
    mesh.updateWorldMatrix(true, true);
    for (const p of pins) {
      p.position.copy(p.offset).applyMatrix4(p.bone.matrixWorld);
      rotation.setFromRotationMatrix(p.bone.matrixWorld);
      p.axis.copy(p.direction).applyQuaternion(rotation).normalize();
    }
    for (const p of free) {
      p.goal.copy(p.offset).applyMatrix4(p.bone.matrixWorld);
      if (jump || p.goal.distanceToSquared(p.position) > 16) {
        p.position.copy(p.goal);
        p.velocity.setScalar(0);
      }
      p.previous.copy(p.position);
      p.velocity.multiplyScalar(Math.exp(-(4 + p.drag * 10) * dt));
      p.velocity.y -= 9.8 * gravity * dt;
      p.velocity.x += wind * dt * Math.sin(frame * 0.06);
      p.position.addScaledVector(p.velocity, dt).lerp(p.goal, Math.min(1, dt * (p.pin ? 21 : 4)));
    }
    for (let pass = 0; pass < 2; pass++) {
      for (const edge of edges) {
        const {a, b, length, share} = edge;
        diff.subVectors(b.position, a.position);
        const d = diff.length();
        if (d < 1e-6) continue;
        diff.multiplyScalar((1 - length / d) * 0.88);
        a.position.addScaledVector(diff, share);
        b.position.addScaledVector(diff, share - 1);
      }
      for (const {p, other, distance} of contacts) {
        diff.subVectors(p.position, other.position);
        const along = Math.max(-other.half, Math.min(other.half, diff.dot(other.axis)));
        diff.addScaledVector(other.axis, -along);
        const d2 = diff.lengthSq();
        if (d2 > 1e-9 && d2 < distance * distance) {
          p.position.addScaledVector(diff, (distance / Math.sqrt(d2) - 1) * 0.65);
        }
      }
    }
    let peak = 0;
    for (const p of free) {
      p.correction.subVectors(p.position, p.goal).clampLength(0, p.pin ? 0.12 : 0.78);
      if (!Number.isFinite(p.correction.lengthSq())) p.correction.setScalar(0);
      peak = Math.max(peak, p.correction.lengthSq());
      p.position.copy(p.goal).add(p.correction);
      p.velocity.subVectors(p.position, p.previous).multiplyScalar(1 / dt).clampLength(0, 18);
    }
    for (const p of free) {
      scratch.copy(p.correction);
      if (p.parent) scratch.sub(p.parent.correction);
      if (p.bone.parent) scratch.applyMatrix3(inv.setFromMatrix4(p.bone.parent.matrixWorld).invert());
      p.base.copy(p.bone.position);
      p.bone.position.add(scratch);
      p.applied.copy(p.bone.position);
      p.moved = true;
    }
    initialized = true;
    if (!logged && peak > 1e-9) {
      logged = true;
      console.info('[MMD] Secondary motion active', free.length, 'dynamic,', pins.length,
        'anchors,', edges.length, 'distance constraints, peak offset', Math.sqrt(peak).toFixed(4));
    }
  }
  return { restore, reset, step, count: free.length };
}
