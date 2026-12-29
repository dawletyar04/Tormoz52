import * as THREE from 'three';
import {
  loadSavedQualityMode,
  saveQualityMode,
  resolveQualityPreset,
} from './config/quality.js';
import { createRoom } from './scene/room.js';
import { createLamp } from './scene/lamp.js';
import { createCharacters } from './entities/characters.js';
import { createCardsManager } from './entities/cards.js';
import { createSFX } from './audio/sfx.js';
import { createMatchController } from './game/match.js';
import { DUEL_CONFIG } from './game/rules.js';
import {
  createProfileStore,
  CARD_BACK_SKINS,
  TABLE_SKINS,
  SKIN_TONES,
  SHIRT_COLORS,
  PANTS_COLORS,
  HAT_STYLES,
  FACE_EMOTIONS,
  STICKER_ITEMS,
  PRIME_PRICE,
} from './meta/profile.js';
import { renderAvatarSVG } from './ui/avatar.js';
import { createMenuAvatar3D } from './ui/avatar3d.js';
import { createRoomClient, generateRoomCode } from './net/room.js';
import { resolveDefaultServerUrl } from './config/server.js';
import { createOnlineMatchAdapter } from './game/onlineMatch.js';

const canvas = document.getElementById('scene-canvas');
const btnSettings = document.getElementById('btn-settings');
const btnCloseSettings = document.getElementById('btn-close-settings');
const btnSound = document.getElementById('btn-sound');
const btnBumpLamp = document.getElementById('btn-bump-lamp');
let lampBumpUsed = false;
let lampFlickerTimer = null;
function resetLampBump() {
  lampBumpUsed = false;
  if (btnBumpLamp) {
    btnBumpLamp.disabled = false;
    btnBumpLamp.classList.remove('used');
  }
  if (lampFlickerTimer) clearTimeout(lampFlickerTimer);
  document.body.classList.remove('lamp-bumped');
  if (sumBadge) sumBadge.classList.remove('lamp-flicker');
}
const btnBrake = document.getElementById('btn-brake');
const btnDuelTest = document.getElementById('btn-duel-test');
const btnRestart = document.getElementById('btn-restart');
const btnPlay = document.getElementById('btn-play');
const btnTake = document.getElementById('btn-take');
const btnRematch = document.getElementById('btn-rematch');
const btnResultDuel = document.getElementById('btn-result-duel');
const btnResultMenu = document.getElementById('btn-result-menu');
const settingsPanel = document.getElementById('settings-panel');
const qualityButtons = document.querySelectorAll('.q-btn');
const metaProfile = document.getElementById('meta-profile');
const metaDpr = document.getElementById('meta-dpr');
const metaFx = document.getElementById('meta-fx');
const metaFps = document.getElementById('meta-fps');

const opponentsBar = document.getElementById('opponents-bar');
const spectatorPill = document.getElementById('spectator-pill');
const spectateModal = document.getElementById('spectate-modal');
const btnSpectateWatch = document.getElementById('btn-spectate-watch');
const btnSpectateLeave = document.getElementById('btn-spectate-leave');
const duelHud = document.getElementById('duel-hud');
const duelClock = document.getElementById('duel-clock');
const turnBarFill = document.getElementById('turn-bar-fill');
const turnClockText = document.getElementById('turn-clock-text');
const bannerEl = document.getElementById('banner');
const sumBadge = document.getElementById('sum-badge');
const resultModal = document.getElementById('result-modal');
const resultTitle = document.getElementById('result-title');
const resultSubtitle = document.getElementById('result-subtitle');
const resultReward = document.getElementById('result-reward');

const duelIntroEl = document.getElementById('duel-intro');
const duelIntroKicker = document.getElementById('duel-intro-kicker');
const duelIntroName = document.getElementById('duel-intro-name');

const btnReact = document.getElementById('btn-react');
const reactionPicker = document.getElementById('reaction-picker');
const pickerStickersRow = document.getElementById('picker-stickers-row');
const pickerFacesRow = document.getElementById('picker-faces-row');
const myReactionBurst = document.getElementById('my-reaction-burst');
const fxVignette = document.getElementById('fx-vignette');
const fxToast = document.getElementById('fx-toast');
const interceptCountdown = document.getElementById('intercept-countdown');
const tutPill = document.getElementById('tut-pill');
const tutText = document.getElementById('tut-text');
const btnTutOk = document.getElementById('btn-tut-ok');
const btnTutSkip = document.getElementById('btn-tut-skip');
let lastInterceptActive = false;
let interceptTimer = null;
let lastHudIsInterceptor = false;
let tutSeen = { atk: false, def: false, int: false };
let activeTutKey = '';

function stopInterceptCountdown() {
  if (interceptTimer) { clearInterval(interceptTimer); interceptTimer = null; }
  if (interceptCountdown) interceptCountdown.classList.add('hidden');
}

function startInterceptCountdown() {
  if (!interceptCountdown) return;
  stopInterceptCountdown();
  let step = 1;
  const renderStep = () => {
    interceptCountdown.textContent = String(step);
    interceptCountdown.classList.remove('hidden');
    interceptCountdown.style.animation = 'none';
    void interceptCountdown.offsetWidth;
    interceptCountdown.style.animation = '';
    sfx.timerTick();
  };
  renderStep();
  interceptTimer = setInterval(() => {
    step += 1;
    if (step > 3) {
      stopInterceptCountdown();
      return;
    }
    renderStep();
  }, 750);
}

function updateTutorialPill(hud) {
  if (!tutPill || !tutText) return;
  if (inMenu || hud.spectating || profile.getSnapshot().tutorialDone) {
    tutPill.classList.add('hidden');
    activeTutKey = '';
    return;
  }
  let key = '';
  let msg = '';
  if (hud.isInterceptor && !tutSeen.int) {
    key = 'int';
    msg = '3/3 · Перехват: если у тебя есть точная сумма — жми «Перехватить!»';
  } else if (hud.isMyTurn && hud.isAttacking && !tutSeen.atk) {
    key = 'atk';
    msg = '1/3 · Атака: выбери 1+ карты одного ранга и нажми «Сыграть»';
  } else if (hud.isMyTurn && !hud.isAttacking && hud.tableCount > 0 && !tutSeen.def) {
    key = 'def';
    msg = '2/3 · Защита: собери точную сумму стола (или нажми «Забрать»)';
  }
  if (!key) {
    tutPill.classList.add('hidden');
    activeTutKey = '';
    return;
  }
  activeTutKey = key;
  tutText.textContent = msg;
  tutPill.classList.remove('hidden');
}
let camShake = 0;
let camZoomKick = 0;
let baseFov = 58; // FIX: зависит от формы экрана
let baseCamY = 1.18;
let baseCamZ = 2.52;
let lastShareSummary = '';
let fxVignetteTimer = null;
let fxToastTimer = null;
let lastFxBannerText = '';
let lastFxDuelIntro = false;

function triggerShake(amount = 0.08, zoomKick = 0) {
  camShake = Math.max(camShake, amount);
  if (zoomKick > 0) camZoomKick = Math.max(camZoomKick, zoomKick);
}
function triggerVignette(tone = 'gold') {
  if (!fxVignette) return;
  fxVignette.classList.remove('flash-gold', 'flash-red');
  void fxVignette.offsetWidth;
  fxVignette.classList.add(tone === 'red' ? 'flash-red' : 'flash-gold');
  if (fxVignetteTimer) clearTimeout(fxVignetteTimer);
  fxVignetteTimer = setTimeout(() => fxVignette.classList.remove('flash-gold', 'flash-red'), 260);
}
function showFxToast(text, tone = 'gold') {
  if (!fxToast) return;
  fxToast.textContent = text;
  fxToast.classList.remove('hidden', 'pop', 'red');
  if (tone === 'red') fxToast.classList.add('red');
  void fxToast.offsetWidth;
  fxToast.classList.add('pop');
  if (fxToastTimer) clearTimeout(fxToastTimer);
  fxToastTimer = setTimeout(() => fxToast.classList.add('hidden'), 1100);
}
const sweatOverlay = document.getElementById('sweat-overlay');
const btnWipe = document.getElementById('btn-wipe');
const wipeFlash = document.getElementById('wipe-flash');

const mainMenu = document.getElementById('main-menu');
const menuAvatarWrap = document.getElementById('menu-avatar-wrap');
const ymCustomBody = document.getElementById('ym-custom-body');
const ymTabs = document.querySelectorAll('.ym-tab');
const btnMenu = document.getElementById('btn-menu');
const btnMenuPlay = document.getElementById('btn-menu-play');
const btnMenuDuel = document.getElementById('btn-menu-duel');
const btnMenuShop = document.getElementById('btn-menu-shop');
const btnMenuSettings = document.getElementById('btn-menu-settings');
const btnMenuProfile = document.getElementById('btn-menu-profile');
const btnMenuRules = document.getElementById('btn-menu-rules');
const rulesModal = document.getElementById('rules-modal');
const btnCloseRules = document.getElementById('btn-close-rules');
const btnDaily = document.getElementById('btn-daily');
const menuCoins = document.getElementById('menu-coins');
const menuLevel = document.getElementById('menu-level');
const menuPrimeBadge = document.getElementById('menu-prime-badge');

