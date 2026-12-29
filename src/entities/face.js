// Живое лицо на кости Head: в GLB нет blendshapes. Позиции берутся из вершин самой модели.
import * as THREE from 'three';

// настроение: [подъём бровей, наклон, глаза, ширина рта, открытость, изгиб]
const MOODS = {
  neutral: [0, 0, 1, 0.9, 0, 0.15], smile: [0.1, -0.08, 0.9, 1.15, 0, 1], laugh: [0.25, -0.14, 0.3, 1.3, 1, 1],
  angry: [-0.25, -0.45, 0.65, 1, 0, -1], rage: [-0.3, -0.55, 0.6, 1.2, 0.8, -1], sad: [0.05, 0.4, 0.7, 0.85, 0, -1],
  cry: [0.1, 0.45, 0.45, 1, 0.6, -1], shock: [0.45, 0.1, 1.15, 0.65, 1.3, 0], fear: [0.4, 0.3, 1.15, 0.75, 1, -1],
  wink: [0.15, -0.1, 1, 1.15, 0, 1], sly: [0, -0.22, 0.6, 1, 0, 0.6], bored: [-0.1, 0, 0.45, 0.8, 0, 0.1],
  cool: [0.1, -0.05, 0.8, 1.1, 0, 0.8], pout: [-0.2, -0.28, 0.75, 0.6, 0, -1],
};
const mat = (color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.08, roughness: 0.5 });
const WHITE = mat(0xc9bfb0), DARK = mat(0x1c130e), RED = mat(0x6e2f2c), BLUE = mat(0x8fd0ff);
const BALL = new THREE.SphereGeometry(1, 14, 10);
const BAR = new THREE.BoxGeometry(1, 1, 1);
const ARC = new THREE.TorusGeometry(1, 0.16, 6, 14, Math.PI * 0.7).rotateZ(Math.PI * 1.15).translate(0, 0.8, 0);

