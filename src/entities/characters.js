// Темы 1.3.3–1.3.4: 3D-персонажи по часовой стрелке + пересадка в Дуэли напротив друг друга
// + живые эмоции лица (смех, злость, грусть, шок) + Telegram-стиль 3D-реакции смайликами над головой
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createFace } from './face.js';

const SEAT_RADIUS = 2.52;
const SEAT_Y = -0.68;

const SEAT_ANGLES = {
  1: -Math.PI * 0.5, // СЛЕВА
  2: Math.PI,        // НАПРОТИВ
  3: Math.PI * 0.5,  // СПРАВА
};

const VARIANT_URLS = {
  casual: './src/assets/models/casual.glb',
  king: './src/assets/models/king.glb',
};

const VARIANT_MAT_ROLES = {
  casual: { Skin: 'skin', Skin_Darker: 'skinDark', LightBrown: 'shirt', LightBlue: 'pants' },
  king: { Skin: 'skin', Blue: 'shirt', DarkBrown: 'pants' },
};

const MODEL_MAT_ROLES = {
  0: VARIANT_MAT_ROLES.casual,
  1: { Skin: 'skin', Suit: 'shirt', Black: 'pants' },
  2: { Skin: 'skin', Black: 'shirt', Brown: 'pants' },
  3: { Skin: 'skin', Purple: 'shirt', LightBlue: 'pants' },
};

function tintGlbVariant(entry, roles, avatar) {
  if (!entry || !entry.model || !entry.baseMatColors) return;
  entry.model.traverse((node) => {
    if (!node.isMesh || !node.material) return;
    const mat = node.material;
    const orig = entry.baseMatColors.get(mat);
    if (!orig) return;
    const role = roles[mat.name];
    if (!role || !avatar) {
      mat.color.copy(orig);
      return;
    }
    if (role === 'skin' && avatar.skin) mat.color.set(avatar.skin);
    else if (role === 'skinDark' && avatar.skin) mat.color.set(avatar.skin).multiplyScalar(0.75);
    else if (role === 'shirt' && avatar.shirt) mat.color.set(avatar.shirt);
    else if (role === 'pants' && avatar.pants) mat.color.set(avatar.pants);
    else mat.color.copy(orig);
  });
}

const CHARACTER_PRESETS = [
  {
    id: 0,
    key: 'seat0',
    name: 'Игрок 1',
    angle: 0, // По умолчанию скрыт (в офлайне это Вы)
    suitColor: 0x3b352c,
    shirtColor: 0xd8d3c8,
    skinColor: 0xc99c7c,
    hatStyle: 'cap',
    hatColor: 0x1a1815,
    glbUrl: './src/assets/models/casual.glb',
  },
  {
    id: 1,
    key: 'left',
    name: 'Игрок 2',
    angle: -Math.PI * 0.5, // СЛЕВА
    suitColor: 0x24334b,
    shirtColor: 0xcfd6de,
    skinColor: 0xb98c6f,
    hatStyle: 'bowler',
    hatColor: 0x14171c,
    glbUrl: './src/assets/models/businessman.glb',
  },
  {
    id: 2,
    key: 'opposite',
    name: 'Игрок 3',
    angle: Math.PI, // НАПРОТИВ
    suitColor: 0x4d232a,
    shirtColor: 0xd8cfc2,
    skinColor: 0xc99c7c,
    hatStyle: 'fedora',
    hatColor: 0x1b1514,
    glbUrl: './src/assets/models/suit_woman.glb',
  },
  {
    id: 3,
    key: 'right',
    name: 'Игрок 4',
    angle: Math.PI * 0.5, // СПРАВА
    suitColor: 0x2f3b2c,
    shirtColor: 0xd6d3c7,
    skinColor: 0xd4ab8c,
    hatStyle: 'cap',
    hatColor: 0x181c17,
    glbUrl: './src/assets/models/hoodie.glb',
  },
];

const EXPRESSIONS = {
  neutral: {
    browY: 0.085,
    browRotL: -0.06,
    browRotR: 0.06,
    eyeScaleY: 1.0,
    eyeScaleX: 1.0,
    mouthY: -0.125,
    mouthScaleX: 0.9,
    mouthScaleY: 0.34,
    mouthColor: 0x4a2320,
    headTiltZ: 0,
    headPitchOffset: 0,
    shakeAmp: 0,
    shakeFreq: 0,
  },
  laugh: {
    browY: 0.118,
    browRotL: -0.16,
    browRotR: 0.16,
    eyeScaleY: 0.42,
    eyeScaleX: 1.25,
    mouthY: -0.12,
    mouthScaleX: 1.45,
    mouthScaleY: 1.15,
    mouthColor: 0x7c1d28,
    headTiltZ: 0.06,
    headPitchOffset: -0.08,
    shakeAmp: 0.08,
    shakeFreq: 18,
  },
  angry: {
    browY: 0.056,
    browRotL: -0.46,
    browRotR: 0.46,
    eyeScaleY: 0.56,
    eyeScaleX: 1.08,
    mouthY: -0.138,
    mouthScaleX: 1.15,
    mouthScaleY: 0.42,
    mouthColor: 0x5c1010,
    headTiltZ: 0,
    headPitchOffset: 0.14,
    shakeAmp: 0.06,
    shakeFreq: 22,
  },
  sad: {
    browY: 0.095,
    browRotL: 0.38,
    browRotR: -0.38,
    eyeScaleY: 0.68,
    eyeScaleX: 0.94,
    mouthY: -0.148,
    mouthScaleX: 0.85,
    mouthScaleY: 0.52,
    mouthColor: 0x422424,
    headTiltZ: 0.18,
    headPitchOffset: 0.22,
    shakeAmp: 0.02,
    shakeFreq: 5,
  },
  shock: {
    browY: 0.145,
    browRotL: 0.12,
    browRotR: -0.12,
    eyeScaleY: 1.42,
    eyeScaleX: 1.28,
    mouthY: -0.132,
    mouthScaleX: 0.62,
    mouthScaleY: 1.55,
    mouthColor: 0x3b1218,
    headTiltZ: 0,
    headPitchOffset: -0.16,
    shakeAmp: 0.05,
    shakeFreq: 26,
  },
};

function createNameSprite(name) {
  const canvas = document.createElement('canvas');
  canvas.width = 300;
  canvas.height = 76;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  let lastKey = '';
  function draw(label, cardCount, isActive = false, isLoser = false) {
    const key = `${label}|${cardCount}|${isActive}|${isLoser}`;
    if (key === lastKey) return;
    lastKey = key;
    ctx.clearRect(0, 0, 300, 76);

    ctx.fillStyle = isLoser
      ? 'rgba(72, 22, 18, 0.94)'
      : isActive
        ? 'rgba(42, 30, 12, 0.94)'
        : 'rgba(12, 14, 20, 0.82)';
    ctx.strokeStyle = isLoser
      ? '#ff6b4a'
      : isActive
        ? '#f5c05b'
        : 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = isLoser || isActive ? 5 : 3;

    ctx.beginPath();
    ctx.roundRect(10, 10, 280, 56, 28);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isLoser ? '#ffd2c4' : isActive ? '#ffe7ad' : '#f3ece0';
    ctx.font = isLoser ? 'bold 22px Inter, Arial, sans-serif' : 'bold 26px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = isLoser ? `🐌 ТОРМОЗ · ${label} (${cardCount})` : `${label} · ${cardCount} к.`;
    ctx.fillText(text, 150, 39);

    texture.needsUpdate = true;
  }

  draw(name, 13, false);

  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
    fog: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.24, 0.315, 1);
  return { sprite, draw };
}

