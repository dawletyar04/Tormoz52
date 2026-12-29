// Глава 3.1: Локальный профиль, кастомизация персонажа, 14 эмоций лица, стикеры, магазин и Prime

const STORAGE_KEY = 'tormoz52_profile_v2';

export const CARD_BACK_SKINS = [
  {
    id: 'burgundy',
    name: 'Бордовая классика',
    price: 0,
    bg: '#5a1720',
    border: '#e5c179',
    inner: 'rgba(229, 193, 121, 0.35)',
    diamond: 'rgba(229, 193, 121, 0.28)',
    swatch: 'linear-gradient(135deg, #5a1720 0%, #3a0d13 100%)',
  },
  {
    id: 'emerald',
    name: 'Изумрудное сукно',
    price: 450,
    bg: '#134433',
    border: '#9de5c1',
    inner: 'rgba(157, 229, 193, 0.38)',
    diamond: 'rgba(240, 210, 130, 0.32)',
    swatch: 'linear-gradient(135deg, #1b6048 0%, #0d2e22 100%)',
  },
  {
    id: 'obsidian',
    name: 'Чёрный обсидиан',
    price: 850,
    bg: '#151821',
    border: '#72a8ff',
    inner: 'rgba(114, 168, 255, 0.38)',
    diamond: 'rgba(255, 75, 95, 0.34)',
    swatch: 'linear-gradient(135deg, #252b3b 0%, #0e1017 100%)',
  },
  {
    id: 'royal_gold',
    name: 'Золото Дуэли',
    price: 1400,
    bg: '#4b330c',
    border: '#ffd452',
    inner: 'rgba(255, 212, 82, 0.5)',
    diamond: 'rgba(255, 240, 180, 0.45)',
    swatch: 'linear-gradient(135deg, #b88218 0%, #4b330c 100%)',
  },
];

export const SKIN_TONES = [
  { id: 'fair', label: 'Светлый', hex: '#e7c3a8' },
  { id: 'warm', label: 'Тёплый', hex: '#d4ab8c' },
  { id: 'tan', label: 'Загар', hex: '#b98c6f' },
  { id: 'bronze', label: 'Бронза', hex: '#94674c' },
  { id: 'dark', label: 'Тёмный', hex: '#634131' },
];

export const SHIRT_COLORS = [
  { id: 'cream', hex: '#e6dfd1' },
  { id: 'navy', hex: '#24334b' },
  { id: 'crimson', hex: '#7a202b' },
  { id: 'olive', hex: '#2f3b2c' },
  { id: 'charcoal', hex: '#1e2026' },
  { id: 'gold', hex: '#b98c2c' },
];

export const PANTS_COLORS = [
  { id: 'black', hex: '#17191f' },
  { id: 'slate', hex: '#2f3644' },
  { id: 'brown', hex: '#402c22' },
  { id: 'khaki', hex: '#5d5342' },
  { id: 'burgundy', hex: '#3d1922' },
];

export const HAT_STYLES = [
  { id: 'none', name: 'Без шапки', price: 0, prime: false },
  { id: 'bowler', name: 'Котелок', price: 0, prime: false },
  { id: 'fedora', name: 'Федора', price: 0, prime: false },
  { id: 'cap', name: 'Кепка', price: 0, prime: false },
  { id: 'tophat', name: 'Цилиндр', price: 0, prime: true },
];

