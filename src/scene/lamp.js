// Тема 1.2.2: Лампа (сфокусирована на столе, в Дуэли — красноватая и крутится) + рандомные полицейские мигалки
import * as THREE from 'three';

const WARM_COLOR = new THREE.Color(0xffd28e);
const DUEL_COLOR = new THREE.Color(0xff3b3b);
const POLICE_BLUE = 0x0a38ff;
const POLICE_RED = 0xff0f24;

// 7 коротких паттернов полицейской мигалки (каждый шаг: [длительность_сек, синий_0..1, красный_0..1])
const STROBE_PATTERNS = [
  // 1. Двойная красная
  [[0.11, 0, 1], [0.09, 0, 0], [0.11, 0, 1], [0.22, 0, 0]],
  // 2. Двойная синяя
  [[0.11, 1, 0], [0.09, 0, 0], [0.11, 1, 0], [0.22, 0, 0]],
  // 3. Классический перехлёст (К-С-К-С)
  [[0.14, 0, 1], [0.14, 1, 0], [0.14, 0, 1], [0.14, 1, 0]],
  // 4. Тройная вспышка обеими быстро
  [[0.09, 1, 1], [0.07, 0, 0], [0.09, 1, 1], [0.07, 0, 0], [0.09, 1, 1], [0.28, 0, 0]],
  // 5. Длинный красный -> короткий синий
  [[0.28, 0, 1], [0.08, 0, 0], [0.1, 1, 0], [0.16, 0, 0]],
  // 6. Оба вместе плавной волной и резкое гашение
  [[0.2, 0.45, 0.45], [0.22, 1, 1], [0.26, 0, 0]],
  // 7. Тревожная пауза в темноте
  [[0.38, 0, 0]],
];

function createDustMap() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