const profileModal = document.getElementById('profile-modal');
const btnCloseProfile = document.getElementById('btn-close-profile');
const profileNickInput = document.getElementById('profile-nick-input');
const btnSaveNick = document.getElementById('btn-save-nick');
const profLevel = document.getElementById('prof-level');
const profXpText = document.getElementById('prof-xp-text');
const profXpFill = document.getElementById('prof-xp-fill');
const statMatches = document.getElementById('stat-matches');
const statWins = document.getElementById('stat-wins');
const statDuelWins = document.getElementById('stat-duel-wins');
const statStreak = document.getElementById('stat-streak');
const profQuests = document.getElementById('prof-quests');
const profAchievements = document.getElementById('prof-achievements');
const profHistory = document.getElementById('prof-history');
const btnAmbientToggle = document.getElementById('btn-ambient-toggle');
const btnSumHintToggle = document.getElementById('btn-sum-hint-toggle');

const shopModal = document.getElementById('shop-modal');
const btnCloseShop = document.getElementById('btn-close-shop');
const shopCoins = document.getElementById('shop-coins');
const shopTabs = document.querySelectorAll('.shop-tab');
const shopGrid = document.getElementById('shop-grid');
const shopMsg = document.getElementById('shop-msg');
const btnMenuOnline = document.getElementById('btn-menu-online');
const btnMenuQuickOnline = document.getElementById('btn-menu-quick-online');
const onlineModal = document.getElementById('online-modal');
const btnCloseOnline = document.getElementById('btn-close-online');
const onlineUrl = document.getElementById('online-url');
const onlineCode = document.getElementById('online-code');
const btnGenCode = document.getElementById('btn-gen-code');
const btnCopyInvite = document.getElementById('btn-copy-invite');
const onlineStatus = document.getElementById('online-status');
const onlineRoster = document.getElementById('online-roster');
const btnOnlineQuick = document.getElementById('btn-online-quick');
const btnOnlineCreate = document.getElementById('btn-online-create');
const btnOnlineConnect = document.getElementById('btn-online-connect');
let isQuickMatch = false;
let quickCountdown = null;

function setLobbyState(busy, inRoom = false) {
  for (const b of [btnOnlineQuick, btnOnlineCreate, btnOnlineConnect]) if (b) b.disabled = busy;
  btnOnlineDisconnect?.classList.toggle('hidden', !busy);
  btnOnlineStart?.classList.toggle('hidden', !inRoom || isQuickMatch || !isOnlineHost);
  btnCopyInvite?.classList.toggle('hidden', !inRoom || isQuickMatch);
}

function stopQuickCountdown() {
  clearInterval(quickCountdown);
  quickCountdown = null;
}
const btnOnlineStart = document.getElementById('btn-online-start');
const btnOnlineDisconnect = document.getElementById('btn-online-disconnect');
let myOnlineId = null;
let isOnlineHost = false;

let lastIntroKey = '';
let lastSweatKey = '';
let wipeFlashTimer = null;
let reactCooldown = false;
let burstTimer = null;
let inMenu = true;
let activeCustomTab = 'look';
let activeShopTab = 'backs';
let lastResultRewardedKey = '';
let lastOpponentsHtml = '';
const isTouchMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
let lowFpsStreak = 0;
const menuAvatar3D = createMenuAvatar3D(menuAvatarWrap);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

let currentMode = loadSavedQualityMode();
let activePreset = resolveQualityPreset(currentMode);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: activePreset.id !== 'low',
  powerPreference: 'high-performance',
});
renderer.shadowMap.enabled = activePreset.shadows;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0a09);
scene.fog = new THREE.FogExp2(0x0b0a09, activePreset.fogDensity);

// Камера жёстко стоит на одном месте — крутится только голова!
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 40);
camera.rotation.order = 'YXZ';
camera.position.set(0, 1.18, 2.52);

const BASE_PITCH = -0.26;
let currentYaw = 0;
let currentPitch = BASE_PITCH;

const room = createRoom(scene, activePreset);
const lamp = createLamp(scene, activePreset);
const characters = createCharacters(scene);
const cardsManager = createCardsManager(scene);
const sfx = createSFX();
const profile = createProfileStore();
if (typeof room.setTableSkin === 'function') room.setTableSkin(profile.getEquippedTable());
cardsManager.setBackSkin(profile.getEquippedSkin());
if (typeof cardsManager.setPlayerLook === 'function') cardsManager.setPlayerLook(profile.getSnapshot().avatar);

let isDuelVisual = false;

function formatClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function showShopMessage(text) {
  if (shopMsg) shopMsg.textContent = text;
}

function openShop(tab = 'backs') {
  activeShopTab = tab;
  shopTabs.forEach((t) => t.classList.toggle('active', t.dataset.stab === tab));
  showShopMessage('');
  renderShop();
  if (shopModal) shopModal.classList.remove('hidden');
}

function renderReactionPickerFromFavorites() {
  const snap = profile.getSnapshot();
  if (pickerStickersRow) {
    pickerStickersRow.innerHTML = snap.favoriteStickersResolved
      .map(
        (s) =>
          `<button class="react-opt" data-emoji="${s.id}" data-mood="${s.mood}" type="button" title="${s.name}">${s.id}</button>`
      )
      .join('');

    pickerStickersRow.querySelectorAll('.react-opt').forEach((opt) => {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        if (reactCooldown) return;
        const emoji = opt.dataset.emoji;
        const mood = opt.dataset.mood || 'neutral';
        const explicitGesture = (mood === 'angry' || emoji === '😡') ? 'slam'
          : (mood === 'sad' || emoji === '🤦' || emoji === '💀') ? 'facepalm'
            : (mood === 'shock' || emoji === '🤫' || emoji === '🤐' || emoji === '🙄') ? 'shush'
              : (emoji === '🫵' || emoji === '🔥' || emoji === '👑') ? 'point'
                : 'wave';
        const sent = onlineMatch.isActive()
          ? onlineMatch.sendReaction(emoji, mood, explicitGesture)
          : match.sendHumanReaction(emoji, mood);
        if (!sent) return;
        if (typeof cardsManager.triggerHandGesture === 'function') {
          cardsManager.triggerHandGesture(mood, emoji);
        }
        if (mood === 'angry' || emoji === '😡') triggerShake(0.055);

        if (reactionPicker) reactionPicker.classList.add('hidden');
        if (myReactionBurst) {
          myReactionBurst.textContent = emoji;
          myReactionBurst.classList.remove('hidden', 'pop');
          void myReactionBurst.offsetWidth;
          myReactionBurst.classList.add('pop');
          if (burstTimer) clearTimeout(burstTimer);
          burstTimer = setTimeout(() => myReactionBurst.classList.add('hidden'), 1550);
        }

        reactCooldown = true;
        if (btnReact) btnReact.disabled = true;
        setTimeout(() => {
          reactCooldown = false;
          if (btnReact) btnReact.disabled = false;
        }, 1500);
      });
    });
  }

  if (pickerFacesRow) {
    pickerFacesRow.innerHTML =
      `<span class="picker-label">Лицо:</span>` +
      snap.favoriteFacesResolved
        .map(
          (f) =>
            `<button class="face-opt" data-face="${f.id}" data-mood="${f.mood}" type="button" title="${f.name}">${f.emoji}</button>`
        )
        .join('');

    pickerFacesRow.querySelectorAll('.face-opt').forEach((fBtn) => {
      fBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const faceMood = fBtn.dataset.mood || 'neutral';
        if (onlineMatch.isActive()) onlineMatch.sendFace(faceMood);
        else match.setHumanFaceMood(faceMood);
        profile.updateAvatar({ face: fBtn.dataset.face });
        pickerFacesRow.querySelectorAll('.face-opt').forEach((b) => b.classList.remove('active'));
        fBtn.classList.add('active');
        if (menuAvatarWrap) {
          const s2 = profile.getSnapshot();
          if (menuAvatar3D) menuAvatar3D.update(s2.avatar, s2.isPrime); else menuAvatarWrap.innerHTML = renderAvatarSVG(s2.avatar, s2.isPrime);
        }
      });
    });
  }
}

