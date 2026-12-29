// Low-poly руки от первого лица: берутся из casual.glb (предплечье, кисть, пальцы).
import * as THREE from 'three';

const ARM = /^(LowerArm|Wrist|Thumb|Index|Middle|Ring|Pinky)/;
const LIGHT = new THREE.Vector3(-0.3, 0.6, 0.75).normalize();

export function buildHandGeometry(model, side) {
  model.updateMatrixWorld(true);
  const bone = {};
  model.traverse((o) => { if (o.isBone) bone[o.name] = o.getWorldPosition(new THREE.Vector3()); });
  const wrist = bone['Wrist' + side];
  const u = bone['Middle2' + side].clone().sub(wrist).normalize();
  const t = bone['Thumb2' + side].clone().sub(wrist);
  t.addScaledVector(u, -t.dot(u)).normalize();
  const n = new THREE.Vector3().crossVectors(t, u).normalize();
  if (n.y < 0) n.negate(); // тыльная сторона ладони
  const scale = 0.27 / wrist.distanceTo(bone['Middle2' + side]);

  const sign = side === 'L' ? -1 : 1;
  const up = new THREE.Vector3(-sign * 0.62, 0.78, 0).normalize(); // пальцы вверх и к центру
  const thumb = new THREE.Vector3(up.y, -up.x, 0).multiplyScalar(-sign); // большой палец внутрь
  if (thumb.x * sign > 0) thumb.negate();
  const back = new THREE.Vector3().crossVectors(thumb, up);
  if (back.z < 0) back.negate();

  const out = { skin: [], sleeve: [] };
  model.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    const { skinIndex, skinWeight, position } = m.geometry.attributes;
    const index = m.geometry.index;
    const boneOf = (i) => {
      let best = 0;
      for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k;
      return m.skeleton.bones[skinIndex.getComponent(i, best)].name;
    };
    const mine = (i) => ARM.test(boneOf(i)) && boneOf(i).endsWith(side);
    const count = index ? index.count : position.count;
    for (let f = 0; f < count; f += 3) {
      const ids = [0, 1, 2].map((k) => (index ? index.getX(f + k) : f + k));
      if (!ids.every(mine)) continue;
      const tri = ids.map((i) => {
        const v = m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m.matrixWorld).sub(wrist).multiplyScalar(scale);
        const a = v.dot(u), b = v.dot(t), c = v.dot(n);
        return new THREE.Vector3().addScaledVector(up, a).addScaledVector(thumb, b).addScaledVector(back, c);
      });
      // предплечье красится как рукав, кисть как кожа
      (ids.some((i) => boneOf(i).startsWith('LowerArm')) ? out.sleeve : out.skin).push(tri);
    }
  });

  // Грани запекаются в цвет вершин: фасеты видны при любом свете
  return Object.fromEntries(Object.entries(out).map(([key, tris]) => {
    const pos = [], col = [];
    for (const [a, b, c] of tris) {
      const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      const shade = 0.55 + 0.45 * Math.abs(normal.dot(LIGHT));
      for (const v of [a, b, c]) { pos.push(v.x, v.y, v.z); col.push(shade, shade, shade); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return [key, geo];
  }));
}