function createReactionSprite() {
  const canvas = document.createElement('canvas');
  canvas.width = 280;
  canvas.height = 180;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    fog: false,
    opacity: 0,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.01, 0.01, 1);
  sprite.visible = false;
  sprite.renderOrder = 20;

  function setEmoji(emoji, text = '') {
    ctx.clearRect(0, 0, 280, 180);
    // Круглый тёмный ореол как у стикеров/реакций в Telegram
    ctx.fillStyle = 'rgba(18, 20, 28, 0.9)';
    ctx.strokeStyle = 'rgba(255, 224, 150, 0.72)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(140, text ? 66 : 90, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = '68px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 140, text ? 70 : 94);

    if (text) {
      ctx.font = 'bold 26px Inter, Arial, sans-serif';
      const w = Math.min(264, Math.max(110, ctx.measureText(text).width + 36));
      ctx.fillStyle = 'rgba(18, 20, 28, 0.94)';
      ctx.strokeStyle = '#f6c90e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(140 - w / 2, 128, w, 44, 22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff3cf';
      ctx.fillText(text, 140, 151);
    }
    texture.needsUpdate = true;
  }

  return { sprite, mat, setEmoji };
}

function createCardBackMaterial() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#5c1a22';
  ctx.fillRect(0, 0, 128, 192);
  ctx.strokeStyle = '#e6c27a';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 108, 172);
  ctx.strokeStyle = 'rgba(230, 194, 122, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, 88, 152);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.1 });
}

function buildHat(style, color) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.08 });
  const group = new THREE.Group();

  if (style === 'fedora') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.04, 24), mat);
    brim.position.y = 0.25;
    brim.castShadow = true;
    group.add(brim);

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.29, 0.28, 20), mat);
    crown.position.y = 0.39;
    crown.castShadow = true;
    group.add(crown);

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.292, 0.295, 0.055, 20),
      new THREE.MeshStandardMaterial({ color: 0x7c2329, roughness: 0.6 })
    );
    band.position.y = 0.295;
    group.add(band);
  } else if (style === 'bowler') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.045, 24), mat);
    brim.position.y = 0.24;
    brim.castShadow = true;
    group.add(brim);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.29, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
      mat
    );
    dome.position.y = 0.25;
    dome.castShadow = true;
    group.add(dome);
  } else {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.31, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), mat);
    crown.scale.set(1, 0.72, 1.08);
    crown.position.y = 0.2;
    crown.castShadow = true;
    group.add(crown);

    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.26, 0.03, 16, 1, false, -Math.PI * 0.4, Math.PI * 0.8),
      mat
    );
    visor.position.set(0, 0.21, 0.2);
    visor.castShadow = true;
    group.add(visor);
  }

  return group;
}

function updateFanMeshes(handFan, count, cardGeo, cardBackMat) {
  while (handFan.children.length) {
    handFan.remove(handFan.children[0]);
  }
  const shown = Math.min(13, Math.max(0, count));
  if (shown === 0) return;

  const mid = (shown - 1) / 2;
  const stepX = shown <= 6 ? 0.075 : Math.max(0.036, 0.52 / shown);
  const maxRot = shown <= 6 ? 0.13 : 0.065;

  for (let i = 0; i < shown; i++) {
    const offset = i - mid;
    const card = new THREE.Mesh(cardGeo, cardBackMat);
    card.position.set(offset * stepX, -Math.abs(offset) * 0.012, (i - mid) * 0.003);
    card.rotation.z = -offset * maxRot;
    card.castShadow = true;
    handFan.add(card);
  }
}

function applyAngle(root, angle) {
  root.position.set(Math.sin(angle) * SEAT_RADIUS, SEAT_Y, Math.cos(angle) * SEAT_RADIUS);
  root.lookAt(0, SEAT_Y, 0);
}

