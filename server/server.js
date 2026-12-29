// Глава 4.2: Полноценный авторитарный WebSocket-сервер «Тормоз 52» (2–4 живых игрока + автодобор ботами)
// Запуск:
//   cd server
//   npm install
//   npm start

const http = require('http');
const { WebSocketServer } = require('ws');
const path = require('path');
const { pathToFileURL } = require('url');

const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || '0.0.0.0';

// Единый источник правил: импортируются из ../src/game/rules.js (ES module)
let SUITS, RANKS, shuffle, createDeck, sumCards, isValidAttack, isValidDefense, isSniperDefense, DUEL_CONFIG, findAceOfHeartsOwner, getDuelWinner;
let DUEL_DURATION_SEC = 60;
let TURN_TIMER_SEC = 7;

async function loadSharedRules() {
  const rulesPath = path.join(__dirname, '..', 'src', 'game', 'rules.js');
  const mod = await import(pathToFileURL(rulesPath).href);
  SUITS = mod.SUITS;
  RANKS = mod.RANKS;
  shuffle = mod.shuffle;
  createDeck = mod.createDeck;
  sumCards = mod.sumCards;
  isValidAttack = mod.isValidAttack;
  isValidDefense = mod.isValidDefense;
  isSniperDefense = mod.isSniperDefense;
  DUEL_CONFIG = mod.DUEL_CONFIG;
  findAceOfHeartsOwner = mod.findAceOfHeartsOwner;
  getDuelWinner = mod.getDuelWinner;
  DUEL_DURATION_SEC = DUEL_CONFIG.DUEL_DURATION_SEC;
  TURN_TIMER_SEC = DUEL_CONFIG.TURN_TIMER_SEC;
}

const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const AFK_MS = 30000;

function sortHand(hand) {
  return hand.sort((a, b) => a.value - b.value || a.rank.localeCompare(b.rank));
}

function chooseBotAttack(hand, maxCards = Infinity) {
  if (!hand.length) return [];
  const groups = new Map();
  for (const c of hand) {
    if (!groups.has(c.rank)) groups.set(c.rank, []);
    groups.get(c.rank).push(c);
  }
  let best = [];
  for (const g of groups.values()) {
    if (g.length > best.length || (g.length === best.length && g[0].value < (best[0]?.value || 99))) {
      best = g;
    }
  }
  return best.slice(0, Math.max(1, maxCards));
}

function chooseBotDefense(hand, tableCards) {
  const target = sumCards(tableCards);
  const sorted = hand.slice().sort((a, b) => b.value - a.value);
  let found = null;
  function dfs(idx, curSum, picked) {
    if (found) return;
    if (curSum === target) { found = picked.slice(); return; }
    if (curSum > target || idx >= sorted.length || picked.length >= 4) return;
    for (let i = idx; i < sorted.length; i++) {
      picked.push(sorted[i]);
      dfs(i + 1, curSum + sorted[i].value, picked);
      picked.pop();
      if (found) return;
    }
  }
  dfs(0, 0, []);
  return found;
}

const rooms = new Map();
const QUICK_WAIT_MS = Number(process.env.QUICK_WAIT_MS) || 12000; // ожидание людей перед стартом с ботами

const server = http.createServer((req, res) => {
  if (req.url === '/health' || req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, service: 'tormoz52-server', rooms: rooms.size }));
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

const wss = new WebSocketServer({ server, maxPayload: 4096 });
let nextClientId = 1;

function getOrCreateRoom(code) {
  if (!rooms.has(code)) {
    rooms.set(code, {
      code,
      hostId: null,
      clients: [], // connected ws
      game: null,
      botTimer: null,
      tickTimer: null,
      revealTimer: null,
      introTimer: null,
      lastLoserSeat: -1,
    });
  }
  return rooms.get(code);
}

function send(ws, payload) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcast(room, payload, except = null) {
  const raw = JSON.stringify(payload);
  for (const c of room.clients) {
    if (c !== except && c.readyState === 1) c.send(raw);
  }
}

function clearRoomTimers(room) {
  if (room.botTimer) { clearTimeout(room.botTimer); room.botTimer = null; }
  if (room.tickTimer) { clearInterval(room.tickTimer); room.tickTimer = null; }
  if (room.revealTimer) { clearTimeout(room.revealTimer); room.revealTimer = null; }
  clearTimeout(room.intTimer);
  clearTimeout(room.quickTimer);
  clearTimeout(room.graceTimer);
  if (room.introTimer) { clearTimeout(room.introTimer); room.introTimer = null; }
}