// 14 эмоций лица (бесплатные, магазинные и Prime)
export const FACE_EMOTIONS = [
  { id: 'neutral', name: 'Спокойное', emoji: '😐', price: 0, prime: false, mood: 'neutral' },
  { id: 'smile', name: 'Улыбка', emoji: '🙂', price: 0, prime: false, mood: 'laugh' },
  { id: 'laugh', name: 'Смех', emoji: '😄', price: 0, prime: false, mood: 'laugh' },
  { id: 'angry', name: 'Злость', emoji: '😠', price: 0, prime: false, mood: 'angry' },
  { id: 'sad', name: 'Грусть', emoji: '😢', price: 0, prime: false, mood: 'sad' },
  { id: 'shock', name: 'Шок', emoji: '😱', price: 0, prime: false, mood: 'shock' },
  { id: 'wink', name: 'Подмигнуть', emoji: '😉', price: 320, prime: false, mood: 'laugh' },
  { id: 'sly', name: 'Хитрый', emoji: '😏', price: 550, prime: false, mood: 'laugh' },
  { id: 'bored', name: 'Скука', emoji: '😒', price: 420, prime: false, mood: 'neutral' },
  { id: 'cry', name: 'Слёзы', emoji: '😭', price: 780, prime: false, mood: 'sad' },
  { id: 'rage', name: 'Ярость', emoji: '🤬', price: 1150, prime: false, mood: 'angry' },
  { id: 'cool', name: 'Кайф', emoji: '😎', price: 0, prime: true, mood: 'laugh' },
  { id: 'pout', name: 'Обида', emoji: '😤', price: 0, prime: true, mood: 'angry' },
  { id: 'fear', name: 'Ужас', emoji: '😨', price: 0, prime: true, mood: 'shock' },
];

// Стикеры / смайлики для реакций в игре
export const STICKER_ITEMS = [
  { id: '😂', name: 'Смех', price: 0, prime: false, mood: 'laugh' },
  { id: '🤡', name: 'Клоун', price: 0, prime: false, mood: 'laugh' },
  { id: '🔥', name: 'Огонь', price: 0, prime: false, mood: 'angry' },
  { id: '😡', name: 'Злость', price: 0, prime: false, mood: 'angry' },
  { id: '😱', name: 'Шок', price: 0, prime: false, mood: 'shock' },
  { id: '💀', name: 'Череп', price: 0, prime: false, mood: 'sad' },
  { id: '👍', name: 'Класс', price: 0, prime: false, mood: 'laugh' },
  { id: '😢', name: 'Грусть', price: 0, prime: false, mood: 'sad' },
  { id: '😈', name: 'Дьявол', price: 520, prime: false, mood: 'angry' },
  { id: '🫡', name: 'Салют', price: 340, prime: false, mood: 'laugh' },
  { id: '🫠', name: 'Таю', price: 300, prime: false, mood: 'sad' },
  { id: '🥶', name: 'Холодно', price: 620, prime: false, mood: 'shock' },
  { id: '🤯', name: 'Взрыв мозга', price: 780, prime: false, mood: 'shock' },
  { id: '🤑', name: 'Богач', price: 980, prime: false, mood: 'laugh' },
  { id: '🙄', name: 'Закатил глаза', price: 280, prime: false, mood: 'neutral' },
  { id: '👑', name: 'Корона', price: 0, prime: true, mood: 'laugh' },
  { id: '💎', name: 'Алмаз', price: 0, prime: true, mood: 'laugh' },
  { id: '⚡', name: 'Молния', price: 0, prime: true, mood: 'angry' },
  { id: '🐐', name: 'GOAT', price: 0, prime: true, mood: 'laugh' },
];

export const TABLE_SKINS = [
  {
    id: 'classic',
    name: 'Классика',
    price: 0,
    prime: false,
    base: '#184b36',
    inner: 'rgba(46, 130, 92, 0.35)',
    outer: 'rgba(8, 28, 20, 0.45)',
    ring: 'rgba(235, 198, 120, 0.28)',
    ring2: 'rgba(235, 198, 120, 0.14)',
    swatch: 'radial-gradient(circle, #2a7856, #113626)',
    border: '#d4af5f',
  },
  {
    id: 'crimson',
    name: 'Рубиновое',
    price: 650,
    prime: false,
    base: '#4d1822',
    inner: 'rgba(155, 42, 62, 0.38)',
    outer: 'rgba(24, 6, 10, 0.5)',
    ring: 'rgba(242, 198, 110, 0.34)',
    ring2: 'rgba(242, 198, 110, 0.16)',
    swatch: 'radial-gradient(circle, #8a2638, #300e15)',
    border: '#e5b85c',
  },
  {
    id: 'sapphire',
    name: 'Сапфир',
    price: 900,
    prime: false,
    base: '#142a4a',
    inner: 'rgba(42, 92, 160, 0.38)',
    outer: 'rgba(6, 14, 28, 0.5)',
    ring: 'rgba(198, 218, 245, 0.34)',
    ring2: 'rgba(198, 218, 245, 0.16)',
    swatch: 'radial-gradient(circle, #27538e, #0c1b30)',
    border: '#b8d0ee',
  },
  {
    id: 'vip',
    name: 'VIP Чёрный',
    price: 0,
    prime: true,
    base: '#141418',
    inner: 'rgba(58, 52, 42, 0.38)',
    outer: 'rgba(4, 4, 6, 0.6)',
    ring: 'rgba(246, 201, 14, 0.45)',
    ring2: 'rgba(246, 201, 14, 0.22)',
    swatch: 'radial-gradient(circle, #35302a, #0a0a0d)',
    border: '#f6c90e',
  },
];