function renderCustomTab() {
  if (!ymCustomBody) return;
  const snap = profile.getSnapshot();

  if (activeCustomTab === 'look') {
    ymCustomBody.innerHTML = `
      <div class="cust-row">
        <span class="cust-label">Кожа:</span>
        ${SKIN_TONES.map(
          (s) =>
            `<button class="color-dot ${snap.avatar.skin === s.hex ? 'active' : ''}" data-skin="${s.hex}" style="background:${s.hex}" title="${s.label}" type="button"></button>`
        ).join('')}
      </div>
      <div class="cust-row">
        <span class="cust-label">Шапка:</span>
        ${HAT_STYLES.map((h) => {
          const locked = h.prime && !snap.isPrime;
          return `<button class="hat-chip ${snap.avatar.hat === h.id ? 'active' : ''} ${locked ? 'locked' : ''}" data-hat="${h.id}" data-locked="${locked ? '1' : '0'}" type="button">${locked ? '👑 ' : ''}${h.name}</button>`;
        }).join('')}
      </div>
      <div class="cust-row">
        <span class="cust-label">Рубашка:</span>
        ${SHIRT_COLORS.map(
          (c) =>
            `<button class="color-dot ${snap.avatar.shirt === c.hex ? 'active' : ''}" data-shirt="${c.hex}" style="background:${c.hex}" type="button"></button>`
        ).join('')}
      </div>
      <div class="cust-row">
        <span class="cust-label">Брюки:</span>
        ${PANTS_COLORS.map(
          (c) =>
            `<button class="color-dot ${snap.avatar.pants === c.hex ? 'active' : ''}" data-pants="${c.hex}" style="background:${c.hex}" type="button"></button>`
        ).join('')}
      </div>
    `;

    ymCustomBody.querySelectorAll('[data-skin]').forEach((b) =>
      b.addEventListener('click', () => { profile.updateAvatar({ skin: b.dataset.skin }); renderProfileUI(); })
    );
    ymCustomBody.querySelectorAll('[data-shirt]').forEach((b) =>
      b.addEventListener('click', () => { profile.updateAvatar({ shirt: b.dataset.shirt }); renderProfileUI(); })
    );
    ymCustomBody.querySelectorAll('[data-pants]').forEach((b) =>
      b.addEventListener('click', () => { profile.updateAvatar({ pants: b.dataset.pants }); renderProfileUI(); })
    );
    ymCustomBody.querySelectorAll('[data-hat]').forEach((b) =>
      b.addEventListener('click', () => {
        if (b.dataset.locked === '1') { openShop('prime'); return; }
        profile.updateAvatar({ hat: b.dataset.hat });
        renderProfileUI();
      })
    );
    return;
  }

  if (activeCustomTab === 'stickers') {
    ymCustomBody.innerHTML = `
      <div class="fav-hint">Любимые стикеры для игры (${snap.favoriteStickers.length} / 8). Закрытые можно купить в магазине:</div>
      <div class="fav-grid">
        ${STICKER_ITEMS.map((st) => {
          const unlocked = profile.isStickerUnlocked(st.id);
          const isFav = snap.favoriteStickers.includes(st.id);
          return `<button class="fav-tile ${isFav ? 'fav' : ''} ${!unlocked ? 'locked' : ''}" data-sticker="${st.id}" type="button" title="${st.name}">
            ${st.id}
            <span>${!unlocked ? (st.prime ? '👑 Prime' : `🪙 ${st.price}`) : isFav ? '★ В игре' : st.name}</span>
          </button>`;
        }).join('')}
      </div>
    `;

    ymCustomBody.querySelectorAll('[data-sticker]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = profile.toggleFavoriteSticker(btn.dataset.sticker);
        if (!res.ok) {
          openShop('stickers');
          return;
        }
        sfx.unlock();
        sfx.cardSelect();
        renderProfileUI();
      });
    });
    return;
  }

  // вкладка Лица (14 эмоций!)
  ymCustomBody.innerHTML = `
    <div class="fav-hint">Выбери лицо для просмотра и до 8 любимых эмоций для игры (${snap.favoriteFaces.length} / 8):</div>
    <div class="fav-grid">
      ${FACE_EMOTIONS.map((f) => {
        const unlocked = profile.isFaceUnlocked(f.id);
        const isFav = snap.favoriteFaces.includes(f.id);
        return `<button class="fav-tile ${isFav ? 'fav' : ''} ${!unlocked ? 'locked' : ''}" data-face-id="${f.id}" type="button" title="${f.name}">
          ${f.emoji}
          <span>${!unlocked ? (f.prime ? '👑 Prime' : `🪙 ${f.price}`) : isFav ? '★ ' + f.name : f.name}</span>
        </button>`;
      }).join('')}
    </div>
  `;

  ymCustomBody.querySelectorAll('[data-face-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = profile.toggleFavoriteFace(btn.dataset.faceId);
      if (!res.ok) {
        openShop('faces');
        return;
      }
      sfx.unlock();
      sfx.cardSelect();
      renderProfileUI();
    });
  });
}

function renderShop() {
  if (!shopGrid) return;
  const snap = profile.getSnapshot();
  if (shopCoins) shopCoins.textContent = String(snap.coins);

  if (activeShopTab === 'backs') {
    shopGrid.innerHTML = CARD_BACK_SKINS.map((skin) => {
      const owned = snap.ownedBacks.includes(skin.id);
      const equipped = snap.equippedBack === skin.id;
      const btnText = equipped ? 'Надето ✓' : owned ? 'Надеть' : `🪙 ${skin.price}`;
      return `
        <div class="shop-item ${equipped ? 'equipped' : ''}">
          <div class="card-swatch" style="background:${skin.swatch};border-color:${skin.border};"></div>
          <div class="shop-item-name">${skin.name}</div>
          <button class="shop-item-btn ${equipped ? 'equipped' : ''}" data-buy-back="${skin.id}" type="button">${btnText}</button>
        </div>
      `;
    }).join('');
    shopGrid.querySelectorAll('[data-buy-back]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = profile.buyOrEquipBack(btn.dataset.buyBack);
        if (!res.ok) { showShopMessage(`Не хватает ${res.need} монет`); return; }
        cardsManager.setBackSkin(res.skin);
        sfx.unlock(); sfx.cardSelect();
        showShopMessage(res.action === 'bought' ? `Куплено: ${res.skin.name}!` : `Выбрано: ${res.skin.name}`);
        renderProfileUI();
      });
    });
    return;
  }

  if (activeShopTab === 'tables') {
    shopGrid.innerHTML = TABLE_SKINS.map((tbl) => {
      const unlocked = profile.isTableUnlocked(tbl.id);
      const equipped = snap.equippedTable === tbl.id;
      const btnText = equipped ? 'Активен ✓' : unlocked ? 'Выбрать' : tbl.prime ? '👑 В Prime' : `🪙 ${tbl.price}`;
      return `
        <div class="shop-item ${equipped ? 'equipped' : ''}">
          <div class="card-swatch" style="background:${tbl.swatch};border-color:${tbl.border};border-radius:50%;width:52px;height:52px;"></div>
          <div class="shop-item-name">${tbl.name}</div>
          <button class="shop-item-btn ${equipped ? 'equipped' : ''}" data-buy-table="${tbl.id}" type="button">${btnText}</button>
        </div>
      `;
    }).join('');
    shopGrid.querySelectorAll('[data-buy-table]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = profile.buyOrEquipTable(btn.dataset.buyTable);
        if (!res.ok) {
          if (res.reason === 'prime') { openShop('prime'); return; }
          showShopMessage(`Не хватает ${res.need} монет`);
          return;
        }
        if (typeof room.setTableSkin === 'function') room.setTableSkin(res.table);
        sfx.unlock(); sfx.cardSelect();
        showShopMessage(res.action === 'bought' ? `Куплен стол: ${res.table.name}!` : `Выбран стол: ${res.table.name}`);
        renderProfileUI();
      });
    });
    return;
  }

  if (activeShopTab === 'faces') {
    shopGrid.innerHTML = FACE_EMOTIONS.filter((f) => f.price > 0 || f.prime)
      .map((f) => {
        const unlocked = profile.isFaceUnlocked(f.id);
        const btnText = unlocked ? 'Открыто ✓' : f.prime ? '👑 В Prime' : `🪙 ${f.price}`;
        return `
          <div class="shop-item ${unlocked ? 'equipped' : ''}">
            <div class="shop-emoji-big">${f.emoji}</div>
            <div class="shop-item-name">${f.name}</div>
            <button class="shop-item-btn ${unlocked ? 'equipped' : ''}" data-buy-face="${f.id}" type="button">${btnText}</button>
          </div>
        `;
      })
      .join('');
    shopGrid.querySelectorAll('[data-buy-face]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = profile.buyFace(btn.dataset.buyFace);
        if (!res.ok) {
          if (res.reason === 'prime') { openShop('prime'); return; }
          showShopMessage(`Не хватает ${res.need} монет`);
          return;
        }
        sfx.unlock(); sfx.cardSelect();
        showShopMessage(`Открыта эмоция: ${res.face.name}!`);
        renderProfileUI();
      });
    });
    return;
  }

  if (activeShopTab === 'stickers') {
    shopGrid.innerHTML = STICKER_ITEMS.filter((s) => s.price > 0 || s.prime)
      .map((s) => {
        const unlocked = profile.isStickerUnlocked(s.id);
        const btnText = unlocked ? 'Открыто ✓' : s.prime ? '👑 В Prime' : `🪙 ${s.price}`;
        return `
          <div class="shop-item ${unlocked ? 'equipped' : ''}">
            <div class="shop-emoji-big">${s.id}</div>
            <div class="shop-item-name">${s.name}</div>
            <button class="shop-item-btn ${unlocked ? 'equipped' : ''}" data-buy-sticker="${s.id}" type="button">${btnText}</button>
          </div>
        `;
      })
      .join('');
    shopGrid.querySelectorAll('[data-buy-sticker]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = profile.buySticker(btn.dataset.buySticker);
        if (!res.ok) {
          if (res.reason === 'prime') { openShop('prime'); return; }
          showShopMessage(`Не хватает ${res.need} монет`);
          return;
        }
        sfx.unlock(); sfx.cardSelect();
        showShopMessage(`Открыт стикер: ${res.sticker.name}!`);
        renderProfileUI();
      });
    });
    return;
  }

  // Prime вкладка
  shopGrid.innerHTML = `
    <div class="prime-banner">
      <h3>👑 ТОРМОЗ 52 PRIME</h3>
      <ul>
        <li>• Золотая корона и шляпа «Цилиндр»</li>
        <li>• Все Prime-эмоции лица (😎 Кайф, 😤 Обида, 😨 Ужас)</li>
        <li>• Все Prime-стикеры (👑, 💎, ⚡, 🐐)</li>
        <li>• +25% монет за матчи и 🎁 +75 в день</li>
      </ul>
      <button id="btn-buy-prime" class="act-btn primary" type="button" ${snap.isPrime ? 'disabled' : ''}>
        ${snap.isPrime ? 'PRIME активен ✓' : `Активировать за 🪙 ${PRIME_PRICE}`}
      </button>
    </div>
  `;
  const btnBuyPrime = document.getElementById('btn-buy-prime');
  if (btnBuyPrime && !snap.isPrime) {
    btnBuyPrime.addEventListener('click', () => {
      const res = profile.buyPrime();
      if (!res.ok) {
        showShopMessage(`Не хватает ${res.need} монет (сыграй пару матчей или забери 🎁 бонус!)`);
        return;
      }
      sfx.unlock(); sfx.victory();
      showShopMessage('PRIME успешно активирован! 👑');
      renderProfileUI();
    });
  }
}

