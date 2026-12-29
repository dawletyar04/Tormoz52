// Темы 1.3.1–1.3.2: Динамические 3D-карты, руки игрока (независимы от лампы),
// анимации полёта атаки, показа закрывающих карт и ухода в отбой (БЕЗ лишней колоды на столе!)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildHandGeometry } from './hands.js';

const CARD_W = 0.48;
const CARD_H = 0.7;
const CARD_D = 0.013;

const litFaceCache = new Map();
const unlitFaceCache = new Map();
let sharedBackMaterial = null;
let sharedUnlitBackMaterial = null;
let sharedSideMaterial = null;
let sharedUnlitSideMaterial = null;
let sharedGeometry = null;

// Позиции игроков строго по часовой стрелке:
// 0 = Вы (снизу), 1 = Игрок 2 (слева), 2 = Игрок 3 (напротив), 3 = Игрок 4 (справа)
const DEFAULT_SEAT_ORIGINS = {
  0: new THREE.Vector3(0, 0.58, 1.45),
  1: new THREE.Vector3(-1.95, 0.75, 0.0),
  2: new THREE.Vector3(0, 0.75, -1.95),
  3: new THREE.Vector3(1.95, 0.75, 0.0),
};

const SEAT_ORIGINS = {
  0: DEFAULT_SEAT_ORIGINS[0].clone(),
  1: DEFAULT_SEAT_ORIGINS[1].clone(),
  2: DEFAULT_SEAT_ORIGINS[2].clone(),
  3: DEFAULT_SEAT_ORIGINS[3].clone(),
};

const DISCARD_POS = new THREE.Vector3(1.18, 0.04, -0.52);

function getCardGeometry() {
  if (!sharedGeometry) {
    sharedGeometry = new THREE.BoxGeometry(CARD_W, CARD_H, CARD_D);
    // 3 draw calls на карту вместо 6: торцы, лицо, рубашка
    sharedGeometry.clearGroups();
    sharedGeometry.addGroup(0, 24, 0);
    sharedGeometry.addGroup(24, 6, 1);
    sharedGeometry.addGroup(30, 6, 2);
  }
  return sharedGeometry;
}

function getSideMaterial(unlit = false) {
  if (unlit) {
    if (!sharedUnlitSideMaterial) {
      sharedUnlitSideMaterial = new THREE.MeshBasicMaterial({ color: 0x9c8f7f, fog: false });
    }
    return sharedUnlitSideMaterial;
  }
  if (!sharedSideMaterial) {
    sharedSideMaterial = new THREE.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.72 });
  }
  return sharedSideMaterial;
}

let activeBackSkin = {
  bg: '#5a1720',
  border: '#e5c179',
  inner: 'rgba(229, 193, 121, 0.35)',
  diamond: 'rgba(229, 193, 121, 0.28)',
};

function buildBackTexture(skin = activeBackSkin) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = skin.bg;
  ctx.fillRect(0, 0, 256, 384);
  ctx.strokeStyle = skin.border;
  ctx.lineWidth = 10;
  ctx.strokeRect(16, 16, 224, 352);
  ctx.strokeStyle = skin.inner;
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, 192, 320);

  ctx.save();
  ctx.translate(128, 192);
  ctx.strokeStyle = skin.diamond;
  ctx.lineWidth = 3;
  for (let s = 36; s <= 110; s += 24) {
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.35);
    ctx.lineTo(s, 0);
    ctx.lineTo(0, s * 1.35);
    ctx.lineTo(-s, 0);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function applyBackSkinToMaterials(skin) {
  if (!skin) return;
  activeBackSkin = { ...activeBackSkin, ...skin };
  const tex = buildBackTexture(activeBackSkin);
  if (sharedBackMaterial) {
    if (sharedBackMaterial.map) sharedBackMaterial.map.dispose();
    sharedBackMaterial.map = tex;
    sharedBackMaterial.needsUpdate = true;
  }
  if (sharedUnlitBackMaterial) {
    const tex2 = buildBackTexture(activeBackSkin);
    if (sharedUnlitBackMaterial.map) sharedUnlitBackMaterial.map.dispose();
    sharedUnlitBackMaterial.map = tex2;
    sharedUnlitBackMaterial.needsUpdate = true;
  }
}

