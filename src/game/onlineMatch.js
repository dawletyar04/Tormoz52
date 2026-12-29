// Глава 4.3: Онлайн-адаптер для 3D-стола «Тормоз 52»
// Поворачивает места так, чтобы ВЫ всегда сидели снизу (0), следующий по часовой — слева (1), напротив (2), справа (3)
import { sumCards, isValidAttack, isValidDefense, DUEL_CONFIG } from './rules.js';

function randomSweatAnchor() {
  const side = Math.random() < 0.5 ? 'left' : 'right';
  const topPct = 30 + Math.round(Math.random() * 26);
  return { side, topPct };
}

const ONLINE_BANTER = {
  laugh: ['😂 Классика!', '🤣 Легчайшая', '😏 Ну-ну'],
  angry: ['😤 Ну держись', '🤫 Молчи, сиди', '🫵 Ты следующий'],
  sad: ['😢 Не повезло', '🤦 Ой зря...', '💨 Попал'],
  shock: ['😱 Вот это ход!', '🔥 Горит!', '🤐 Не болтай'],
  neutral: ['😎 Изи', '👀 Слежу', '😏 Хм...'],
};

function pickBanter(mood) {
  const list = ONLINE_BANTER[mood] || ONLINE_BANTER.neutral;
  return list[Math.floor(Math.random() * list.length)];
}