function renderProfileUI() {
  const snap = profile.getSnapshot();
  if (menuCoins) menuCoins.textContent = String(snap.coins);
  if (menuLevel) menuLevel.textContent = String(snap.level);
  if (menuPrimeBadge) menuPrimeBadge.classList.toggle('hidden', !snap.isPrime);
  if (shopCoins) shopCoins.textContent = String(snap.coins);
  if (btnDaily) {
    btnDaily.disabled = !snap.canClaimDaily;
    btnDaily.textContent = snap.canClaimDaily ? `🎁 +${snap.isPrime ? 75 : 50}` : '✓ Забрано';
  }
  if (menuAvatarWrap) {
    if (menuAvatar3D) menuAvatar3D.update(snap.avatar, snap.isPrime); else menuAvatarWrap.innerHTML = renderAvatarSVG(snap.avatar, snap.isPrime);
  }
  if (typeof cardsManager.setPlayerLook === 'function') {
    cardsManager.setPlayerLook(snap.avatar);
  }
  if (profileNickInput && document.activeElement !== profileNickInput) {
    profileNickInput.value = snap.nickname;
  }
  if (profLevel) profLevel.textContent = String(snap.level);
  if (profXpText) profXpText.textContent = `${snap.xpInLevel} / ${snap.xpNeeded} XP`;
  if (profXpFill) profXpFill.style.width = `${Math.min(100, (snap.xpInLevel / snap.xpNeeded) * 100)}%`;
  if (statMatches) statMatches.textContent = String(snap.matches);
  if (statWins) statWins.textContent = String(snap.wins);
  if (statDuelWins) statDuelWins.textContent = String(snap.duelWins);
  if (statStreak) statStreak.textContent = String(snap.bestStreak);
  if (profQuests) {
    profQuests.innerHTML = (snap.quests || []).map((q) => {
      const pct = Math.round((q.progress / Math.max(1, q.target)) * 100);
      const label = q.claimed ? 'Забрано ✓' : q.done ? `Забрать +${q.coins}` : `${q.progress}/${q.target}`;
      return `
        <div class="quest-row">
          <div class="quest-info">
            <div>${q.title}</div>
            <div class="quest-bar"><div style="width:${pct}%"></div></div>
          </div>
          <button class="quest-btn ${q.done && !q.claimed ? 'ready' : ''}" data-claim-quest="${q.id}" type="button" ${!q.done || q.claimed ? 'disabled' : ''}>${label}</button>
        </div>
      `;
    }).join('');
    profQuests.querySelectorAll('[data-claim-quest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = profile.claimQuest(btn.dataset.claimQuest);
        if (res.ok) {
          sfx.unlock(); sfx.sniper();
          renderProfileUI();
        }
      });
    });
  }
  if (profAchievements) {
    profAchievements.innerHTML = (snap.achievements || []).map((a) => {
      const pct = Math.round((a.progress / Math.max(1, a.target)) * 100);
      const label = a.claimed ? 'Забрано ✓' : a.done ? `Забрать +${a.coins}` : `${a.progress}/${a.target}`;
      return `
        <div class="quest-row">
          <div class="quest-info">
            <div>${a.icon} ${a.title}</div>
            <div class="quest-bar"><div style="width:${pct}%"></div></div>
          </div>
          <button class="quest-btn ${a.done && !a.claimed ? 'ready' : ''}" data-claim-ach="${a.id}" type="button" ${!a.done || a.claimed ? 'disabled' : ''}>${label}</button>
        </div>
      `;
    }).join('');
    profAchievements.querySelectorAll('[data-claim-ach]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = profile.claimAchievement(btn.dataset.claimAch);
        if (res.ok) {
          sfx.unlock(); sfx.sniper();
          renderProfileUI();
        }
      });
    });
  }
  if (btnAmbientToggle) {
    const ambOn = snap.ambientEnabled !== false;
    btnAmbientToggle.textContent = ambOn ? 'Вкл' : 'Выкл';
    btnAmbientToggle.classList.toggle('active', ambOn);
  }
  if (btnSumHintToggle) {
    const shOn = snap.showSumHint !== false;
    btnSumHintToggle.textContent = shOn ? 'Вкл' : 'Выкл';
    btnSumHintToggle.classList.toggle('active', shOn);
  }
  if (profHistory) {
    const hist = snap.matchHistory || [];
    profHistory.innerHTML = hist.length
      ? hist.map((h) => `
          <div class="hist-row">
            <span class="hist-place">${h.place}-е место</span>
            <span>${h.mode} · ${h.time}</span>
            <span class="hist-coins">+${h.coins} 🪙</span>
          </div>
        `).join('')
      : '<div class="hist-empty">Пока нет сыгранных матчей</div>';
  }

  renderCustomTab();
  renderReactionPickerFromFavorites();
  if (shopModal && !shopModal.classList.contains('hidden')) {
    renderShop();
  }
}

function setMenuOpen(open) {
  inMenu = open;
  document.body.classList.toggle('in-menu', open);
  if (mainMenu) mainMenu.classList.toggle('hidden', !open);

  if (open) {
    if (typeof onlineMatch !== 'undefined' && onlineMatch.isActive()) {
      onlineMatch.deactivate();
      roomClient.disconnect();
      if (btnOnlineStart) btnOnlineStart.disabled = true;
    }
    // Надёжно закрываем все игровые оверлеи, чтобы «В меню» всегда работало после финала матча!
    if (resultModal) resultModal.classList.add('hidden');
    if (spectateModal) spectateModal.classList.add('hidden');
    if (duelIntroEl) duelIntroEl.classList.add('hidden');
    if (settingsPanel) settingsPanel.classList.add('hidden');
    if (reactionPicker) reactionPicker.classList.add('hidden');
    if (sweatOverlay) sweatOverlay.classList.add('hidden');
    if (btnWipe) btnWipe.classList.add('hidden');
    canvas.style.filter = '';
    document.body.classList.remove('duel-mode');
    if (menuAvatar3D) menuAvatar3D.resume();
    renderProfileUI();
    match.stop();
    syncOnlineUi();
  } else {
    if (menuAvatar3D) menuAvatar3D.pause();
    if (profileModal) profileModal.classList.add('hidden');
    if (rulesModal) rulesModal.classList.add('hidden');
    if (shopModal) shopModal.classList.add('hidden');
    if (settingsPanel) settingsPanel.classList.add('hidden');
  }
}

function syncOnlineUi() {
  const online = onlineMatch.isActive();
  document.body.classList.toggle('online', online);
  document.body.classList.toggle('not-host', !isOnlineHost);
  btnRestart?.classList.toggle('hidden', online && (!isOnlineHost || isQuickMatch));
}

function spawnConfetti() {
  const colors = ['#f6c90e', '#4ade80', '#ff4d6d', '#38bdf8', '#ffffff'];
  for (let i = 0; i < 36; i++) {
    const el = document.createElement('div');
    el.className = 'confetti-piece';
    el.style.left = `${Math.random() * 100}vw`;
    el.style.background = colors[i % colors.length];
    el.style.animationDelay = `${Math.random() * 0.45}s`;
    el.style.animationDuration = `${1.9 + Math.random() * 0.8}s`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2900);
  }
}

