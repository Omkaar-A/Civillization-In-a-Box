import { TRADE_INTERVAL } from './constants';
import { recordEvent } from './events';
import { nextInt } from './rng';
import { getSettlement } from './settlement';
import type { WorldState } from './types';

export const RIVAL_INTERVAL = TRADE_INTERVAL * 4;

export function updateRivalRelations(state: WorldState): void {
  if (state.tick % RIVAL_INTERVAL !== 0) return;
  for (const settlement of state.settlements) {
    if (settlement.rivalId === null || settlement.id > settlement.rivalId) continue;
    const rival = getSettlement(state, settlement.rivalId);
    if (!rival) continue;
    const warrior = settlement.mindset === 'warrior' || rival.mindset === 'warrior';
    const trader = settlement.mindset === 'trader' || rival.mindset === 'trader';

    if (warrior) {
      const attacker = nextInt(state, 0, 1) === 0 ? settlement : rival;
      const defender = attacker.id === settlement.id ? rival : settlement;
      const defenders = state.inhabitants.filter(
        (inhabitant) => inhabitant.alive && inhabitant.settlementId === defender.id,
      );
      const hasCastle = state.buildings.some(
        (building) =>
          building.settlementId === defender.id && building.type === 'castle' && building.complete,
      );
      const amount = Math.min(hasCastle ? 1 : 3, defender.stockpile.food);
      if (defenders.length > 0 && amount > 0) {
        defender.stockpile.food -= amount;
        attacker.stockpile.food += amount;
        defender.culture.cohesion = Math.max(0, defender.culture.cohesion - 2);
        recordEvent(
          state,
          'conflict',
          'Rival skirmish',
          `${attacker.name} raided ${defender.name} for ${amount} food.`,
          defender.id,
        );
      }
    }

    if (trader) {
      const seller =
        settlement.stockpile.goods >= 2
          ? settlement
          : rival.stockpile.goods >= 2
            ? rival
            : settlement.stockpile.wood >= 10
              ? settlement
              : rival.stockpile.wood >= 10
                ? rival
                : null;
      if (seller) {
        const buyer = seller.id === settlement.id ? rival : settlement;
        const goods = seller.stockpile.goods >= 2;
        if (goods) seller.stockpile.goods -= 2;
        else seller.stockpile.wood -= 5;
        seller.stockpile.currency += 2;
        buyer.stockpile.food += 3;
        state.stats.tradeVolume += 3;
        recordEvent(
          state,
          'trade',
          'Rival trade',
          `${seller.name} traded ${goods ? 'goods' : 'wood'} with ${buyer.name}.`,
          buyer.id,
        );
      }
    }
  }
}