function sendRoster(room) {
  const roster = room.clients.map((c) => ({
    id: c.playerId,
    name: c.playerName,
    isHost: c.playerId === room.hostId,
    avatar: c.avatar || null,
  }));
  const startsIn = room.isPublic && !room.game ? Math.max(0, room.startsAt - Date.now()) : 0;
  broadcast(room, { type: 'roster', room: room.code, hostId: room.hostId, roster, isPublic: Boolean(room.isPublic), startsIn });
}

// Быстрый матч: открытая комната, где ещё ждут игроков, иначе новая
function findQuickRoom() {
  for (const room of rooms.values()) {
    if (room.isPublic && !room.game && room.clients.length < 4) return room;
  }
  let code;
  do { code = `PUB-${Math.random().toString(36).slice(2, 7).toUpperCase()}`; } while (rooms.has(code));
  const room = getOrCreateRoom(code);
  room.isPublic = true;
  room.startsAt = Date.now() + QUICK_WAIT_MS;
  room.quickTimer = setTimeout(() => startOnlineMatch(room), QUICK_WAIT_MS);
  return room;
}

function findNextActive(g, fromIdx) {
  for (let step = 1; step <= 4; step++) {
    const idx = (fromIdx + step) % 4;
    if (g.players[idx].active && !g.players[idx].finished) return idx;
  }
  return fromIdx;
}

function getActive(g) {
  return g.players.filter((p) => p.active && !p.finished);
}

function sendGameState(room, extra = {}) {
  const g = room.game;
  if (!g) return;
  for (const client of room.clients) {
    const seatIdx = g.players.findIndex((p) => p.clientId === client.playerId);
    const myHand = seatIdx >= 0 ? g.players[seatIdx].hand : [];
    send(client, {
      type: 'game_state',
      yourSeat: seatIdx,
      phase: g.phase,
      currentPlayer: g.currentPlayer,
      interceptorId: g.interceptorId,
      tableCards: g.tableCards,
      discardCount: g.discard.length,
      duelists: g.duelists,
      duelIntro: g.duelIntro,
      duelPool: g.phase === 'duel_pick' ? (g.duelPool || []).map((c) => ({ id: g.pickKeys.get(c.id) })) : [],
      duelPickedIds: g.phase === 'duel_pick' ? Array.from(g.duelPickedIds || [], (id) => g.pickKeys.get(id)) : [],
      duelTimeLeft: Math.ceil(g.duelTimeLeft),
      turnTimeLeft: Math.ceil(g.turnTimeLeft),
      resolvingReveal: g.resolvingReveal,
      banner: g.banner,
      result: g.result,
      loserSeat: room.lastLoserSeat ?? -1,
      myHand,
      canBrake: seatIdx >= 0 && canBrake(g, seatIdx),
      players: g.players.map((p) => ({
        seat: p.seat,
        name: p.name,
        cards: p.hand.length,
        finished: p.finished,
        active: p.active,
        isBot: p.isBot,
        avatar: p.avatar || null,
      })),
      ...extra,
    });
  }
}

const REACT = { good: ['👍', 'laugh'], bad: ['😢', 'sad'], laugh: ['😂', 'laugh'] };
const ONLINE_BANTER = {
  laugh: ['😂 Классика!', '🤣 Легчайшая', '😏 Ну-ну'],
  angry: ['😤 Ну держись', '🤫 Молчи, сиди', '🫵 Ты следующий'],
  sad: ['😢 Не повезло', '🤦 Ой зря...', '💨 Попал'],
  shock: ['😱 Вот это ход!', '🔥 Горит!', '🤐 Не болтай'],
  neutral: ['😎 Изи', '👀 Слежу', '😏 Хм...'],
};
const GESTURE_CYCLE = ['wave', 'point', 'shush'];
function pickBanter(mood) {
  const list = ONLINE_BANTER[mood] || ONLINE_BANTER.neutral;
  return list[Math.floor(Math.random() * list.length)];
}
function pickGesture(mood, emoji) {
  if (mood === 'angry') return 'slam';
  if (mood === 'sad') return 'facepalm';
  if (mood === 'shock') return 'shush';
  if (emoji === '🫵' || emoji === '🔥' || emoji === '👑') return 'point';
  if (emoji === '🤫' || emoji === '🤐' || emoji === '🙄') return 'shush';
  if (emoji === '🤦' || emoji === '💀') return 'facepalm';
  return GESTURE_CYCLE[Math.floor(Math.random() * GESTURE_CYCLE.length)];
}
function botReact(room, seat, kind, chance) {
  const p = room.game?.players[seat];
  if (!p?.isBot || p.finished || Math.random() > chance) return;
  const [emoji, mood] = REACT[kind];
  const text = pickBanter(mood);
  const gesture = pickGesture(mood, emoji);
  setTimeout(() => {
    if (room.game && room.game.phase !== 'ended') {
      broadcast(room, { type: 'reaction', fromSeat: seat, emoji, mood, text, gesture });
    }
  }, 600);
}
const randomBot = (g, except) => {
  const bots = g.players.filter((p) => p.isBot && !p.finished && p.seat !== except);
  return bots[Math.floor(Math.random() * bots.length)]?.seat;
};