export function createLamp(scene, initialPreset) {
  const dustMap = createDustMap();
  const pivot = new THREE.Group();
  pivot.name = 'lamp_pivot';
  pivot.position.set(0, 6.0, 0);

  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 1.7, 8),
    new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 })
  );
  cord.position.y = -0.85;
  pivot.add(cord);

  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.9, 0.52, 32, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x1f2b26,
      roughness: 0.45,
      metalness: 0.6,
      side: THREE.DoubleSide,
    })
  );
  shade.position.y = -1.82;
  pivot.add(shade);

  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe4b5 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), bulbMat);
  bulb.position.y = -1.98;
  pivot.add(bulb);

  // Суженные углы: свет в основном ложится на стол, а не на игроков
  const NORMAL_ANGLE = Math.PI * 0.34;
  const DUEL_ANGLE = Math.PI * 0.21;
  const spotLight = new THREE.SpotLight(WARM_COLOR.getHex(), 68, 18, NORMAL_ANGLE, 0.44, 1.35);
  spotLight.position.set(0, -2.0, 0);
  spotLight.target.position.set(0, -6.0, 0);
  spotLight.castShadow = initialPreset.shadows;
  spotLight.shadow.mapSize.set(initialPreset.shadowMapSize, initialPreset.shadowMapSize);
  spotLight.shadow.bias = -0.0005;
  pivot.add(spotLight);
  pivot.add(spotLight.target);

  const fillLight = new THREE.HemisphereLight(0xa4b0bf, 0x241a13, 0.42);
  scene.add(fillLight);

  const coneGeo = new THREE.ConeGeometry(3.4, 4.3, 32, 1, true);
  const coneMat = new THREE.MeshBasicMaterial({
    color: WARM_COLOR.getHex(),
    transparent: true,
    opacity: 0.04,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const lightCone = new THREE.Mesh(coneGeo, coneMat);
  lightCone.position.y = -4.1;
  lightCone.visible = initialPreset.volumetricCone;
  pivot.add(lightCone);

  scene.add(pivot);

  // Боковые полицейские прожекторы (бьют прямо на соперника в Дуэли)
  const duelTarget = new THREE.Object3D();
  duelTarget.position.set(0, 0.88, -2.48);
  scene.add(duelTarget);

  const duelBlueSpot = new THREE.SpotLight(POLICE_BLUE, 0, 5.8, Math.PI * 0.23, 0.52, 1.3);
  duelBlueSpot.position.set(-2.05, 1.25, -1.6);
  duelBlueSpot.target = duelTarget;
  scene.add(duelBlueSpot);

  const duelRedSpot = new THREE.SpotLight(POLICE_RED, 0, 5.8, Math.PI * 0.23, 0.52, 1.3);
  duelRedSpot.position.set(2.05, 1.25, -1.6);
  duelRedSpot.target = duelTarget;
  scene.add(duelRedSpot);

  let dustPoints = null;
  let dustSpeeds = null;

  function rebuildDust(count) {
    if (dustPoints) {
      scene.remove(dustPoints);
      dustPoints.geometry.dispose();
      dustPoints.material.dispose();
      dustPoints = null;
      dustSpeeds = null;
    }
    if (count <= 0) return;

    const positions = new Float32Array(count * 3);
    dustSpeeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = Math.random() * 1.9;
      const a = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = 0.25 + Math.random() * 3.5;
      positions[i * 3 + 2] = Math.sin(a) * r;
      dustSpeeds[i] = 0.08 + Math.random() * 0.14;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      map: dustMap,
      color: WARM_COLOR.getHex(),
      size: 0.04,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    dustPoints = new THREE.Points(geo, mat);
    scene.add(dustPoints);
  }

  rebuildDust(initialPreset.dustCount);

  let duelMode = false;
  let duelBlend = 0;
  let bumpTimer = 0;
  const BUMP_DURATION = 4.2;
  const sideOffset = new THREE.Vector3(2.0, 0, 0.85);

  // Состояние рандомного полицейского стробоскопа
  let patternIdx = 0;
  let stepIdx = 0;
  let stepElapsed = 0;
  let blueVal = 0;
  let redVal = 0;

  function pickNextPattern() {
    let next = Math.floor(Math.random() * STROBE_PATTERNS.length);
    if (next === patternIdx && STROBE_PATTERNS.length > 1) {
      next = (next + 1) % STROBE_PATTERNS.length;
    }
    patternIdx = next;
    stepIdx = 0;
    stepElapsed = 0;
  }

  return {
    applyQuality(preset) {
      spotLight.castShadow = preset.shadows;
      if (spotLight.shadow.mapSize.x !== preset.shadowMapSize) {
        spotLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
        if (spotLight.shadow.map) {
          spotLight.shadow.map.dispose();
          spotLight.shadow.map = null;
        }
      }
      lightCone.visible = preset.volumetricCone;
      rebuildDust(preset.dustCount);
    },

    setDuelMode(enabled) {
      if (enabled && !duelMode) {
        pickNextPattern();
      }
      duelMode = enabled;
    },

    setDuelTargetPosition(pos) {
      if (!pos) return;
      duelTarget.position.set(pos.x, 0.88, pos.z);
      const toCenter = new THREE.Vector3(-pos.x, 0, -pos.z).normalize();
      const perp = new THREE.Vector3(-toCenter.z, 0, toCenter.x);
      duelBlueSpot.position.set(
        pos.x + toCenter.x * 0.9 - perp.x * sideOffset.x,
        1.15,
        pos.z + toCenter.z * 0.9 - perp.z * sideOffset.x
      );
      duelRedSpot.position.set(
        pos.x + toCenter.x * 0.9 + perp.x * sideOffset.x,
        1.15,
        pos.z + toCenter.z * 0.9 + perp.z * sideOffset.x
      );
    },

    triggerBump() {
      bumpTimer = BUMP_DURATION;
    },
    isBumped() {
      return bumpTimer > 0;
    },
    update(elapsed, delta) {
      const targetBlend = duelMode ? 1 : 0;
      duelBlend += (targetBlend - duelBlend) * Math.min(1, delta * 3.5);

      if (bumpTimer > 0) bumpTimer = Math.max(0, bumpTimer - delta);
      const bumpRatio = bumpTimer / BUMP_DURATION;
      const bumpEase = bumpRatio * bumpRatio;
      const swingAmp = 0.025 + duelBlend * 0.068 + bumpEase * 0.42;
      const swingSpeed = 1.05 + duelBlend * 1.65 + bumpEase * 3.1;
      pivot.rotation.z = Math.sin(elapsed * swingSpeed) * swingAmp;
      pivot.rotation.x = Math.cos(elapsed * swingSpeed * 0.85) * (swingAmp * 0.86);
      pivot.rotation.y = bumpTimer > 0 ? Math.sin(elapsed * 5.2) * bumpEase * 2.8 : 0;

      const currentColor = WARM_COLOR.clone().lerp(DUEL_COLOR, duelBlend);
      spotLight.color.copy(currentColor);
      coneMat.color.copy(currentColor);
      bulbMat.color.copy(currentColor);

      spotLight.angle = THREE.MathUtils.lerp(NORMAL_ANGLE, DUEL_ANGLE, duelBlend);
      const coneScale = THREE.MathUtils.lerp(0.84, 0.46, duelBlend);
      lightCone.scale.set(coneScale, 1.0, coneScale);

      const pulse = duelBlend > 0.01 ? Math.sin(elapsed * 7.5) * 5.0 * duelBlend : 0;
      let flicker = 1.0;
      if (bumpTimer > 0) {
        const wave = Math.sin(elapsed * 29) * Math.cos(elapsed * 13.7);
        const drop = wave < -0.18 ? 0.07 : wave < 0.25 ? 0.35 : 1.08;
        flicker = THREE.MathUtils.lerp(1.0, drop, Math.min(1, bumpRatio * 1.35));
      }
      spotLight.intensity = (THREE.MathUtils.lerp(68, 56, duelBlend) + pulse) * flicker;
      fillLight.intensity = THREE.MathUtils.lerp(0.42, 0.03, duelBlend) * (bumpTimer > 0 ? Math.max(0.08, flicker) : 1.0);
      coneMat.opacity = THREE.MathUtils.lerp(0.04, 0.052, duelBlend) * flicker;
      bulbMat.color.multiplyScalar(bumpTimer > 0 ? Math.max(0.18, flicker) : 1.0);

      if (duelBlend > 0.005) {
        const pattern = STROBE_PATTERNS[patternIdx];
        const [dur, targetB, targetR] = pattern[stepIdx];
        stepElapsed += delta;
        if (stepElapsed >= dur) {
          stepElapsed -= dur;
          stepIdx += 1;
          if (stepIdx >= pattern.length) {
            pickNextPattern();
          }
        }

        // Резкое переключение мигалки с минимальным сглаживанием
        const snap = Math.min(1, delta * 26);
        blueVal += (targetB - blueVal) * snap;
        redVal += (targetR - redVal) * snap;

        duelBlueSpot.position.y = 1.15 + Math.sin(elapsed * 1.9) * 0.48;
        duelRedSpot.position.y = 1.15 + Math.sin(elapsed * 1.9 + Math.PI * 0.85) * 0.48;

        duelBlueSpot.intensity = duelBlend * (blueVal * 82);
        duelRedSpot.intensity = duelBlend * (redVal * 82);
      } else {
        blueVal = 0;
        redVal = 0;
        duelBlueSpot.intensity = 0;
        duelRedSpot.intensity = 0;
      }

      if (dustPoints) {
        dustPoints.material.color.copy(currentColor);
        const pos = dustPoints.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          let y = pos.getY(i) + dustSpeeds[i] * delta;
          let x = pos.getX(i) + Math.sin(elapsed * 0.6 + i) * 0.0012;
          if (y > 3.75) y = 0.25;
          pos.setXY(i, x, y);
        }
        pos.needsUpdate = true;
      }
    },
  };
}