export function getCardBackMaterial(unlit = false) {
  if (unlit) {
    if (!sharedUnlitBackMaterial) {
      sharedUnlitBackMaterial = new THREE.MeshBasicMaterial({
        map: buildBackTexture(),
        color: 0xa69487,
        fog: false,
      });
    }
    return sharedUnlitBackMaterial;
  }
  if (!sharedBackMaterial) {
    sharedBackMaterial = new THREE.MeshStandardMaterial({
      map: buildBackTexture(),
      roughness: 0.45,
      metalness: 0.08,
    });
  }
  return sharedBackMaterial;
}

function buildFaceTexture(card) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f6f1e6';
  ctx.fillRect(0, 0, 256, 384);
  ctx.strokeStyle = 'rgba(30, 25, 20, 0.16)';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 236, 364);

  const ink = card.color === 'red' ? '#b81d2c' : '#1b1d22';
  ctx.fillStyle = ink;

  ctx.font = 'bold 58px Inter, Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(card.rank, 22, 18);

  ctx.font = '46px Inter, Arial, sans-serif';
  ctx.fillText(card.symbol, 24, 78);

  ctx.font = '132px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(card.symbol, 128, 198);

  ctx.fillStyle = 'rgba(20, 18, 16, 0.85)';
  ctx.beginPath();
  ctx.roundRect(172, 314, 62, 46, 10);
  ctx.fill();

  ctx.fillStyle = '#f4c973';
  ctx.font = 'bold 28px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(card.value), 203, 338);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function getCardFaceMaterial(card, unlit = false) {
  const key = `${card.rank}_${card.suit}`;
  const cache = unlit ? unlitFaceCache : litFaceCache;
  if (cache.has(key)) return cache.get(key);

  const tex = buildFaceTexture(card);
  const mat = unlit
    ? new THREE.MeshBasicMaterial({ map: tex, color: 0xa89b8a, fog: false })
    : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.04 });

  cache.set(key, mat);
  return mat;
}

export function createCardMesh(card, faceUp = true, inHand = false) {
  const side = getSideMaterial(inHand);
  const back = getCardBackMaterial(inHand);
  const face = getCardFaceMaterial(card, inHand);
  const materials = [side, faceUp ? face : back, back];

  const mesh = new THREE.Mesh(getCardGeometry(), materials);
  mesh.castShadow = !inHand;
  mesh.receiveShadow = !inHand;
  mesh.userData.card = card;
  return mesh;
}