function buildCharacter(preset, cardGeo, cardBackMat) {
  const root = new THREE.Group();
  root.name = `character_${preset.key}`;
  applyAngle(root, preset.angle);

  const suitMat = new THREE.MeshStandardMaterial({ color: preset.suitColor, roughness: 0.72, metalness: 0.06 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: preset.shirtColor, roughness: 0.82 });
  const skinMat = new THREE.MeshStandardMaterial({ color: preset.skinColor, roughness: 0.62, metalness: 0.02 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x151414, roughness: 0.6 });

  const bodyGroup = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, 1.15, 16), suitMat);
  torso.position.y = 0.68;
  torso.scale.set(1.12, 1, 0.72);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.16, 14), shirtMat);
  collar.position.set(0, 1.24, 0.08);
  bodyGroup.add(collar);

  // V-вырез рубашки и галстук на пиджаке
  const chestV = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.44, 4), shirtMat);
  chestV.rotation.x = Math.PI;
  chestV.rotation.y = Math.PI / 4;
  chestV.position.set(0, 1.03, 0.34);
  chestV.scale.set(0.95, 1, 0.22);
  bodyGroup.add(chestV);

  const tieColor = preset.id === 1 ? 0x7e1d26 : preset.id === 2 ? 0xd0a239 : 0x20272f;
  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.36, 0.032), new THREE.MeshStandardMaterial({ color: tieColor, roughness: 0.5 }));
  tie.position.set(0, 0.96, 0.37);
  bodyGroup.add(tie);

  const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.72, 6, 12), suitMat);
  shoulders.rotation.z = Math.PI / 2;
  shoulders.position.y = 1.18;
  shoulders.castShadow = true;
  bodyGroup.add(shoulders);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.56, 0.02);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 12), skinMat);
  neck.position.y = -0.22;
  headGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 20), skinMat);
  head.scale.set(0.92, 1.05, 0.96);
  head.castShadow = true;
  head.receiveShadow = true;
  headGroup.add(head);

  // Скульптурный подбородок / челюсть и волосы под шапкой
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.225, 16, 12), skinMat);
  jaw.scale.set(0.96, 0.72, 0.88);
  jaw.position.set(0, -0.155, 0.055);
  headGroup.add(jaw);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.325, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    darkMat
  );
  hairCap.scale.set(0.93, 0.98, 0.95);
  hairCap.position.set(0, 0.03, -0.02);
  headGroup.add(hairCap);

  // Более живой нос (спинка + округлый кончик)
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), skinMat);
  noseTip.position.set(0, -0.024, 0.315);
  noseTip.scale.set(0.9, 0.82, 1.15);
  noseTip.castShadow = true;
  headGroup.add(noseTip);
  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.09, 4, 8), skinMat);
  noseBridge.position.set(0, 0.024, 0.285);
  noseBridge.rotation.x = -0.22;
  headGroup.add(noseBridge);

  const earGeo = new THREE.SphereGeometry(0.075, 10, 8);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.position.set(-0.29, -0.01, -0.02);
  headGroup.add(leftEar);
  const rightEar = new THREE.Mesh(earGeo, skinMat);
  rightEar.position.set(0.29, -0.01, -0.02);
  headGroup.add(rightEar);

  // Уникальные аксессуары (очки, усы, шарф) для живости
  if (preset.id === 1) {
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x16181e, roughness: 0.25, metalness: 0.8 });
    [-0.105, 0.105].forEach((ex) => {
      const frame = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.008, 8, 20), rimMat);
      frame.position.set(ex, 0.024, 0.312);
      headGroup.add(frame);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.012, 0.012), rimMat);
    bridge.position.set(0, 0.03, 0.312);
    headGroup.add(bridge);
  } else if (preset.id === 2) {
    const musGeo = new THREE.CapsuleGeometry(0.024, 0.085, 4, 8);
    [-1, 1].forEach((s) => {
      const mus = new THREE.Mesh(musGeo, darkMat);
      mus.position.set(s * 0.055, -0.075, 0.292);
      mus.rotation.z = s * 1.25;
      headGroup.add(mus);
    });
  } else if (preset.id === 3) {
    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.21, 0.052, 10, 24),
      new THREE.MeshStandardMaterial({ color: 0x7a2b2b, roughness: 0.9 })
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, -0.25, 0.02);
    headGroup.add(scarf);
  }

  // Скруглённые выразительные брови
  const browGeo = new THREE.CapsuleGeometry(0.018, 0.105, 4, 8);
  const leftBrow = new THREE.Mesh(browGeo, darkMat);
  leftBrow.position.set(-0.11, 0.085, 0.282);
  leftBrow.rotation.z = Math.PI / 2 - 0.06;
  headGroup.add(leftBrow);
  const rightBrow = new THREE.Mesh(browGeo, darkMat);
  rightBrow.position.set(0.11, 0.085, 0.282);
  rightBrow.rotation.z = Math.PI / 2 + 0.06;
  headGroup.add(rightBrow);

  // Глаза (белки + зрачки для живой мимики)
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.25 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.15, metalness: 0.35 });
  const scleraGeo = new THREE.SphereGeometry(0.044, 10, 8);
  const pupilGeo = new THREE.SphereGeometry(0.026, 10, 8);

  const leftEyeGroup = new THREE.Group();
  leftEyeGroup.position.set(-0.105, 0.024, 0.275);
  leftEyeGroup.add(new THREE.Mesh(scleraGeo, scleraMat));
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const glintGeo = new THREE.SphereGeometry(0.0085, 6, 6);
  const leftPupil = new THREE.Mesh(pupilGeo, eyeMat);
  leftPupil.position.z = 0.024;
  leftEyeGroup.add(leftPupil);
  const leftGlint = new THREE.Mesh(glintGeo, glintMat);
  leftGlint.position.set(0.012, 0.012, 0.044);
  leftEyeGroup.add(leftGlint);
  headGroup.add(leftEyeGroup);

  const rightEyeGroup = new THREE.Group();
  rightEyeGroup.position.set(0.105, 0.024, 0.275);
  rightEyeGroup.add(new THREE.Mesh(scleraGeo, scleraMat));
  const rightPupil = new THREE.Mesh(pupilGeo, eyeMat);
  rightPupil.position.z = 0.024;
  rightEyeGroup.add(rightPupil);
  const rightGlint = new THREE.Mesh(glintGeo, glintMat);
  rightGlint.position.set(0.012, 0.012, 0.044);
  rightEyeGroup.add(rightGlint);
  headGroup.add(rightEyeGroup);

  // Выразительный рот (меняет форму для смеха, злости, грусти и шока)
  const mouthMat = new THREE.MeshStandardMaterial({ color: EXPRESSIONS.neutral.mouthColor, roughness: 0.55 });
  const mouthMesh = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), mouthMat);
  mouthMesh.position.set(0, EXPRESSIONS.neutral.mouthY, 0.278);
  mouthMesh.scale.set(0.9, 0.34, 0.38);
  headGroup.add(mouthMesh);

  // Капли пота на лбу и висках (появляются в Дуэли)
  const sweatMat = new THREE.MeshStandardMaterial({
    color: 0xaee8ff,
    emissive: 0x3b8ea5,
    emissiveIntensity: 0.35,
    roughness: 0.1,
    metalness: 0.2,
    transparent: true,
    opacity: 0.0,
  });
  const sweatDropGeo = new THREE.SphereGeometry(0.032, 8, 8);
  const sweatGroup = new THREE.Group();
  const dropPositions = [
    [-0.14, 0.14, 0.275],
    [0.04, 0.17, 0.285],
    [0.16, 0.12, 0.268],
  ];
  const sweatDrops = dropPositions.map(([x, y, z], idx) => {
    const d = new THREE.Mesh(sweatDropGeo, sweatMat);
    d.scale.set(0.78, 1.35, 0.78);
    d.position.set(x, y, z);
    d.userData.baseY = y;
    d.userData.idx = idx;
    sweatGroup.add(d);
    return d;
  });
  headGroup.add(sweatGroup);

  headGroup.add(buildHat(preset.hatStyle, preset.hatColor));
  bodyGroup.add(headGroup);

  const armGeo = new THREE.CylinderGeometry(0.11, 0.095, 0.72, 10);
  const leftArm = new THREE.Mesh(armGeo, suitMat);
  leftArm.position.set(-0.46, 0.88, 0.34);
  leftArm.rotation.set(Math.PI * 0.38, 0, -0.35);
  leftArm.castShadow = true;
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, suitMat);
  rightArm.position.set(0.46, 0.88, 0.34);
  rightArm.rotation.set(Math.PI * 0.38, 0, 0.35);
  rightArm.castShadow = true;
  bodyGroup.add(rightArm);

  // Белая салфетка в правой руке для вытирания пота
  const napkinMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.14, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.92 })
  );
  napkinMesh.position.set(0, -0.34, 0.04);
  napkinMesh.visible = false;
  rightArm.add(napkinMesh);

  // Тёмное деревянное кресло под каждым игроком
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x261812, roughness: 0.78, metalness: 0.08 });
  const chairCushionMat = new THREE.MeshStandardMaterial({ color: 0x3b1d20, roughness: 0.88 });
  const chairGroup = new THREE.Group();
  const seatMesh = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.12, 0.86), chairCushionMat);
  seatMesh.position.set(0, 0.08, 0.02);
  seatMesh.receiveShadow = true;
  chairGroup.add(seatMesh);
  const backMesh = new THREE.Mesh(new THREE.BoxGeometry(0.94, 1.48, 0.12), chairMat);
  backMesh.position.set(0, 0.86, -0.36);
  backMesh.castShadow = true;
  chairGroup.add(backMesh);
  root.add(chairGroup);

  // Позорный 3D-колпак «ТОРМОЗ» для проигравшего (4-е место прошлого матча)
  const tormozHat = new THREE.Group();
  tormozHat.visible = false;
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf6c90e, roughness: 0.55, metalness: 0.05 });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.56, 16), coneMat);
  cone.position.y = 0.28;
  tormozHat.add(cone);
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.55 });
  const stripe1 = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 20), stripeMat);
  stripe1.rotation.x = Math.PI / 2;
  stripe1.position.y = 0.17;
  tormozHat.add(stripe1);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.032, 8, 20), stripeMat);
  rim.rotation.x = Math.PI / 2;
  tormozHat.add(rim);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), new THREE.MeshStandardMaterial({ color: 0xfff5d6, roughness: 0.7 }));
  pom.position.y = 0.58;
  tormozHat.add(pom);
  tormozHat.position.set(0, 1.98, 0.04);
  tormozHat.rotation.set(-0.14, 0, 0.18);
  root.add(tormozHat);

  const handFan = new THREE.Group();
  handFan.position.set(0, 0.90, 0.62);
  handFan.rotation.x = -0.22;
  updateFanMeshes(handFan, 13, cardGeo, cardBackMat);
  root.add(handFan);

  root.add(bodyGroup);

  const nameTag = createNameSprite(preset.name);
  nameTag.sprite.position.set(0, 2.28, 0);
  root.add(nameTag.sprite);

  const reactionBubble = createReactionSprite();
  reactionBubble.sprite.position.set(0, 2.72, 0.1);
  root.add(reactionBubble.sprite);

  return {
    id: preset.id,
    name: preset.name,
    baseAngle: preset.angle,
    root,
    bodyGroup,
    headGroup,
    leftBrow,
    rightBrow,
    leftEyeGroup,
    rightEyeGroup,
    mouthMesh,
    mouthMat,
    leftArm,
    rightArm,
    napkinMesh,
    sweatMat,
    sweatDrops,
    sweatLevel: 0,
    wipeTimer: 0,
    tremble: 0,
    tormozHat,
    handFan,
    nameTag,
    reactionBubble,
    mood: 'neutral',
    moodTimer: 0,
    reactionAge: 0,
    reactionDuration: 2.6,
    lastCardCount: 13,
    phase: Math.random() * Math.PI * 2,
  };
}