function startDuel(room, idA, idB) {
  const g = room.game;
  clearRoomTimers(room);
  g.duelists = [idA, idB];
  g.tableCards = [];
  g.interceptorId = null;
  g.resolvingReveal = false;
  g.players.forEach((p) => { p.active = p.seat === idA || p.seat === idB; });

  const pool = [];
  for (let i = 0; i < 10; i++) {
    if (g.deck.length === 0 && g.discard.length > 0) {
      g.deck = shuffle(g.discard);
      g.discard = [];
    }
    const c = g.deck.pop();
    if (c) pool.push(c);
  }

  g.phase = 'duel_intro';
  g.duelIntro = { slot: 1, name: g.players[idA].name, seat: idA };
  sendGameState(room, { event: 'duel_start' });

  room.introTimer = setTimeout(() => {
    if (!room.game) return;
    g.duelIntro = { slot: 2, name: g.players[idB].name, seat: idB };
    sendGameState(room);

    room.introTimer = setTimeout(() => {
      if (!room.game) return;
      g.duelIntro = null;
      g.duelPool = shuffle(pool);
      g.pickKeys = new Map(g.duelPool.map((c) => [c.id, `h_${require('crypto').randomUUID().slice(0, 12)}`]));
      g.duelPickedIds = new Set();
      g.duelPicks = { [idA]: 0, [idB]: 0 };
      g.phase = 'duel_pick';
      g.banner = { text: `⚡ ДУЭЛЬ: выберите по 5 закрытых карт`, tone: 'duel' };
      sendGameState(room);

      const pickBotNext = () => {
        if (!room.game || g.phase !== 'duel_pick') return;
        for (const s of g.duelists) {
          const pl = g.players[s];
          if (pl?.isBot && (g.duelPicks[s] || 0) < 5) {
            const avail = g.duelPool.filter((c) => !g.duelPickedIds.has(c.id));
            if (avail.length) {
              handleDuelPick(room, s, g.pickKeys.get(avail[Math.floor(Math.random() * avail.length)].id));
              return;
            }
          }
        }
      };
      room.botTimer = setInterval(pickBotNext, 650);

      room.introTimer = setTimeout(() => {
        if (!room.game || g.phase !== 'duel_pick') return;
        const left = g.duelPool.filter((c) => !g.duelPickedIds.has(c.id));
        for (const c of left) {
          const target = (g.duelPicks[idA] || 0) <= (g.duelPicks[idB] || 0) ? idA : idB;
          g.duelPickedIds.add(c.id);
          g.players[target].hand.push(c);
          g.duelPicks[target] = (g.duelPicks[target] || 0) + 1;
        }
        beginDuelPlay(room);
      }, 15000);
    }, 1000);
  }, 1000);
}

function handleDuelPick(room, seat, key) {
  const g = room.game;
  if (!g || g.phase !== 'duel_pick') return;
  if (!g.duelists.includes(seat)) return;
  const targetCount = Math.min(5, Math.ceil((g.duelPool?.length || 0) / 2));
  if ((g.duelPicks[seat] || 0) >= targetCount) return;
  const card = (g.duelPool || []).find((c) => g.pickKeys.get(c.id) === key);
  if (!card || g.duelPickedIds.has(card.id)) return;
  g.duelPickedIds.add(card.id);
  g.players[seat].hand.push(card);
  g.duelPicks[seat] = (g.duelPicks[seat] || 0) + 1;
  sortHand(g.players[seat].hand);
  if (g.duelPickedIds.size >= g.duelPool.length) {
    beginDuelPlay(room);
  } else {
    sendGameState(room);
  }
}