function createPlayerHands() {
  const hands = new THREE.Group();
  hands.name = 'player_hands';

  // Палитра рук под новый пак Quaternius (Casual / King Prime)
  const skinBasic = new THREE.MeshBasicMaterial({ color: 0xa67c5c, fog: false });
  const cuffBasic = new THREE.MeshBasicMaterial({ color: 0xc8c0b0, fog: false });
  const sleeveBasic = new THREE.MeshBasicMaterial({ color: 0x6e472f, fog: false });
  const trimBasic = new THREE.MeshBasicMaterial({ color: 0xb8963c, fog: false });
  hands.userData.skinMat = skinBasic;
  hands.userData.sleeveMat = sleeveBasic;
  hands.userData.cuffMat = cuffBasic;
  hands.userData.trimMat = trimBasic;

  skinBasic.vertexColors = sleeveBasic.vertexColors = true;
  skinBasic.side = sleeveBasic.side = THREE.DoubleSide;
  const leftPivot = new THREE.Group();
  leftPivot.position.set(-0.98, -0.56, 0.24);
  const rightPivot = new THREE.Group();
  rightPivot.position.set(0.98, -0.56, 0.24);
  hands.add(leftPivot);
  hands.add(rightPivot);
  hands.userData.leftPivot = leftPivot;
  hands.userData.rightPivot = rightPivot;

  new GLTFLoader().load(new URL('../assets/models/casual.glb', import.meta.url).href, (gltf) => {
    for (const side of ['L', 'R']) {
      const geo = buildHandGeometry(gltf.scene, side);
      const targetPivot = side === 'L' ? leftPivot : rightPivot;
      for (const [key, material] of [['skin', skinBasic], ['sleeve', sleeveBasic]]) {
        const mesh = new THREE.Mesh(geo[key], material);
        targetPivot.add(mesh);
      }
    }
  });

  return hands;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

export function createCardsManager(scene) {
  const root = new THREE.Group();
  root.name = 'cards_manager';

  const discardGroup = new THREE.Group();
  discardGroup.position.copy(DISCARD_POS);
  root.add(discardGroup);

  const tableGroup = new THREE.Group();
  root.add(tableGroup);

  const defenseGroup = new THREE.Group();
  root.add(defenseGroup);

  const duelPickGroup = new THREE.Group();
  root.add(duelPickGroup);

  const fxGroup = new THREE.Group();
  root.add(fxGroup);

  const handGroup = new THREE.Group();
  let baseHandY = 0.44;
  let compactPortrait = false;
  let lastHandCards = [];
  let lastDuelPool = [];
  let lastDuelPicked = new Set();
  handGroup.position.set(0, baseHandY, 1.48);
  handGroup.rotation.x = -0.38;
  handGroup.scale.setScalar(0.4);
  root.add(handGroup);

  const handCardsGroup = new THREE.Group();
  handGroup.add(handCardsGroup);
  const playerHands = createPlayerHands();
  handGroup.add(playerHands);

  scene.add(root);

  let handMeshes = [];
  let duelPickMeshes = [];
  const activeFlights = [];
  const selectedIds = new Set();
  const hoveredState = { cardId: null };
  let duelTremble = 0;
  let handWipeTimer = 0;
  let handGestureTimer = 0;
  let handGesture = 'wave';
  let handGestureDuration = 1.05;

  function clearGroup(g) {
    while (g.children.length) {
      g.remove(g.children[0]);
    }
  }

  function launchFlight({ mesh, from, to, duration = 0.38, arcHeight = 0.52, endRotX = -Math.PI / 2, endRotZ = 0, delay = 0, scaleEnd = 1, onComplete }) {
    mesh.position.copy(from);
    mesh.rotation.set(-0.35, 0, (Math.random() - 0.5) * 0.4);
    activeFlights.push({
      mesh,
      from: from.clone(),
      to: to.clone(),
      duration,
      arcHeight,
      startRotX: mesh.rotation.x,
      endRotX,
      startRotZ: mesh.rotation.z,
      endRotZ,
      startScale: mesh.scale.x,
      scaleEnd,
      delay,
      progress: 0,
      onComplete,
    });
  }

  function renderDiscard(count) {
    clearGroup(discardGroup);
    if (count <= 0) return;
    const slabs = Math.min(8, Math.ceil(count / 4));
    const sideMat = getSideMaterial(false);
    const backMat = getCardBackMaterial(false);
    for (let i = 0; i < slabs; i++) {
      const slab = new THREE.Mesh(
        getCardGeometry(),
        [sideMat, backMat, backMat]
      );
      slab.rotation.x = -Math.PI / 2;
      slab.position.y = i * 0.015;
      slab.rotation.z = i * 0.17 - 0.3;
      slab.castShadow = true;
      slab.receiveShadow = true;
      discardGroup.add(slab);
    }
  }

  function renderTableCards(cards, animateFromPlayerId = null) {
    clearGroup(tableGroup);
    if (!cards.length) return;
    const spacing = Math.min(0.46, 1.35 / Math.max(1, cards.length));
    const mid = (cards.length - 1) / 2;

    cards.forEach((card, i) => {
      const mesh = createCardMesh(card, true, false);
      const target = new THREE.Vector3((i - mid) * spacing, 0.04 + i * 0.015, -0.42);
      const endRotZ = i % 2 === 0 ? 0.06 : -0.06;
      tableGroup.add(mesh);

      if (animateFromPlayerId !== null && SEAT_ORIGINS[animateFromPlayerId]) {
        launchFlight({
          mesh,
          from: SEAT_ORIGINS[animateFromPlayerId],
          to: target,
          duration: 0.36,
          arcHeight: 0.56,
          endRotZ,
          delay: i * 0.065,
        });
      } else {
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.copy(target);
        mesh.rotation.z = endRotZ;
      }
    });
  }

  function playDefenseReveal(defenseCards, defenderId, isSniper = false) {
    clearGroup(defenseGroup);
    if (!defenseCards.length) return;

    const spacing = Math.min(0.46, 1.35 / Math.max(1, defenseCards.length));
    const mid = (defenseCards.length - 1) / 2;
    const origin = SEAT_ORIGINS[defenderId] || SEAT_ORIGINS[2];

    defenseCards.forEach((card, i) => {
      const mesh = createCardMesh(card, true, false);
      const target = new THREE.Vector3((i - mid) * spacing, 0.1 + i * 0.016, -0.05);
      const endRotZ = i % 2 === 0 ? -0.05 : 0.05;
      defenseGroup.add(mesh);

      launchFlight({
        mesh,
        from: origin,
        to: target,
        duration: 0.36,
        arcHeight: isSniper ? 0.78 : 0.54,
        endRotZ,
        delay: i * 0.06,
        scaleEnd: isSniper ? 1.12 : 1.0,
      });
    });
  }

  function sweepTableToDiscard() {
    const toSweep = [...tableGroup.children, ...defenseGroup.children];
    clearGroup(tableGroup);
    clearGroup(defenseGroup);

    toSweep.forEach((mesh, i) => {
      fxGroup.add(mesh);
      launchFlight({
        mesh,
        from: mesh.position.clone(),
        to: new THREE.Vector3(DISCARD_POS.x, 0.06 + i * 0.01, DISCARD_POS.z),
        duration: 0.38,
        arcHeight: 0.32,
        endRotZ: (i - 1) * 0.14,
        delay: i * 0.035,
        scaleEnd: 0.85,
        onComplete: () => {
          fxGroup.remove(mesh);
        },
      });
    });
  }

  function sweepTableToPlayer(playerId) {
    const target = SEAT_ORIGINS[playerId] || SEAT_ORIGINS[0];
    const toSweep = [...tableGroup.children, ...defenseGroup.children];
    clearGroup(tableGroup);
    clearGroup(defenseGroup);

    toSweep.forEach((mesh, i) => {
      fxGroup.add(mesh);
      launchFlight({
        mesh,
        from: mesh.position.clone(),
        to: target,
        duration: 0.42,
        arcHeight: 0.42,
        endRotZ: 0.25,
        delay: i * 0.04,
        scaleEnd: 0.55,
        onComplete: () => {
          fxGroup.remove(mesh);
        },
      });
    });
  }

  function renderDuelPickCards(cards, pickedSet) {
    clearGroup(duelPickGroup);
    duelPickMeshes = [];
    if (!cards.length) return;

    const sideMat = getSideMaterial(true);
    const backMat = getCardBackMaterial(true);

    lastDuelPool = cards;
    lastDuelPicked = pickedSet;
    const pickScale = compactPortrait ? 0.56 : 0.72;
    const pickStepX = compactPortrait ? 0.30 : 0.44;
    cards.forEach((card, i) => {
      if (pickedSet.has(card.id)) return;
      const row = i < 5 ? 0 : 1;
      const col = i % 5;
      const mesh = new THREE.Mesh(
        getCardGeometry(),
        [sideMat, backMat, backMat]
      );
      mesh.scale.setScalar(pickScale);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set((col - 2) * pickStepX, 0.06, row === 0 ? -0.68 : -0.1);
      mesh.rotation.z = (col - 2) * 0.03;
      mesh.userData.duelPickId = card.id;
      mesh.userData.duelPickIndex = i;
      duelPickGroup.add(mesh);
      duelPickMeshes.push(mesh);
    });
  }

  function renderHand(cards, selectedCardIds = new Set()) {
    clearGroup(handCardsGroup);
    handMeshes = [];
    selectedIds.clear();
    selectedCardIds.forEach((id) => selectedIds.add(id));

    // Скрываем руки, если игрок вышел без карт (режим наблюдателя)
    handGroup.visible = cards.length > 0;
    lastHandCards = cards;
    if (!cards.length) return;

    const n = cards.length;

    if (compactPortrait) {
      // На вертикальном экране телефона раскладываем > 7 карт в 2 удобных ряда, чтобы всё помещалось и легко тапалось пальцем
      const twoRows = n > 7;
      const topCount = twoRows ? Math.ceil(n / 2) : n;
      const botCount = twoRows ? n - topCount : 0;
      const cardScale = twoRows ? 0.80 : (n > 5 ? 0.78 : 0.86);
      handCardsGroup.scale.setScalar(1);

      cards.forEach((card, i) => {
        const isTop = !twoRows || i < topCount;
        const rowLen = isTop ? topCount : botCount;
        const idxInRow = isTop ? i : i - topCount;
        const mid = (rowLen - 1) / 2;
        const offset = idxInRow - mid;
        const stepX = Math.min(0.30, 1.38 / Math.max(1, rowLen));
        const rowY = twoRows ? (isTop ? 0.24 : -0.14) : 0.04;
        const rowZ = isTop ? i * 0.012 : 0.14 + idxInRow * 0.012;

        const mesh = createCardMesh(card, true, true);
        mesh.scale.setScalar(cardScale);
        mesh.position.set(offset * stepX, rowY - Math.abs(offset) * 0.016, rowZ);
        mesh.rotation.z = -offset * (rowLen <= 5 ? 0.04 : 0.022);
        mesh.userData.baseY = mesh.position.y;
        mesh.userData.cardId = card.id;
        handCardsGroup.add(mesh);
        handMeshes.push(mesh);
      });
      return;
    }

    handCardsGroup.scale.setScalar(1);
    const mid = (n - 1) / 2;
    const stepX = n <= 6 ? 0.44 : Math.max(0.24, 2.7 / n);
    const maxAngle = n <= 6 ? 0.07 : 0.04;

    cards.forEach((card, i) => {
      const offset = i - mid;
      const mesh = createCardMesh(card, true, true);
      mesh.position.set(offset * stepX, -Math.abs(offset) * 0.024, i * 0.014);
      mesh.rotation.z = -offset * maxAngle;
      mesh.userData.baseY = mesh.position.y;
      mesh.userData.cardId = card.id;
      handCardsGroup.add(mesh);
      handMeshes.push(mesh);
    });
  }

  return {
    getHandMeshes: () => handMeshes,
    getDuelPickMeshes: () => duelPickMeshes,
    setHoveredCard(cardId) {
      hoveredState.cardId = cardId;
    },
    setBackSkin(skin) {
      applyBackSkinToMaterials(skin);
    },
    setPlayerLook(avatar) {
      if (!avatar) return;
      const skinMat = playerHands?.userData?.skinMat;
      const sleeveMat = playerHands?.userData?.sleeveMat;
      if (skinMat && avatar.skin) {
        // Чуть приглушаем цвет, чтобы 3D-руки оставались в атмосфере тёмной комнаты
        skinMat.color.set(avatar.skin).multiplyScalar(0.68);
      }
      if (sleeveMat && avatar.shirt) {
        sleeveMat.color.set(avatar.shirt).multiplyScalar(0.62);
      }
    },
    setDuelTremble(intensity) {
      duelTremble = Math.max(0, Math.min(1, intensity || 0));
    },
    triggerHandWipe() {
      handWipeTimer = 0.95;
      handGestureTimer = 0;
    },
    triggerHandGesture(mood = 'neutral', emoji = '') {
      if (handWipeTimer > 0) return;
      if (mood === 'angry' || emoji === '😡') { handGesture = 'slam'; handGestureDuration = 0.9; }
      else if (mood === 'sad' || emoji === '🤦' || emoji === '💀') { handGesture = 'facepalm'; handGestureDuration = 1.15; }
      else if (mood === 'shock' || emoji === '🤫' || emoji === '🤐' || emoji === '🙄') { handGesture = 'shush'; handGestureDuration = 1.1; }
      else if (emoji === '🫵' || emoji === '🔥' || emoji === '👑') { handGesture = 'point'; handGestureDuration = 1.05; }
      else { handGesture = 'wave'; handGestureDuration = 1.1; }
      handGestureTimer = handGestureDuration;
    },
    setCompactMode(isPortrait) {
      const next = Boolean(isPortrait);
      if (next === compactPortrait) return;
      compactPortrait = next;
      baseHandY = compactPortrait ? 0.56 : 0.44;
      if (lastHandCards.length) renderHand(lastHandCards, selectedIds);
      if (lastDuelPool.length) renderDuelPickCards(lastDuelPool, lastDuelPicked);
    },
    setSelectedIds(ids) {
      selectedIds.clear();
      ids.forEach((id) => selectedIds.add(id));
    },
    setSeatOrigin(playerId, pos) {
      if (!pos || !SEAT_ORIGINS[playerId]) return;
      SEAT_ORIGINS[playerId].set(pos.x * 0.78, 0.75, pos.z * 0.78);
    },
    resetSeatOrigins() {
      Object.keys(DEFAULT_SEAT_ORIGINS).forEach((k) => {
        SEAT_ORIGINS[k].copy(DEFAULT_SEAT_ORIGINS[k]);
      });
    },
    playDefenseReveal,
    sweepTableToDiscard,
    sweepTableToPlayer,
    sync({ discardCount, tableCards, hand, selectedCardIds, duelPool, duelPickedIds, animateAttackFrom, preserveDefense }) {
      renderDiscard(discardCount);
      if (!preserveDefense) {
        clearGroup(defenseGroup);
        renderTableCards(tableCards, animateAttackFrom ?? null);
      }
      renderHand(hand, selectedCardIds);
      renderDuelPickCards(duelPool || [], duelPickedIds || new Set());
    },
    update(elapsed, delta) {
      const tx = duelTremble > 0 ? (Math.sin(elapsed * 40) + Math.cos(elapsed * 25.7)) * 0.022 * duelTremble : 0;
      const ty = duelTremble > 0 ? (Math.sin(elapsed * 35.3) + Math.cos(elapsed * 19.1)) * 0.018 * duelTremble : 0;
      const trz = duelTremble > 0 ? (Math.sin(elapsed * 28.4) + Math.cos(elapsed * 16.2)) * 0.036 * duelTremble : 0;
      handGroup.position.x = tx;
      handGroup.position.y = baseHandY + Math.sin(elapsed * 1.6) * 0.008 + ty;
      handGroup.rotation.z = trz;
      handGroup.rotation.x = -0.38 + (duelTremble > 0 ? Math.sin(elapsed * 31.2) * 0.045 * duelTremble : 0);

      // Анимация собственной 3D-руки игрока (вытирание пота + реакция на эмоции)
      const rp = playerHands?.userData?.rightPivot;
      if (rp) {
        let rx = 0.98, ry = -0.56, rz = 0.24;
        let rotX = 0, rotY = 0, rotZ = 0;
        if (handWipeTimer > 0) {
          handWipeTimer = Math.max(0, handWipeTimer - delta);
          const wt = 1 - handWipeTimer / 0.95;
          if (wt < 0.22) {
            const p = wt / 0.22;
            const e = p * p * (3 - 2 * p);
            rx = THREE.MathUtils.lerp(0.98, 0.72, e);
            ry = THREE.MathUtils.lerp(-0.56, 1.32, e);
            rz = THREE.MathUtils.lerp(0.24, 0.08, e);
            rotX = THREE.MathUtils.lerp(0, -0.42, e);
            rotZ = THREE.MathUtils.lerp(0, 0.35, e);
          } else if (wt < 0.72) {
            const p = (wt - 0.22) / 0.50;
            const e = p * p * (3 - 2 * p);
            rx = THREE.MathUtils.lerp(0.72, -1.05, e);
            ry = 1.34 + Math.sin(p * Math.PI) * 0.14;
            rz = 0.04;
            rotX = -0.44;
            rotZ = THREE.MathUtils.lerp(0.35, -0.35, e);
          } else {
            const p = (wt - 0.72) / 0.28;
            const e = p * p * (3 - 2 * p);
            rx = THREE.MathUtils.lerp(-1.05, 0.98, e);
            ry = THREE.MathUtils.lerp(1.32, -0.56, e);
            rz = THREE.MathUtils.lerp(0.06, 0.24, e);
            rotX = THREE.MathUtils.lerp(-0.42, 0, e);
            rotZ = THREE.MathUtils.lerp(-0.35, 0, e);
          }
        } else if (handGestureTimer > 0) {
          handGestureTimer = Math.max(0, handGestureTimer - delta);
          const gt = 1 - handGestureTimer / Math.max(0.1, handGestureDuration);
          const env = Math.sin(Math.min(1, gt) * Math.PI);
          if (handGesture === 'point') {
            const jab = Math.sin(gt * Math.PI * 4) * 0.18 * env;
            rx = THREE.MathUtils.lerp(0.98, 0.28, env);
            ry = THREE.MathUtils.lerp(-0.56, 0.18, env);
            rz = THREE.MathUtils.lerp(0.24, -0.82 - jab, env);
            rotX = -0.38 * env;
          } else if (handGesture === 'shush') {
            rx = THREE.MathUtils.lerp(0.98, 0.08, env);
            ry = THREE.MathUtils.lerp(-0.56, 0.96, env);
            rz = THREE.MathUtils.lerp(0.24, -0.10, env);
            rotX = -0.3 * env;
            rotZ = Math.sin(gt * Math.PI * 3) * 0.08 * env;
          } else if (handGesture === 'facepalm') {
            rx = THREE.MathUtils.lerp(0.98, 0.04, env);
            ry = THREE.MathUtils.lerp(-0.56, 1.15, env);
            rz = THREE.MathUtils.lerp(0.24, 0.22, env);
            rotX = -0.58 * env;
            rotZ = 0.15 * env;
          } else if (handGesture === 'slam') {
            const beat = Math.abs(Math.sin(gt * Math.PI * 3.5));
            rx = THREE.MathUtils.lerp(0.98, 0.62, env);
            ry = -0.56 + (0.48 - beat * 0.72) * env;
            rz = THREE.MathUtils.lerp(0.24, -0.22, env);
            rotX = beat * 0.28 * env;
          } else {
            // wave
            const sw = Math.sin(gt * Math.PI * 5);
            rx = 0.98 + (0.28 + sw * 0.28) * env;
            ry = -0.56 + 1.05 * env;
            rz = 0.24 - 0.12 * env;
            rotZ = sw * 0.36 * env;
          }
        }
        const k = Math.min(1, delta * 22);
        rp.position.x += (rx - rp.position.x) * k;
        rp.position.y += (ry - rp.position.y) * k;
        rp.position.z += (rz - rp.position.z) * k;
        rp.rotation.x += (rotX - rp.rotation.x) * k;
        rp.rotation.y += (rotY - rp.rotation.y) * k;
        rp.rotation.z += (rotZ - rp.rotation.z) * k;
      }

      for (let idx = 0; idx < handMeshes.length; idx++) {
        const mesh = handMeshes[idx];
        const isSel = selectedIds.has(mesh.userData.cardId);
        const isHov = hoveredState.cardId === mesh.userData.cardId;
        const cardJitterY = duelTremble > 0 ? Math.sin(elapsed * 44 + idx * 1.7) * 0.038 * duelTremble : 0;
        const targetY = mesh.userData.baseY + (isSel ? 0.24 : isHov ? 0.1 : 0) + cardJitterY;
        mesh.position.y += (targetY - mesh.position.y) * Math.min(1, delta * 16);
      }

      for (const mesh of duelPickMeshes) {
        mesh.position.y = 0.07 + Math.sin(elapsed * 2.8 + mesh.userData.duelPickIndex) * 0.018;
      }

      for (let i = activeFlights.length - 1; i >= 0; i--) {
        const f = activeFlights[i];
        if (f.delay > 0) {
          f.delay -= delta;
          continue;
        }
        f.progress = Math.min(1, f.progress + delta / f.duration);
        const t = easeOutCubic(f.progress);

        f.mesh.position.lerpVectors(f.from, f.to, t);
        f.mesh.position.y += Math.sin(t * Math.PI) * f.arcHeight;
        f.mesh.rotation.x = THREE.MathUtils.lerp(f.startRotX, f.endRotX, t);
        f.mesh.rotation.z = THREE.MathUtils.lerp(f.startRotZ, f.endRotZ, t);
        const s = THREE.MathUtils.lerp(f.startScale, f.scaleEnd, t);
        f.mesh.scale.setScalar(s);

        if (f.progress >= 1) {
          activeFlights.splice(i, 1);
          if (f.onComplete) f.onComplete();
        }
      }
    },
  };
}
