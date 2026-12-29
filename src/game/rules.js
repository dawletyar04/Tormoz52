// Чистое ядро правил «Тормоз 52» (без привязки к DOM/Three.js — готово для переноса на сервер)

export const SUITS = [
  { id: 'spades', symbol: '♠', color: 'black' },
  { id: 'hearts', symbol: '♥', color: 'red' },
  { id: 'diamonds', symbol: '♦', color: 'red' },
  { id: 'clubs', symbol: '♣', color: 'black' },
];

export const RANKS = [
  { id: '2', value: 2 },
  { id: '3', value: 3 },
  { id: '4', value: 4 },
  { id: '5', value: 5 },
  { id: '6', value: 6 },
  { id: '7', value: 7 },
  { id: '8', value: 8 },
  { id: '9', value: 9 },
  { id: '10', value: 10 },
  { id: 'J', value: 2 },
  { id: 'Q', value: 3 },
  { id: 'K', value: 4 },
  { id: 'A', value: 11 },
];

export function createDeck() {
  const deck = [];
  let uid = 0;
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        id: `c_${uid++}_${rank.id}_${suit.id}`,
        rank: rank.id,
        value: rank.value,
        suit: suit.id,
        symbol: suit.symbol,
        color: suit.color,
      });
    }
  }
  return shuffle(deck);
}

export function shuffle(list) {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function sumCards(cards) {
  return cards.reduce((acc, c) => acc + c.value, 0);
}

/**
 * Поиск игрока с Тузом червей (A♥) — именно он ходит первым!
 */
export function findAceOfHeartsOwner(players) {
  for (const p of players) {
    if (p.hand.some((c) => c.rank === 'A' && c.suit === 'hearts')) {
      return p.id;
    }
  }
  return 0;
}

/**
 * Проверка атаки (на пустой стол): 1 или несколько карт ОДНОГО ранга.
 */
export function isValidAttack(cards, maxCards = Infinity) {
  if (!Array.isArray(cards) || cards.length === 0) return false;
  if (cards.length > maxCards) return false;
  const firstRank = cards[0].rank;
  return cards.every((c) => c.rank === firstRank);
}

/**
 * Проверка защиты (на непустой стол): сумма выбранных карт РОВНО равна сумме на столе.
 */
export function isValidDefense(defenseCards, tableCards) {
  if (!Array.isArray(defenseCards) || defenseCards.length === 0) return false;
  if (!Array.isArray(tableCards) || tableCards.length === 0) return false;
  return sumCards(defenseCards) === sumCards(tableCards);
}

/**
 * Проверка эффекта «Снайпер»: закрыл атаку из 2+ карт ОДНОЙ картой.
 */
export function isSniperDefense(defenseCards, tableCards) {
  return (
    isValidDefense(defenseCards, tableCards) &&
    defenseCards.length === 1 &&
    tableCards.length >= 2
  );
}

/**
 * Поиск комбинаций карт в руке, дающих РОВНО targetSum.
 */
export function findExactSumSubsets(hand, targetSum, maxResults = 12) {
  const results = [];
  if (!hand.length || targetSum <= 0) return results;

  const sorted = hand.slice().sort((a, b) => b.value - a.value);

  function backtrack(startIdx, currentSum, picked) {
    if (results.length >= maxResults) return;
    if (currentSum === targetSum) {
      results.push(picked.slice());
      return;
    }
    if (currentSum > targetSum) return;

    for (let i = startIdx; i < sorted.length; i++) {
      const card = sorted[i];
      if (currentSum + card.value > targetSum) continue;
      picked.push(card);
      backtrack(i + 1, currentSum + card.value, picked);
      picked.pop();
    }
  }

  backtrack(0, 0, []);
  return results;
}

export const DUEL_CONFIG = {
  TABLE_HIDDEN_CARDS: 10,
  PICK_PER_PLAYER: 5,
  DUEL_DURATION_SEC: 60,
  TURN_TIMER_SEC: 7,
  TIMEOUT_PENALTY_CARDS: 1,
};

export function getDuelWinner(playerA, playerB) {
  if (playerA.hand.length !== playerB.hand.length) {
    return playerA.hand.length < playerB.hand.length ? playerA.id : playerB.id;
  }
  const sumA = sumCards(playerA.hand);
  const sumB = sumCards(playerB.hand);
  if (sumA !== sumB) {
    return sumA < sumB ? playerA.id : playerB.id;
  }
  return null;
}
