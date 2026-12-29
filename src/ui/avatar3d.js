// Интерактивный 3D-персонаж для жёлтого главного меню (Three.js)
// Дышит, моргает, поворачивается к курсору/пальцу и вживую меняет кожу, шапку, рубашку, брюки, корону и эмоции
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createFace } from '../entities/face.js';

const FACE_POSE = {
  neutral: { browY: 0.11, browZ: 0.0, eyeY: 1.0, mouthY: -0.11, mouthSX: 0.9, mouthSY: 0.28 },
  smile: { browY: 0.125, browZ: -0.08, eyeY: 0.92, mouthY: -0.105, mouthSX: 1.15, mouthSY: 0.45 },
  laugh: { browY: 0.14, browZ: -0.14, eyeY: 0.45, mouthY: -0.10, mouthSX: 1.38, mouthSY: 0.98 },
  angry: { browY: 0.075, browZ: -0.44, eyeY: 0.62, mouthY: -0.125, mouthSX: 1.1, mouthSY: 0.36 },
  sad: { browY: 0.12, browZ: 0.38, eyeY: 0.72, mouthY: -0.135, mouthSX: 0.85, mouthSY: 0.45 },
  shock: { browY: 0.165, browZ: 0.1, eyeY: 1.4, mouthY: -0.115, mouthSX: 0.62, mouthSY: 1.4 },
  wink: { browY: 0.13, browZ: -0.1, eyeY: 0.95, mouthY: -0.105, mouthSX: 1.15, mouthSY: 0.42 },
  sly: { browY: 0.105, browZ: -0.2, eyeY: 0.65, mouthY: -0.108, mouthSX: 1.05, mouthSY: 0.34 },
  bored: { browY: 0.095, browZ: 0.0, eyeY: 0.56, mouthY: -0.118, mouthSX: 0.78, mouthSY: 0.2 },
  cry: { browY: 0.125, browZ: 0.45, eyeY: 0.58, mouthY: -0.13, mouthSX: 1.08, mouthSY: 0.72 },
  rage: { browY: 0.068, browZ: -0.52, eyeY: 0.54, mouthY: -0.125, mouthSX: 1.3, mouthSY: 0.86 },
  cool: { browY: 0.12, browZ: -0.05, eyeY: 0.9, mouthY: -0.105, mouthSX: 1.1, mouthSY: 0.38 },
  pout: { browY: 0.088, browZ: -0.28, eyeY: 0.75, mouthY: -0.125, mouthSX: 0.62, mouthSY: 0.5 },
  fear: { browY: 0.16, browZ: 0.28, eyeY: 1.35, mouthY: -0.12, mouthSX: 0.74, mouthSY: 1.15 },
};

const EMOTION_META = {
  neutral: { emoji: '😐', clip: 'CharacterArmature|Idle_Neutral',          hx: 0.00, hz: 0.00, amp: 0.00, freq: 0 },
  smile:   { emoji: '😊', clip: 'CharacterArmature|Idle_Neutral',          hx: -0.04, hz: 0.04, amp: 0.02, freq: 3 },
  laugh:   { emoji: '😂', clip: 'CharacterArmature|Wave',          hx: -0.14, hz: 0.05, amp: 0.08, freq: 15 },
  angry:   { emoji: '😠', clip: 'CharacterArmature|Punch_Right',   hx: 0.14, hz: 0.00, amp: 0.04, freq: 18 },
  sad:     { emoji: '😢', clip: 'CharacterArmature|HitRecieve_2',  hx: 0.20, hz: 0.12, amp: 0.02, freq: 4 },
  shock:   { emoji: '😱', clip: 'CharacterArmature|HitRecieve',    hx: -0.18, hz: 0.00, amp: 0.05, freq: 24 },
  wink:    { emoji: '😉', clip: 'CharacterArmature|Wave',          hx: -0.04, hz: 0.12, amp: 0.02, freq: 5 },
  sly:     { emoji: '😏', clip: 'CharacterArmature|Interact',      hx: 0.06, hz: -0.10, amp: 0.02, freq: 4 },
  bored:   { emoji: '😑', clip: 'CharacterArmature|Idle_Neutral',  hx: 0.10, hz: -0.08, amp: 0.01, freq: 2 },
  cry:     { emoji: '😭', clip: 'CharacterArmature|HitRecieve_2',  hx: 0.22, hz: 0.08, amp: 0.05, freq: 12 },
  rage:    { emoji: '😡', clip: 'CharacterArmature|Punch_Left',    hx: 0.18, hz: 0.00, amp: 0.07, freq: 28 },
  cool:    { emoji: '😎', clip: 'CharacterArmature|Wave',          hx: -0.08, hz: -0.07, amp: 0.02, freq: 3 },
  pout:    { emoji: '😒', clip: 'CharacterArmature|Interact',      hx: 0.08, hz: 0.11, amp: 0.02, freq: 5 },
  fear:    { emoji: '😰', clip: 'CharacterArmature|HitRecieve',    hx: -0.12, hz: 0.00, amp: 0.06, freq: 30 },
};