function beginDuelPlay(room) {
  const g = room.game;
  if (!g || g.phase === 'duel_play') return;
  clearRoomTimers(room);
  const [idA, idB] = g.duelists;
  g.duelPool = [];
  sortHand(g.players[idA].hand);
  sortHand(g.players[idB].hand);
  g.phase = 'duel_play';
  const pA = g.players[idA];
  const pB = g.players[idB];
  if (pA.hand.length !== pB.hand.length) {
    g.currentPlayer = pA.hand.length > pB.hand.length ? idA : idB;
  } else {
    const sA = sumCards(pA.hand);
    const sB = sumCards(pB.hand);
    if (sA !== sB) g.currentPlayer = sA > sB ? idA : idB;
    else g.currentPlayer = Math.random() < 0.5 ? idA : idB;
  }
  g.duelTimeLeft = DUEL_DURATION_SEC;
  g.turnTimeLeft = TURN_TIMER_SEC;
  g.banner = { text: `⚡ ДУЭЛЬ: ${pA.name} vs ${pB.name}`, tone: 'duel' };
  sendGameState(room);

  room.tickTimer = setInterval(() => {
        if (!room.game || g.phase !== 'duel_play' || g.resolvingReveal) return;
        g.duelTimeLeft = Math.max(0, g.duelTimeLeft - 0.5);
        g.turnTimeLeft = Math.max(0, g.turnTimeLeft - 0.5);

        if (g.duelTimeLeft <= 0) {
          endDuel(room, 'time');
          return;
        }
        if (g.turnTimeLeft <= 0) {
          const victim = g.players[g.currentPlayer];
          if (g.deck.length === 0 && g.discard.length > 0) {
            g.deck = shuffle(g.discard);
            g.discard = [];
          }
          if (g.tableCards.length > 0) {
            victim.hand.push(...g.tableCards);
            g.tableCards = [];
          }
          const pen = g.deck.pop();
          if (pen) victim.hand.push(pen);
          sortHand(victim.hand);
          g.banner = { text: `⏱ ${victim.name} пропустил ход (+1 карта)`, tone: 'warn' };
          g.currentPlayer = findNextActive(g, g.currentPlayer);
          g.turnTimeLeft = TURN_TIMER_SEC;
          sendGameState(room, { event: 'penalty' });
          scheduleBot(room);
          return;
        }
        sendGameState(room);
  }, 500);

  scheduleBot(room);
}

function endDuel(room, reason) {
  const g = room.game;
  clearRoomTimers(room);
  const pA = g.players[g.duelists[0]];
  const pB = g.players[g.duelists[1]];
  let winnerSeat = null;
  if (pA.hand.length !== pB.hand.length) {
    winnerSeat = pA.hand.length < pB.hand.length ? pA.seat : pB.seat;
  } else {
    const sA = sumCards(pA.hand);
    const sB = sumCards(pB.hand);
    if (sA !== sB) winnerSeat = sA < sB ? pA.seat : pB.seat;
  }

  g.phase = 'ended';
  const places = {};
  g.finishedOrder.forEach((seat, i) => { places[seat] = i + 1; });
  const next = g.finishedOrder.length + 1;
  [pA.seat, pB.seat].forEach((seat) => {
    places[seat] = winnerSeat === null || seat === winnerSeat ? next : next + 1;
  });
  const loserEntry = Object.entries(places).sort((a, b) => b[1] - a[1])[0];
  // FIX: запоминаем игрока, а не номер места; при ничьей тормоза нет
  const loser = winnerSeat !== null && loserEntry ? g.players[Number(loserEntry[0])] : null;
  room.lastLoserKey = loser ? loser.clientId || `bot:${loser.seat}` : null;
  room.lastLoserSeat = loser ? loser.seat : -1;
  g.result = {
    places,
    winnerSeat,
    winnerName: winnerSeat !== null ? g.players[winnerSeat].name : null,
    reason,
    summary: winnerSeat !== null
      ? `Победил ${g.players[winnerSeat].name}! (${pA.name}: ${pA.hand.length} к. · ${pB.name}: ${pB.hand.length} к.)`
      : `Ничья! (${pA.name}: ${pA.hand.length} к. · ${pB.name}: ${pB.hand.length} к.)`,
  };
  sendGameState(room, { event: 'duel_end' });
}

function finishWithoutDuel(room, lastPlayer) {
  const g = room.game;
  clearRoomTimers(room);
  g.phase = 'ended';
  g.tableCards = [];
  g.interceptorId = null;
  const order = [...g.finishedOrder];
  if (lastPlayer && !order.includes(lastPlayer.seat)) order.push(lastPlayer.seat);
  const places = {};
  order.forEach((seat, idx) => { places[seat] = idx + 1; });
  g.players.forEach((p) => { if (places[p.seat] === undefined) places[p.seat] = 4; });
  const loser = lastPlayer || g.players.find((p) => places[p.seat] === 4) || null;
  room.lastLoserKey = loser ? loser.clientId || `bot:${loser.seat}` : null;
  room.lastLoserSeat = loser ? loser.seat : -1;
  g.result = {
    places,
    winnerSeat: order[0] ?? null,
    winnerName: order[0] !== undefined ? g.players[order[0]]?.name || null : null,
    reason: 'finished',
    summary: loser
      ? `Партия окончена без Дуэли! «Тормоз»: ${loser.name}`
      : 'Партия окончена без Дуэли!',
  };
  sendGameState(room, { event: 'duel_end' });
}