let lastHoveredCardId = null;
let wasMyTurn = false;
function renderHud(hud) {
  const myTurn = !inMenu && Boolean(hud.isMyTurn || hud.isInterceptor);
  if (myTurn && !wasMyTurn) navigator.vibrate?.(60);
  wasMyTurn = myTurn;
  isDuelVisual = !inMenu && (hud.phase === 'duel_intro' || hud.phase === 'duel_pick' || hud.phase === 'duel_play');
  document.body.classList.toggle('duel-mode', isDuelVisual);
  document.body.classList.toggle('spectator-mode', Boolean(hud.spectating));

  if (spectatorPill) spectatorPill.classList.toggle('hidden', inMenu || !hud.spectating);
  if (spectateModal) spectateModal.classList.toggle('hidden', inMenu || !hud.spectatePrompt);

  const sweatLvl = (inMenu || hud.spectating) ? 0 : (hud.sweatLevel || 0);
  const useHeavyBlur = !isTouchMobile && activePreset.id !== 'low';
  const blurPx = sweatLvl > 0.02 && useHeavyBlur ? (sweatLvl * 5.2).toFixed(2) : '0';
  canvas.style.filter = blurPx !== '0' ? `blur(${blurPx}px)` : '';

  if (sweatOverlay) {
    const showSweat = !inMenu && !hud.spectating && sweatLvl > 0.02;
    sweatOverlay.classList.toggle('hidden', !showSweat);
    sweatOverlay.style.opacity = showSweat ? String(Math.min(1, sweatLvl * 1.15)) : '0';
  }

  if (btnWipe) {
    const showWipe = !inMenu && !hud.spectating && Boolean(hud.sweatActive);
    btnWipe.classList.toggle('hidden', !showWipe);
    if (showWipe && hud.sweatAnchor) {
      const key = `${hud.sweatAnchor.side}_${hud.sweatAnchor.topPct}`;
      if (key !== lastSweatKey) {
        lastSweatKey = key;
        btnWipe.style.top = `${hud.sweatAnchor.topPct}%`;
        if (hud.sweatAnchor.side === 'left') {
          btnWipe.style.left = '16px';
          btnWipe.style.right = 'auto';
        } else {
          btnWipe.style.right = '16px';
          btnWipe.style.left = 'auto';
        }
      }
    } else if (!showWipe) {
      lastSweatKey = '';
    }
  }

  if (duelIntroEl) {
    const inDuelIntro = !inMenu && hud.phase === 'duel_intro';
    if (inDuelIntro && !lastFxDuelIntro) {
      triggerShake(0.12, 7.2);
      triggerVignette('gold');
      showFxToast('⚡ ДУЭЛЬ!', 'gold');
    }
    lastFxDuelIntro = inDuelIntro;
    if (!inMenu && hud.phase === 'duel_intro' && hud.duelIntro) {
      const key = `${hud.duelIntro.slot}_${hud.duelIntro.name}`;
      duelIntroEl.classList.remove('hidden');
      if (key !== lastIntroKey) {
        lastIntroKey = key;
        if (duelIntroKicker) duelIntroKicker.textContent = `ДУЭЛЯНТ ${hud.duelIntro.slot} / 2`;
        if (duelIntroName) duelIntroName.textContent = hud.duelIntro.name;
        duelIntroEl.classList.remove('animate-in');
        void duelIntroEl.offsetWidth;
        duelIntroEl.classList.add('animate-in');
      }
    } else {
      lastIntroKey = '';
      duelIntroEl.classList.add('hidden');
      duelIntroEl.classList.remove('animate-in');
    }
  }

  const oppHtml = hud.players
    .filter((p) => p.id !== 0)
    .map((p) => {
      const cls = ['opp-pill'];
      if (p.isCurrent) cls.push('active');
      if (p.finished) cls.push('finished');
      const label = p.finished ? 'вышел' : `${p.cards} к.`;
      return `<span class="${cls.join(' ')}">${esc(p.name)}: <strong>${label}</strong></span>`;
    })
    .join('');
  if (oppHtml !== lastOpponentsHtml) {
    lastOpponentsHtml = oppHtml;
    opponentsBar.innerHTML = oppHtml;
  }

  if (!inMenu && hud.phase === 'duel_play') {
    duelHud.classList.remove('hidden');
    duelClock.textContent = formatClock(hud.duelTimeLeft);
    turnClockText.textContent = `${hud.turnTimeLeft}с`;
    const pct = Math.max(0, Math.min(100, (hud.turnTimeLeft / DUEL_CONFIG.TURN_TIMER_SEC) * 100));
    turnBarFill.style.width = `${pct}%`;
  } else {
    duelHud.classList.add('hidden');
  }

  const isIntNow = !inMenu && !hud.spectating && !hud.resolvingReveal && Boolean(hud.isInterceptor);
  lastHudIsInterceptor = isIntNow;
  if (isIntNow && !lastInterceptActive) startInterceptCountdown();
  else if (!isIntNow && lastInterceptActive) stopInterceptCountdown();
  lastInterceptActive = isIntNow;
  updateTutorialPill(hud);
  btnBrake?.classList.toggle('hidden', inMenu || !hud.canBrake);
  btnBumpLamp?.classList.remove('hidden'); // лампа работает и в онлайне

  if (!inMenu && hud.banner) {
    bannerEl.textContent = hud.banner.text;
    bannerEl.className = `banner ${hud.banner.tone || ''}`;
    if (hud.banner.text !== lastFxBannerText) {
      lastFxBannerText = hud.banner.text;
      const bt = hud.banner.text.toLowerCase();
      if (bt.includes('перехват')) {
        triggerShake(0.085, 4.5);
        triggerVignette('gold');
        showFxToast('🔥 ПЕРЕХВАТ!', 'gold');
      } else if (bt.includes('стоп-кран')) {
        triggerShake(0.11, 6.2);
        triggerVignette('gold');
        showFxToast('🛑 СТОП-КРАН!', 'gold');
      } else if (bt.includes('снайпер')) {
        triggerShake(0.11, 6.2);
        triggerVignette('gold');
        showFxToast('🎯 СНАЙПЕР!', 'gold');
      } else if (bt.includes('забирает') || bt.includes('штраф') || bt.includes('время вышло')) {
        triggerShake(0.065);
        triggerVignette('red');
      }
    }
  } else {
    bannerEl.className = 'banner hidden';
  }

  sumBadge.className = 'sum-badge';
  if (hud.spectatePrompt) {
    sumBadge.textContent = 'Вы вышли без карт!';
    btnPlay.disabled = true;
    btnTake.disabled = true;
  } else if (hud.spectating) {
    sumBadge.textContent = hud.phase === 'ended'
      ? 'Партия завершена'
      : `👁 Наблюдатель · Ход: ${hud.currentPlayerName}`;
    btnPlay.disabled = true;
    btnTake.disabled = true;
  } else if (hud.resolvingReveal) {
    sumBadge.textContent = 'Проверка закрытия...';
    btnPlay.disabled = true;
    btnTake.disabled = true;
  } else if (hud.phase === 'duel_intro') {
    sumBadge.textContent = 'Вход в Дуэль...';
    btnPlay.disabled = true;
    btnTake.disabled = true;
  } else if (hud.phase === 'duel_pick') {
    sumBadge.textContent = `Выберите ещё ${hud.duelPickLeft} закрытых карт на столе`;
    btnPlay.disabled = true;
    btnTake.disabled = true;
  } else if (hud.phase === 'ended') {
    sumBadge.textContent = 'Партия завершена';
    btnPlay.disabled = true;
    btnTake.disabled = true;
  } else if (hud.isInterceptor) {
    const showHint = profile.getSnapshot().showSumHint !== false;
    sumBadge.textContent = showHint
      ? `⚡ Перехват! ${hud.selectedSum} из ${hud.tableSum}`
      : `⚡ Перехват! Выбрано: ${hud.selectedCount}`;
    if (hud.selectedSum === hud.tableSum && hud.selectedCount > 0) sumBadge.classList.add('ok');
    else if (hud.selectedSum > hud.tableSum && showHint) sumBadge.classList.add('over');
    btnPlay.textContent = 'Перехватить!';
    btnPlay.disabled = !hud.canPlay;
    btnTake.disabled = true;
  } else if (!hud.isMyTurn) {
    sumBadge.textContent = `Ход: ${hud.currentPlayerName}...`;
    btnPlay.disabled = true;
    btnTake.disabled = true;
  } else if (hud.isAttacking) {
    const maxAtk = hud.maxAttackCards || 13;
    sumBadge.textContent = hud.selectedCount > maxAtk
      ? `Макс. ${maxAtk} к. (у соседа ${maxAtk})!`
      : hud.selectedCount > 0
      ? `Атака: ${hud.selectedCount} к. (${hud.selectedSum})`
      : `Ваш ход: до ${maxAtk} к. одного ранга`;
    if (hud.canPlay) sumBadge.classList.add('ok');
    else if (hud.selectedCount > 0) sumBadge.classList.add('over');
    btnPlay.textContent = 'Атаковать';
    btnPlay.disabled = !hud.canPlay;
    btnTake.disabled = true;
  } else {
    const showHint = profile.getSnapshot().showSumHint !== false;
    const loserPrefix = hud.loserId === 0 ? '🐌 ' : '';
    sumBadge.textContent = showHint
      ? `${loserPrefix}${hud.selectedSum} из ${hud.tableSum}`
      : `${loserPrefix}Выбрано: ${hud.selectedCount} (в уме)`;
    if (hud.selectedSum === hud.tableSum && hud.selectedCount > 0) sumBadge.classList.add('ok');
    else if (hud.selectedSum > hud.tableSum && showHint) sumBadge.classList.add('over');
    btnPlay.textContent = 'Закрыть';
    btnPlay.disabled = !hud.canPlay;
    btnTake.disabled = !hud.canTake;
  }

  if (hud.result && !inMenu) {
    const rKey = `${hud.result.title}_${hud.result.subtitle}`;
    if (rKey !== lastResultRewardedKey) {
      lastResultRewardedKey = rKey;
      const isDuelRes = hud.result.title.includes('ДУЭЛ');
      const { earnedCoins, earnedXp, placement, streak, streakBonus } = profile.recordMatchResult({
        win: Boolean(hud.result.win),
        isDuel: isDuelRes,
        placement: hud.result.placement || null,
      });
      renderProfileUI();
      if (placement <= 2) spawnConfetti();
      if (resultReward) {
        const streakTxt = streakBonus > 0 ? ` · 🔥 серия ${streak} (+${streakBonus})` : '';
        const loserTxt = hud.result.loserName ? ` · 🐌 Тормоз: ${hud.result.loserName}` : '';
        resultReward.textContent = `${placement}-е место · +${earnedCoins} 🪙 · +${earnedXp} XP${streakTxt}${loserTxt}`;
        lastShareSummary = `Тормоз 52 — ${placement}-е место (+${earnedCoins} 🪙)${streakBonus > 0 ? `, серия ${streak}` : ''}${hud.result.loserName ? `. 🐌 Самый тормоз вечера: ${hud.result.loserName}` : ''}!`;
        resultReward.classList.remove('hidden');
      }
    }
    resultTitle.textContent = hud.result.title;
    resultSubtitle.textContent = hud.result.subtitle;
    resultModal.classList.remove('hidden');
  } else {
    if (!hud.result) lastResultRewardedKey = '';
    if (resultReward && !hud.result) resultReward.classList.add('hidden');
    resultModal.classList.add('hidden');
  }
}