function createLiveFaceOverlay() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    alphaTest: 0.02,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.185, 0.185), mat);
  mesh.renderOrder = 6;

  function draw(emotion, blinkAmt = 0) {
    ctx.clearRect(0, 0, 256, 256);

    const lx = 86;
    const rx = 170;
    const ey = 96;
    const eyeOpen = Math.max(0.08, 1 - blinkAmt * 0.92);

    // Румянец / жар ярости
    if (emotion === 'rage' || emotion === 'angry') {
      ctx.fillStyle = emotion === 'rage' ? 'rgba(220, 40, 40, 0.28)' : 'rgba(220, 60, 40, 0.14)';
      ctx.beginPath();
      ctx.arc(128, 122, 108, 0, Math.PI * 2);
      ctx.fill();
    } else if (emotion === 'smile' || emotion === 'laugh') {
      ctx.fillStyle = 'rgba(255, 110, 120, 0.22)';
      ctx.beginPath(); ctx.ellipse(58, 146, 22, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(198, 146, 22, 13, 0, 0, Math.PI * 2); ctx.fill();
    }

    // ── БРОВИ ──
    ctx.strokeStyle = '#1b1412';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    function brow(cx, cy, tilt, arch = 0) {
      ctx.beginPath();
      ctx.moveTo(cx - 26, cy - tilt);
      ctx.quadraticCurveTo(cx, cy - arch, cx + 26, cy + tilt);
      ctx.stroke();
    }
    if (emotion === 'angry')      { brow(lx, 58, 14, -4); brow(rx, 58, -14, -4); }
    else if (emotion === 'rage')  { brow(lx, 54, 20, -6); brow(rx, 54, -20, -6); }
    else if (emotion === 'sad')   { brow(lx, 62, -13, 4); brow(rx, 62, 13, 4); }
    else if (emotion === 'cry')   { brow(lx, 60, -16, 6); brow(rx, 60, 16, 6); }
    else if (emotion === 'shock') { brow(lx, 42, -3, 14); brow(rx, 42, 3, 14); }
    else if (emotion === 'fear')  { brow(lx, 46, -11, 10); brow(rx, 46, 11, 10); }
    else if (emotion === 'sly')   { brow(lx, 60, 8, 2); brow(rx, 48, -6, 12); }
    else if (emotion === 'wink')  { brow(lx, 64, 5, 2); brow(rx, 52, -4, 10); }
    else if (emotion === 'bored') { brow(lx, 66, 0, -2); brow(rx, 66, 0, -2); }
    else if (emotion === 'pout')  { brow(lx, 62, 11, -2); brow(rx, 62, -11, -2); }
    else if (emotion === 'laugh') { brow(lx, 48, -4, 10); brow(rx, 48, 4, 10); }
    else if (emotion === 'smile') { brow(lx, 54, -2, 8); brow(rx, 54, 2, 8); }
    else                          { brow(lx, 58, 0, 3); brow(rx, 58, 0, 3); }

    // ── ГЛАЗА ──
    function drawNormalEye(cx, cy, rY = 18, pupilR = 9, pupilDy = 0) {
      const h = Math.max(3, rY * eyeOpen);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(cx, cy, 18, h, 0, 0, Math.PI * 2); ctx.fill();
      if (h > 6) {
        ctx.fillStyle = '#111218';
        ctx.beginPath(); ctx.arc(cx, cy + pupilDy, Math.min(pupilR, h * 0.8), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(cx + 4, cy + pupilDy - 4, 3.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = '#1b1412';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(cx, cy, 18, h, 0, 0, Math.PI * 2); ctx.stroke();
    }

    if (emotion === 'cool') {
      // Тёмные солнцезащитные очки
      ctx.fillStyle = '#0c0e14';
      ctx.strokeStyle = '#f6c90e';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.roundRect(50, 74, 68, 44, 10); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(138, 74, 68, 44, 10); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(118, 90); ctx.lineTo(138, 90); ctx.stroke();
      // Блики на линзах
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(64, 106); ctx.lineTo(84, 82); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(152, 106); ctx.lineTo(172, 82); ctx.stroke();
    } else if (emotion === 'laugh') {
      // Весёлые сощуренные дуги ^ ^
      ctx.strokeStyle = '#1b1412';
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(lx, ey + 6, 17, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      ctx.beginPath(); ctx.arc(rx, ey + 6, 17, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
    } else if (emotion === 'wink') {
      ctx.strokeStyle = '#1b1412';
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(lx - 17, ey + 2); ctx.quadraticCurveTo(lx, ey - 10, lx + 17, ey + 2); ctx.stroke();
      drawNormalEye(rx, ey, 19, 10, 0);
    } else if (emotion === 'cry') {
      ctx.strokeStyle = '#1b1412';
      ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(lx - 16, ey); ctx.lineTo(lx + 16, ey + 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(rx - 16, ey + 6); ctx.lineTo(rx + 16, ey); ctx.stroke();
      // Слёзы
      ctx.fillStyle = '#4ecbff';
      ctx.fillRect(lx - 8, ey + 8, 14, 54);
      ctx.fillRect(rx - 6, ey + 8, 14, 54);
      ctx.beginPath(); ctx.arc(lx - 1, ey + 64, 9, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(rx + 1, ey + 64, 9, 0, Math.PI * 2); ctx.fill();
    } else if (emotion === 'shock' || emotion === 'fear') {
      drawNormalEye(lx, ey, 24, 6, 0);
      drawNormalEye(rx, ey, 24, 6, 0);
      if (emotion === 'fear') {
        // Капля пота на виске
        ctx.fillStyle = '#58d5ff';
        ctx.beginPath(); ctx.moveTo(212, 52); ctx.quadraticCurveTo(228, 86, 212, 92); ctx.quadraticCurveTo(196, 86, 212, 52); ctx.fill();
      }
    } else if (emotion === 'bored') {
      drawNormalEye(lx, ey, 11, 8, 2);
      drawNormalEye(rx, ey, 11, 8, 2);
    } else if (emotion === 'sly') {
      drawNormalEye(lx, ey, 13, 9, -2);
      drawNormalEye(rx, ey, 13, 9, -2);
    } else if (emotion === 'angry' || emotion === 'rage') {
      drawNormalEye(lx, ey, 14, 8, 1);
      drawNormalEye(rx, ey, 14, 8, 1);
    } else if (emotion === 'sad') {
      drawNormalEye(lx, ey, 16, 9, 3);
      drawNormalEye(rx, ey, 16, 9, 3);
      ctx.fillStyle = '#5fd0ff';
      ctx.beginPath(); ctx.ellipse(lx - 12, ey + 24, 6, 10, 0.2, 0, Math.PI * 2); ctx.fill();
    } else {
      drawNormalEye(lx, ey, 18, 9, 0);
      drawNormalEye(rx, ey, 18, 9, 0);
    }

    // ── РОТ ──
    const my = 176;
    ctx.strokeStyle = '#1b1412';
    ctx.fillStyle = '#6b1620';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    if (emotion === 'laugh') {
      ctx.beginPath(); ctx.arc(128, my - 10, 42, 0.08, Math.PI - 0.08); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(92, my - 8, 72, 12);
    } else if (emotion === 'smile' || emotion === 'cool') {
      ctx.beginPath(); ctx.arc(128, my - 16, 36, 0.25, Math.PI - 0.25); ctx.stroke();
    } else if (emotion === 'wink' || emotion === 'sly') {
      ctx.beginPath(); ctx.moveTo(96, my + 2); ctx.quadraticCurveTo(132, my + 20, 162, my - 12); ctx.stroke();
    } else if (emotion === 'shock') {
      ctx.fillStyle = '#3b0e16';
      ctx.beginPath(); ctx.ellipse(128, my + 4, 24, 34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (emotion === 'fear') {
      ctx.fillStyle = '#3b0e16';
      ctx.beginPath(); ctx.roundRect(96, my - 12, 64, 30, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(102, my - 8, 52, 8);
      ctx.fillRect(102, my + 6, 52, 8);
    } else if (emotion === 'angry') {
      ctx.beginPath(); ctx.moveTo(96, my + 12); ctx.quadraticCurveTo(128, my - 14, 160, my + 12); ctx.stroke();
    } else if (emotion === 'rage') {
      ctx.fillStyle = '#5c0c10';
      ctx.beginPath(); ctx.roundRect(86, my - 10, 84, 34, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(92, my - 6, 72, 9);
      ctx.fillRect(92, my + 10, 72, 9);
    } else if (emotion === 'sad') {
      ctx.beginPath(); ctx.arc(128, my + 28, 32, Math.PI + 0.35, -0.35); ctx.stroke();
    } else if (emotion === 'cry') {
      ctx.fillStyle = '#4a121b';
      ctx.beginPath(); ctx.arc(128, my + 24, 34, Math.PI + 0.15, -0.15); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (emotion === 'pout') {
      ctx.beginPath(); ctx.moveTo(106, my + 6); ctx.quadraticCurveTo(128, my - 8, 150, my + 6); ctx.stroke();
    } else if (emotion === 'bored') {
      ctx.beginPath(); ctx.moveTo(100, my + 2); ctx.lineTo(156, my + 2); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(104, my); ctx.quadraticCurveTo(128, my + 8, 152, my); ctx.stroke();
    }

    tex.needsUpdate = true;
  }

  draw('smile', 0);
  return { mesh, draw };
}

function createMenuEmojiBadge() {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.position.set(0.56, 2.02, 0.2);
  sprite.scale.set(0.56, 0.56, 1);
  sprite.renderOrder = 10;

  function setEmoji(emoji) {
    ctx.clearRect(0, 0, 160, 160);
    ctx.fillStyle = 'rgba(18, 20, 26, 0.9)';
    ctx.strokeStyle = '#f6c90e';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(80, 80, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = '76px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 80, 86);
    tex.needsUpdate = true;
  }
  setEmoji('😊');
  return { sprite, setEmoji };
}

export function createMenuAvatar3D(container) {
  if (!container) return null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const canvas = renderer.domElement;
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvas.style.touchAction = 'none';
  container.innerHTML = '';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
  camera.position.set(0, 1.25, 4.45);
  camera.lookAt(0, 1.05, 0);

  // Мягкий студийный свет под жёлтый фон
  scene.add(new THREE.HemisphereLight(0xfff7e0, 0x3b2c1a, 1.15));
  const key = new THREE.DirectionalLight(0xffffff, 1.85);
  key.position.set(2.4, 4.2, 3.6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffd452, 1.0);
  rim.position.set(-2.6, 2.5, -2.2);
  scene.add(rim);

  // Подиум под персонажем
  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(0.82, 0.92, 0.12, 32),
    new THREE.MeshStandardMaterial({ color: 0x151518, roughness: 0.45, metalness: 0.25 })
  );
  ped.position.y = -0.06;
  scene.add(ped);
  const pedRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.84, 0.022, 8, 40),
    new THREE.MeshStandardMaterial({ color: 0xf6c90e, roughness: 0.3, metalness: 0.5 })
  );
  pedRing.rotation.x = Math.PI / 2;
  pedRing.position.y = 0.0;
  scene.add(pedRing);

  const charRoot = new THREE.Group();
  scene.add(charRoot);

  // Материалы (динамически перекрашиваются)
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd4ab8c, roughness: 0.58, metalness: 0.02 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x24334b, roughness: 0.68, metalness: 0.06 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x17191f, roughness: 0.72, metalness: 0.05 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xf0eadf, roughness: 0.75 });
  const tieMat = new THREE.MeshStandardMaterial({ color: 0x9b222d, roughness: 0.55 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111114, roughness: 0.35, metalness: 0.2 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1513, roughness: 0.55 });
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xfaf7f0, roughness: 0.18 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x111115, roughness: 0.12, metalness: 0.35 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x5c1d22, roughness: 0.45 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x18171a, roughness: 0.66, metalness: 0.08 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xb2222c, roughness: 0.5 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd447, roughness: 0.24, metalness: 0.78 });

  // Ноги и ботинки
  [-0.17, 0.17].forEach((x) => {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.54, 6, 12), pantsMat);
    leg.position.set(x, 0.42, 0);
    charRoot.add(leg);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.34), shoeMat);
    shoe.position.set(x, 0.06, 0.06);
    charRoot.add(shoe);
  });

  // Торс / пиджак + лацканы + галстук
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 1.05;
  charRoot.add(bodyGroup);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.31, 0.76, 20), shirtMat);
  torso.scale.set(1.16, 1, 0.72);
  bodyGroup.add(torso);

  const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.62, 6, 14), shirtMat);
  shoulders.rotation.z = Math.PI / 2;
  shoulders.position.y = 0.28;
  bodyGroup.add(shoulders);

  const shirtFront = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.38, 4), collarMat);
  shirtFront.rotation.x = Math.PI;
  shirtFront.rotation.y = Math.PI / 4;
  shirtFront.position.set(0, 0.22, 0.24);
  shirtFront.scale.set(0.95, 1, 0.25);
  bodyGroup.add(shirtFront);

  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.32, 0.03), tieMat);
  tie.position.set(0, 0.15, 0.27);
  bodyGroup.add(tie);

  // Руки
  [-1, 1].forEach((s) => {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.44, 6, 12), shirtMat);
    arm.position.set(s * 0.46, 0.04, 0.02);
    arm.rotation.z = s * 0.16;
    bodyGroup.add(arm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), skinMat);
    hand.position.set(s * 0.52, -0.22, 0.05);
    bodyGroup.add(hand);
  });

  // Голова (скулы, подбородок, шея, уши, естественный нос)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.72, 0.02);
  charRoot.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.22, 14), skinMat);
  neck.position.y = -0.28;
  headGroup.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.29, 26, 20), skinMat);
  skull.scale.set(0.94, 1.04, 0.96);
  headGroup.add(skull);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 14), skinMat);
  jaw.scale.set(0.96, 0.72, 0.88);
  jaw.position.set(0, -0.15, 0.05);
  headGroup.add(jaw);

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), skinMat);
  noseTip.position.set(0, -0.02, 0.295);
  noseTip.scale.set(0.9, 0.82, 1.15);
  headGroup.add(noseTip);
  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.08, 4, 8), skinMat);
  noseBridge.position.set(0, 0.025, 0.27);
  noseBridge.rotation.x = -0.22;
  headGroup.add(noseBridge);

  [-0.27, 0.27].forEach((x) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 10), skinMat);
    ear.position.set(x, -0.01, -0.02);
    ear.scale.set(0.65, 1.15, 0.8);
    headGroup.add(ear);
  });

  // Волосы (под шапкой и без неё)
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.298, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    darkMat
  );
  hair.position.set(0, 0.03, -0.02);
  hair.scale.set(0.95, 0.96, 0.95);
  headGroup.add(hair);

  // Живые глаза с бликами
  const eyeGeo = new THREE.SphereGeometry(0.044, 12, 10);
  const pupilGeo = new THREE.SphereGeometry(0.024, 10, 8);
  const glintGeo = new THREE.SphereGeometry(0.008, 6, 6);

  function makeEye(x) {
    const eg = new THREE.Group();
    eg.position.set(x, 0.035, 0.25);
    eg.add(new THREE.Mesh(eyeGeo, scleraMat));
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.z = 0.026;
    eg.add(pupil);
    const glint = new THREE.Mesh(glintGeo, glintMat);
    glint.position.set(0.012, 0.012, 0.045);
    eg.add(glint);
    headGroup.add(eg);
    return eg;
  }
  const leftEye = makeEye(-0.095);
  const rightEye = makeEye(0.095);

  // Скруглённые брови
  const browGeo = new THREE.CapsuleGeometry(0.016, 0.095, 4, 8);
  const leftBrow = new THREE.Mesh(browGeo, darkMat);
  leftBrow.rotation.z = Math.PI / 2;
  leftBrow.position.set(-0.095, 0.11, 0.26);
  headGroup.add(leftBrow);
  const rightBrow = new THREE.Mesh(browGeo, darkMat);
  rightBrow.rotation.z = Math.PI / 2;
  rightBrow.position.set(0.095, 0.11, 0.26);
  headGroup.add(rightBrow);

  // Рот
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), mouthMat);
  mouth.position.set(0, -0.11, 0.258);
  mouth.scale.set(0.9, 0.28, 0.35);
  headGroup.add(mouth);

  // Очки (для эмоции😎 «Кайф»)
  const glasses = new THREE.Group();
  const lensGeo = new THREE.BoxGeometry(0.115, 0.065, 0.02);
  const glMat = new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.1, metalness: 0.85 });
  const glL = new THREE.Mesh(lensGeo, glMat);
  glL.position.set(-0.095, 0.036, 0.295);
  const glR = new THREE.Mesh(lensGeo, glMat);
  glR.position.set(0.095, 0.036, 0.295);
  const glBridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.016, 0.018), glMat);
  glBridge.position.set(0, 0.042, 0.295);
  glasses.add(glL, glR, glBridge);
  glasses.visible = false;
  headGroup.add(glasses);

  // Шляпы (5 стилей + Prime-корона)
  const hatHolder = new THREE.Group();
  headGroup.add(hatHolder);

  function buildHat(style, isPrime) {
    while (hatHolder.children.length) hatHolder.remove(hatHolder.children[0]);
    if (style === 'fedora') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.036, 28), hatMat);
      brim.position.y = 0.22;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 0.26, 24), hatMat);
      crown.position.y = 0.35;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.272, 0.274, 0.05, 24), bandMat);
      band.position.y = 0.265;
      hatHolder.add(brim, crown, band);
    } else if (style === 'bowler') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.40, 0.04, 28), hatMat);
      brim.position.y = 0.22;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.27, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), hatMat);
      dome.position.y = 0.23;
      hatHolder.add(brim, dome);
    } else if (style === 'cap') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.29, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), hatMat);
      dome.scale.set(1, 0.72, 1.08);
      dome.position.y = 0.19;
      const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.24, 0.028, 16, 1, false, -Math.PI * 0.4, Math.PI * 0.8), hatMat);
      visor.position.set(0, 0.19, 0.19);
      hatHolder.add(dome, visor);
    } else if (style === 'tophat') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.42, 0.04, 28), hatMat);
      brim.position.y = 0.22;
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.23, 0.44, 24), hatMat);
      cyl.position.y = 0.44;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.238, 0.235, 0.06, 24), goldMat);
      band.position.y = 0.26;
      hatHolder.add(brim, cyl, band);
    }

    if (isPrime) {
      const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.09, 6), goldMat);
      crownBase.position.set(style === 'none' ? 0 : 0.22, style === 'tophat' ? 0.66 : style === 'none' ? 0.33 : 0.44, 0.02);
      crownBase.rotation.z = style === 'none' ? 0 : -0.28;
      hatHolder.add(crownBase);
    }
  }

  let currentFace = 'smile';
  let targetRotY = 0;
  let rotY = 0;
  let rafId = null;
  let paused = false;
  let lastAvatarSig = '';
  let blinkTimer = 2.6;
  let blinkAmt = 0;

  function resize() {
    const w = container.clientWidth || 260;
    const h = container.clientHeight || 280;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  container.addEventListener('pointermove', (e) => {
    const r = container.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
    targetRotY = nx * 0.55;
  });
  container.addEventListener('pointerleave', () => { targetRotY = 0; });

  const gltfLoader = new GLTFLoader();
  let glbHolder = new THREE.Group();
  charRoot.add(glbHolder);
  const emojiBadge = createMenuEmojiBadge();
  emojiBadge.sprite.visible = false;
  charRoot.add(emojiBadge.sprite);
  const liveFace = createLiveFaceOverlay();
  liveFace.mesh.visible = false;
  scene.add(liveFace.mesh);
  let badgePop = 0;
  let glbHeadBone = null;
  let face = null;
  let glbHeadBaseRot = { x: 0, y: 0, z: 0 };
  let lastFaceDrawKey = '';
  const _headWPos = new THREE.Vector3();
  const _headWQuat = new THREE.Quaternion();
  const _faceFwd = new THREE.Vector3();
  let glbMixer = null;
  let glbActions = new Map();
  let glbCurrentAction = null;
  let glbOneShot = 0;
  let loadedModelKey = '';

  function playAvatarAction(name, once = false) {
    if (!glbMixer) return;
    const act = glbActions.get(name) || glbActions.get('CharacterArmature|Idle_Neutral');
    if (!act || glbCurrentAction === act) return;
    const prev = glbCurrentAction;
    act.reset();
    act.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
    act.fadeIn(0.2).play();
    if (prev) prev.fadeOut(0.2);
    glbCurrentAction = act;
  }

  function loadAvatarModel(isPrime) {
    const key = isPrime ? 'king' : 'casual';
    if (key === loadedModelKey) return;
    loadedModelKey = key;
    const url = isPrime ? './src/assets/models/king.glb' : './src/assets/models/casual.glb';
    gltfLoader.load(
      url,
      (gltf) => {
        if (key !== loadedModelKey) return;
        while (glbHolder.children.length) glbHolder.remove(glbHolder.children[0]);
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const scale = size.y > 0.001 ? 1.92 / size.y : 1;
        model.scale.setScalar(scale);
        box.setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        model.position.set(-center.x, -box.min.y, -center.z);
        glbHeadBone = null;
        model.traverse((n) => {
          if ((n.isBone || n.type === 'Bone') && n.name === 'Head') {
            glbHeadBone = n;
            glbHeadBaseRot = { x: n.rotation.x, y: n.rotation.y, z: n.rotation.z };
          }
          if (n.isMesh && n.material) {
            const mats = Array.isArray(n.material) ? n.material : [n.material];
            if (mats.length === 1 && (mats[0].name === 'Eye' || mats[0].name === 'Eyebrows')) {
              n.visible = false;
            }
          }
        });
        glbHolder.add(model);
        face = createFace(model, glbHeadBone);
        dress();
        liveFace.draw(currentFace, 0);
        lastFaceDrawKey = '';
        // Прячем запасную процедурную модель
        bodyGroup.visible = false;
        headGroup.visible = false;
        charRoot.children.forEach((child) => {
          if (child !== glbHolder && child !== bodyGroup && child !== headGroup && child !== emojiBadge.sprite) {
            child.visible = false;
          }
        });
        if (gltf.animations?.length) {
          glbMixer = new THREE.AnimationMixer(model);
          glbActions = new Map();
          for (const clip of gltf.animations) {
            glbActions.set(clip.name, glbMixer.clipAction(clip));
          }
          glbCurrentAction = null;
          playAvatarAction('CharacterArmature|Idle_Neutral', false);
        }
      },
      undefined,
      () => {}
    );
  }

  const clock = new THREE.Clock();
  function animate() {
    if (paused) return;
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    rotY += (targetRotY - rotY) * Math.min(1, dt * 6);
    charRoot.rotation.y = rotY + Math.sin(t * 0.9) * 0.08;
    bodyGroup.position.y = 1.05 + Math.sin(t * 1.9) * 0.015;
    headGroup.position.y = 1.72 + Math.sin(t * 1.9 - 0.5) * 0.016;

    // Натуральное моргание
    blinkTimer -= dt;
    if (blinkTimer <= 0) {
      blinkAmt = 1;
      blinkTimer = 2.4 + Math.random() * 2.8;
    }
    if (blinkAmt > 0) blinkAmt = Math.max(0, blinkAmt - dt * 7.5);
    const pose = FACE_POSE[currentFace] || FACE_POSE.neutral;
    const eyeScale = Math.max(0.1, pose.eyeY * (1 - blinkAmt * 0.9));

    leftEye.scale.y = currentFace === 'wink' ? 0.12 : eyeScale;
    rightEye.scale.y = eyeScale;
    leftBrow.position.y = pose.browY;
    rightBrow.position.y = pose.browY;
    leftBrow.rotation.z = Math.PI / 2 + pose.browZ;
    rightBrow.rotation.z = Math.PI / 2 - pose.browZ;
    mouth.position.y = pose.mouthY;
    mouth.scale.set(pose.mouthSX, pose.mouthSY, 0.35);
    glasses.visible = currentFace === 'cool';

    // Живая реакция головы и рта под выбранную эмоцию
    if (currentFace === 'laugh') {
      headGroup.rotation.x = -0.08 + Math.sin(t * 14) * 0.05;
      headGroup.rotation.z = 0.05;
      mouthMat.color.setHex(0x8a1c28);
    } else if (currentFace === 'rage' || currentFace === 'angry') {
      headGroup.rotation.x = 0.12;
      headGroup.rotation.z = Math.sin(t * 28) * (currentFace === 'rage' ? 0.045 : 0.015);
      mouthMat.color.setHex(0x661010);
    } else if (currentFace === 'sad' || currentFace === 'cry') {
      headGroup.rotation.x = 0.18;
      headGroup.rotation.z = 0.1 + (currentFace === 'cry' ? Math.sin(t * 10) * 0.025 : 0);
      mouthMat.color.setHex(0x3f242c);
    } else if (currentFace === 'shock' || currentFace === 'fear') {
      headGroup.rotation.x = -0.14;
      headGroup.rotation.z = currentFace === 'fear' ? Math.sin(t * 32) * 0.03 : 0;
      mouthMat.color.setHex(0x2f1116);
    } else if (currentFace === 'sly' || currentFace === 'wink') {
      headGroup.rotation.x = 0.04;
      headGroup.rotation.z = 0.09;
      mouthMat.color.setHex(0x5c1d22);
    } else if (currentFace === 'bored') {
      headGroup.rotation.x = 0.06;
      headGroup.rotation.z = -0.06;
      mouthMat.color.setHex(0x4a2a28);
    } else {
      headGroup.rotation.x = 0;
      headGroup.rotation.z = 0;
      mouthMat.color.setHex(0x5c1d22);
    }

    if (glbMixer) {
      glbMixer.update(dt);
      if (glbOneShot > 0) {
        glbOneShot -= dt;
        if (glbOneShot <= 0) playAvatarAction('CharacterArmature|Idle_Neutral', false);
      }
    }
    const em = EMOTION_META[currentFace] || EMOTION_META.neutral;
    if (glbHeadBone) {
      // Абсолютное вращение от базового угла (НИКОГДА не +=, чтобы голова не крутилась на 360°)
      const shake = em.amp > 0 ? Math.sin(t * em.freq) * em.amp : 0;
      const hx = THREE.MathUtils.clamp(em.hx + shake * 0.35, -0.22, 0.24);
      const hz = THREE.MathUtils.clamp(em.hz + shake * 0.75, -0.18, 0.18);
      glbHeadBone.rotation.x = glbHeadBaseRot.x + hx;
      glbHeadBone.rotation.z = glbHeadBaseRot.z + hz;
      // Плотно прижимаем лицо прямо к поверхности кожи внутри волос и бороды
      glbHeadBone.updateWorldMatrix(true, false);
      glbHeadBone.getWorldPosition(_headWPos);
      glbHeadBone.getWorldQuaternion(_headWQuat);
      _faceFwd.set(0, 0, 0.156).applyQuaternion(_headWQuat);
      liveFace.mesh.position.copy(_headWPos).add(_faceFwd);
      liveFace.mesh.position.y += 0.095;
      liveFace.mesh.quaternion.copy(_headWQuat);
      if (!face) {
        const bKey = `${currentFace}|${Math.round(blinkAmt * 6)}`;
        if (bKey !== lastFaceDrawKey) {
          lastFaceDrawKey = bKey;
          liveFace.draw(currentFace, blinkAmt);
        }
      }
    }
    face?.update(currentFace, 0, t, dt);
    if (badgePop > 0) badgePop = Math.max(0, badgePop - dt * 4.2);
    renderer.render(scene, camera);
  }

  // Цвета и шапка из настроек переносятся на GLB-модель
  let look = null;
  function dress() {
    if (!look) return;
    const { avatar, isPrime } = look;
    const colors = { Skin: avatar.skin, Skin_Darker: avatar.skin, [isPrime ? 'Blue' : 'LightBrown']: avatar.shirt, [isPrime ? 'DarkBrown' : 'LightBlue']: avatar.pants };
    glbHolder.traverse((m) => {
      const hex = m.isMesh && m.material && colors[m.material.name];
      if (!hex) return;
      m.material.color.set(hex);
      if (m.material.name === 'Skin_Darker') m.material.color.multiplyScalar(0.75);
    });
    if (!face) return;
    face.root.add(hatHolder);
    hatHolder.visible = !isPrime; // у короля своя корона
    const k = face.size * 0.85;
    hatHolder.scale.setScalar(k);
    hatHolder.position.set(0, face.top - 0.34 * k, 0);
  }

  function update(avatar, isPrime = false) {
    if (!avatar) return;
    const sig = `${avatar.skin}|${avatar.shirt}|${avatar.pants}|${avatar.hat}|${avatar.face}|${isPrime}`;
    if (sig === lastAvatarSig) return;
    lastAvatarSig = sig;
    look = { avatar, isPrime };
    if (avatar.skin) skinMat.color.set(avatar.skin);
    if (avatar.shirt) shirtMat.color.set(avatar.shirt);
    if (avatar.pants) pantsMat.color.set(avatar.pants);
    currentFace = avatar.face || 'smile';
    buildHat(avatar.hat || 'fedora', Boolean(isPrime));
    glbHolder.visible = true;
    loadAvatarModel(Boolean(isPrime));
    dress();
    const em = EMOTION_META[currentFace] || EMOTION_META.neutral;
    liveFace.draw(currentFace, 0);
    lastFaceDrawKey = '';
    badgePop = 1;
    if (glbMixer) {
      const isLoop = em.clip === 'CharacterArmature|Idle_Neutral';
      playAvatarAction(/Wave|Interact/.test(em.clip) ? em.clip : 'CharacterArmature|Idle_Neutral', !isLoop);
      glbOneShot = isLoop ? 0 : 1.5;
    }
  }

  function pause() {
    paused = true;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  }
  function resume() {
    if (!paused) return;
    paused = false;
    resize();
    clock.getDelta();
    animate();
  }

  animate();
  return { update, pause, resume, resize };
}