export function createOnlineMatchAdapter({ roomClient, cardsManager, lamp, characters, sfx, onHudUpdate, onEvent }) {
  let active = false;
  let lastState = null;
  let selectedIds = new Set();
  let yourSeat = 0;
  let lastSyncSig = '';
  let lastTableSig = '';
  let hudEmitAccum = 0;

  // Локальная визуализация напряжения в онлайн-Дуэли (дрожь <= 5с и пот каждые 10с)
  let localDuelTime = DUEL_CONFIG.DUEL_DURATION_SEC;
  let localTurnTime = DUEL_CONFIG.TURN_TIMER_SEC;
  let lastTickSec = DUEL_CONFIG.TURN_TIMER_SEC;
  let sweatTimer = 10;
  let sweatLevel = 0;
  let sweatActive = false;
  let sweatAnchor = { side: 'right', topPct: 38 };
  let oppSweatLevel = 0;

  function toViewSeat(serverSeat) {
    return (serverSeat - yourSeat + 4) % 4;
  }

  function resetTension() {
    sweatTimer = 10;
    sweatLevel = 0;
    sweatActive = false;
    oppSweatLevel = 0;
    if (typeof cardsManager.setDuelTremble === 'function') cardsManager.setDuelTremble(0);
    [1, 2, 3].forEach((id) => {
      if (typeof characters.setSweatLevel === 'function') characters.setSweatLevel(id, 0);
      if (typeof characters.setDuelTremble === 'function') characters.setDuelTremble(id, 0);
    });
  }

  function emitFromState(allowSync = true) {
    if (!active || !lastState) return;
    const s = lastState;
    const myHand = s.myHand || [];
    const selectedCards = myHand.filter((c) => selectedIds.has(c.id));
    const selectedSum = sumCards(selectedCards);
    const tableSum = sumCards(s.tableCards || []);
    const me = s.players.find((p) => p.seat === yourSeat);
    const myFinished = Boolean(me?.finished);

    const isAttacking = (s.tableCards || []).length === 0;
    const isMyTurn = !s.resolvingReveal && !myFinished && s.currentPlayer === yourSeat && (s.phase === 'main' || s.phase === 'duel_play');
    const isInterceptor = !s.resolvingReveal && !myFinished && !isAttacking && s.interceptorId === yourSeat && s.phase === 'main';

    function findNextActiveServerSeat(fromSeat) {
      for (let step = 1; step <= 4; step++) {
        const idx = (fromSeat + step) % 4;
        const p = s.players.find((pl) => pl.seat === idx);
        if (p && p.active && !p.finished) return idx;
      }
      return fromSeat;
    }
    const nextSrvSeat = findNextActiveServerSeat(s.currentPlayer);
    const maxAttackCards = s.players.find((pl) => pl.seat === nextSrvSeat)?.cards || 1;

    let canPlay = false;
    if (selectedCards.length > 0) {
      if (isMyTurn && isAttacking) canPlay = isValidAttack(selectedCards, maxAttackCards);
      else if ((isMyTurn && !isAttacking) || isInterceptor) canPlay = isValidDefense(selectedCards, s.tableCards);
    }

    const mappedPlayers = s.players
      .map((p) => ({
        id: toViewSeat(p.seat),
        serverSeat: p.seat,
        name: p.seat === yourSeat ? `${p.name} (Вы)` : p.name,
        cards: p.cards,
        finished: p.finished,
        active: p.active,
        avatar: p.avatar || null,
        isCurrent: p.seat === s.currentPlayer && (s.phase === 'main' || s.phase === 'duel_play'),
      }))
      .sort((a, b) => a.id - b.id);

    const curName = s.players[s.currentPlayer]?.name || '';
    const isDuel = s.phase === 'duel_intro' || s.phase === 'duel_pick' || s.phase === 'duel_play';

    if (allowSync) {
      const ev = s.event || null;
      if (ev === 'sweep_discard') {
        cardsManager.sweepTableToDiscard();
        sfx.cardClear();
      } else if (ev === 'take_table' && s.fromSeat !== undefined) {
        cardsManager.sweepTableToPlayer(toViewSeat(s.fromSeat));
        sfx.takeTable();
      } else if (ev === 'attack') {
        sfx.cardSlap();
      } else if (ev === 'duel_start') {
        sfx.duelStart();
      } else if (ev === 'penalty') {
        sfx.penalty();
      }

      const syncSig = [
        s.phase,
        s.discardCount || 0,
        (s.tableCards || []).map((c) => c.id).join(','),
        (myFinished ? [] : myHand).map((c) => c.id).join(','),
      ].join('|');

      if (syncSig !== lastSyncSig || ev === 'defense_reveal') {
        lastSyncSig = syncSig;
        cardsManager.sync({
          discardCount: s.discardCount || 0,
          tableCards: s.tableCards || [],
          hand: myFinished ? [] : myHand,
          selectedCardIds: selectedIds,
          duelPool: s.phase === 'duel_pick' ? (s.duelPool || []) : [],
          duelPickedIds: new Set(s.duelPickedIds || []),
          animateAttackFrom: ev === 'attack' && s.fromSeat !== undefined ? toViewSeat(s.fromSeat) : null,
          preserveDefense: ev === 'defense_reveal',
        });
      }

      if (ev === 'defense_reveal' && s.defenseCards) {
        cardsManager.playDefenseReveal(s.defenseCards, toViewSeat(s.fromSeat), Boolean(s.sniper));
        if (s.sniper) {
          sfx.sniper();
          if (s.fromSeat === yourSeat && typeof onEvent === 'function') onEvent('sniper');
        } else {
          sfx.cardSlap();
        }
      }
    }

    lamp.setDuelMode(isDuel);
    characters.setDuelMode(isDuel);
    if (typeof characters.setOnlineSeatMap === 'function') {
      characters.setOnlineSeatMap(mappedPlayers);
    }
    if (isDuel && s.duelists && s.duelists.length === 2) {
      const viewDuelists = s.duelists.map(toViewSeat);
      if (typeof characters.setDuelSeating === 'function') {
        characters.setDuelSeating(viewDuelists, myFinished);
      }
      const targetView = myFinished ? viewDuelists[0] : viewDuelists.find((v) => v !== 0);
      if (targetView !== undefined && typeof lamp.setDuelTargetPosition === 'function') {
        lamp.setDuelTargetPosition(characters.getSeatPosition(targetView));
      }
    }

    if (typeof characters.setLoserId === 'function') {
      characters.setLoserId(s.loserSeat >= 0 ? toViewSeat(s.loserSeat) : -1);
    }
    characters.syncTurnStatus(mappedPlayers);

    let resultObj = null;
    if (s.result) {
      const place = s.result.places?.[yourSeat] || 4;
      const duelist = (s.duelists || []).includes(yourSeat);
      resultObj = {
        win: place === 1,
        placement: place,
        title: duelist ? `ДУЭЛЬ ОКОНЧЕНА: ${place}-е место` : `Вы заняли ${place}-е место`,
        subtitle: s.result.summary,
      };
    }

    onHudUpdate({
      phase: s.phase,
      currentPlayer: toViewSeat(s.currentPlayer),
      currentPlayerName: curName,
      myRole: isMyTurn ? (isAttacking ? 'attacker' : 'defender') : isInterceptor ? 'interceptor' : null,
      isMyTurn,
      isInterceptor,
      isAttacking,
      spectating: myFinished,
      spectatePrompt: false,
      sweatLevel: myFinished ? 0 : sweatLevel,
      sweatActive: myFinished ? false : sweatActive,
      sweatAnchor,
      humanFaceMood: 'neutral',
      loserId: s.loserSeat >= 0 ? toViewSeat(s.loserSeat) : -1,
      tableSum,
      tableCount: (s.tableCards || []).length,
      selectedCount: selectedCards.length,
      selectedSum,
      maxAttackCards,
      canPlay,
      canTake: isMyTurn && !isAttacking,
      canBrake: Boolean(s.canBrake),
      resolvingReveal: Boolean(s.resolvingReveal),
      players: mappedPlayers,
      duelTimeLeft: Math.ceil(s.phase === 'duel_play' ? localDuelTime : (s.duelTimeLeft || DUEL_CONFIG.DUEL_DURATION_SEC)),
      turnTimeLeft: Math.ceil(s.phase === 'duel_play' ? localTurnTime : (s.turnTimeLeft || DUEL_CONFIG.TURN_TIMER_SEC)),
      duelPickLeft: s.phase === 'duel_pick' ? Math.max(0, 5 - (myHand?.length || 0)) : 0,
      duelIntro: s.duelIntro ? { ...s.duelIntro } : null,
      banner: s.banner || null,
      result: resultObj,
    });
  }

  return {
    isActive: () => active,
    activate() {
      active = true;
      selectedIds.clear();
      lastSyncSig = '';
      lastTableSig = '';
      resetTension();
      if (typeof characters.resetSeating === 'function') characters.resetSeating();
      if (typeof cardsManager.resetSeatOrigins === 'function') cardsManager.resetSeatOrigins();
    },
    deactivate() {
      active = false;
      lastState = null;
      lastSyncSig = '';
      lastTableSig = '';
      selectedIds.clear();
      resetTension();
      if (typeof characters.resetSeatMap === 'function') characters.resetSeatMap();
    },
    handleServerMessage(msg) {
      if (msg.type === 'game_state') {
        active = true;
        yourSeat = msg.yourSeat >= 0 ? msg.yourSeat : 0;

        const nextTableSig = (msg.tableCards || []).map((c) => c.id).join(',');
        if (lastState && nextTableSig !== lastTableSig) {
          selectedIds.clear();
        }
        lastTableSig = nextTableSig;

        if (msg.phase === 'duel_play') {
          localDuelTime = typeof msg.duelTimeLeft === 'number' ? msg.duelTimeLeft : localDuelTime;
          localTurnTime = typeof msg.turnTimeLeft === 'number' ? msg.turnTimeLeft : localTurnTime;
        } else {
          resetTension();
        }

        lastState = msg;
        emitFromState(true);
        delete lastState.event;
      } else if (msg.type === 'reaction' && msg.fromSeat !== yourSeat) {
        const mood = msg.mood || 'neutral';
        const say = typeof msg.text === 'string' && msg.text.length ? msg.text : pickBanter(mood);
        characters.showReaction(toViewSeat(msg.fromSeat), msg.emoji, mood, 2.9, say, msg.gesture || '');
        sfx.reaction(mood);
      } else if (msg.type === 'face' && msg.fromSeat !== yourSeat) {
        characters.setExpression(toViewSeat(msg.fromSeat), msg.mood || 'neutral', 4.0);
      } else if (msg.type === 'wipe' && msg.fromSeat !== yourSeat) {
        oppSweatLevel = 0;
        characters.triggerWipe(toViewSeat(msg.fromSeat));
        characters.setSweatLevel(toViewSeat(msg.fromSeat), 0);
      } else if (msg.type === 'sweat' && msg.fromSeat !== yourSeat) {
        oppSweatLevel = 0.85;
        characters.setSweatLevel(toViewSeat(msg.fromSeat), oppSweatLevel);
      } else if (msg.type === 'lamp_bump' && msg.fromSeat !== yourSeat) {
        if (typeof onEvent === 'function') {
          onEvent('lamp_bump', { fromSeat: msg.fromSeat, name: msg.name || '' });
        }
      }
    },
    update(delta) {
      if (!active || !lastState || lastState.phase !== 'duel_play' || lastState.resolvingReveal) return;

      const me = lastState.players.find((p) => p.seat === yourSeat);
      const myFinished = Boolean(me?.finished);

      localDuelTime = Math.max(0, localDuelTime - delta);
      localTurnTime = Math.max(0, localTurnTime - delta);

      const secLeft = Math.ceil(localTurnTime);
      if (secLeft <= 3 && secLeft > 0 && secLeft !== lastTickSec) {
        lastTickSec = secLeft;
        sfx.timerTick();
      } else if (secLeft > 3) {
        lastTickSec = secLeft;
      }

      // Дрожание рук с <= 5 секунд до конца хода (и у вас, и у соперника)
      const tremble = localTurnTime <= 5.0 ? Math.min(1, (5.0 - localTurnTime) / 5.0) : 0;
      const curViewSeat = toViewSeat(lastState.currentPlayer);
      if (typeof cardsManager.setDuelTremble === 'function') {
        cardsManager.setDuelTremble(!myFinished && curViewSeat === 0 ? tremble : 0);
      }
      if (lastState.duelists && lastState.duelists.length === 2) {
        lastState.duelists.forEach((sSeat) => {
          const vSeat = toViewSeat(sSeat);
          if (vSeat !== 0 && typeof characters.setDuelTremble === 'function') {
            characters.setDuelTremble(vSeat, vSeat === curViewSeat ? tremble : 0);
          }
        });
      }

      // Пот в глазах каждые 10 секунд в онлайн-Дуэли
      if (!myFinished) {
        if (!sweatActive) {
          sweatTimer = Math.max(0, sweatTimer - delta);
          if (sweatTimer <= 0) {
            sweatActive = true;
            sweatAnchor = randomSweatAnchor();
            roomClient.send({ type: 'sweat' });
          }
        } else {
          sweatLevel = Math.min(1, sweatLevel + delta * 0.28);
        }
      }

      hudEmitAccum += delta;
      if (hudEmitAccum >= 0.12) {
        hudEmitAccum = 0;
        emitFromState(false);
      }
    },
    wipeSweat() {
      if (!active || !sweatActive) return false;
      sweatActive = false;
      sweatLevel = 0;
      sweatTimer = 10;
      sfx.unlock();
      sfx.wipe();
      roomClient.send({ type: 'wipe' });
      emitFromState(false);
      return true;
    },
    toggleCardSelect(cardId) {
      if (!active || !lastState || lastState.resolvingReveal) return;
      if (selectedIds.has(cardId)) selectedIds.delete(cardId);
      else selectedIds.add(cardId);
      sfx.unlock();
      sfx.cardSelect();
      cardsManager.setSelectedIds(selectedIds);
      emitFromState(false);
    },
    playSelected() {
      if (!active || !selectedIds.size) return;
      sfx.unlock();
      roomClient.send({ type: 'play', cardIds: Array.from(selectedIds) });
    },
    brake() {
      if (!active) return;
      sfx.unlock();
      roomClient.send({ type: 'brake' });
    },
    takeTable() {
      if (!active) return;
      sfx.unlock();
      roomClient.send({ type: 'take' });
    },
    bumpLamp() {
      if (!active) return;
      sfx.unlock();
      roomClient.send({ type: 'lamp_bump' });
    },
    pickDuelHiddenCard(cardId) {
      if (!active || !lastState || lastState.phase !== 'duel_pick') return;
      sfx.unlock();
      sfx.cardSelect();
      roomClient.send({ type: 'duel_pick', cardId });
    },
    sendReaction(emoji, mood, gesture = '') {
      if (!active) return false;
      roomClient.send({ type: 'reaction', emoji, mood, gesture });
      return true;
    },
    sendFace(mood) {
      if (!active) return false;
      roomClient.send({ type: 'face', mood });
      return true;
    },
  };
}