function checkFinished(room, player, deferDuel = false) {
  const g = room.game;
  if (player.hand.length === 0 && !player.finished && g.phase === 'main') {
    player.finished = true;
    g.finishedOrder.push(player.seat);
    g.banner = { text: `${player.name} вышел из-за стола!`, tone: 'good' };
    const rem = getActive(g);
    if (rem.length <= 1) {
      finishWithoutDuel(room, rem[0] || null);
      return true;
    }
    if (rem.length === 2 && !deferDuel) {
      if (g.tableCards.length > 0) {
        g.discard.push(...g.tableCards);
        g.tableCards = [];
      }
      startDuel(room, rem[0].seat, rem[1].seat);
      return true;
    }
  }
  return false;
}

function applyPlay(room, seat, cardIds) {
  const g = room.game;
  if (!g || g.resolvingReveal || (g.phase !== 'main' && g.phase !== 'duel_play')) return;
  const player = g.players[seat];
  if (!player || player.finished || !player.active) return;

  const idSet = new Set(cardIds);
  const chosen = player.hand.filter((c) => idSet.has(c.id));
  if (!chosen.length) return;

  const isAttack = g.tableCards.length === 0;
  if (isAttack) {
    const nextSeat = findNextActive(g, seat);
    const maxAtk = g.players[nextSeat]?.hand?.length || 1;
    if (g.currentPlayer !== seat || !isValidAttack(chosen) || chosen.length > maxAtk) return;
    if (room.botTimer) { clearTimeout(room.botTimer); room.botTimer = null; }
    player.hand = player.hand.filter((c) => !idSet.has(c.id));
    g.tableCards = chosen;
    g.turnTimeLeft = TURN_TIMER_SEC;

    if (checkFinished(room, player, true)) {
      if (g.phase === 'ended') return;
    }
    if (g.phase === 'duel_play' && player.hand.length === 0) { endDuel(room, 'empty'); return; }

    const defSeat = findNextActive(g, seat);
    g.currentPlayer = defSeat;
    const activeCount = getActive(g).length;
    if (g.phase === 'main' && activeCount >= 3) {
      const cand = findNextActive(g, defSeat);
      g.interceptorId = (cand !== seat && cand !== defSeat) ? cand : null;
    } else {
      g.interceptorId = null;
    }
    sendGameState(room, { event: 'attack', fromSeat: seat });
    scheduleBot(room);
    return;
  }

  // Defense or triangle intercept
  const isDef = g.currentPlayer === seat;
  const isInt = g.interceptorId === seat;
  if ((!isDef && !isInt) || !isValidDefense(chosen, g.tableCards)) return;
  if (room.botTimer) { clearTimeout(room.botTimer); room.botTimer = null; }

  const sniper = g.tableCards.length >= 2 && chosen.length === 1;
  player.hand = player.hand.filter((c) => !idSet.has(c.id));
  g.resolvingReveal = true;
  g.interceptorId = null;
  const combined = [...g.tableCards, ...chosen];

  g.banner = {
    text: isInt
      ? `⚡ ПЕРЕХВАТ! ${player.name} закрыл (${chosen.map((c) => c.rank).join(' + ')})`
      : sniper
      ? `🎯 СНАЙПЕР! ${player.name} закрыл одной картой`
      : `${player.name} закрыл (${chosen.map((c) => c.rank).join(' + ')})`,
    tone: isInt || sniper ? 'sniper' : 'good',
  };

  sendGameState(room, { event: 'defense_reveal', fromSeat: seat, defenseCards: chosen, sniper });
  botReact(room, seat, 'good', sniper || isInt ? 1 : 0.35);

  room.revealTimer = setTimeout(() => {
    if (!room.game) return;
    g.resolvingReveal = false;
    g.discard.push(...combined);
    g.tableCards = [];
    const nextIfFin = findNextActive(g, seat);
    if (checkFinished(room, player)) return;
    if (g.phase === 'duel_play' && player.hand.length === 0) { endDuel(room, 'empty'); return; }
    g.currentPlayer = player.finished ? nextIfFin : seat;
    g.turnTimeLeft = TURN_TIMER_SEC;
    sendGameState(room, { event: 'sweep_discard' });
    scheduleBot(room);
  }, 1150);
}

