import * as THREE from 'three';

const vec = () => new THREE.Vector3();
const links = 3;

/**
 * A short pendulum chain per long strip. Simulate the guides in world metres
 * so turning the head doesn't instantly rotate the ends. Apply their bend to
 * the original cards in face-local centimetres, preserving the painted wisps.
 */
export function hairMotion(
  face: THREE.Object3D, geometry: THREE.BufferGeometry,
  cards: readonly { start: number; response: number }[], steps: number,
): (dt: number, weight?: number) => void {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const rest = position.array.slice();
  position.setUsage(THREE.DynamicDrawUsage);
  (geometry.getAttribute('normal') as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
  const chains = cards.map(({ start, response }) => {
    // Pin everything above the lower cheek. Each row has two vertices.
    let first = start;
    const last = start + steps * 2;
    while (first < last && position.getY(first) > -10) first += 2;
    const anchor = vec().fromBufferAttribute(position, first)
      .lerp(vec().fromBufferAttribute(position, first + 1), 0.5);
    const length = (anchor.y - position.getY(last)) / links;
    const nodes = Array.from({ length: links }, () => ({ point: vec(), velocity: vec(), offset: vec() }));
    return { first, last, anchor, length, nodes, response, lastAnchor: vec() };
  });

  const previous = vec(), current = vec(), origin = vec(), scale = vec();
  const before = new THREE.Quaternion(), rotation = new THREE.Quaternion();
  const orientation = new THREE.Quaternion(), inverse = new THREE.Quaternion();
  const down = vec(), parent = vec(), anchor = vec();
  const delta = vec(), next = vec(), movement = vec(), zero = vec();
  let initialized = false;
  let still = 0;
  return (dt, weight = 1) => {
    if (weight === 0) {
      // The body is lying on the steps. Restore the fitted drape once and
      // discard any residual velocity before the next chase.
      if (initialized) {
        position.array.set(rest);
        position.needsUpdate = true;
        geometry.computeVertexNormals();
        initialized = false;
      }
      return;
    }
    face.updateWorldMatrix(true, false);
    face.matrixWorld.decompose(current, rotation, scale);
    const travel = previous.distanceToSquared(current);
    const stationary = travel < 1e-12 && before.angleTo(rotation) < 1e-5;
    if (initialized && stationary && dt === 0) return;
    const snap = !initialized || dt <= 0 || dt > 0.1 || travel > 9;
    if (snap) {
      previous.copy(current);
      before.copy(rotation);
      initialized = true;
    }
    // A restored or settled body can stay visible indefinitely.
    still = !snap && stationary ? still + dt : 0;
    if (still > 2) return;
    const count = snap ? 1 : Math.ceil(dt * 90);
    const h = snap ? 0 : dt / count;
    for (let step = 1; step <= count; step++) {
      origin.lerpVectors(previous, current, step / count);
      orientation.slerpQuaternions(before, rotation, step / count);
      inverse.copy(orientation).invert();
      down.set(0, -9.81, 0).applyQuaternion(inverse);
      for (const { anchor: root, length, nodes, response, lastAnchor } of chains) {
        anchor.copy(root).multiplyScalar(scale.x).applyQuaternion(orientation).add(origin);
        movement.subVectors(anchor, lastAnchor);
        lastAnchor.copy(anchor);
        parent.copy(anchor);
        const size = length * scale.x;
        const drag = Math.exp(-h * (0.95 + 0.3 * response));
        const damping = 1 - Math.exp(-h * (6.5 + response));
        for (let i = 0; i < links; i++) {
          const node = nodes[i]!;
          // Air slows the tips as the creature drops. Damping relative to
          // the attachment keeps the soaked hair heavy during a head turn.
          const bias = (i === 0 ? 22 : 5) + 1.4 * response;
          if (snap) {
            delta.copy(down);
            delta.y -= bias;
          } else {
            delta.subVectors(node.point, parent)
              .addScaledVector(node.velocity, h * drag * (1 - damping))
              .addScaledVector(movement, damping).applyQuaternion(inverse)
              .addScaledVector(down, h * h);
            delta.y -= bias * h * h;
          }
          // Limit the bend near the jaw more than at the tips. Project back
          // onto the segment length so the hair can't stretch at release.
          const spread = i === 0 ? 0.36 : 1.45;
          delta.y = Math.min(delta.y, -1e-6);
          const lateral = Math.hypot(delta.x, delta.z);
          if (lateral > -delta.y * spread) delta.y = -lateral / spread;
          delta.setLength(size);
          next.copy(delta).applyQuaternion(orientation).add(parent);
          if (snap) node.velocity.setScalar(0);
          else node.velocity.subVectors(next, node.point).multiplyScalar(1 / h);
          parent.copy(next);
          node.point.copy(next);
          node.offset.copy(delta).multiplyScalar(1 / scale.x);
          node.offset.y += length;
          if (i) node.offset.add(nodes[i - 1]!.offset);
        }
      }
    }
    previous.copy(current);
    before.copy(rotation);

    for (const { first, last, anchor: root, nodes, length } of chains) {
      for (let i = first + 2; i <= last; i += 2) {
        const k = THREE.MathUtils.clamp((root.y - rest[3 * i + 1]!) / length, 0, links);
        const j = Math.min(links - 1, Math.floor(k));
        delta.lerpVectors(j ? nodes[j - 1]!.offset : zero, nodes[j]!.offset, k - j).multiplyScalar(weight);
        for (let v = i; v < i + 2; v++) {
          const index = v * 3;
          position.setXYZ(v, rest[index]! + delta.x, rest[index + 1]! + delta.y, rest[index + 2]! + delta.z);
        }
      }
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  };
}