export const DAILY_QUESTS = [
  { id: 'play_2', title: 'Сыграй 2 матча', target: 2, coins: 45, xp: 30 },
  { id: 'sniper_1', title: 'Сделай снайпер', target: 1, coins: 60, xp: 35 },
  { id: 'duel_win', title: 'Выиграй Дуэль', target: 1, coins: 70, xp: 40 },
];

export const ACHIEVEMENTS = [
  { id: 'first_win', icon: '🥇', title: 'Первая победа', target: 1, coins: 50, xp: 30, metric: (d) => d.wins || 0 },
  { id: 'sniper_pro', icon: '🎯', title: 'Меткий снайпер (×3)', target: 3, coins: 75, xp: 45, metric: (d) => d.snipers || 0 },
  { id: 'duel_champ', icon: '⚡', title: 'Король Дуэли', target: 1, coins: 80, xp: 50, metric: (d) => d.duelWins || 0 },
  { id: 'streak_3', icon: '🔥', title: 'Серия из 3 побед', target: 3, coins: 100, xp: 60, metric: (d) => d.bestStreak || 0 },
  { id: 'veteran_10', icon: '🃏', title: 'Завсегдатай (10 игр)', target: 10, coins: 90, xp: 55, metric: (d) => d.matches || 0 },
  { id: 'collector', icon: '🎨', title: 'Коллекционер столов', target: 2, coins: 60, xp: 35, metric: (d) => (d.ownedTables || []).length },
];

export const PRIME_PRICE = 2500;

function getTodayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function defaultProfile() {
  return {
    nickname: 'Игрок 1',
    coins: 220,
    xp: 0,
    matches: 0,
    wins: 0,
    duelWins: 0,
    streak: 0,
    bestStreak: 0,
    snipers: 0,
    achievementsClaimed: [],
    ambientEnabled: true,
    showSumHint: true,
    tutorialDone: false,
    lastDailyDate: '',
    isPrime: false,
    ownedBacks: ['burgundy'],
    equippedBack: 'burgundy',
    ownedTables: ['classic'],
    equippedTable: 'classic',
    questDate: '',
    questProgress: { play_2: 0, sniper_1: 0, duel_win: 0 },
    questClaimed: [],
    matchHistory: [],
    ownedFaces: ['neutral', 'smile', 'laugh', 'angry', 'sad', 'shock'],
    favoriteFaces: ['neutral', 'laugh', 'angry', 'sad', 'shock'],
    ownedStickers: ['😂', '🤡', '🔥', '😡', '😱', '💀', '👍', '😢'],
    favoriteStickers: ['😂', '🤡', '🔥', '😡', '😱', '💀', '👍', '😢'],
    avatar: {
      skin: '#d4ab8c',
      hat: 'fedora',
      shirt: '#24334b',
      pants: '#17191f',
      face: 'smile',
    },
  };
}