// Стоп-кран: раз за матч защитник переводит атаку на следующего
function canBrake(g, seat) {
  const p = g.players[seat];
  return g.phase === 'main' && !g.resolvingReveal && g.tableCards.length > 0 && g.currentPlayer === seat
    && !p.brakeUsed && !p.finished && getActive(g).length >= 3;
}

function applyBrake(room, seat) {
  const g = room.game;
  if (!g || !canBrake(g, seat)) return;
  if (room.botTimer) { clearTimeout(room.botTimer); room.botTimer = null; }
  g.players[seat].brakeUsed = true;
  g.interceptorId = null;
  g.currentPlayer = findNextActive(g, seat);
  g.turnTimeLeft = TURN_TIMER_SEC;
  g.banner = { text: `🛑 СТОП-КРАН! ${g.players[seat].name} переводит атаку`, tone: 'warn' };
  sendGameState(room, { event: 'brake', fromSeat: seat });
  scheduleBot(room);
}

function applyTake(room, seat) {
  const g = room.game;
  if (!g || g.resolvingReveal || (g.phase !== 'main' && g.phase !== 'duel_play') || g.tableCards.length === 0 || g.currentPlayer !== seat) return;
  if (room.botTimer) { clearTimeout(room.botTimer); room.botTimer = null; }
  const player = g.players[seat];
  player.hand.push(...g.tableCards);
  sortHand(player.hand);
  g.tableCards = [];
  g.interceptorId = null;
  g.banner = { text: `${player.name} забирает стол`, tone: 'warn' };
  const remAfterTake = getActive(g);
  if (g.phase === 'main' && remAfterTake.length === 2) {
    sendGameState(room, { event: 'take_table', fromSeat: seat });
    startDuel(room, remAfterTake[0].seat, remAfterTake[1].seat);
    return;
  }
  g.currentPlayer = findNextActive(g, seat);
  g.turnTimeLeft = TURN_TIMER_SEC;
  sendGameState(room, { event: 'take_table', fromSeat: seat });
  botReact(room, seat, 'bad', 0.5);
  botReact(room, randomBot(g, seat), 'laugh', 0.3);
  scheduleBot(room);
}

function scheduleBot(room) {
  const g = room.game;
  if (!g || g.resolvingReveal || (g.phase !== 'main' && g.phase !== 'duel_play')) return;
  if (room.botTimer) { clearTimeout(room.botTimer); room.botTimer = null; }

  const p = g.players[g.currentPlayer];
  if (!p || p.finished) {
    g.currentPlayer = findNextActive(g, g.currentPlayer);
  }
  const cur = g.players[g.currentPlayer];
  clearTimeout(room.intTimer);
  const icpt = g.players[g.interceptorId];
  if (g.phase === 'main' && g.tableCards.length && icpt?.isBot && !icpt.finished) {
    room.intTimer = setTimeout(() => {
      if (g.interceptorId !== icpt.seat || !g.tableCards.length) return;
      const def = chooseBotDefense(icpt.hand, g.tableCards);
      if (def) applyPlay(room, icpt.seat, def.map((c) => c.id));
    }, 4500);
  }
  if (!cur || (!cur.isBot && g.phase !== 'main')) return;
  const humanCanIntercept = g.tableCards.length && icpt && !icpt.isBot;
  const delay = !cur.isBot ? AFK_MS : humanCanIntercept ? 3500 : 1200;

  room.botTimer = setTimeout(() => {
    if (!room.game || g.resolvingReveal) return;
    if (g.currentPlayer !== cur.seat) return;
    if (g.tableCards.length === 0) {
      const nextSeat = findNextActive(g, cur.seat);
      const atk = chooseBotAttack(cur.hand, g.players[nextSeat]?.hand?.length || 1);
      if (atk.length) applyPlay(room, cur.seat, atk.map((c) => c.id));
    } else {
      const def = cur.isBot ? chooseBotDefense(cur.hand, g.tableCards) : null;
      if (def) applyPlay(room, cur.seat, def.map((c) => c.id));
      else if (cur.isBot && canBrake(g, cur.seat)) applyBrake(room, cur.seat);
      else applyTake(room, cur.seat);
    }
  }, delay);
}