export function createFace(model, head) {
  if (!head) return null;
  model.updateMatrixWorld(true);
  const origin = head.getWorldPosition(new THREE.Vector3());
  const modelQ = model.getWorldQuaternion(new THREE.Quaternion());
  const inv = modelQ.clone().invert();
  const eyes = [new THREE.Box3(), new THREE.Box3()];
  const all = [];
  const hide = [];
  // У suit_woman глаза в материале Brown, брови в Hair_Brown
  let hasEye = false;
  model.traverse((m) => { if (m.material?.name === 'Eye') hasEye = true; });
  const eyeName = hasEye ? 'Eye' : 'Brown';
  model.traverse((m) => {
    if (!m.isMesh) return;
    const name = m.material?.name;
    const start = all.length;
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const v = m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m.matrixWorld).sub(origin).applyQuaternion(inv);
      all.push(v);
      if (name === eyeName && v.y > 0 && v.z > 0.1) eyes[v.x < 0 ? 0 : 1].expandByPoint(v);
    }
    const onFace = all.slice(start).every((v) => v.y > 0 && v.y < 0.35 && v.z > 0.1);
    if (['Eye', 'Eyebrows'].includes(name) || (!hasEye && onFace && ['Brown', 'Hair_Brown'].includes(name))) hide.push(m);
  });
  if (eyes[0].isEmpty() || eyes[1].isEmpty()) return null;
  hide.forEach((m) => { m.visible = false; });

  const c = eyes.map((b) => b.getCenter(new THREE.Vector3()));
  const sep = c[1].x - c[0].x;
  const r = sep * 0.14;
  const surf = (x, y) => all.reduce((z, v) => (Math.abs(v.x - x) < sep * 0.3 && Math.abs(v.y - y) < sep * 0.22 ? Math.max(z, v.z) : z), -Infinity);
  const eyeZ = Math.max(eyes[0].max.z, eyes[1].max.z);
  const mouthY = c[0].y - sep * 0.95;
  let mouthZ = -Infinity;
  for (const v of all) {
    if (Math.abs(v.x) < sep * 0.3 && Math.abs(v.y - mouthY) < sep * 0.22) mouthZ = Math.max(mouthZ, v.z);
  }
  if (!Number.isFinite(mouthZ)) mouthZ = eyeZ;

  // Оси группы = оси модели, единицы = мировые
  const root = new THREE.Group();
  const headQ = head.getWorldQuaternion(new THREE.Quaternion());
  root.quaternion.copy(headQ.invert().multiply(modelQ));
  const s = head.getWorldScale(new THREE.Vector3()).x;
  root.scale.setScalar(1 / s);
  const add = (geo, material, x, y, z) => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    root.add(mesh);
    return mesh;
  };
  const sides = c.map((p, i) => {
    const eye = new THREE.Group();
    eye.position.set(p.x, p.y, eyeZ);
    const white = new THREE.Mesh(BALL, WHITE);
    white.scale.set(r * 1.15, r * 0.8, r * 0.18);
    const pupil = new THREE.Mesh(BALL, DARK);
    pupil.scale.set(r * 0.65, r * 0.7, r * 0.1);
    pupil.position.z = r * 0.16;
    eye.add(white, pupil);
    root.add(eye);
    const by = p.y + r * 1.7;
    const bz = surf(p.x, by);
    const brow = add(BAR, DARK, p.x, by, Number.isFinite(bz) ? Math.min(bz, eyeZ + r * 0.4) : eyeZ);
    brow.scale.set(r * 2.3, r * 0.34, r * 0.2);
    return { eye, pupil, brow, sign: i ? 1 : -1, y: brow.position.y };
  });
  const line = add(ARC, DARK, 0, mouthY, mouthZ + r * 0.2);
  const open = add(BALL, RED, 0, mouthY, mouthZ);
  const drops = [-0.7, 0.15, 0.8].map((k) => {
    const d = add(BALL, BLUE, k * sep, c[0].y + sep * 0.7, eyeZ + r * 0.4);
    d.scale.set(r * 0.3, r * 0.5, r * 0.3);
    return d;
  });
  const tears = c.map((p) => {
    const tr = add(BALL, BLUE, p.x, p.y - r * 1.4, eyeZ + r * 0.25);
    tr.scale.set(r * 0.28, r * 0.58, r * 0.22);
    tr.visible = false;
    return tr;
  });
  const shades = new THREE.Group();
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.12, metalness: 0.8 });
  const shL = new THREE.Mesh(BAR, lensMat);
  shL.position.set(c[0].x, c[0].y, eyeZ + r * 0.36);
  shL.scale.set(r * 2.5, r * 1.45, r * 0.24);
  const shR = new THREE.Mesh(BAR, lensMat);
  shR.position.set(c[1].x, c[1].y, eyeZ + r * 0.36);
  shR.scale.set(r * 2.5, r * 1.45, r * 0.24);
  const shBr = new THREE.Mesh(BAR, lensMat);
  shBr.position.set((c[0].x + c[1].x) * 0.5, c[0].y + r * 0.2, eyeZ + r * 0.36);
  shBr.scale.set(sep - r * 1.8, r * 0.28, r * 0.24);
  shades.add(shL, shR, shBr);
  shades.visible = false;
  root.add(shades);
  head.add(root);
  const top = all.reduce((y, v) => (Math.abs(v.x) < sep ? Math.max(y, v.y) : y), 0);

  const cur = MOODS.neutral.slice();
  return {
    root,
    top,
    size: sep / 0.17,
    update(mood, sweat, t, dt) {
      const target = MOODS[mood] || MOODS.neutral;
      for (let i = 0; i < 6; i++) cur[i] += (target[i] - cur[i]) * Math.min(1, dt * 10);
      const [lift, tilt, eyeY, width, gape, curve] = cur;
      const blink = (t + sep * 37) % 3.7 < 0.12 ? 0.08 : 1;
      for (const side of sides) {
        const wink = mood === 'wink' && side.sign > 0 ? 0.1 : 1;
        side.eye.scale.y = Math.max(0.08, eyeY * blink * wink);
        side.pupil.position.x = Math.sin(t * 0.9) * r * 0.2;
        side.brow.position.y = side.y + lift * r * 2;
        side.brow.rotation.z = -side.sign * tilt;
      }
      open.visible = gape > 0.25;
      line.visible = !open.visible;
      open.scale.set(sep * 0.24 * width, sep * 0.14 * gape * (1 + Math.sin(t * 14) * (mood === 'laugh' ? 0.25 : 0)), r * 0.4);
      line.scale.set(sep * 0.36 * width, sep * 0.36 * curve || 0.001, sep * 0.3);
      shades.visible = mood === 'cool';
      tears.forEach((tr, i) => {
        tr.visible = mood === 'cry' || (mood === 'sad' && i === 0);
        tr.position.y = c[i].y - r * 1.1 - ((t * 0.9 + i * 0.4) % 1) * r * 2.2;
      });
      drops.forEach((d, i) => {
        d.visible = sweat > 0.04;
        d.position.y = c[0].y + sep * 0.7 - ((t * 0.4 + i * 0.37) % 1) * sep * 0.5;
      });
    },
  };
}