export function createProfileStore() {
  let data = defaultProfile();

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const base = defaultProfile();
      data = {
        ...base,
        ...parsed,
        avatar: { ...base.avatar, ...(parsed.avatar || {}) },
      };
    }
  } catch {
    data = defaultProfile();
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage errors
    }
  }

  function isFaceUnlocked(faceId) {
    const f = FACE_EMOTIONS.find((x) => x.id === faceId);
    if (!f) return false;
    if (f.prime) return Boolean(data.isPrime);
    return f.price === 0 || data.ownedFaces.includes(faceId);
  }

  function isStickerUnlocked(stickerId) {
    const s = STICKER_ITEMS.find((x) => x.id === stickerId);
    if (!s) return false;
    if (s.prime) return Boolean(data.isPrime);
    return s.price === 0 || data.ownedStickers.includes(stickerId);
  }

  function canClaimDaily() {
    return data.lastDailyDate !== getTodayStr();
  }

  function ensureQuestsFresh() {
    const today = getTodayStr();
    if (data.questDate !== today) {
      data.questDate = today;
      data.questProgress = { play_2: 0, sniper_1: 0, duel_win: 0 };
      data.questClaimed = [];
    }
  }

  return {
    getSnapshot() {
      ensureQuestsFresh();
      const level = Math.floor(data.xp / 100) + 1;
      const xpInLevel = data.xp % 100;
      const quests = DAILY_QUESTS.map((q) => {
        const progress = Math.min(q.target, data.questProgress?.[q.id] || 0);
        const claimed = (data.questClaimed || []).includes(q.id);
        return { ...q, progress, done: progress >= q.target, claimed };
      });
      return {
        ...data,
        avatar: { ...data.avatar },
        streak: data.streak || 0,
        snipers: data.snipers || 0,
        ambientEnabled: data.ambientEnabled !== false,
        showSumHint: data.showSumHint !== false,
        tutorialDone: Boolean(data.tutorialDone),
        quests,
        achievements: ACHIEVEMENTS.map((a) => {
          const progress = Math.min(a.target, a.metric(data));
          return {
            id: a.id,
            icon: a.icon,
            title: a.title,
            target: a.target,
            coins: a.coins,
            xp: a.xp,
            progress,
            done: progress >= a.target,
            claimed: (data.achievementsClaimed || []).includes(a.id),
          };
        }),
        matchHistory: (data.matchHistory || []).slice(0, 10),
        level,
        xpInLevel,
        xpNeeded: 100,
        canClaimDaily: canClaimDaily(),
        equippedSkin: CARD_BACK_SKINS.find((s) => s.id === data.equippedBack) || CARD_BACK_SKINS[0],
        favoriteFacesResolved: data.favoriteFaces
          .map((id) => FACE_EMOTIONS.find((f) => f.id === id))
          .filter(Boolean),
        favoriteStickersResolved: data.favoriteStickers
          .map((id) => STICKER_ITEMS.find((s) => s.id === id))
          .filter(Boolean),
      };
    },
    getEquippedSkin() {
      return CARD_BACK_SKINS.find((s) => s.id === data.equippedBack) || CARD_BACK_SKINS[0];
    },
    getEquippedTable() {
      return TABLE_SKINS.find((s) => s.id === data.equippedTable) || TABLE_SKINS[0];
    },
    isTableUnlocked(tableId) {
      const t = TABLE_SKINS.find((x) => x.id === tableId);
      if (!t) return false;
      if (t.prime) return Boolean(data.isPrime);
      return t.price === 0 || (data.ownedTables || ['classic']).includes(tableId);
    },
    buyOrEquipTable(tableId) {
      const t = TABLE_SKINS.find((x) => x.id === tableId);
      if (!t) return { ok: false };
      if (!Array.isArray(data.ownedTables)) data.ownedTables = ['classic'];
      if (t.prime && !data.isPrime) return { ok: false, reason: 'prime' };
      if (t.prime || t.price === 0 || data.ownedTables.includes(tableId)) {
        data.equippedTable = tableId;
        save();
        return { ok: true, action: 'equipped', table: t };
      }
      if (data.coins < t.price) {
        return { ok: false, reason: 'no_coins', need: t.price - data.coins };
      }
      data.coins -= t.price;
      data.ownedTables.push(tableId);
      data.equippedTable = tableId;
      save();
      return { ok: true, action: 'bought', table: t };
    },
    isFaceUnlocked,
    isStickerUnlocked,
    setNickname(name) {
      const clean = String(name || '').trim().slice(0, 14);
      data.nickname = clean || 'Игрок 1';
      save();
      return data.nickname;
    },
    updateAvatar(patch) {
      data.avatar = { ...data.avatar, ...patch };
      save();
      return data.avatar;
    },
    claimDaily() {
      if (!canClaimDaily()) return { ok: false, amount: 0 };
      data.lastDailyDate = getTodayStr();
      const amount = data.isPrime ? 75 : 50;
      data.coins += amount;
      data.xp += 20;
      save();
      return { ok: true, amount };
    },
    buyPrime() {
      if (data.isPrime) return { ok: true, already: true };
      if (data.coins < PRIME_PRICE) {
        return { ok: false, reason: 'no_coins', need: PRIME_PRICE - data.coins };
      }
      data.coins -= PRIME_PRICE;
      data.isPrime = true;
      save();
      return { ok: true };
    },
    buyOrEquipBack(skinId) {
      const skin = CARD_BACK_SKINS.find((s) => s.id === skinId);
      if (!skin) return { ok: false };
      if (data.ownedBacks.includes(skinId)) {
        data.equippedBack = skinId;
        save();
        return { ok: true, action: 'equipped', skin };
      }
      if (data.coins < skin.price) {
        return { ok: false, reason: 'no_coins', need: skin.price - data.coins };
      }
      data.coins -= skin.price;
      data.ownedBacks.push(skinId);
      data.equippedBack = skinId;
      save();
      return { ok: true, action: 'bought', skin };
    },
    buyFace(faceId) {
      const f = FACE_EMOTIONS.find((x) => x.id === faceId);
      if (!f) return { ok: false };
      if (f.prime && !data.isPrime) return { ok: false, reason: 'prime' };
      if (data.ownedFaces.includes(faceId)) return { ok: true, action: 'owned', face: f };
      if (data.coins < f.price) return { ok: false, reason: 'no_coins', need: f.price - data.coins };
      data.coins -= f.price;
      data.ownedFaces.push(faceId);
      if (data.favoriteFaces.length < 8 && !data.favoriteFaces.includes(faceId)) {
        data.favoriteFaces.push(faceId);
      }
      save();
      return { ok: true, action: 'bought', face: f };
    },
    toggleFavoriteFace(faceId) {
      if (!isFaceUnlocked(faceId)) return { ok: false, reason: 'locked' };
      data.avatar.face = faceId;
      const idx = data.favoriteFaces.indexOf(faceId);
      if (idx >= 0) {
        if (data.favoriteFaces.length > 1) data.favoriteFaces.splice(idx, 1);
      } else {
        if (data.favoriteFaces.length >= 8) data.favoriteFaces.shift();
        data.favoriteFaces.push(faceId);
      }
      save();
      return { ok: true };
    },
    buySticker(stickerId) {
      const s = STICKER_ITEMS.find((x) => x.id === stickerId);
      if (!s) return { ok: false };
      if (s.prime && !data.isPrime) return { ok: false, reason: 'prime' };
      if (data.ownedStickers.includes(stickerId)) return { ok: true, action: 'owned', sticker: s };
      if (data.coins < s.price) return { ok: false, reason: 'no_coins', need: s.price - data.coins };
      data.coins -= s.price;
      data.ownedStickers.push(stickerId);
      if (data.favoriteStickers.length < 8 && !data.favoriteStickers.includes(stickerId)) {
        data.favoriteStickers.push(stickerId);
      }
      save();
      return { ok: true, action: 'bought', sticker: s };
    },
    toggleFavoriteSticker(stickerId) {
      if (!isStickerUnlocked(stickerId)) return { ok: false, reason: 'locked' };
      const idx = data.favoriteStickers.indexOf(stickerId);
      if (idx >= 0) {
        if (data.favoriteStickers.length > 1) data.favoriteStickers.splice(idx, 1);
      } else {
        if (data.favoriteStickers.length >= 8) data.favoriteStickers.shift();
        data.favoriteStickers.push(stickerId);
      }
      save();
      return { ok: true };
    },
    recordMatchResult({ win, isDuel = false, placement = null }) {
      data.matches += 1;
      const place = placement || (win ? 1 : 4);
      // Награды по местам: 1-е максимум, 2-е меньше, 3-е ещё меньше, 4-е — 0 монет
      let earnedCoins = 0;
      let earnedXp = 8;
      let streakBonus = 0;
      if (place === 1) {
        earnedCoins = 60;
        earnedXp = isDuel ? 55 : 45;
        data.wins += 1;
        data.streak += 1;
        if (data.streak >= 2) {
          streakBonus = Math.min(40, (data.streak - 1) * 10);
          earnedCoins += streakBonus;
        }
        if (data.streak > data.bestStreak) data.bestStreak = data.streak;
        if (isDuel) data.duelWins += 1;
      } else if (place === 2) {
        earnedCoins = 35;
        earnedXp = 30;
        data.streak = 0;
      } else if (place === 3) {
        earnedCoins = 15;
        earnedXp = 18;
        data.streak = 0;
      } else {
        earnedCoins = 0;
        earnedXp = 8;
        data.streak = 0;
      }
      if (data.isPrime && earnedCoins > 0) earnedCoins = Math.round(earnedCoins * 1.25);
      data.coins += earnedCoins;
      data.xp += earnedXp;
      ensureQuestsFresh();
      data.questProgress.play_2 = (data.questProgress.play_2 || 0) + 1;
      if (isDuel && win) {
        data.questProgress.duel_win = (data.questProgress.duel_win || 0) + 1;
      }
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      if (!Array.isArray(data.matchHistory)) data.matchHistory = [];
      data.matchHistory.unshift({
        place,
        mode: isDuel ? 'Дуэль' : 'Классика',
        coins: earnedCoins,
        time: `${hh}:${mm}`,
      });
      data.matchHistory = data.matchHistory.slice(0, 10);
      save();
      return { earnedCoins, earnedXp, placement: place, streak: data.streak || 0, streakBonus };
    },
    recordQuestEvent(questId) {
      ensureQuestsFresh();
      if (questId === 'sniper_1') {
        data.snipers = (data.snipers || 0) + 1;
      }
      if (!DAILY_QUESTS.some((q) => q.id === questId)) {
        save();
        return;
      }
      data.questProgress[questId] = (data.questProgress[questId] || 0) + 1;
      save();
    },
    claimAchievement(achId) {
      const a = ACHIEVEMENTS.find((x) => x.id === achId);
      if (!a) return { ok: false };
      if ((data.achievementsClaimed || []).includes(achId)) return { ok: false };
      if (a.metric(data) < a.target) return { ok: false };
      if (!Array.isArray(data.achievementsClaimed)) data.achievementsClaimed = [];
      data.achievementsClaimed.push(achId);
      const coins = data.isPrime ? Math.round(a.coins * 1.25) : a.coins;
      data.coins += coins;
      data.xp += a.xp;
      save();
      return { ok: true, coins, xp: a.xp, achievement: a };
    },
    setAmbientEnabled(val) {
      data.ambientEnabled = Boolean(val);
      save();
      return data.ambientEnabled;
    },
    setShowSumHint(val) {
      data.showSumHint = Boolean(val);
      save();
      return data.showSumHint;
    },
    setTutorialDone(val = true) {
      data.tutorialDone = Boolean(val);
      save();
      return data.tutorialDone;
    },
    claimQuest(questId) {
      ensureQuestsFresh();
      const q = DAILY_QUESTS.find((x) => x.id === questId);
      if (!q) return { ok: false };
      if ((data.questClaimed || []).includes(questId)) return { ok: false };
      if ((data.questProgress?.[questId] || 0) < q.target) return { ok: false };
      if (!Array.isArray(data.questClaimed)) data.questClaimed = [];
      data.questClaimed.push(questId);
      const coins = data.isPrime ? Math.round(q.coins * 1.25) : q.coins;
      data.coins += coins;
      data.xp += q.xp;
      save();
      return { ok: true, coins, xp: q.xp, quest: q };
    },
  };
}