function startOnlineMatch(room) {
  clearRoomTimers(room);
  const deck = createDeck();
  const players = [];
  for (let i = 0; i < 4; i++) {
    const client = room.clients[i] || null;
    players.push({
      seat: i,
      clientId: client ? client.playerId : null,
      token: client ? client.token || null : null,
      origName: client ? client.playerName : `Бот ${i + 1}`,
      name: client ? client.playerName : `Бот ${i + 1}`,
      isBot: !client,
      disconnected: false,
      avatar: client ? client.avatar : null,
      hand: [],
      active: true,
      finished: false,
    });
  }

  let idx = 0;
  while (deck.length > 0) {
    players[idx % 4].hand.push(deck.pop());
    idx++;
  }
  players.forEach((p) => sortHand(p.hand));
  room.lastLoserSeat = players.findIndex((p) => (p.clientId || `bot:${p.seat}`) === room.lastLoserKey);

  // Честный случайный старт: ходит владелец Туза червей (A♥)!
  let starterSeat = 0;
  for (const p of players) {
    if (p.hand.some((c) => c.rank === 'A' && c.suit === 'hearts')) {
      starterSeat = p.seat;
      break;
    }
  }

  room.game = {
    phase: 'main',
    deck,
    discard: [],
    tableCards: [],
    players,
    currentPlayer: starterSeat,
    interceptorId: null,
    duelists: [],
    finishedOrder: [],
    duelIntro: null,
    duelTimeLeft: DUEL_DURATION_SEC,
    turnTimeLeft: TURN_TIMER_SEC,
    resolvingReveal: false,
    banner: { text: `♥ Туз червей у ${players[starterSeat].name} — он ходит первым!`, tone: 'good' },
    result: null,
  };

  sendGameState(room, { event: 'match_started' });
  scheduleBot(room);
}

