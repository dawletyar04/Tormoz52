// Тема 2.2.1: Логика ботов для «Тормоз 52» (строго по правилам точной суммы)
import { findExactSumSubsets, sumCards } from './rules.js';

/**
 * Выбор атаки на пустой стол:
 * - избегаем повторения того же самого ранга (анти-луп 2×Q по кругу)
 * - добавляем живой разброс между лучшими группами
 */
export function chooseBotAttack(hand, maxCards = Infinity, lastAttackRank = null) {
  if (!hand.length) return [];

  const groups = new Map();
  for (const card of hand) {
    if (!groups.has(card.rank)) groups.set(card.rank, []);
    groups.get(card.rank).push(card);
  }

  const allGroups = Array.from(groups.values());
  const nonRepeat = lastAttackRank
    ? allGroups.filter((g) => g[0].rank !== lastAttackRank)
    : allGroups;
  const pool = nonRepeat.length > 0 ? nonRepeat : allGroups;

  const ranked = pool.sort((a, b) => {
    // Сначала пары/тройки (выгоднее скинуть сразу больше карт)
    if (b.length !== a.length) return b.length - a.length;
    // При равном количестве — чаще мелкие, но не детерминированно
    return a[0].value - b[0].value;
  });

  // Иногда выбираем 2-ю по приоритету группу, чтобы игра не зацикливалась
  let pickGroup = ranked[0];
  if (ranked.length >= 2 && Math.random() < 0.35) {
    pickGroup = ranked[1];
  } else if (ranked.length >= 3 && Math.random() < 0.15) {
    pickGroup = ranked[2];
  }

  const limit = Math.max(1, maxCards);
  let chosen = pickGroup.slice(0, limit);
  // Иногда разбиваем пару/тройку, чтобы не гонять одинаковые карты по кругу
  if (chosen.length >= 3 && Math.random() < 0.4) {
    chosen = chosen.slice(0, 2);
  } else if (chosen.length === 2 && lastAttackRank === chosen[0].rank && Math.random() < 0.7) {
    chosen = chosen.slice(0, 1);
  } else if (chosen.length === 2 && Math.random() < 0.22) {
    chosen = chosen.slice(0, 1);
  }
  return chosen;
}

/**
 * Выбор защиты против tableCards:
 * ищем точные комбинации по сумме; приоритет — «Снайпер» (1 карта против 2+),
 * иначе самая короткая / выгодная комбинация с крупными картами.
 */
export function chooseBotDefense(hand, tableCards) {
  const target = sumCards(tableCards);
  const candidates = findExactSumSubsets(hand, target, 16);
  if (!candidates.length) return null; // закрыть нечем -> забирает стол

  candidates.sort((a, b) => {
    // Сначала «Снайпер» (1 карта на 2+ карт)
    if (a.length !== b.length) return a.length - b.length;
    // Иначе скидываем более крупные карты по отдельности
    return b[0].value - a[0].value;
  });

  return candidates[0];
}
