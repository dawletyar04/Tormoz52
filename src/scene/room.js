// Тема 1.2.1: Комната, компактный стол (в духе Liar's Bar), текстуры сукна и дерева
import * as THREE from 'three';

function drawFeltCanvas(canvas, skin = {}) {
  const size = canvas.width;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = skin.base || '#184b36';
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(
    size * 0.5, size * 0.5, size * 0.08,
    size * 0.5, size * 0.5, size * 0.58
  );
  grad.addColorStop(0, skin.inner || 'rgba(46, 130, 92, 0.35)');
  grad.addColorStop(1, skin.outer || 'rgba(8, 28, 20, 0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const img = ctx.getImageData(0, 0, size, size);
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const noise = (Math.random() - 0.5) * 18;
    data[i] = Math.min(255, Math.max(0, data[i] + noise));
    data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
    data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
  }
  ctx.putImageData(img, 0, 0);

  ctx.strokeStyle = skin.ring || 'rgba(235, 198, 120, 0.28)';
  ctx.lineWidth = Math.max(2, size * 0.006);
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, size * 0.42, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = skin.ring2 || 'rgba(235, 198, 120, 0.14)';
  ctx.lineWidth = Math.max(1, size * 0.003);
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, size * 0.2, 0, Math.PI * 2);
  ctx.stroke();
}

function createFeltTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  drawFeltCanvas(canvas);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createWoodTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#3d2415';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const tone = Math.sin(y * 0.07) * 12 + (Math.random() - 0.5) * 10;
    const r = Math.min(255, Math.max(0, 62 + tone));
    const g = Math.min(255, Math.max(0, 36 + tone * 0.6));
    const b = Math.min(255, Math.max(0, 22 + tone * 0.4));
    ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
    ctx.fillRect(0, y, size, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}

export function createRoom(scene, initialPreset) {
  const group = new THREE.Group();
  group.name = 'room_group';

  const feltTexture = createFeltTexture(initialPreset.textureSize);
  const woodTexture = createWoodTexture(initialPreset.textureSize);

  // --- Пол ---
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.92, metalness: 0.05 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.2;
  floor.receiveShadow = true;
  group.add(floor);

  // --- Стены комнаты ---
  const walls = new THREE.Mesh(
    new THREE.BoxGeometry(15, 8.5, 15),
    new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.95, side: THREE.BackSide })
  );
  walls.position.y = 2.05;
  group.add(walls);

  const wainscot = new THREE.Mesh(
    new THREE.BoxGeometry(14.9, 2.3, 14.9),
    new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.88, side: THREE.BackSide })
  );
  wainscot.position.y = -1.05;
  group.add(wainscot);

  // --- Компактный карточный стол (игроки сидят ближе друг к другу, как в Liar's Bar) ---
  const tableGroup = new THREE.Group();
  tableGroup.name = 'card_table';

  const rimMat = new THREE.MeshStandardMaterial({
    map: woodTexture,
    roughness: 0.55,
    metalness: 0.08,
  });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.22, 2.3, 0.22, 48), rimMat);
  rim.position.y = -0.11;
  rim.castShadow = true;
  rim.receiveShadow = true;
  tableGroup.add(rim);

  const cushion = new THREE.Mesh(
    new THREE.TorusGeometry(2.02, 0.13, 16, 64),
    new THREE.MeshStandardMaterial({ color: 0x2b1b13, roughness: 0.48, metalness: 0.12 })
  );
  cushion.rotation.x = Math.PI / 2;
  cushion.position.y = 0.02;
  cushion.castShadow = true;
  cushion.receiveShadow = true;
  tableGroup.add(cushion);

  const felt = new THREE.Mesh(
    new THREE.CylinderGeometry(1.94, 1.94, 0.04, 48),
    new THREE.MeshStandardMaterial({ map: feltTexture, roughness: 0.94, metalness: 0.02 })
  );
  felt.position.y = 0.0;
  felt.receiveShadow = true;
  tableGroup.add(felt);

  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.52, 1.95, 24), rimMat);
  leg.position.y = -1.18;
  leg.castShadow = true;
  tableGroup.add(leg);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.35, 0.16, 32), rimMat);
  base.position.y = -2.12;
  base.receiveShadow = true;
  tableGroup.add(base);

  group.add(tableGroup);

  // --- 3 стула ближе к компактному столу ---
  const chairMat = new THREE.MeshStandardMaterial({
    color: 0x2c1d14,
    roughness: 0.72,
    metalness: 0.05,
  });
  const seatAngles = [Math.PI, Math.PI * 0.5, -Math.PI * 0.5];
  for (const angle of seatAngles) {
    const chair = new THREE.Group();
    const radius = 2.72;
    chair.position.set(Math.sin(angle) * radius, -0.75, Math.cos(angle) * radius);
    chair.lookAt(0, -0.75, 0);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 0.95), chairMat);
    seat.castShadow = true;
    seat.receiveShadow = true;
    chair.add(seat);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.25, 0.12), chairMat);
    backrest.position.set(0, 0.65, -0.42);
    backrest.castShadow = true;
    chair.add(backrest);

    group.add(chair);
  }

  scene.add(group);

  return {
    group,
    felt,
    rim,
    setTableSkin(skin) {
      if (!skin || !feltTexture.image) return;
      drawFeltCanvas(feltTexture.image, skin);
      feltTexture.needsUpdate = true;
    },
    dispose() {
      feltTexture.dispose();
      woodTexture.dispose();
    },
  };
}