export function createCharacters(scene) {
  const group = new THREE.Group();
  group.name = 'characters_group';

  const cardGeo = new THREE.BoxGeometry(0.24, 0.35, 0.011);
  const cardBackMat = createCardBackMaterial();
  const gltfLoader = new GLTFLoader();
  const moodToClip = {
    neutral: 'CharacterArmature|Idle_Neutral',
  };
  const GESTURE_CYCLE = ['wave', 'point', 'shush', 'facepalm', 'slam'];

  function activateVariant(ch, key) {
    const entry = ch.variants.get(key);
    if (!entry) return false;
    for (const [k, v] of ch.variants.entries()) {
      v.model.visible = k === key;
    }
    ch.activeVariantKey = key;
    ch.glbModel = entry.model;
    ch.baseMatColors = entry.baseMatColors;
    ch.bones = entry.bones;
    ch.face = entry.face;
    ch.mixer = entry.mixer;
    ch.actions = entry.actions;
    ch.currentAction = entry.currentAction || null;
    ch.bodyGroup.visible = false;
    ch.leftArm.visible = false;
    ch.rightArm.visible = false;
    if (ch.mixer && ch.actions.size > 0 && !ch.currentAction) {
      playGlbAction(ch, 'CharacterArmature|Idle_Neutral', false);
      entry.currentAction = ch.currentAction;
    }
    return true;
  }

  function mountGlbIntoVariant(ch, key, gltf) {
    const model = gltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const scale = size.y > 0.001 ? 3.45 / size.y : 1;
    model.scale.setScalar(scale);
    box.setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    model.position.set(-center.x, -box.min.y - 1.52, -center.z + 0.02);

    const bones = {};
    const baseMatColors = new Map();
    model.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        if (node.material && node.material.color) {
          node.material = node.material.clone();
          baseMatColors.set(node.material, node.material.color.clone());
        }
      }
      if (node.isBone || node.type === 'Bone') {
        bones[node.name] = node;
        bones[node.name.replace(/([LR])(_end)?$/, '.$1$2')] = node;
      }
    });
    const face = createFace(model, bones.Head);
    let mixer = null;
    const actions = new Map();
    if (gltf.animations && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(model);
      for (const clip of gltf.animations) {
        actions.set(clip.name, mixer.clipAction(clip));
      }
    }
    model.visible = false;
    ch.root.add(model);
    const entry = { model, baseMatColors, bones, face, mixer, actions, currentAction: null };
    ch.variants.set(key, entry);
    return entry;
  }

  function applyAvatarLook(ch, avatar) {
    ch.pendingAvatar = avatar || null;
    let desiredKey = 'default';
    if (avatar) {
      desiredKey = avatar.isPrime ? 'king' : (ch.id === 0 ? 'default' : 'casual');
    }
    const roles = desiredKey === 'default' ? (MODEL_MAT_ROLES[ch.id] || {}) : (VARIANT_MAT_ROLES[desiredKey] || {});
    if (ch.variants.has(desiredKey)) {
      activateVariant(ch, desiredKey);
      tintGlbVariant(ch.variants.get(desiredKey), roles, avatar);
      return;
    }
    if (desiredKey !== 'default' && VARIANT_URLS[desiredKey] && !ch.loadingVariants.has(desiredKey)) {
      ch.loadingVariants.add(desiredKey);
      gltfLoader.load(
        VARIANT_URLS[desiredKey],
        (gltf) => {
          ch.loadingVariants.delete(desiredKey);
          const entry = mountGlbIntoVariant(ch, desiredKey, gltf);
          const latest = ch.pendingAvatar;
          const stillWanted = latest ? (latest.isPrime ? 'king' : (ch.id === 0 ? 'default' : 'casual')) : 'default';
          if (stillWanted === desiredKey) {
            activateVariant(ch, desiredKey);
            tintGlbVariant(entry, roles, latest);
          }
        },
        undefined,
        () => {
          ch.loadingVariants.delete(desiredKey);
        }
      );
    }
  }

  function playGlbAction(ch, clipName, loopOnce = false) {
    if (!ch.mixer || !ch.actions) return;
    const action = ch.actions.get(clipName) || ch.actions.get('CharacterArmature|Idle_Neutral');
    if (!action || ch.currentAction === action) return;
    const prev = ch.currentAction;
    action.reset();
    if (loopOnce) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = false;
    } else {
      action.setLoop(THREE.LoopRepeat, Infinity);
    }
    action.fadeIn(0.22).play();
    if (prev) prev.fadeOut(0.22);
    ch.currentAction = action;
  }

  const characters = CHARACTER_PRESETS.map((preset) => {
    const ch = buildCharacter(preset, cardGeo, cardBackMat);
    ch.mixer = null;
    ch.actions = new Map();
    ch.currentAction = null;
    ch.oneShotTimer = 0;
    ch.gesture = 'wave';
    ch.bones = null;
    ch.glbModel = null;
    ch.baseMatColors = null;
    ch.pendingAvatar = null;
    ch.variants = new Map();
    ch.loadingVariants = new Set();
    ch.activeVariantKey = 'default';
    ch.viewSeat = preset.id === 0 ? -1 : preset.id;
    if (preset.id === 0) ch.root.visible = false;
    group.add(ch.root);

    if (preset.glbUrl) {
      gltfLoader.load(
        preset.glbUrl,
        (gltf) => {
          const model = gltf.scene;
          const box = new THREE.Box3().setFromObject(model);
          const size = box.getSize(new THREE.Vector3());
          const scale = size.y > 0.001 ? 3.45 / size.y : 1;
          model.scale.setScalar(scale);
          box.setFromObject(model);
          const center = box.getCenter(new THREE.Vector3());
          // Взрослая посадка в кресло: ступни ровно на полу (-2.2), таз на сиденье, плечи и голова над столом
          model.position.set(-center.x, -box.min.y - 1.52, -center.z + 0.02);

          const bones = {};
          model.traverse((node) => {
            if (node.isMesh) {
              node.castShadow = true;
              node.receiveShadow = true;
            }
            if (node.isBone || node.type === 'Bone') {
              bones[node.name] = node;
              // GLTFLoader убирает точки из имён: WristL -> Wrist.L
              bones[node.name.replace(/([LR])(_end)?$/, '.$1$2')] = node;
            }
          });
          const baseMatColors = new Map();
          model.traverse((node) => {
            if (!node.isMesh || !node.material || !node.material.color) return;
            node.material = node.material.clone();
            baseMatColors.set(node.material, node.material.color.clone());
          });
          ch.glbModel = model;
          ch.baseMatColors = baseMatColors;
          ch.bones = bones;
          ch.face = createFace(model, bones.Head);
          ch.root.add(model);
          // Прячем запасную процедурную модель; имя, карты, реакции и пот остаются!
          ch.bodyGroup.visible = false;
          ch.leftArm.visible = false;
          ch.rightArm.visible = false;

          if (gltf.animations && gltf.animations.length > 0) {
            ch.mixer = new THREE.AnimationMixer(model);
            for (const clip of gltf.animations) {
              ch.actions.set(clip.name, ch.mixer.clipAction(clip));
            }
            playGlbAction(ch, 'CharacterArmature|Idle_Neutral', false);
          }
          ch.variants.set('default', {
            model,
            baseMatColors,
            bones,
            face: ch.face,
            mixer: ch.mixer,
            actions: ch.actions,
            currentAction: ch.currentAction,
          });
          if (ch.pendingAvatar) applyAvatarLook(ch, ch.pendingAvatar);
        },
        undefined,
        () => {}
      );
    }

    return ch;
  });

  scene.add(group);

  let duelMode = false;
  let loserId = -1;
  // Соответствие: экранное место (viewSeat 1..3) -> ID модели (serverSeat 0..3)
  let viewToCharId = new Map([[1, 1], [2, 2], [3, 3]]);

  function resolveChar(playerId) {
    const charId = viewToCharId.get(playerId);
    if (charId === undefined) return null;
    return characters.find((c) => c.id === charId) || null;
  }

  // Вспомогательные векторы и кватернионы без аллокаций в каждом кадре
  const _pBone = new THREE.Vector3();
  const _pChild = new THREE.Vector3();
  const _pTarget = new THREE.Vector3();
  const _pWristL = new THREE.Vector3();
  const _pWristR = new THREE.Vector3();
  const _pMid = new THREE.Vector3();
  const _curDir = new THREE.Vector3();
  const _tgtDir = new THREE.Vector3();
  const _qBoneW = new THREE.Quaternion();
  const _qParentW = new THREE.Quaternion();
  const _qDelta = new THREE.Quaternion();

  function aimBone(bone, childBone, targetInRoot, root) {
    if (!bone || !childBone || !bone.parent) return;
    bone.updateWorldMatrix(true, true);
    bone.getWorldPosition(_pBone);
    childBone.getWorldPosition(_pChild);
    _curDir.subVectors(_pChild, _pBone);
    if (_curDir.lengthSq() < 1e-8) return;
    _curDir.normalize();

    _pTarget.copy(targetInRoot);
    root.localToWorld(_pTarget);
    _tgtDir.subVectors(_pTarget, _pBone);
    if (_tgtDir.lengthSq() < 1e-8) return;
    _tgtDir.normalize();

    _qDelta.setFromUnitVectors(_curDir, _tgtDir);
    bone.getWorldQuaternion(_qBoneW);
    _qBoneW.premultiply(_qDelta);
    bone.parent.getWorldQuaternion(_qParentW);
    bone.quaternion.copy(_qParentW.invert().multiply(_qBoneW));
  }

  // Кисть: пальцы вверх и внутрь на рубашки карт, большой палец за веером
  function gripWrist(b, side, root) {
    const wrist = b['Wrist.' + side];
    const mid = b['Middle2.' + side];
    const thumb = b['Thumb2.' + side];
    if (!wrist || !mid || !thumb) return;
    wrist.updateWorldMatrix(true, true);
    wrist.getWorldPosition(_pTarget);
    root.worldToLocal(_pTarget);
    _pTarget.x += side === 'L' ? -0.065 : 0.065;
    _pTarget.y += 0.095;
    _pTarget.z += 0.045;
    aimBone(wrist, mid, _pTarget, root);

    wrist.updateWorldMatrix(true, true);
    wrist.getWorldPosition(_pBone);
    _curDir.copy(mid.getWorldPosition(_pChild)).sub(_pBone).normalize();
    thumb.getWorldPosition(_pChild).sub(_pBone);
    _pChild.addScaledVector(_curDir, -_pChild.dot(_curDir)).normalize();
    _tgtDir.set(0, 0.5, -0.87).applyQuaternion(root.getWorldQuaternion(_qBoneW));
    _tgtDir.addScaledVector(_curDir, -_tgtDir.dot(_curDir)).normalize();
    _qDelta.setFromUnitVectors(_pChild, _tgtDir);
    wrist.getWorldQuaternion(_qBoneW).premultiply(_qDelta);
    wrist.parent.getWorldQuaternion(_qParentW);
    wrist.quaternion.copy(_qParentW.invert().multiply(_qBoneW));
  }

  return {
    group,
    characters,
    setOnlineSeatMap(players) {
      const nextMap = new Map();
      for (const ch of characters) {
        ch.viewSeat = -1;
      }
      for (const p of players || []) {
        if (p.id < 1 || p.id > 3) continue;
        const srv = typeof p.serverSeat === 'number' ? p.serverSeat : p.id;
        nextMap.set(p.id, srv);
        const ch = characters.find((c) => c.id === srv);
        if (ch) {
          ch.viewSeat = p.id;
          ch.baseAngle = SEAT_ANGLES[p.id] ?? Math.PI;
          applyAvatarLook(ch, p.avatar || null);
          if (!duelMode) applyAngle(ch.root, ch.baseAngle);
        }
      }
      viewToCharId = nextMap;
      for (const ch of characters) {
        if (ch.viewSeat < 1) ch.root.visible = false;
      }
    },
    resetSeatMap() {
      viewToCharId = new Map([[1, 1], [2, 2], [3, 3]]);
      for (const ch of characters) {
        applyAvatarLook(ch, null);
        if (ch.id === 0) {
          ch.viewSeat = -1;
          ch.baseAngle = 0;
          ch.root.visible = false;
        } else {
          ch.viewSeat = ch.id;
          ch.baseAngle = SEAT_ANGLES[ch.id] ?? Math.PI;
          applyAngle(ch.root, ch.baseAngle);
        }
      }
    },
    getSeatPosition(playerId) {
      const ch = resolveChar(playerId);
      return ch ? ch.root.position.clone() : new THREE.Vector3(0, SEAT_Y, -SEAT_RADIUS);
    },
    setDuelMode(enabled) {
      duelMode = enabled;
    },
    resetSeating() {
      for (const ch of characters) {
        if (ch.viewSeat >= 1) applyAngle(ch.root, ch.baseAngle);
      }
    },
    // Бесшовная пересадка последних двух игроков друг напротив друга во время жёлтого интро Дуэли
    setDuelSeating(duelists, isSpectating = false) {
      if (!duelists || duelists.length !== 2) return;
      if (isSpectating) {
        // Если смотрим как наблюдатель — сажаем двух дуэлянтов слева и справа лицом друг к другу
        const chA = resolveChar(duelists[0]);
        const chB = resolveChar(duelists[1]);
        if (chA) applyAngle(chA.root, -Math.PI * 0.5);
        if (chB) applyAngle(chB.root, Math.PI * 0.5);
      } else {
        // Если играем мы — сажаем оставшегося соперника строго напротив нас!
        const oppId = duelists.find((id) => id !== 0);
        const opp = resolveChar(oppId);
        if (opp) applyAngle(opp.root, Math.PI);
      }
    },
    showReaction(playerId, emoji, mood = 'laugh', duration = 2.6, text = '', explicitGesture = '') {
      const ch = resolveChar(playerId);
      if (!ch || !ch.root.visible) return;
      ch.reactionBubble.setEmoji(emoji, text);
      ch.reactionBubble.sprite.visible = true;
      ch.reactionAge = 0.001;
      ch.reactionDuration = duration;
      ch.mood = EXPRESSIONS[mood] ? mood : 'neutral';
      ch.moodTimer = Math.max(duration, 2.8);
      if (explicitGesture && ['wave', 'point', 'shush', 'facepalm', 'slam'].includes(explicitGesture)) {
        ch.gesture = explicitGesture;
      } else if (mood === 'angry') ch.gesture = 'slam';
      else if (mood === 'sad') ch.gesture = 'facepalm';
      else if (mood === 'shock') ch.gesture = 'shush';
      else if (emoji === '🫵' || emoji === '🔥' || emoji === '👑') ch.gesture = 'point';
      else if (emoji === '🤫' || emoji === '🤐' || emoji === '🙄') ch.gesture = 'shush';
      else if (emoji === '🤦' || emoji === '💀') ch.gesture = 'facepalm';
      else ch.gesture = 'wave';
      ch.oneShotTimer = 1.65;
    },
    setLoserId(playerId) {
      loserId = typeof playerId === 'number' ? playerId : -1;
    },
    setExpression(playerId, mood = 'neutral', duration = 2.4) {
      const ch = resolveChar(playerId);
      if (!ch || !ch.root.visible) return;
      ch.mood = EXPRESSIONS[mood] ? mood : 'neutral';
      ch.moodTimer = duration;
      if (ch.mixer && ch.mood !== 'neutral' && moodToClip[ch.mood]) {
        playGlbAction(ch, moodToClip[ch.mood] || 'CharacterArmature|Idle_Neutral', true);
        ch.oneShotTimer = 1.3;
      }
    },
    setSweatLevel(playerId, level) {
      const ch = resolveChar(playerId);
      if (!ch) return;
      ch.sweatLevel = Math.max(0, Math.min(1, level || 0));
    },
    triggerWipe(playerId) {
      const ch = resolveChar(playerId);
      if (!ch || !ch.root.visible) return;
      ch.wipeTimer = 1.05;
    },
    setDuelTremble(playerId, intensity) {
      const ch = resolveChar(playerId);
      if (!ch) return;
      ch.tremble = Math.max(0, Math.min(1, intensity || 0));
    },
    syncTurnStatus(players) {
      for (const ch of characters) {
        if (ch.viewSeat < 1) {
          ch.root.visible = false;
          continue;
        }
        const info = players.find((p) => p.id === ch.viewSeat);
        if (!info) {
          ch.root.visible = false;
          continue;
        }

        ch.root.visible = !info.finished;

        if (!info.finished) {
          ch.nameTag.draw(info.name, info.cards, info.isCurrent, ch.viewSeat === loserId);
          if (ch.lastCardCount !== info.cards) {
            ch.lastCardCount = info.cards;
            updateFanMeshes(ch.handFan, info.cards, cardGeo, cardBackMat);
          }
        }
      }
    },
    update(elapsed, delta = 0.016) {
      const step = Math.min(1, delta * 9.5);

      for (const ch of characters) {
        if (!ch.root.visible) continue;

        if (ch.mixer) {
          ch.mixer.update(delta);
          ch.face?.update(ch.mood, ch.sweatLevel, elapsed, delta);
          if (ch.oneShotTimer > 0) {
            ch.oneShotTimer -= delta;
            if (ch.oneShotTimer <= 0) {
              playGlbAction(ch, 'CharacterArmature|Idle_Neutral', false);
            }
          }
        }

        // Посадка в кресло + точное наведение рук на веер карт в мировых координатах
        if (ch.bones) {
          const b = ch.bones;
          const trArm = ch.tremble || 0;
          const jitX = trArm > 0 ? Math.sin(elapsed * 33 + ch.phase) * 0.068 * trArm : 0;
          const jitY = trArm > 0 ? Math.cos(elapsed * 29 + ch.phase) * 0.046 * trArm : 0;
          const jitZ = trArm > 0 ? Math.sin(elapsed * 37 + ch.phase) * 0.028 * trArm : 0;
          const breathe = Math.sin(elapsed * (duelMode ? 2.4 : 1.35) + ch.phase) * 0.015;

          // Взрослая посадка: бедро строго вперёд под стол, голень вниз к полу
          aimBone(b['UpperLeg.L'], b['LowerLeg.L'], _pTarget.set(0.20, 0.14, 0.78), ch.root);
          aimBone(b['UpperLeg.R'], b['LowerLeg.R'], _pTarget.set(-0.20, 0.14, 0.78), ch.root);
          aimBone(b['LowerLeg.L'], b['LowerLeg.L']?.children[0], _pTarget.set(0.20, -1.45, 0.76), ch.root);
          aimBone(b['LowerLeg.R'], b['LowerLeg.R']?.children[0], _pTarget.set(-0.20, -1.45, 0.76), ch.root);

          // Естественное вытирание пота рукой со лба (без салфетки, 3 фазы: подъём -> протяжка -> сброс)
          if (ch.wipeTimer > 0) {
            const wt = 1 - ch.wipeTimer / 1.05;
            // Левая рука крепко держит веер карт (с лёгкой дрожью)
            aimBone(b['UpperArm.L'], b['LowerArm.L'], _pTarget.set(0.42, 0.86 + breathe * 0.5, 0.34), ch.root);
            if (b['LowerArm.L'] && b['LowerArm.L'].children[0]) {
              aimBone(b['LowerArm.L'], b['LowerArm.L'].children[0], _pTarget.set(0.24 + jitX * 0.6, 0.94 + breathe + jitY * 0.5, 0.58), ch.root);
            }
            gripWrist(b, 'L', ch.root);
            if (b['Wrist.L']) {
              ch.root.updateWorldMatrix(true, true);
              b['Wrist.L'].getWorldPosition(_pWristL);
              ch.root.worldToLocal(_pWristL);
              ch.handFan.position.set(_pWristL.x - 0.14, _pWristL.y + 0.12, _pWristL.z - 0.01);
              ch.handFan.rotation.x = -0.14;
            }
            // Траектория реальной руки: поднять к правому виску -> провести по лбу -> стряхнуть вниз
            let handX = -0.34, handY = 0.98, handZ = 0.52;
            let elbowX = -0.48, elbowY = 1.08, elbowZ = 0.32;
            let headYaw = 0, headPitch = -0.06;
            if (wt < 0.24) {
              const p = wt / 0.24;
              const e = p * p * (3 - 2 * p);
              handX = THREE.MathUtils.lerp(-0.34, -0.19, e);
              handY = THREE.MathUtils.lerp(0.98, 1.54, e);
              handZ = THREE.MathUtils.lerp(0.52, 0.28, e);
              elbowY = THREE.MathUtils.lerp(0.90, 1.24, e);
              headYaw = THREE.MathUtils.lerp(0, 0.12, e);
              headPitch = THREE.MathUtils.lerp(0.06, -0.09, e);
            } else if (wt < 0.72) {
              const p = (wt - 0.24) / 0.48;
              const e = p * p * (3 - 2 * p);
              handX = THREE.MathUtils.lerp(-0.19, 0.15, e);
              handY = 1.56 + Math.sin(p * Math.PI) * 0.035;
              handZ = 0.26;
              elbowX = THREE.MathUtils.lerp(-0.48, -0.38, e);
              elbowY = 1.26;
              elbowZ = 0.34;
              headYaw = THREE.MathUtils.lerp(0.12, -0.16, e);
              headPitch = -0.10;
            } else {
              const p = (wt - 0.72) / 0.28;
              const e = p * p * (3 - 2 * p);
              handX = THREE.MathUtils.lerp(0.15, -0.36, e);
              handY = THREE.MathUtils.lerp(1.54, 0.96, e);
              handZ = THREE.MathUtils.lerp(0.26, 0.56, e);
              elbowX = THREE.MathUtils.lerp(-0.38, -0.44, e);
              elbowY = THREE.MathUtils.lerp(1.24, 0.88, e);
              headYaw = THREE.MathUtils.lerp(-0.16, 0, e);
              headPitch = THREE.MathUtils.lerp(-0.09, 0.08, e);
            }
            aimBone(b['UpperArm.R'], b['LowerArm.R'], _pTarget.set(elbowX, elbowY, elbowZ), ch.root);
            if (b['LowerArm.R'] && b['LowerArm.R'].children[0]) {
              aimBone(b['LowerArm.R'], b['LowerArm.R'].children[0], _pTarget.set(handX, handY, handZ), ch.root);
            }
            if (ch.napkinMesh) ch.napkinMesh.visible = false;
            if (b['Head']) {
              b['Head'].rotation.y = headYaw;
              b['Head'].rotation.x = headPitch;
            }
          } else if (ch.oneShotTimer <= 0) {
            const handY = 0.96 + breathe + jitY;
            const elbowY = 0.88 + breathe * 0.5 + jitY * 0.45;
            aimBone(b['UpperArm.L'], b['LowerArm.L'], _pTarget.set(0.44 + jitX * 0.4, elbowY, 0.32 + jitZ * 0.5), ch.root);
            aimBone(b['UpperArm.R'], b['LowerArm.R'], _pTarget.set(-0.44 - jitX * 0.4, elbowY, 0.32 - jitZ * 0.5), ch.root);
            if (b['LowerArm.L'] && b['LowerArm.L'].children[0]) {
              aimBone(b['LowerArm.L'], b['LowerArm.L'].children[0], _pTarget.set(0.36 + jitX, handY, 0.58 + jitZ), ch.root);
            }
            if (b['LowerArm.R'] && b['LowerArm.R'].children[0]) {
              aimBone(b['LowerArm.R'], b['LowerArm.R'].children[0], _pTarget.set(-0.36 + jitX * 0.9, handY - jitY * 0.4, 0.58 - jitZ), ch.root);
            }
            gripWrist(b, 'L', ch.root);
            gripWrist(b, 'R', ch.root);
            // Привязываем веер карт РОВНО между реальными костями Wrist.L и Wrist.R
            if (b['Wrist.L'] && b['Wrist.R']) {
              ch.root.updateWorldMatrix(true, true);
              b['Wrist.L'].getWorldPosition(_pWristL);
              b['Wrist.R'].getWorldPosition(_pWristR);
              _pMid.addVectors(_pWristL, _pWristR).multiplyScalar(0.5);
              ch.root.worldToLocal(_pMid);
              ch.handFan.position.set(_pMid.x, _pMid.y + 0.13, _pMid.z - 0.015);
              ch.handFan.rotation.x = -0.12;
            }
            if (b['Head']) {
              const headJit = trArm > 0.2 ? Math.sin(elapsed * 27 + ch.phase) * 0.045 * trArm : 0;
              b['Head'].rotation.y = (duelMode
                ? Math.sin(elapsed * 1.1 + ch.phase) * 0.1
                : Math.sin(elapsed * 0.55 + ch.phase) * 0.2) + headJit;
              b['Head'].rotation.x = 0.1 + Math.sin(elapsed * 0.8 + ch.phase) * 0.03;
            }
          } else {
            // Во время эмоции ЛЕВАЯ рука всегда крепко держит веер карт (карты НЕ улетают в грудь!)
            const handY = 0.94 + breathe;
            aimBone(b['UpperArm.L'], b['LowerArm.L'], _pTarget.set(0.42, 0.86 + breathe * 0.5, 0.34), ch.root);
            if (b['LowerArm.L'] && b['LowerArm.L'].children[0]) {
              aimBone(b['LowerArm.L'], b['LowerArm.L'].children[0], _pTarget.set(0.24, handY, 0.58), ch.root);
            }
            gripWrist(b, 'L', ch.root);
            if (b['Wrist.L']) {
              ch.root.updateWorldMatrix(true, true);
              b['Wrist.L'].getWorldPosition(_pWristL);
              ch.root.worldToLocal(_pWristL);
              ch.handFan.position.set(_pWristL.x - 0.14, _pWristL.y + 0.12, _pWristL.z - 0.01);
              ch.handFan.rotation.x = -0.14;
            }

            // ПРАВАЯ рука показывает отдельный жест (wave, point, shush, facepalm, slam)
            const g = ch.gesture || 'wave';
            if (g === 'shush') {
              // Жест «Тихо / 🤫 / SYBAU» — кисть к губам
              aimBone(b['UpperArm.R'], b['LowerArm.R'], _pTarget.set(-0.46, 0.98, 0.30), ch.root);
              if (b['LowerArm.R'] && b['LowerArm.R'].children[0]) {
                aimBone(b['LowerArm.R'], b['LowerArm.R'].children[0], _pTarget.set(-0.04, 1.38 + Math.sin(elapsed * 5) * 0.015, 0.32), ch.root);
              }
            } else if (g === 'point') {
              // Жест «Ты следующий» — рука вперёд в центр стола
              const jab = Math.sin(elapsed * 9) * 0.06;
              aimBone(b['UpperArm.R'], b['LowerArm.R'], _pTarget.set(-0.42, 1.05, 0.38), ch.root);
              if (b['LowerArm.R'] && b['LowerArm.R'].children[0]) {
                aimBone(b['LowerArm.R'], b['LowerArm.R'].children[0], _pTarget.set(-0.08, 1.12, 0.78 + jab), ch.root);
              }
            } else if (g === 'facepalm') {
              // Жест «Фейспалм» — ладонь ко лбу
              aimBone(b['UpperArm.R'], b['LowerArm.R'], _pTarget.set(-0.48, 1.12, 0.28), ch.root);
              if (b['LowerArm.R'] && b['LowerArm.R'].children[0]) {
                aimBone(b['LowerArm.R'], b['LowerArm.R'].children[0], _pTarget.set(-0.04, 1.56, 0.26), ch.root);
              }
            } else if (g === 'slam') {
              // Жест «Удар по столу» — резкий взмах вниз к бортику
              const beat = Math.abs(Math.sin(elapsed * 10)) * 0.22;
              aimBone(b['UpperArm.R'], b['LowerArm.R'], _pTarget.set(-0.46, 1.02 + beat * 0.5, 0.36), ch.root);
              if (b['LowerArm.R'] && b['LowerArm.R'].children[0]) {
                aimBone(b['LowerArm.R'], b['LowerArm.R'].children[0], _pTarget.set(-0.22, 0.80 + beat, 0.68), ch.root);
              }
            } else {
              // Жест «Махание» — свободная правая рука машет сбоку
              const sw = Math.sin(elapsed * 12) * 0.20;
              aimBone(b['UpperArm.R'], b['LowerArm.R'], _pTarget.set(-0.56, 1.16, 0.22), ch.root);
              if (b['LowerArm.R'] && b['LowerArm.R'].children[0]) {
                aimBone(b['LowerArm.R'], b['LowerArm.R'].children[0], _pTarget.set(-0.62 + sw, 1.58, 0.26), ch.root);
              }
            }
          }
        }

        // Эмоции лица меняются ТОЛЬКО по выбору игрока (не рандомно от системы)
        if (ch.moodTimer > 0) {
          ch.moodTimer -= delta;
          if (ch.moodTimer <= 0) {
            ch.mood = 'neutral';
          }
        }

        const expr = EXPRESSIONS[ch.mood] || EXPRESSIONS.neutral;
        const browTargetY = expr.browY;
        const browTargetRotL = expr.browRotL;
        const browTargetRotR = expr.browRotR;
        const eyeTargetY = expr.eyeScaleY;
        const eyeTargetX = expr.eyeScaleX;
        const mouthTargetY = expr.mouthY;
        const mouthTargetSX = expr.mouthScaleX;
        const mouthTargetSY = expr.mouthScaleY;

        // Плавная мимика бровей, глаз и рта
        ch.leftBrow.position.y = THREE.MathUtils.lerp(ch.leftBrow.position.y, browTargetY, step);
        ch.rightBrow.position.y = THREE.MathUtils.lerp(ch.rightBrow.position.y, browTargetY, step);
        ch.leftBrow.rotation.z = THREE.MathUtils.lerp(ch.leftBrow.rotation.z, Math.PI / 2 + browTargetRotL, step);
        ch.rightBrow.rotation.z = THREE.MathUtils.lerp(ch.rightBrow.rotation.z, Math.PI / 2 + browTargetRotR, step);

        ch.leftEyeGroup.scale.y = THREE.MathUtils.lerp(ch.leftEyeGroup.scale.y, eyeTargetY, step);
        ch.rightEyeGroup.scale.y = THREE.MathUtils.lerp(ch.rightEyeGroup.scale.y, eyeTargetY, step);
        ch.leftEyeGroup.scale.x = THREE.MathUtils.lerp(ch.leftEyeGroup.scale.x, eyeTargetX, step);
        ch.rightEyeGroup.scale.x = THREE.MathUtils.lerp(ch.rightEyeGroup.scale.x, eyeTargetX, step);

        ch.mouthMesh.position.y = THREE.MathUtils.lerp(ch.mouthMesh.position.y, mouthTargetY, step);
        ch.mouthMesh.scale.x = THREE.MathUtils.lerp(ch.mouthMesh.scale.x, mouthTargetSX, step);
        ch.mouthMesh.scale.y = THREE.MathUtils.lerp(ch.mouthMesh.scale.y, mouthTargetSY, step);
        ch.mouthMat.color.lerp(new THREE.Color(expr.mouthColor), step);

        // Дыхание и покачивание головы с учётом эмоции
        const breathSpeed = duelMode ? 2.4 : 1.35;
        const breathAmp = duelMode ? 0.032 : 0.016;
        ch.bodyGroup.position.y = Math.sin(elapsed * breathSpeed + ch.phase) * breathAmp;

        const moodActive = ch.moodTimer > 0;
        const shake = moodActive ? Math.sin(elapsed * expr.shakeFreq + ch.phase) * expr.shakeAmp : 0;
        const lookYaw = (duelMode
          ? Math.sin(elapsed * 1.1 + ch.phase) * 0.12
          : Math.sin(elapsed * 0.55 + ch.phase) * 0.28) + shake;
        const lookPitch = Math.sin(elapsed * 0.8 + ch.phase) * 0.05 + 0.06 + (moodActive ? expr.headPitchOffset : 0);
        const targetTilt = moodActive ? expr.headTiltZ : 0;

        ch.headGroup.rotation.y = lookYaw;
        ch.headGroup.rotation.x = THREE.MathUtils.lerp(ch.headGroup.rotation.x, lookPitch, step);
        ch.headGroup.rotation.z = THREE.MathUtils.lerp(ch.headGroup.rotation.z, targetTilt, step);

        // Дрожание рук и веера карт соперника (с 5 секунд до конца хода)
        const tr = ch.tremble || 0;
        const trX = tr > 0 ? Math.sin(elapsed * 31 + ch.phase) * 0.028 * tr : 0;
        const trY = tr > 0 ? Math.cos(elapsed * 27 + ch.phase) * 0.022 * tr : 0;
        const trZ = tr > 0 ? Math.sin(elapsed * 25 + ch.phase) * 0.14 * tr : 0;
        if (!ch.bones) {
          ch.handFan.position.x = trX;
          ch.handFan.position.y = 0.90 + Math.sin(elapsed * (duelMode ? 4.2 : 1.4) + ch.phase) * (duelMode ? 0.022 : 0.01) + trY;
        }
        ch.handFan.rotation.z = trZ;

        // Пот на лбу соперника
        ch.sweatMat.opacity = ch.sweatLevel * 0.88;
        if (ch.sweatLevel > 0.04) {
          for (const drop of ch.sweatDrops) {
            const slide = ((elapsed * 0.42 + drop.userData.idx * 0.37) % 1) * 0.14 * ch.sweatLevel;
            drop.position.y = drop.userData.baseY - slide;
          }
        }

        // Анимация вытирания пота салфеткой
        if (ch.wipeTimer > 0) {
          ch.wipeTimer = Math.max(0, ch.wipeTimer - delta);
          const wt = 1 - ch.wipeTimer / 1.05;
          ch.napkinMesh.visible = false;
          if (!ch.bones) {
            const sweep = THREE.MathUtils.lerp(-0.14, 0.18, Math.max(0, Math.min(1, (wt - 0.2) / 0.55)));
            ch.rightArm.position.set(0.20 + sweep, 1.46, 0.36);
            ch.rightArm.rotation.set(-0.65, 0.15, -0.45 + sweep * 1.1);
          }
          if (wt >= 0.35) {
            ch.sweatLevel = Math.max(0, ch.sweatLevel - delta * 1.8);
          }
        } else {
          ch.napkinMesh.visible = false;
          ch.rightArm.position.set(0.46 + trX * 0.5, 0.88 + trY * 0.5, 0.34);
          ch.rightArm.rotation.set(Math.PI * 0.38, 0, 0.35 + trZ * 0.35);
        }
        ch.leftArm.position.set(-0.46 + trX * 0.5, 0.88 + trY * 0.5, 0.34);

        // Позорный колпак «ТОРМОЗ» следует за головой проигравшего прошлого матча
        if (ch.tormozHat) {
          const isLoser = ch.viewSeat === loserId && ch.root.visible;
          ch.tormozHat.visible = isLoser;
          if (isLoser) {
            if (ch.bones && ch.bones['Head']) {
              ch.root.updateWorldMatrix(true, true);
              ch.bones['Head'].getWorldPosition(_pMid);
              ch.root.worldToLocal(_pMid);
              ch.tormozHat.position.set(_pMid.x, _pMid.y + 0.34, _pMid.z + 0.02);
            } else {
              ch.tormozHat.position.set(0, 1.98, 0.04);
            }
            ch.tormozHat.rotation.z = 0.16 + Math.sin(elapsed * 2.4 + ch.phase) * 0.05;
          }
        }

        // Анимация вылетающего 3D-смайлика (как в Telegram)
        if (ch.reactionAge > 0) {
          ch.reactionAge += delta;
          const t = ch.reactionAge / ch.reactionDuration;
          if (t >= 1) {
            ch.reactionAge = 0;
            ch.reactionBubble.sprite.visible = false;
            ch.reactionBubble.mat.opacity = 0;
          } else {
            const pop = t < 0.14 ? Math.sin((t / 0.14) * Math.PI * 0.65) * 1.18 : 1.0;
            const wobble = Math.sin(elapsed * 9 + ch.phase) * 0.04;
            const scale = (0.76 * pop) + wobble * 0.35;
            ch.reactionBubble.sprite.scale.set(scale * 2.1, scale * 1.35, 1);
            ch.reactionBubble.sprite.position.y = 2.72 + t * 0.42;
            ch.reactionBubble.mat.opacity = t > 0.72 ? (1 - t) / 0.28 : 1.0;
          }
        }
      }
    },
  };
}
