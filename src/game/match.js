// Глава 2.2: Игровой цикл «Тормоз 52»
// - Все 52 карты раздаются поровну (по 13 на каждого)
// - Первым ходит тот, у кого оказался Туз червей (A♥)
// - По часовой стрелке: Вы (0) → Игрок 2 слева (1) → Игрок 3 напротив (2) → Игрок 4 справа (3)
// - Перехват тройками: 1-2-3, 2-3-4, 3-4-1, 4-1-2 (4-й не может вмешиваться!)
// - Игрок без карт уходит со стола; вышедший игрок может смотреть до конца (режим наблюдателя)
import {
  createDeck,
  shuffle,
  sumCards,
  findAceOfHeartsOwner,
  isValidAttack,
  isValidDefense,
  isSniperDefense,
  DUEL_CONFIG,
  getDuelWinner,
} from './rules.js';
import { chooseBotAttack, chooseBotDefense } from './bots.js';

export function createMatchController({ cardsManager, lamp, characters, sfx, onHudUpdate, onEvent }) {
  const HUMAN_ID = 0;
  let state = null;
  let lastLoserId = -1;
  let botTimer = null;
  let interceptTimer = null;
  let bannerTimer = null;
  let revealTimer = null;
  let introTimer = null;
  let hudAccum = 0;

  const REACT = {
    good: [['👍', 'laugh', 'Холодный расчёт'], ['🔥', 'angry', 'Ща закрою!'], ['🤫', 'cool', 'Тихо, профи играет']],
    win: [['👑', 'laugh', 'Попался!'], ['🐐', 'laugh', 'Мастер-класс'], ['🫵', 'laugh', 'Сиди учись']],
    bad: [['🤦', 'sad', 'Ой зря...'], ['😡', 'angry', 'Запомню это'], ['💀', 'sad', 'Вот это подстава']],
    laugh: [['😂', 'laugh', 'Смело!'], ['🤡', 'laugh', 'Красиво вышло'], ['🤫', 'cool', 'Молчи, сиди']],
    reply: [['😂', 'laugh', 'Ну давай'], ['🙄', 'neutral', 'Посмотрим'], ['🤐', 'angry', 'Не болтай'], ['🫵', 'angry', 'Ты следующий']],
  };
  let heartbeatAccum = 0;
  const randomBot = (except) => {
    const ids = [1, 2, 3].filter((i) => i !== except && !state.players[i].finished);
    return ids[Math.floor(Math.random() * ids.length)];
  };
  function botReact(id, kind, chance) {
    if (!id || state.players[id].finished || Math.random() > chance) return;
    const [emoji, mood, line] = REACT[kind][Math.floor(Math.random() * REACT[kind].length)];
    const say = Math.random() < 0.65 ? line : '';
    setTimeout(() => {
      if (!state || state.phase === 'idle' || state.phase === 'ended') return;
      characters.showReaction(id, emoji, mood, say ? 2.9 : 2.4, say);
      sfx.reaction(mood);
    }, 600);
  }

  function clearActionTimers() {
    if (botTimer) { clearTimeout(botTimer); botTimer = null; }
    if (interceptTimer) { clearTimeout(interceptTimer); interceptTimer = null; }
  }

  function clearAllTimers() {
    clearActionTimers();
    if (revealTimer) { clearTimeout(revealTimer); revealTimer = null; }
    if (introTimer) { clearTimeout(introTimer); introTimer = null; }
  }

  function flashBanner(text, ms = 1600, tone = 'normal') {
    if (!state) return;
    state.banner = { text, tone };
    if (bannerTimer) clearTimeout(bannerTimer);
    emit();
    bannerTimer = setTimeout(() => {
      if (state) {
        state.banner = null;
        emit();
      }
    }, ms);
  }

  function sortHand(hand) {
    return hand.sort((a, b) => a.value - b.value || a.rank.localeCompare(b.rank));
  }

  function findNextActivePlayer(fromIdx) {
    for (let step = 1; step <= 4; step++) {
      const idx = (fromIdx + step) % 4;
      if (state.players[idx].active && !state.players[idx].finished) {
        return idx;
      }
    }
    return fromIdx;
  }

  function getActivePlayers() {
    return state.players.filter((p) => p.active && !p.finished);
  }

  function drawOneCard() {
    if (state.deck.length === 0 && state.discard.length > 0) {
      state.deck = shuffle(state.discard);
      state.discard = [];
    }
    return state.deck.pop() || null;
  }

  function getRoleForPlayer(playerId) {
    if (state.phase !== 'main' && state.phase !== 'duel_play') return null;
    if (state.players[playerId]?.finished) return null;
    if (state.tableCards.length === 0) {
      return state.currentPlayer === playerId ? 'attacker' : null;
    }
    if (state.currentPlayer === playerId) return 'defender';
    if (state.interceptorId === playerId) return 'interceptor';
    return null;
  }

  function syncVisuals(opts = {}) {
    const human = state.players[HUMAN_ID];
    cardsManager.sync({
      discardCount: state.discard.length,
      tableCards: state.tableCards,
      hand: state.spectating || human.finished ? [] : human.hand,
      selectedCardIds: state.selectedIds,
      duelPool: state.phase === 'duel_pick' ? state.duelPool : [],
      duelPickedIds: state.duelPickedIds,
      animateAttackFrom: opts.animateAttackFrom ?? null,
      preserveDefense: Boolean(opts.preserveDefense),
    });

    const isDuel = state.phase === 'duel_intro' || state.phase === 'duel_pick' || state.phase === 'duel_play';
    lamp.setDuelMode(isDuel);

    if (isDuel && typeof lamp.setDuelTargetPosition === 'function' && typeof characters.getSeatPosition === 'function') {
      let targetBotId = state.duelists.find((id) => id !== HUMAN_ID);
      if (state.spectating && state.duelists.length === 2) {
        targetBotId = state.duelists.includes(state.currentPlayer)
          ? state.currentPlayer
          : state.duelists[0];
      }
      if (targetBotId !== undefined && targetBotId !== HUMAN_ID) {
        const seatPos = characters.getSeatPosition(targetBotId);
        if (seatPos) lamp.setDuelTargetPosition(seatPos);
      }
    }

    characters.setDuelMode(isDuel);
    characters.syncTurnStatus(
      state.players.map((p) => ({
        id: p.id,
        name: p.name,
        cards: p.hand.length,
        finished: p.finished,
        isCurrent: p.id === state.currentPlayer && (state.phase === 'main' || state.phase === 'duel_play'),
      }))
    );
  }

  function emit() {
    if (!state) return;
    const human = state.players[HUMAN_ID];
    const selectedCards = human.hand.filter((c) => state.selectedIds.has(c.id));
    const selectedSum = sumCards(selectedCards);
    const tableSum = sumCards(state.tableCards);
    const myRole = (!state.resolvingReveal && !human.finished && !state.spectating && !state.spectatePrompt)
      ? getRoleForPlayer(HUMAN_ID)
      : null;
    const isMyTurn = myRole === 'attacker' || myRole === 'defender';
    const isInterceptor = myRole === 'interceptor';
    const isAttacking = state.tableCards.length === 0;

    const nextDefId = findNextActivePlayer(state.currentPlayer);
    const maxAttackCards = state.players[nextDefId]?.hand?.length || 1;

    let canPlay = false;
    if (selectedCards.length > 0) {
      if (myRole === 'attacker') canPlay = isValidAttack(selectedCards, maxAttackCards);
      else if (myRole === 'defender' || myRole === 'interceptor') {
        canPlay = isValidDefense(selectedCards, state.tableCards);
      }
    }

    onHudUpdate({
      maxAttackCards,
      phase: state.phase,
      currentPlayer: state.currentPlayer,
      currentPlayerName: state.players[state.currentPlayer]?.name || '',
      interceptorName: state.interceptorId !== null ? (state.players[state.interceptorId]?.name || '') : '',
      myRole,
      isMyTurn,
      isInterceptor,
      isAttacking,
      spectating: state.spectating,
      spectatePrompt: state.spectatePrompt,
      sweatLevel: state.sweatLevel,
      sweatActive: state.sweatActive,
      sweatAnchor: state.sweatAnchor,
      humanFaceMood: state.humanFaceMood,
      loserId: lastLoserId,
      canBrake: canBrake(HUMAN_ID),
      tableSum,
      tableCount: state.tableCards.length,
      selectedCount: selectedCards.length,
      selectedSum,
      canPlay,
      canTake: myRole === 'defender' && !isAttacking,
      resolvingReveal: state.resolvingReveal,
      players: state.players.map((p) => ({
        id: p.id,
        name: p.name,
        cards: p.hand.length,
        finished: p.finished,
        active: p.active,
        isCurrent: p.id === state.currentPlayer && (state.phase === 'main' || state.phase === 'duel_play'),
      })),
      duelTimeLeft: Math.ceil(state.duelTimeLeft),
      turnTimeLeft: Math.ceil(state.turnTimeLeft),
      duelPickLeft: Math.max(0, DUEL_CONFIG.PICK_PER_PLAYER - state.humanPickedCount),
      duelIntro: state.duelIntro,
      banner: state.banner,
      result: state.result ? { ...state.result, loserName: state.roundLoserName || '' } : null,
    });
  }

  function checkPlayerFinished(player, deferDuel = false) {
    if (player.hand.length === 0 && !player.finished && state.phase === 'main') {
      player.finished = true;
      state.finishedOrder.push(player.id);
      flashBanner(`${player.name} вышел из-за стола!`, 1600, 'good');

      const remaining = getActivePlayers();

      // Если вышел сам игрок (Вы) — ставим паузу и предлагаем: уйти или смотреть как spectator
      if (player.id === HUMAN_ID && !state.spectating && remaining.length >= 2) {
        clearActionTimers();
        state.spectatePrompt = true;
        state.selectedIds.clear();
        sfx.victory();
        syncVisuals();
        emit();
        return true;
      }

      if (remaining.length <= 1) {
        clearAllTimers();
        state.phase = 'ended';
        state.tableCards = [];
        state.interceptorId = null;
        const lastP = remaining[0] || null;
        const order = [...state.finishedOrder];
        if (lastP && !order.includes(lastP.id)) order.push(lastP.id);
        const myPlace = order.indexOf(HUMAN_ID) + 1 || 4;
        lastLoserId = lastP ? lastP.id : -1;
        state.roundLoserName = lastP ? lastP.name : '';
        state.result = {
          win: myPlace === 1,
          placement: myPlace,
          title: `Партия окончена: ${myPlace}-е место`,
          subtitle: lastP ? `Без Дуэли! «Тормоз»: ${lastP.name}` : 'Партия окончена без Дуэли!',
        };
        if (typeof characters.setLoserId === 'function') characters.setLoserId(lastLoserId);
        syncVisuals();
        emit();
        return true;
      }

      if (remaining.length === 2 && !deferDuel) {
        if (state.tableCards.length > 0) {
          state.discard.push(...state.tableCards);
          state.tableCards = [];
        }
        startDuel(remaining[0].id, remaining[1].id);
        return true;
      }
    }
    return false;
  }

  function startDuel(idA, idB) {
    clearAllTimers();
    state.duelists = [idA, idB];
    state.tableCards = [];
    state.interceptorId = null;
    state.selectedIds.clear();
    state.duelPickedIds = new Set();
    state.humanPickedCount = 0;
    state.resolvingReveal = false;
    state.sweatTimer = 10;
    state.sweatLevel = 0;
    state.sweatActive = false;
    state.oppSweatTimer = 10;
    state.oppSweatLevel = 0;
    state.oppWipeDelay = 0;

    state.players.forEach((p) => {
      p.active = p.id === idA || p.id === idB;
    });

    // Собираем 10 закрытых карт из отбоя / остатков колоды
    state.duelPool = [];
    for (let i = 0; i < DUEL_CONFIG.TABLE_HIDDEN_CARDS; i++) {
      const c = drawOneCard();
      if (c) state.duelPool.push(c);
    }

    const isBotVsBot = idA !== HUMAN_ID && idB !== HUMAN_ID;
    if (isBotVsBot && !state.spectating) {
      state.phase = 'ended';
    state.sweatLevel = 0;
    state.sweatActive = false;
    state.oppSweatLevel = 0;
    if (typeof cardsManager.setDuelTremble === 'function') cardsManager.setDuelTremble(0);
    [1, 2, 3].forEach((id) => {
      if (typeof characters.setSweatLevel === 'function') characters.setSweatLevel(id, 0);
      if (typeof characters.setDuelTremble === 'function') characters.setDuelTremble(id, 0);
    });
      const earlyPlace = Math.max(1, state.finishedOrder.indexOf(HUMAN_ID) + 1);
      state.result = {
        win: earlyPlace === 1,
        placement: earlyPlace,
        title: `Вы вышли #${earlyPlace}!`,
        subtitle: 'Вы сбросили все карты раньше остальных и победили в основном этапе.',
      };
      sfx.victory();
      syncVisuals();
      emit();
      return;
    }

    // Бесшовно пересаживаем последних двух игроков друг напротив друга во время 2-сек жёлтого интро
    if (typeof characters.setDuelSeating === 'function') {
      characters.setDuelSeating([idA, idB], state.spectating);
      [idA, idB].forEach((id) => {
        if (id !== HUMAN_ID && typeof cardsManager.setSeatOrigin === 'function') {
          cardsManager.setSeatOrigin(id, characters.getSeatPosition(id));
        }
      });
    }

    const firstPlayer = state.players[idA];
    const secondPlayer = state.players[idB];
    state.phase = 'duel_intro';
    state.duelIntro = { name: firstPlayer.name, slot: 1, playerId: firstPlayer.id };
    sfx.duelStart();
    syncVisuals();
    emit();

    introTimer = setTimeout(() => {
      if (!state || state.phase !== 'duel_intro') return;
      state.duelIntro = { name: secondPlayer.name, slot: 2, playerId: secondPlayer.id };
      sfx.cardSlap();
      emit();

      introTimer = setTimeout(() => {
        if (!state || state.phase !== 'duel_intro') return;
        state.duelIntro = null;

        if (isBotVsBot) {
          // Режим наблюдателя: автоматически делим 10 закрытых карт поровну между двумя ботами
          const shuffledPool = shuffle(state.duelPool.slice());
          const botA = state.players[idA];
          const botB = state.players[idB];
          shuffledPool.forEach((card, idx) => {
            if (idx % 2 === 0) botA.hand.push(card);
            else botB.hand.push(card);
          });
          sortHand(botA.hand);
          sortHand(botB.hand);
          state.duelPool = [];

          state.phase = 'duel_play';
          state.duelTimeLeft = DUEL_CONFIG.DUEL_DURATION_SEC;
          state.turnTimeLeft = DUEL_CONFIG.TURN_TIMER_SEC;
          state.lastTickSec = DUEL_CONFIG.TURN_TIMER_SEC;
          state.currentPlayer = pickDuelStarter(botA, botB);
          state.interceptorId = null;
          state.tableCards = [];
          syncVisuals();
          flashBanner(`⚡ ДУЭЛЬ: ${botA.name} vs ${botB.name}`, 1800, 'duel');
          emit();
          scheduleBotIfNeeded();
        } else {
          state.phase = 'duel_pick';
          syncVisuals();
          flashBanner('⚡ ДУЭЛЬ! Выберите 5 закрытых карт', 2000, 'duel');
          emit();
        }
      }, 1000);
    }, 1000);
  }

  function pickDuelStarter(pA, pB) {
    if (pA.hand.length !== pB.hand.length) {
      return pA.hand.length > pB.hand.length ? pA.id : pB.id;
    }
    const sA = sumCards(pA.hand);
    const sB = sumCards(pB.hand);
    if (sA !== sB) return sA > sB ? pA.id : pB.id;
    return Math.random() < 0.5 ? pA.id : pB.id;
  }

  function finishDuelPick() {
    const botId = state.duelists.find((id) => id !== HUMAN_ID);
    const bot = state.players[botId];
    for (const card of state.duelPool) {
      if (!state.duelPickedIds.has(card.id)) {
        bot.hand.push(card);
        state.duelPickedIds.add(card.id);
      }
    }
    sortHand(state.players[HUMAN_ID].hand);
    sortHand(bot.hand);

    state.phase = 'duel_play';
    state.duelTimeLeft = DUEL_CONFIG.DUEL_DURATION_SEC;
    state.turnTimeLeft = DUEL_CONFIG.TURN_TIMER_SEC;
    state.lastTickSec = DUEL_CONFIG.TURN_TIMER_SEC;
    state.currentPlayer = pickDuelStarter(state.players[HUMAN_ID], bot);
    state.interceptorId = null;
    state.tableCards = [];
    state.selectedIds.clear();

    syncVisuals();
    flashBanner('ДУЭЛЬ НАЧАЛАСЬ! 60 сек · 7 сек на ход', 1700, 'duel');
    emit();
    scheduleBotIfNeeded();
  }

  function endDuel(reason = 'time') {
    clearAllTimers();
    const pA = state.players[state.duelists[0]];
    const pB = state.players[state.duelists[1]];
    const winnerId = getDuelWinner(pA, pB);

    state.phase = 'ended';

    let loserName = '';
    if (winnerId !== null) {
      lastLoserId = winnerId === pA.id ? pB.id : pA.id;
      loserName = state.players[lastLoserId]?.name || '';
    }
    state.roundLoserName = loserName; // FIX: при ничьей тормоза нет
    if (state.spectating) {
      const myPlace = Math.max(1, state.finishedOrder.indexOf(HUMAN_ID) + 1);
      sfx.victory();
      if (winnerId === null) {
        state.result = {
          win: myPlace === 1,
          placement: myPlace,
          title: 'НИЧЬЯ В ДУЭЛИ!',
          subtitle: `Вы вышли раньше. ${pA.name} и ${pB.name} завершили Дуэль вничью.`,
        };
      } else {
        const winner = state.players[winnerId];
        const loser = state.players[winnerId === pA.id ? pB.id : pA.id];
        state.result = {
          win: myPlace === 1,
          placement: myPlace,
          title: `ПОБЕДИЛ ${winner.name.toUpperCase()}`,
          subtitle: reason === 'empty'
            ? `Вы вышли раньше. ${winner.name} сбросил все карты, а ${loser.name} проиграл Дуэль.`
            : `Вы вышли раньше. В Дуэли у ${winner.name}: ${winner.hand.length} к., у ${loser.name}: ${loser.hand.length} к.`,
        };
      }
      syncVisuals();
      emit();
      return;
    }

    const duelWinPlace = 3;
    const duelLosePlace = 4;
    if (winnerId === HUMAN_ID) {
      sfx.victory();
      state.result = {
        win: true,
        placement: duelWinPlace,
        title: 'ПОБЕДА В ДУЭЛИ (3-е место)!',
        subtitle: reason === 'empty'
          ? 'Вы сбросили все карты в Дуэли.'
          : `У вас ${pA.id === HUMAN_ID ? pA.hand.length : pB.hand.length} карт против ${pA.id === HUMAN_ID ? pB.hand.length : pA.hand.length}.`,
      };
    } else if (winnerId === null) {
      state.result = {
        win: true,
        placement: duelWinPlace,
        title: 'НИЧЬЯ В ДУЭЛИ (3-е место)!',
        subtitle: 'Поровну карт и очков к концу минуты.',
      };
    } else {
      sfx.defeat();
      state.result = {
        win: false,
        placement: duelLosePlace,
        title: 'ПОРАЖЕНИЕ В ДУЭЛИ (4-е место)',
        subtitle: `Соперник остался с меньшим числом карт (${state.players[winnerId].hand.length}).`,
      };
    }
    syncVisuals();
    emit();
  }

  function applyMovePlay(playerId, cards) {
    if (state.resolvingReveal) return false;
    const role = getRoleForPlayer(playerId);
    if (!role) return false;

    const player = state.players[playerId];
    const ids = new Set(cards.map((c) => c.id));

    // --- АТАКА (на пустой стол) ---
    if (role === 'attacker') {
      const nextDefId = findNextActivePlayer(playerId);
      const maxAtk = state.players[nextDefId]?.hand?.length || 1;
      if (!isValidAttack(cards, maxAtk)) {
        if (playerId === HUMAN_ID && cards.length > maxAtk) {
          flashBanner(`Нельзя кидать ${cards.length} к. — у следующего игрока только ${maxAtk}!`, 1400, 'warn');
        }
        return false;
      }
      clearActionTimers();
      player.hand = player.hand.filter((c) => !ids.has(c.id));
      state.tableCards = cards.slice();
      state.selectedIds.clear();
      sfx.cardSlap();

      const defenderId = findNextActivePlayer(playerId);
      state.currentPlayer = defenderId;

      if (checkPlayerFinished(player, true)) {
        // Если вышел человек и ждёт выбор — сохраняем карты атаки на столе для следующего игрока
        if (state.spectatePrompt) {
          cardsManager.sync({
            discardCount: state.discard.length,
            tableCards: state.tableCards,
            hand: [],
            selectedCardIds: state.selectedIds,
            duelPool: [],
            duelPickedIds: new Set(),
            animateAttackFrom: playerId,
          });
          return true;
        }
        if (state.phase === 'ended') return true;
      }
      if (state.phase === 'duel_play' && player.hand.length === 0) {
        endDuel('empty');
        return true;
      }

      // Правило тройки (1-2-3, 2-3-4, 3-4-1, 4-1-2): перехват доступен ТОЛЬКО следующему за защищающимся
      const activeCount = getActivePlayers().length;
      if (state.phase === 'main' && activeCount >= 3) {
        const candidate = findNextActivePlayer(defenderId);
        state.interceptorId = candidate !== playerId && candidate !== defenderId ? candidate : null;
      } else {
        state.interceptorId = null;
      }

      state.turnTimeLeft = DUEL_CONFIG.TURN_TIMER_SEC;
      state.lastTickSec = DUEL_CONFIG.TURN_TIMER_SEC;
      syncVisuals({ animateAttackFrom: playerId });
      emit();
      scheduleBotIfNeeded();
      return true;
    }

    // --- ЗАЩИТА ИЛИ ПЕРЕХВАТ (точной суммой!) ---
    if (!isValidDefense(cards, state.tableCards)) return false;
    clearActionTimers();

    const wasIntercept = role === 'interceptor';
    const sniper = isSniperDefense(cards, state.tableCards);
    player.hand = player.hand.filter((c) => !ids.has(c.id));
    state.selectedIds.clear();
    state.resolvingReveal = true;
    state.interceptorId = null;

    cardsManager.playDefenseReveal(cards, playerId, sniper);
    syncVisuals({ preserveDefense: true });

    if (wasIntercept) {
      sfx.sniper();
      flashBanner(`⚡ ПЕРЕХВАТ! ${player.name} закрыл быстрее (${cards.map((c) => c.rank).join(' + ')})`, 1450, 'sniper');

    } else if (sniper) {
      sfx.sniper();
      flashBanner(`🎯 СНАЙПЕР! ${player.name} закрыл одной картой`, 1300, 'sniper');

    } else {
      sfx.cardSlap();
      flashBanner(`${player.name} закрыл (${cards.map((c) => c.rank).join(' + ')})`, 1150, 'good');
    }

    if (playerId === HUMAN_ID && sniper && typeof onEvent === 'function') onEvent('sniper');
    botReact(playerId, wasIntercept || sniper ? 'win' : 'good', wasIntercept || sniper ? 1 : 0.35);
    const combinedDiscard = [...state.tableCards, ...cards];
    emit();

    revealTimer = setTimeout(() => {
      if (!state) return;
      state.resolvingReveal = false;
      state.discard.push(...combinedDiscard);
      state.tableCards = [];
      sfx.cardClear();
      cardsManager.sweepTableToDiscard();

      const nextIfFinished = findNextActivePlayer(playerId);
      if (checkPlayerFinished(player)) {
        // Если вышел человек — следующий ход передаётся по часовой стрелке
        if (state.spectatePrompt) state.currentPlayer = nextIfFinished;
        return;
      }
      if (state.phase === 'duel_play' && player.hand.length === 0) {
        endDuel('empty');
        return;
      }

      // Если закрывший игрок вышел без карт — передаём следующий ход следующему живому по часовой стрелке!
      state.currentPlayer = player.finished ? nextIfFinished : playerId;
      state.turnTimeLeft = DUEL_CONFIG.TURN_TIMER_SEC;
      state.lastTickSec = DUEL_CONFIG.TURN_TIMER_SEC;
      syncVisuals();
      emit();
      scheduleBotIfNeeded();
    }, 1150);

    return true;
  }

  function applyTakeTable(playerId) {
    if (state.resolvingReveal || state.tableCards.length === 0) return;
    if (state.currentPlayer !== playerId) return; // забирает стол именно 2-й игрок!
    clearActionTimers();

    const player = state.players[playerId];
    const taken = state.tableCards.slice();
    cardsManager.sweepTableToPlayer(playerId);

    player.hand.push(...taken);
    sortHand(player.hand);
    state.tableCards = [];
    state.interceptorId = null;
    state.selectedIds.clear();
    sfx.takeTable();
    botReact(playerId, 'bad', 0.5);
    botReact(randomBot(playerId), 'laugh', 0.3);
    flashBanner(`${player.name} забирает стол`, 1150, 'warn');
    const remAfterTake = getActivePlayers();
    if (state.phase === 'main' && remAfterTake.length === 2) {
      startDuel(remAfterTake[0].id, remAfterTake[1].id);
      return;
    }


    state.currentPlayer = findNextActivePlayer(playerId);
    state.turnTimeLeft = DUEL_CONFIG.TURN_TIMER_SEC;
    state.lastTickSec = DUEL_CONFIG.TURN_TIMER_SEC;
    syncVisuals();
    emit();
    scheduleBotIfNeeded();
  }

  // Стоп-кран: раз за матч защитник переводит атаку на следующего
  function canBrake(playerId) {
    return Boolean(state) && state.phase === 'main' && !state.resolvingReveal && !state.spectatePrompt
      && state.tableCards.length > 0 && state.currentPlayer === playerId
      && !state.players[playerId].brakeUsed && !state.players[playerId].finished
      && state.players.filter((p) => !p.finished).length >= 3;
  }

  function applyBrake(playerId) {
    if (!canBrake(playerId)) return;
    clearActionTimers();
    state.players[playerId].brakeUsed = true;
    state.interceptorId = null;
    state.selectedIds.clear();
    state.currentPlayer = findNextActivePlayer(playerId);
    state.turnTimeLeft = DUEL_CONFIG.TURN_TIMER_SEC;
    sfx.takeTable();
    flashBanner(`🛑 СТОП-КРАН! ${state.players[playerId].name} переводит атаку`, 1400, 'warn');
    syncVisuals();
    emit();
    scheduleBotIfNeeded();
  }

  function scheduleBotIfNeeded() {
    clearActionTimers();
    if (state.resolvingReveal || state.spectatePrompt) return;
    if (state.phase !== 'main' && state.phase !== 'duel_play') return;

    let currentBot = state.players[state.currentPlayer];
    if (!currentBot || currentBot.finished) {
      const nextId = findNextActivePlayer(state.currentPlayer);
      if (state.players[nextId] && !state.players[nextId].finished) {
        state.currentPlayer = nextId;
        currentBot = state.players[nextId];
        emit();
      } else {
        return;
      }
    }

    // 1. Основной бот (атакующий или защищающийся №2)
    if (state.currentPlayer !== HUMAN_ID || state.spectating) {
      const bot = currentBot;
      const isHumanInterceptWindow =
        !state.spectating &&
        !state.players[HUMAN_ID].finished &&
        state.tableCards.length > 0 &&
        state.interceptorId === HUMAN_ID;
      const thinkMul = bot.thinkMul || 1.0;
      const baseDelay = isHumanInterceptWindow
        ? 2300 + Math.random() * 1400
        : state.phase === 'duel_play'
        ? 1100 + Math.random() * 900
        : 950 + Math.random() * 750;
      // FIX: окно перехвата человека не сокращается характером бота
      let delay = Math.round(isHumanInterceptWindow ? Math.max(2600, baseDelay) : baseDelay * thinkMul);
      if (lamp.isBumped?.()) delay = Math.round(delay * 1.6);
      // FIX: убираем пот, оставшийся с прошлого хода
      if (state.phase === 'main') for (const p of state.players) if (p.id !== HUMAN_ID) characters.setSweatLevel?.(p.id, 0);

      // №3 Читаемые лица и блеф (зависит от характера бота: Торопыга / Хитрец / Дед)
      if (state.tableCards.length > 0 && state.currentPlayer !== HUMAN_ID && !state.players[state.currentPlayer].finished) {
        const tellBotId = state.currentPlayer;
        const bluffRate = state.players[tellBotId].bluffRate ?? 0.25;
        const canDef = Boolean(chooseBotDefense(state.players[tellBotId].hand, state.tableCards));
        const looksNervous = Math.random() < bluffRate ? canDef : !canDef;
        if (looksNervous) {
          if (typeof characters.setExpression === 'function') {
            characters.setExpression(tellBotId, Math.random() < 0.5 ? 'shock' : 'sad', 1.4);
          }
          if (typeof characters.setSweatLevel === 'function' && state.phase !== 'duel_play') {
            characters.setSweatLevel(tellBotId, 0.52);
          }
        }
      }
      botTimer = setTimeout(() => {
        if (!state || state.resolvingReveal || state.spectatePrompt) return;
        if (state.phase !== 'main' && state.phase !== 'duel_play') return;
        if (state.currentPlayer !== bot.id) return;

        if (state.tableCards.length === 0) {
          const nextDefId = findNextActivePlayer(bot.id);
          const atk = chooseBotAttack(bot.hand, state.players[nextDefId]?.hand?.length || 1, state.lastAttackRank || null);
          if (atk.length) state.lastAttackRank = atk[0].rank;
          if (atk.length) applyMovePlay(bot.id, atk);
        } else {
          const def = chooseBotDefense(bot.hand, state.tableCards);
          if (typeof characters.setSweatLevel === 'function' && state.phase !== 'duel_play') {
            characters.setSweatLevel(bot.id, 0);
          }
          const dazzled = lamp.isBumped?.() && Math.random() < 0.3; // лампа слепит бота
          if (def && !dazzled) applyMovePlay(bot.id, def);
          else if (canBrake(bot.id)) applyBrake(bot.id);
          else applyTakeTable(bot.id);
        }
      }, delay);
    }

    // 2. Бот-перехватчик (№3)
    if (
      state.phase === 'main' &&
      state.tableCards.length > 0 &&
      state.interceptorId !== null &&
      state.interceptorId !== HUMAN_ID &&
      !state.players[state.interceptorId]?.finished
    ) {
      const intBot = state.players[state.interceptorId];
      const def = chooseBotDefense(intBot.hand, state.tableCards);
      if (def) {
        const delay = (!state.spectating && state.currentPlayer === HUMAN_ID)
          ? 4400 + Math.random() * 1800
          : 1500 + Math.random() * 1200;

        interceptTimer = setTimeout(() => {
          if (!state || state.resolvingReveal || state.spectatePrompt || state.phase !== 'main') return;
          if (state.interceptorId !== intBot.id || state.tableCards.length === 0) return;
          applyMovePlay(intBot.id, def);
        }, delay);
      }
    }
  }

  function enterSpectatorMode() {
    if (!state || !state.spectatePrompt) return;
    state.spectatePrompt = false;
    state.spectating = true;
    state.selectedIds.clear();

    const remaining = getActivePlayers();
    if (remaining.length === 2) {
      startDuel(remaining[0].id, remaining[1].id);
      return;
    }

    if (state.players[state.currentPlayer]?.finished) {
      state.currentPlayer = findNextActivePlayer(HUMAN_ID);
    }
    if (state.tableCards.length > 0 && remaining.length >= 3) {
      const candidate = findNextActivePlayer(state.currentPlayer);
      state.interceptorId = candidate !== state.currentPlayer ? candidate : null;
    } else {
      state.interceptorId = null;
    }

    syncVisuals();
    flashBanner('👁 Режим наблюдателя (только просмотр)', 2000, 'normal');
    emit();
    scheduleBotIfNeeded();
  }

  function startNewMatch() {
    clearAllTimers();
    if (typeof characters.resetSeating === 'function') characters.resetSeating();
    if (typeof characters.setLoserId === 'function') characters.setLoserId(lastLoserId);
    if (typeof cardsManager.resetSeatOrigins === 'function') cardsManager.resetSeatOrigins();
    if (typeof cardsManager.setDuelTremble === 'function') cardsManager.setDuelTremble(0);
    [1, 2, 3].forEach((id) => {
      if (typeof characters.setSweatLevel === 'function') characters.setSweatLevel(id, 0);
      if (typeof characters.setDuelTremble === 'function') characters.setDuelTremble(id, 0);
    });
    const deck = createDeck();
    const players = [
      { id: 0, name: 'Вы', hand: [], active: true, finished: false, thinkMul: 1.0, bluffRate: 0 },
      { id: 1, name: 'Торопыга', hand: [], active: true, finished: false, thinkMul: 0.72, bluffRate: 0.15 },
      { id: 2, name: 'Хитрец', hand: [], active: true, finished: false, thinkMul: 1.0, bluffRate: 0.45 },
      { id: 3, name: 'Дед', hand: [], active: true, finished: false, thinkMul: 1.32, bluffRate: 0.10 },
    ];

    // Честная раздача ВСЕХ 52 карт поровну (по 13 на каждого)
    let pIdx = 0;
    while (deck.length > 0) {
      players[pIdx % 4].hand.push(deck.pop());
      pIdx += 1;
    }
    players.forEach((p) => sortHand(p.hand));

    // Первым ходит тот, у кого оказался Туз червей (A♥)!
    const starterId = findAceOfHeartsOwner(players);

    state = {
      phase: 'main',
      deck,
      discard: [],
      tableCards: [],
      players,
      currentPlayer: starterId,
      interceptorId: null,
      selectedIds: new Set(),
      finishedOrder: [],
      duelists: [],
      duelPool: [],
      duelPickedIds: new Set(),
      duelIntro: null,
      humanPickedCount: 0,
      resolvingReveal: false,
      spectating: false,
      spectatePrompt: false,
      sweatTimer: 10,
      sweatLevel: 0,
      sweatActive: false,
      sweatAnchor: { side: 'right', topPct: 38 },
      oppSweatTimer: 10,
      oppSweatLevel: 0,
      oppWipeDelay: 0,
      humanFaceMood: 'neutral',
      duelTimeLeft: DUEL_CONFIG.DUEL_DURATION_SEC,
      turnTimeLeft: DUEL_CONFIG.TURN_TIMER_SEC,
      lastTickSec: DUEL_CONFIG.TURN_TIMER_SEC,
      banner: null,
      result: null,
    };

    syncVisuals();
    const starterText = starterId === HUMAN_ID
      ? '♥ Туз червей у вас — вы ходите первым!'
      : `♥ Туз червей у ${players[starterId].name} — он ходит первым`;
    flashBanner(starterText, 2400, 'good');
    emit();
    scheduleBotIfNeeded();
  }

  function startInstantDuelTest() {
    startNewMatch();
    state.discard = [...state.players[2].hand, ...state.players[3].hand];
    state.players[0].hand = state.players[0].hand.slice(0, 4);
    state.players[1].hand = state.players[1].hand.slice(0, 4);
    state.players[2].hand = [];
    state.players[3].hand = [];
    state.players[2].finished = true;
    state.players[2].active = false;
    state.players[3].finished = true;
    state.players[3].active = false;
    startDuel(0, 1);
  }

  startNewMatch();

  function randomSweatAnchor() {
    const side = Math.random() < 0.5 ? 'left' : 'right';
    const topPct = 26 + Math.round(Math.random() * 34); // безопасная боковая зона: 26%–60%
    return { side, topPct };
  }

  function wipeHumanSweat() {
    if (!state || state.spectating || state.spectatePrompt) return false;
    if (!state.sweatActive && state.sweatLevel <= 0) return false;
    state.sweatActive = false;
    state.sweatLevel = 0;
    state.sweatTimer = 10;
    sfx.unlock();
    sfx.wipe();
    emit();
    return true;
  }

  function setHumanFaceMood(mood = 'neutral') {
    if (!state || state.spectating || state.spectatePrompt) return false;
    state.humanFaceMood = mood;
    botReact(randomBot(0), 'reply', 0.7);
    sfx.unlock();
    sfx.reaction(mood);
    emit();
    return true;
  }

  function sendHumanReaction(emoji, mood = 'neutral') {
    if (!state || state.spectating || state.spectatePrompt) return false;
    sfx.unlock();
    sfx.reaction(mood);
    botReact(randomBot(0), 'reply', 0.7);
    return true;
  }

  function stop() {
    clearAllTimers();
    if (state) {
      state.phase = 'idle';
      state.sweatLevel = 0;
      state.sweatActive = false;
      state.oppSweatLevel = 0;
      state.resolvingReveal = false;
    }
    if (typeof cardsManager.setDuelTremble === 'function') cardsManager.setDuelTremble(0);
    [1, 2, 3].forEach((id) => {
      if (typeof characters.setSweatLevel === 'function') characters.setSweatLevel(id, 0);
      if (typeof characters.setDuelTremble === 'function') characters.setDuelTremble(id, 0);
    });
  }

  return {
    startNewMatch,
    startInstantDuelTest,
    stop,
    enterSpectatorMode,
    sendHumanReaction,
    wipeHumanSweat,
    setHumanFaceMood,
    toggleCardSelect(cardId) {
      if (!state || state.resolvingReveal || state.spectating || state.spectatePrompt) return;
      if (state.phase !== 'main' && state.phase !== 'duel_play') return;
      const myRole = getRoleForPlayer(HUMAN_ID);
      if (!myRole) return;

      if (state.selectedIds.has(cardId)) state.selectedIds.delete(cardId);
      else state.selectedIds.add(cardId);

      sfx.unlock();
      sfx.cardSelect();
      cardsManager.setSelectedIds(state.selectedIds);
      emit();
    },
    pickDuelHiddenCard(cardId) {
      if (!state || state.phase !== 'duel_pick' || state.spectating || state.spectatePrompt) return;
      if (state.duelPickedIds.has(cardId)) return;
      if (state.humanPickedCount >= DUEL_CONFIG.PICK_PER_PLAYER) return;

      const card = state.duelPool.find((c) => c.id === cardId);
      if (!card) return;

      state.duelPickedIds.add(cardId);
      state.players[HUMAN_ID].hand.push(card);
      state.humanPickedCount += 1;
      sfx.unlock();
      sfx.cardSelect();

      const pickTarget = Math.min(DUEL_CONFIG.PICK_PER_PLAYER, Math.ceil(state.duelPool.length / 2));
      if (state.humanPickedCount >= pickTarget) {
        finishDuelPick();
      } else {
        syncVisuals();
        emit();
      }
    },
    humanPlaySelected() {
      if (!state || state.resolvingReveal || state.spectating || state.spectatePrompt) return;
      const myRole = getRoleForPlayer(HUMAN_ID);
      if (!myRole) return;
      const human = state.players[HUMAN_ID];
      const chosen = human.hand.filter((c) => state.selectedIds.has(c.id));
      sfx.unlock();
      applyMovePlay(HUMAN_ID, chosen);
    },
    humanBrake() {
      applyBrake(HUMAN_ID);
    },
    humanTakeTable() {
      if (!state || state.resolvingReveal || state.spectating || state.spectatePrompt || state.currentPlayer !== HUMAN_ID) return;
      sfx.unlock();
      applyTakeTable(HUMAN_ID);
    },
    update(delta) {
      if (!state || state.phase !== 'duel_play' || state.resolvingReveal || state.spectatePrompt) return;

      state.duelTimeLeft = Math.max(0, state.duelTimeLeft - delta);
      state.turnTimeLeft = Math.max(0, state.turnTimeLeft - delta);

      const secLeft = Math.ceil(state.turnTimeLeft);
      if (secLeft <= 3 && secLeft > 0 && secLeft !== state.lastTickSec) {
        state.lastTickSec = secLeft;
        sfx.timerTick();
      }

      // Дрожание рук и биение сердца начинаются с 5 секунд до конца хода
      const trembleIntensity = state.turnTimeLeft <= 5.0
        ? Math.min(1, (5.0 - state.turnTimeLeft) / 5.0)
        : 0;
      if (trembleIntensity > 0 && typeof sfx.heartbeat === 'function') {
        heartbeatAccum += delta;
        const beatInterval = Math.max(0.42, 0.95 - trembleIntensity * 0.5);
        if (heartbeatAccum >= beatInterval) {
          heartbeatAccum = 0;
          sfx.heartbeat(trembleIntensity);
        }
      } else {
        heartbeatAccum = 0;
      }

      if (typeof cardsManager.setDuelTremble === 'function') {
        cardsManager.setDuelTremble(
          !state.spectating && state.currentPlayer === HUMAN_ID ? trembleIntensity : 0
        );
      }

      const oppDuelists = state.duelists.filter((id) => id !== HUMAN_ID);
      for (const oppId of oppDuelists) {
        if (typeof characters.setDuelTremble === 'function') {
          characters.setDuelTremble(oppId, state.currentPlayer === oppId ? trembleIntensity : 0);
        }
      }

      // Пот игрока: собирается и блюрит глаза каждые 10 секунд в Дуэли
      if (!state.spectating) {
        if (!state.sweatActive) {
          state.sweatTimer = Math.max(0, state.sweatTimer - delta);
          if (state.sweatTimer <= 0) {
            state.sweatActive = true;
            state.sweatAnchor = randomSweatAnchor();
          }
        } else {
          state.sweatLevel = Math.min(1, state.sweatLevel + delta * 0.28);
        }
      }

      // Пот соперника: появляется на лбу каждые 10 сек, затем он вытирает его салфеткой!
      if (oppDuelists.length > 0) {
        if (state.oppSweatLevel <= 0) {
          state.oppSweatTimer = Math.max(0, state.oppSweatTimer - delta);
          if (state.oppSweatTimer <= 0) {
            state.oppSweatLevel = 0.2;
            state.oppWipeDelay = 2.6 + Math.random() * 1.4;
          }
        } else {
          state.oppSweatLevel = Math.min(1, state.oppSweatLevel + delta * 0.26);
          state.oppWipeDelay -= delta;
          if (state.oppWipeDelay <= 0) {
            const sweatyOppId = oppDuelists.includes(state.currentPlayer)
              ? state.currentPlayer
              : oppDuelists[0];
            if (typeof characters.triggerWipe === 'function') {
              characters.triggerWipe(sweatyOppId);
            }
            state.oppSweatLevel = 0;
            state.oppSweatTimer = 10;
          }
        }
        oppDuelists.forEach((id) => {
          if (typeof characters.setSweatLevel === 'function') {
            characters.setSweatLevel(id, state.oppSweatLevel);
          }
        });
      }

      if (state.duelTimeLeft <= 0) {
        endDuel('time');
        return;
      }

      if (state.turnTimeLeft <= 0) {
        const victim = state.players[state.currentPlayer];
        if (state.tableCards.length > 0) {
          victim.hand.push(...state.tableCards);
          state.tableCards = [];
        }
        const penaltyCard = drawOneCard();
        if (penaltyCard) {
          victim.hand.push(penaltyCard);
        }
        sortHand(victim.hand);
        sfx.penalty();
        flashBanner(`⏱ ${victim.name} пропустил ход (+1 карта)`, 1200, 'warn');


        state.currentPlayer = findNextActivePlayer(state.currentPlayer);
        state.turnTimeLeft = DUEL_CONFIG.TURN_TIMER_SEC;
        state.lastTickSec = DUEL_CONFIG.TURN_TIMER_SEC;
        state.selectedIds.clear();
        syncVisuals();
        emit();
        scheduleBotIfNeeded();
        return;
      }

      hudAccum += delta;
      if (hudAccum >= 0.1) { hudAccum = 0; emit(); }
    },
    getMyPlace: () => (state ? state.finishedOrder.indexOf(HUMAN_ID) + 1 : 0),
  };
}