wss.on('connection', (ws) => {
  ws.playerId = `p_${nextClientId++}`;
  ws.roomCode = null;
  ws.isAlive = true;
  ws.msgCount = 0;
  ws.msgWindowStart = Date.now();
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('error', () => {});

  ws.on('message', (raw) => {
    const now = Date.now();
    if (now - ws.msgWindowStart > 1000) {
      ws.msgWindowStart = now;
      ws.msgCount = 0;
    }
    if (++ws.msgCount > 25) return;

    let msg;
    try { msg = JSON.parse(String(raw)); } catch { return; }
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'join' || msg.type === 'quick' || msg.type === 'reconnect') {
      if (ws.roomCode) return;
      const incomingToken = str(msg.token, 64) || null;
      const code = msg.type === 'quick' ? findQuickRoom().code : str(msg.room, 12).toUpperCase();
      if (!code) return;
      let room = getOrCreateRoom(code);
      // открытая комната успела удалиться, пока не было связи
      if (msg.type === 'reconnect' && code.startsWith('PUB-') && !room.isPublic) {
        rooms.delete(code);
        room = findQuickRoom();
      }

      // Переподключение на ТО ЖЕ самое место по токену (во время активной партии)
      if (incomingToken && room.game && room.game.phase !== 'ended') {
        const seat = room.game.players.find((p) => p.token && p.token === incomingToken);
        if (seat) {
          clearTimeout(room.graceTimer);
          room.graceTimer = null;
          ws.roomCode = room.code;
          ws.token = incomingToken;
          ws.playerName = seat.origName || str(msg.name, 14) || 'Игрок';
          ws.avatar = msg.avatar || seat.avatar || null;
          seat.clientId = ws.playerId;
          seat.isBot = false;
          seat.disconnected = false;
          seat.name = seat.origName || ws.playerName;
          room.clients.push(ws);
          if (!room.hostId) room.hostId = ws.playerId;
          room.game.banner = { text: `${seat.name} вернулся за стол!`, tone: 'ok' };
          send(ws, { type: 'joined', you: ws.playerId, room: room.code, isHost: ws.playerId === room.hostId, isPublic: Boolean(room.isPublic), reconnected: true });
          sendRoster(room);
          sendGameState(room);
          return;
        }
      }

      // в идущую партию без своего места не пускаем; в лобби reconnect = обычный вход
      if (msg.type === 'reconnect' && room.game && room.game.phase !== 'ended') {
        send(ws, { type: 'error', message: 'Не удалось вернуться в комнату (партия завершена)' });
        return;
      }

      // убираем «зависшее» старое соединение этого же игрока
      if (incomingToken) room.clients = room.clients.filter((c) => c.token !== incomingToken);
      if (room.clients.length >= 4) {
        send(ws, { type: 'error', message: 'Комната заполнена (макс. 4 игрока)' });
        return;
      }
      if (room.game && room.game.phase !== 'ended') {
        send(ws, { type: 'error', message: 'Партия уже идёт, дождись конца' });
        return;
      }
      ws.roomCode = room.code;
      ws.token = incomingToken;
      ws.playerName = str(msg.name, 14) || 'Игрок';
      ws.avatar = msg.avatar || null;
      room.clients.push(ws);
      if (!room.hostId || !room.clients.some((c) => c.playerId === room.hostId)) room.hostId = ws.playerId;
      if (incomingToken && incomingToken === room.hostToken) room.hostId = ws.playerId; // хост вернулся
      if (room.hostId === ws.playerId) room.hostToken = incomingToken;

      send(ws, { type: 'joined', you: ws.playerId, room: room.code, isHost: ws.playerId === room.hostId, isPublic: Boolean(room.isPublic) });
      sendRoster(room);
      if (room.isPublic && !room.game && room.clients.length === 4) startOnlineMatch(room);
      return;
    }

    if (!ws.roomCode || !rooms.has(ws.roomCode)) return;
    const room = rooms.get(ws.roomCode);

    if (msg.type === 'start_match') {
      if (room.isPublic || ws.playerId !== room.hostId) return;
      startOnlineMatch(room);
      return;
    }

    const g = room.game;
    if (!g) return;
    const seatIdx = g.players.findIndex((p) => p.clientId === ws.playerId);
    if (seatIdx < 0) return;

    // Наблюдатель (вышедший без карт) не может ходить или отправлять реакции (CS 1.6 rule!)
    if (g.players[seatIdx].finished) return;

    if (msg.type === 'reaction' || msg.type === 'face') botReact(room, randomBot(g, seatIdx), 'laugh', 0.6);

    if (msg.type === 'play') {
      applyPlay(room, seatIdx, Array.isArray(msg.cardIds) ? msg.cardIds : []);
    } else if (msg.type === 'brake') {
      applyBrake(room, seatIdx);
    } else if (msg.type === 'take') {
      applyTake(room, seatIdx);
    } else if (msg.type === 'reaction') {
      const emoji = str(msg.emoji, 8);
      const mood = str(msg.mood, 16) || 'neutral';
      const gesture = str(msg.gesture, 16) || pickGesture(mood, emoji);
      const text = str(msg.text, 48) || pickBanter(mood);
      broadcast(room, {
        type: 'reaction',
        fromSeat: seatIdx,
        emoji,
        mood,
        gesture,
        text,
      });
    } else if (msg.type === 'face') {
      broadcast(room, {
        type: 'face',
        fromSeat: seatIdx,
        mood: str(msg.mood, 16) || 'neutral',
      });
    } else if (msg.type === 'duel_pick') {
      handleDuelPick(room, seatIdx, str(msg.cardId, 32));
    } else if (msg.type === 'lamp_bump') {
      if (!room.game.lampUsed) room.game.lampUsed = {};
      if (!room.game.lampUsed[seatIdx]) {
        room.game.lampUsed[seatIdx] = true;
        broadcast(room, {
          type: 'lamp_bump',
          fromSeat: seatIdx,
          name: room.game.players[seatIdx]?.name || '',
        });
      }
    } else if (msg.type === 'wipe' || msg.type === 'sweat') {
      broadcast(room, { type: msg.type, fromSeat: seatIdx });
    }
  });

  ws.on('close', () => {
    if (!ws.roomCode || !rooms.has(ws.roomCode)) return;
    const room = rooms.get(ws.roomCode);
    room.clients = room.clients.filter((c) => c !== ws);
    if (room.hostId === ws.playerId) {
      room.hostId = room.clients[0]?.playerId || null;
    }
    const leaving = room.game?.players.find((p) => p.clientId === ws.playerId);
    if (leaving) {
      leaving.clientId = null;
      leaving.isBot = true;
      leaving.disconnected = true;
      leaving.name = `${leaving.origName || leaving.name} (бот)`;
    }
    if (room.clients.length === 0) {
      if (room.game && room.game.phase !== 'ended') {
        clearTimeout(room.graceTimer);
        room.graceTimer = setTimeout(() => {
          if (room.clients.length === 0) {
            clearRoomTimers(room);
            rooms.delete(room.code);
          }
        }, 90000);
      } else {
        clearRoomTimers(room);
        rooms.delete(ws.roomCode);
      }
    } else {
      if (leaving && room.game) {
        room.game.banner = { text: `${leaving.name} — ждём возвращения (играет бот)`, tone: 'warn' };
        sendGameState(room);
        scheduleBot(room);
      }
      sendRoster(room);
    }
  });
});

const keepAliveTimer = setInterval(() => {
  for (const client of wss.clients) {
    if (!client.isAlive) {
      client.terminate();
      continue;
    }
    client.isAlive = false;
    client.ping();
  }
}, 30000);

wss.on('close', () => clearInterval(keepAliveTimer));

loadSharedRules().then(() => {
  server.listen(PORT, HOST, () => {
  console.log(`Тормоз 52 онлайн-сервер запущен на http://${HOST}:${PORT} (WS: ws://localhost:${PORT})`);
});
}).catch((err) => {
  console.error('Failed to load shared rules.js:', err);
  process.exit(1);
});