const match = createMatchController({
  cardsManager,
  lamp,
  characters,
  sfx,
  onHudUpdate: renderHud,
  onEvent(evt, data) {
    if (evt === 'sniper') {
      profile.recordQuestEvent('sniper_1');
      triggerShake(0.11, 6.2);
      triggerVignette('gold');
      showFxToast('🎯 СНАЙПЕР!', 'gold');
    } else if (evt === 'lamp_bump') {
      applyLampBumpFX(data?.name ? `💡 ${data.name} ТОЛКНУЛ ЛАМПУ!` : '💡 СВЕТ КАЧАЕТСЯ!');
    }
  },
});
match.stop(); // боты не играют за меню

renderProfileUI();

function updateSize() {
  const w = Math.round(window.visualViewport?.width || window.innerWidth);
  const h = Math.round(window.visualViewport?.height || window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, activePreset.maxDpr);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  const aspect = w / Math.max(1, h);
  camera.aspect = aspect;
  const refAspect = 16 / 9;
  if (aspect < refAspect) {
    const refVFovRad = (58 * Math.PI) / 180;
    const hFovRad = 2 * Math.atan(Math.tan(refVFovRad / 2) * refAspect);
    const targetVFovRad = 2 * Math.atan(Math.tan(hFovRad / 2) / Math.max(0.45, aspect));
    baseFov = THREE.MathUtils.clamp((targetVFovRad * 180) / Math.PI, 58, 98);
  } else {
    baseFov = THREE.MathUtils.clamp(58 + (aspect - refAspect) * 6, 58, 66);
  }
  if (aspect > refAspect) {
    const extra = Math.min(0.85, aspect - refAspect);
    baseCamZ = 2.52 + extra * 0.62;
    baseCamY = 1.18 + extra * 0.14;
  } else if (aspect < 1.6) {
    const tight = Math.min(1.1, 1.6 - aspect);
    baseCamZ = 2.52 + tight * 0.55;
    baseCamY = 1.18 + tight * 0.18;
  } else {
    baseCamZ = 2.52;
    baseCamY = 1.18;
  }
  camera.fov = baseFov;
  if (typeof cardsManager.setCompactMode === 'function') {
    cardsManager.setCompactMode(aspect < 0.85);
  }
  camera.updateProjectionMatrix();
  metaDpr.textContent = `${dpr.toFixed(2)}×`;
}

function applyQuality(mode) {
  currentMode = mode;
  saveQualityMode(mode);
  activePreset = resolveQualityPreset(mode);

  renderer.shadowMap.enabled = activePreset.shadows;
  scene.fog.density = activePreset.fogDensity;
  lamp.applyQuality(activePreset);
  updateSize();

  qualityButtons.forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.quality === mode);
  });
  metaProfile.textContent =
    mode === 'auto' ? `Авто → ${activePreset.label}` : activePreset.label;
  metaFx.textContent = `${activePreset.shadows ? 'Тени вкл' : 'Без теней'} · ${activePreset.dustCount} пылинок`;
}

applyQuality(currentMode);

// Навигация главного меню
ymTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    activeCustomTab = tab.dataset.ctab;
    ymTabs.forEach((t) => t.classList.toggle('active', t.dataset.ctab === activeCustomTab));
    renderCustomTab();
  });
});

shopTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    activeShopTab = tab.dataset.stab;
    shopTabs.forEach((t) => t.classList.toggle('active', t.dataset.stab === activeShopTab));
    showShopMessage('');
    renderShop();
  });
});

if (btnMenu) btnMenu.addEventListener('click', () => setMenuOpen(true));
if (btnResultMenu) btnResultMenu.addEventListener('click', () => setMenuOpen(true));

if (btnMenuPlay) btnMenuPlay.addEventListener('click', () => {
  sfx.unlock();
  onlineMatch.deactivate();
  setMenuOpen(false);
  resetLampBump(); match.startNewMatch();
});
if (btnMenuDuel) btnMenuDuel.addEventListener('click', () => {
  sfx.unlock();
  onlineMatch.deactivate();
  setMenuOpen(false);
  resetLampBump(); match.startInstantDuelTest();
});
if (btnMenuShop) btnMenuShop.addEventListener('click', () => openShop('backs'));
if (btnCloseShop) btnCloseShop.addEventListener('click', () => shopModal.classList.add('hidden'));
if (btnMenuSettings) btnMenuSettings.addEventListener('click', () => settingsPanel.classList.toggle('hidden'));
if (btnMenuProfile) btnMenuProfile.addEventListener('click', () => {
  renderProfileUI();
  profileModal.classList.remove('hidden');
});
if (btnCloseProfile) btnCloseProfile.addEventListener('click', () => profileModal.classList.add('hidden'));
if (btnMenuRules) btnMenuRules.addEventListener('click', () => rulesModal?.classList.remove('hidden'));
if (btnCloseRules) btnCloseRules.addEventListener('click', () => rulesModal?.classList.add('hidden'));

const roomClient = createRoomClient({
  onStatus({ state: st, text }) {
    // только когда авто-попытки кончились; иначе меню вызовет disconnect() и отменит их
    if (st === 'idle' && onlineMatch.isActive()) {
      onlineMatch.deactivate();
      setMenuOpen(true);
      onlineModal?.classList.remove('hidden');
      text = 'Связь с сервером потеряна. Подключись заново.';
    }
    if (onlineStatus) onlineStatus.textContent = text;
    if (btnOnlineDisconnect) btnOnlineDisconnect.disabled = st !== 'connected' && st !== 'connecting';
    setLobbyState(st === 'connected' || st === 'connecting');
    document.getElementById('btn-online-rejoin')?.classList.toggle('hidden', !(st === 'idle' && roomClient.canRejoin()));
    if (st !== 'connected') {
      stopQuickCountdown();
      if (onlineRoster) onlineRoster.innerHTML = '';
    }
    if (st !== 'connected' && btnRestart) btnRestart.classList.remove('hidden');
    if (st !== 'connected') {
      myOnlineId = null;
      isOnlineHost = false;
      if (btnOnlineStart) btnOnlineStart.disabled = true;
    }
  },
  onMessage(msg) {
    if (msg.type === 'joined') {
      myOnlineId = msg.you || null;
      isOnlineHost = Boolean(msg.isHost);
      isQuickMatch = Boolean(msg.isPublic);
      if (msg.reconnected) { // возвращаемся прямо за стол
        onlineModal?.classList.add('hidden');
        match.stop();
        setMenuOpen(false);
        onlineMatch.activate();
      }
      if (btnOnlineStart) btnOnlineStart.disabled = !isOnlineHost;
      if (onlineCode && !isQuickMatch) onlineCode.value = msg.room;
      if (onlineStatus) onlineStatus.textContent = `Комната ${msg.room}. Пригласи друга или начни с ботами.`;
      setLobbyState(true, true);
    }
    if (msg.type === 'roster') {
      if (msg.hostId && myOnlineId) {
        isOnlineHost = msg.hostId === myOnlineId;
      }
      if (btnOnlineStart) btnOnlineStart.disabled = !isOnlineHost;
      setLobbyState(true, true);
      stopQuickCountdown();
      if (msg.isPublic && msg.startsIn > 0) {
        const endsAt = Date.now() + msg.startsIn;
        const tick = () => {
          const sec = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
          if (onlineStatus) onlineStatus.textContent = `Ищем игроков: ${msg.roster.length}/4. Старт через ${sec} с (пустые места займут боты)`;
        };
        tick();
        quickCountdown = setInterval(tick, 500);
      }
      if (onlineRoster) {
        onlineRoster.innerHTML = (msg.roster || [])
          .map((p) => `<span class="roster-pill">${p.isHost ? '👑 ' : '● '}${esc(p.name)}</span>`)
          .join('');
      }
    }
    if (msg.type === 'game_state' || msg.type === 'reaction' || msg.type === 'face' || msg.type === 'wipe' || msg.type === 'sweat' || msg.type === 'lamp_bump') {
      if (msg.type === 'game_state' && msg.event === 'match_started') {
        if (onlineModal) onlineModal.classList.add('hidden');
        stopQuickCountdown();
        resetLampBump();
        match.stop();
        setMenuOpen(false);
        onlineMatch.activate();
        if (btnRestart) btnRestart.classList.toggle('hidden', !isOnlineHost);
      }
      onlineMatch.handleServerMessage(msg);
    }
    syncOnlineUi();
    if (msg.type === 'error' && onlineStatus) {
      onlineStatus.textContent = msg.message || 'Ошибка комнаты';
    }
  },
});

const onlineMatch = createOnlineMatchAdapter({
  roomClient,
  cardsManager,
  lamp,
  characters,
  sfx,
  onHudUpdate: renderHud,
  onEvent(evt, data) {
    if (evt === 'lamp_bump') {
      applyLampBumpFX(data?.name ? `💡 ${data.name} ТОЛКНУЛ ЛАМПУ!` : '💡 СВЕТ КАЧАЕТСЯ!');
    } else if (evt === 'sniper') {
      profile.recordQuestEvent('sniper_1');
      triggerShake(0.11, 6.2);
      triggerVignette('gold');
      showFxToast('🎯 СНАЙПЕР!', 'gold');
    }
  },
});

if (btnMenuOnline) btnMenuOnline.addEventListener('click', () => {
  if (onlineModal) onlineModal.classList.remove('hidden');
});
if (btnCloseOnline) btnCloseOnline.addEventListener('click', () => {
  if (onlineModal) onlineModal.classList.add('hidden');
});
if (btnGenCode) btnGenCode.addEventListener('click', () => {
  if (onlineCode) onlineCode.value = generateRoomCode();
});
const SERVER_URL_KEY = 'tormoz52_ws_url';
try {
  const savedWs = localStorage.getItem(SERVER_URL_KEY) || '';
  if (onlineUrl) onlineUrl.value = resolveDefaultServerUrl(savedWs);
} catch {
  if (onlineUrl) onlineUrl.value = resolveDefaultServerUrl('');
}

if (btnCopyInvite) btnCopyInvite.addEventListener('click', async () => {
  const code = (onlineCode?.value || '').trim().toUpperCase() || generateRoomCode();
  if (onlineCode) onlineCode.value = code;
  const inviteUrl = new URL(window.location.href);
  inviteUrl.searchParams.set('room', code);
  const wsVal = (onlineUrl?.value || '').trim();
  if (wsVal) inviteUrl.searchParams.set('server', wsVal);
  const text = inviteUrl.toString();
  try {
    await navigator.clipboard.writeText(text);
    if (onlineStatus) onlineStatus.textContent = `Ссылка скопирована! Отправь её другу (код ${code}).`;
  } catch {
    if (onlineStatus) onlineStatus.textContent = `Скопируй ссылку: ${text}`;
  }
});

// Авто-заполнение комнаты по ссылке-приглашению (?room=...&server=...)
try {
  const params = new URLSearchParams(window.location.search);
  const inviteRoom = params.get('room');
  const inviteServer = params.get('server');
  if (inviteServer && onlineUrl) {
    onlineUrl.value = inviteServer;
    localStorage.setItem(SERVER_URL_KEY, inviteServer);
  }
  if (inviteRoom && onlineCode) {
    onlineCode.value = inviteRoom.toUpperCase().slice(0, 12);
    if (onlineModal) onlineModal.classList.remove('hidden');
    if (onlineStatus) onlineStatus.textContent = `Тебя пригласили в комнату ${onlineCode.value}. Нажми «Войти».`;
    document.getElementById('online-join-box')?.setAttribute('open', '');
  }
} catch { /* ignore */ }

btnOnlineConnect?.addEventListener('click', () => {
  const code = (onlineCode?.value || '').trim();
  if (code) connectOnlineQuick({ code });
  else if (onlineStatus) onlineStatus.textContent = 'Введи код комнаты';
});

document.getElementById('btn-online-rejoin')?.addEventListener('click', () => roomClient.rejoin());

// Регистрация PWA Service Worker (только на http/https)
if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
if (btnOnlineStart) btnOnlineStart.addEventListener('click', () => {
  sfx.unlock();
  roomClient.send({ type: 'start_match' });
});
if (btnOnlineDisconnect) btnOnlineDisconnect.addEventListener('click', () => {
  onlineMatch.deactivate();
  roomClient.disconnect();
  myOnlineId = null;
  isOnlineHost = false;
  if (btnOnlineStart) btnOnlineStart.disabled = true;
  if (onlineRoster) onlineRoster.innerHTML = '';
  syncOnlineUi();
});
if (btnSaveNick) btnSaveNick.addEventListener('click', () => {
  profile.setNickname(profileNickInput?.value);
  renderProfileUI();
  sfx.unlock();
  sfx.cardSelect();
});
if (btnDaily) btnDaily.addEventListener('click', () => {
  const res = profile.claimDaily();
  if (res.ok) {
    sfx.unlock();
    sfx.victory();
    renderProfileUI();
  }
});

btnSettings.addEventListener('click', () => settingsPanel.classList.toggle('hidden'));
btnCloseSettings.addEventListener('click', () => settingsPanel.classList.add('hidden'));
qualityButtons.forEach((btn) => btn.addEventListener('click', () => applyQuality(btn.dataset.quality)));

// Синхронизируем эмбиент комнаты из профиля
sfx.setAmbientEnabled(profile.getSnapshot().ambientEnabled !== false);
if (btnAmbientToggle) {
  btnAmbientToggle.addEventListener('click', () => {
    const next = profile.setAmbientEnabled(!sfx.isAmbientEnabled());
    sfx.setAmbientEnabled(next);
    btnAmbientToggle.textContent = next ? 'Вкл' : 'Выкл';
    btnAmbientToggle.classList.toggle('active', next);
  });
}
if (btnSumHintToggle) {
  btnSumHintToggle.addEventListener('click', () => {
    const cur = profile.getSnapshot().showSumHint !== false;
    const next = profile.setShowSumHint(!cur);
    btnSumHintToggle.textContent = next ? 'Вкл' : 'Выкл';
    btnSumHintToggle.classList.toggle('active', next);
    renderProfileUI();
  });
}

btnSound.addEventListener('click', () => {
  const on = sfx.setEnabled(!sfx.isEnabled());
  btnSound.textContent = on ? '🔊' : '🔇';
  btnSound.classList.toggle('muted', !on);
});

if (btnDuelTest) btnDuelTest.addEventListener('click', () => {
  sfx.unlock();
  onlineMatch.deactivate();
  resetLampBump(); match.startInstantDuelTest();
});
btnRestart.addEventListener('click', () => {
  sfx.unlock();
  if (onlineMatch.isActive() && isOnlineHost) roomClient.send({ type: 'start_match' });
  else { onlineMatch.deactivate(); resetLampBump(); match.startNewMatch(); }
});
btnRematch.addEventListener('click', () => {
  sfx.unlock();
  sfx.cardSlap();
  if (onlineMatch.isActive() && isQuickMatch) {
    onlineMatch.deactivate();
    resultModal.classList.add('hidden');
    setMenuOpen(true);
    onlineModal?.classList.remove('hidden');
    connectOnlineQuick({ quick: true });
    return;
  }
  if (onlineMatch.isActive() && isOnlineHost) {
    roomClient.send({ type: 'start_match' });
  } else {
    onlineMatch.deactivate();
    resultModal.classList.add('hidden');
    resetLampBump(); match.startNewMatch();
  }
});
btnResultDuel.addEventListener('click', () => {
  sfx.unlock();
  onlineMatch.deactivate();
  resetLampBump(); match.startInstantDuelTest();
});
if (btnSpectateWatch) btnSpectateWatch.addEventListener('click', () => {
  sfx.unlock();
  match.enterSpectatorMode();
});
if (btnSpectateLeave) btnSpectateLeave.addEventListener('click', () => {
  sfx.unlock();
  const place = match.getMyPlace();
  if (place) {
    profile.recordMatchResult({ win: place === 1, placement: place });
    renderProfileUI();
  }
  resetLampBump(); match.startNewMatch();
});
btnBrake?.addEventListener('click', () => {
  if (onlineMatch.isActive()) onlineMatch.brake();
  else match.humanBrake();
});
btnPlay.addEventListener('click', () => {
  if (lastHudIsInterceptor) {
    stopInterceptCountdown();
    if (typeof cardsManager.triggerHandGesture === 'function') {
      cardsManager.triggerHandGesture('angry', '😡');
    }
    triggerShake(0.11, 5.5);
    triggerVignette('gold');
    showFxToast('✋ ХЛОПОК!', 'gold');
    sfx.unlock();
    sfx.cardSlap();
  }
  if (onlineMatch.isActive()) onlineMatch.playSelected();
  else match.humanPlaySelected();
});
btnTake.addEventListener('click', () => {
  if (onlineMatch.isActive()) onlineMatch.takeTable();
  else match.humanTakeTable();
});

function doWipeSweat() {
  if (inMenu) return;
  const wiped = onlineMatch.isActive() ? onlineMatch.wipeSweat() : match.wipeHumanSweat();
  if (!wiped) return;
  if (typeof cardsManager.triggerHandWipe === 'function') {
    cardsManager.triggerHandWipe();
  }
  if (wipeFlash) {
    wipeFlash.classList.remove('hidden', 'sweep');
    void wipeFlash.offsetWidth;
    wipeFlash.classList.add('sweep');
    if (wipeFlashTimer) clearTimeout(wipeFlashTimer);
    wipeFlashTimer = setTimeout(() => wipeFlash.classList.add('hidden'), 440);
  }
}

if (btnWipe) btnWipe.addEventListener('click', (e) => { e.stopPropagation(); doWipeSweat(); });
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyW' || e.code === 'Space') doWipeSweat();
});

if (btnReact && reactionPicker) {
  btnReact.addEventListener('click', (e) => {
    e.stopPropagation();
    reactionPicker.classList.toggle('hidden');
  });
  document.addEventListener('click', () => reactionPicker.classList.add('hidden'));
}

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const pointer = { x: 0, y: 0 };

function updateNdc(e) {
  const rect = canvas.getBoundingClientRect();
  ndc.x = ((e.clientX - rect.left) / (rect.width || window.innerWidth)) * 2 - 1;
  ndc.y = -((e.clientY - rect.top) / (rect.height || window.innerHeight)) * 2 + 1;
  pointer.x = ndc.x;
  pointer.y = -ndc.y;
}

window.addEventListener('pointermove', (e) => {
  updateNdc(e);
  if (inMenu) return;
  raycaster.setFromCamera(ndc, camera);

  const pickHits = raycaster.intersectObjects(cardsManager.getDuelPickMeshes(), false);
  if (pickHits.length > 0) {
    cardsManager.setHoveredCard(null);
    canvas.classList.add('pointer');
    return;
  }

  const handHits = raycaster.intersectObjects(cardsManager.getHandMeshes(), false);
  if (handHits.length > 0) {
    const hid = handHits[0].object.userData.cardId;
    if (hid !== lastHoveredCardId && typeof sfx.cardHover === 'function') sfx.cardHover();
    lastHoveredCardId = hid;
    cardsManager.setHoveredCard(hid);
    canvas.classList.add('pointer');
  } else {
    lastHoveredCardId = null;
    cardsManager.setHoveredCard(null);
    canvas.classList.remove('pointer');
  }
});

let lookActive = true;
const trackLook = (e) => {
  lookActive = e.pointerType === 'mouse' || (e.type !== 'pointerup' && e.type !== 'pointercancel' && e.target === canvas);
};
for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) window.addEventListener(type, trackLook);

canvas.addEventListener('pointerdown', (e) => {
  if (inMenu) return;
  updateNdc(e);
  raycaster.setFromCamera(ndc, camera);

  const pickHits = raycaster.intersectObjects(cardsManager.getDuelPickMeshes(), false);
  if (pickHits.length > 0) {
    const pickId = pickHits[0].object.userData.duelPickId;
    if (onlineMatch.isActive() && typeof onlineMatch.pickDuelHiddenCard === 'function') {
      onlineMatch.pickDuelHiddenCard(pickId);
    } else {
      match.pickDuelHiddenCard(pickId);
    }
    return;
  }

  const handHits = raycaster.intersectObjects(cardsManager.getHandMeshes(), false);
  if (handHits.length > 0) {
    const cardId = handHits[0].object.userData.cardId;
    if (onlineMatch.isActive()) onlineMatch.toggleCardSelect(cardId);
    else match.toggleCardSelect(cardId);
  }
});

window.addEventListener('resize', updateSize);
window.addEventListener('orientationchange', () => setTimeout(updateSize, 120));
const btnForceLandscape = document.getElementById('btn-force-landscape');
if (btnForceLandscape) {
  btnForceLandscape.addEventListener('click', async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      if (screen.orientation && screen.orientation.lock) {
        await screen.orientation.lock('landscape');
      }
    } catch (_) {
      // iOS Safari или браузер без поддержки orientation.lock — пользователь просто поворачивает телефон
    }
    setTimeout(updateSize, 150);
  });
}

const clock = new THREE.Clock();
let fpsFrames = 0;
let fpsTime = 0;

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  const targetYaw = lookActive ? -pointer.x * 0.44 : 0;
  const targetPitch = THREE.MathUtils.clamp(BASE_PITCH - (lookActive ? pointer.y * 0.24 : 0), -0.44, 0.16);
  currentYaw += (targetYaw - currentYaw) * Math.min(1, delta * 5.0);
  currentPitch += (targetPitch - currentPitch) * Math.min(1, delta * 5.0);

  let shakeX = 0, shakeY = 0, shakeZ = 0;
  if (camShake > 0.001) {
    shakeX = (Math.random() * 2 - 1) * camShake * 0.55;
    shakeY = (Math.random() * 2 - 1) * camShake * 0.45;
    shakeZ = (Math.random() * 2 - 1) * camShake * 0.14;
    camShake = Math.max(0, camShake - delta * 0.36);
  } else {
    camShake = 0;
  }
  camera.position.set(shakeX, baseCamY + shakeY, baseCamZ);
  camera.rotation.y = currentYaw;
  camera.rotation.x = currentPitch;
  camera.rotation.z = shakeZ;
  if (camZoomKick > 0.02) {
    camZoomKick = Math.max(0, camZoomKick - delta * 15);
    camera.fov = baseFov - camZoomKick;
    camera.updateProjectionMatrix();
  } else if (Math.abs(camera.fov - baseFov) > 0.05) {
    camera.fov = baseFov;
    camera.updateProjectionMatrix();
  }

  const targetFog = isDuelVisual ? activePreset.fogDensity * 1.9 : activePreset.fogDensity;
  scene.fog.density += (targetFog - scene.fog.density) * Math.min(1, delta * 3.0);

  if (inMenu) {
    fpsFrames += 1;
    fpsTime += delta;
    if (fpsTime >= 0.5) {
      metaFps.textContent = String(Math.round(fpsFrames / fpsTime));
      fpsFrames = 0;
      fpsTime = 0;
    }
    return;
  }

  lamp.update(elapsed, delta);
  characters.update(elapsed, delta);
  cardsManager.update(elapsed, delta);
  if (onlineMatch.isActive()) onlineMatch.update(delta);
  else match.update(delta);
  renderer.render(scene, camera);

  fpsFrames += 1;
  fpsTime += delta;
  if (fpsTime >= 0.5) {
    const fps = Math.round(fpsFrames / fpsTime);
    metaFps.textContent = String(fps);
    if (currentMode === 'auto' && activePreset.id !== 'low' && fps > 0 && fps < 28) {
      lowFpsStreak += 1;
      if (lowFpsStreak >= 4) {
        lowFpsStreak = 0;
        activePreset = resolveQualityPreset('low');
        renderer.shadowMap.enabled = false;
        scene.fog.density = activePreset.fogDensity;
        lamp.applyQuality(activePreset);
        updateSize();
        metaProfile.textContent = `Авто → ${activePreset.label}`;
      }
    } else {
      lowFpsStreak = 0;
    }
    fpsFrames = 0;
    fpsTime = 0;
  }
}

animate();

// Step 43: Закрытие модалок профиля/магазина/правил/онлайна кликом вне окна и по Esc
[profileModal, shopModal, rulesModal, onlineModal].forEach((modal) => {
  if (!modal) return;
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.add('hidden');
  });
});
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  [profileModal, shopModal, rulesModal, onlineModal].forEach((modal) => {
    if (modal && !modal.classList.contains('hidden')) modal.classList.add('hidden');
  });
});

// Step 48: Кнопка «Толкнуть лампу» (1 раз за матч)
function applyLampBumpFX(label = '💡 СВЕТ КАЧАЕТСЯ!') {
  sfx.cardSlap();
  if (typeof lamp.triggerBump === 'function') lamp.triggerBump();
  triggerShake(0.12);
  showFxToast(label, 'gold');
  document.body.classList.add('lamp-bumped');
  if (sumBadge) sumBadge.classList.add('lamp-flicker');
  if (lampFlickerTimer) clearTimeout(lampFlickerTimer);
  lampFlickerTimer = setTimeout(() => {
    document.body.classList.remove('lamp-bumped');
    if (sumBadge) sumBadge.classList.remove('lamp-flicker');
  }, 4200);
}
if (btnBumpLamp) {
  btnBumpLamp.addEventListener('click', () => {
    if (inMenu || lampBumpUsed) return;
    lampBumpUsed = true;
    btnBumpLamp.disabled = true;
    btnBumpLamp.classList.add('used');
    sfx.unlock();
    if (onlineMatch.isActive() && typeof onlineMatch.bumpLamp === 'function') {
      onlineMatch.bumpLamp();
    }
    applyLampBumpFX('💡 СВЕТ КАЧАЕТСЯ!');
  });
}

// Step 49: Кнопка «Поделиться» карточкой итогов
const btnShareResult = document.getElementById('btn-share-result');
if (btnShareResult) {
  btnShareResult.addEventListener('click', async () => {
    const text = lastShareSummary || 'Сыграл в Тормоз 52!';
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    const prev = btnShareResult.textContent;
    btnShareResult.textContent = '✓ Скопировано';
    setTimeout(() => { btnShareResult.textContent = prev; }, 1600);
  });
}

// Step 51: Быстрый матч (matchmaking) + авто-подстановка LAN IP ноутбука для телефонов
function connectOnlineQuick({ quick = false, code = '' } = {}) {
  sfx.unlock();
  onlineMatch.deactivate();
  isQuickMatch = quick;
  const wsVal = (onlineUrl?.value || 'ws://localhost:8080').trim();
  const snap = profile.getSnapshot();
  roomClient.connect({ serverUrl: wsVal, code, quick, nickname: snap.nickname, avatar: { ...(snap.avatar || {}), isPrime: Boolean(snap.isPrime) } });
}
if (btnOnlineQuick) btnOnlineQuick.addEventListener('click', () => connectOnlineQuick({ quick: true }));
if (btnMenuQuickOnline) {
  btnMenuQuickOnline.addEventListener('click', () => {
    if (onlineModal) onlineModal.classList.remove('hidden');
    connectOnlineQuick({ quick: true });
  });
}
if (btnOnlineCreate) btnOnlineCreate.addEventListener('click', () => connectOnlineQuick({ code: generateRoomCode() }));

{
  const host = window.location.hostname;
  const isLan = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);
  if (onlineUrl && isLan && /localhost/.test(onlineUrl.value)) onlineUrl.value = `ws://${host}:8080`;
}

// Step 53: Кнопки мини-обучения
if (btnTutOk) {
  btnTutOk.addEventListener('click', () => {
    if (activeTutKey) tutSeen[activeTutKey] = true;
    if (tutPill) tutPill.classList.add('hidden');
    if (tutSeen.atk && tutSeen.def && tutSeen.int) {
      profile.setTutorialDone(true);
    }
  });
}
if (btnTutSkip) {
  btnTutSkip.addEventListener('click', () => {
    tutSeen = { atk: true, def: true, int: true };
    profile.setTutorialDone(true);
    if (tutPill) tutPill.classList.add('hidden');
  });
}
