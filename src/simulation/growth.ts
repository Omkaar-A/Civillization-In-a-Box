import { BIRTH_INTERVAL, MARRIAGE_MIN_AGE, MAX_BIRTHS_PER_INTERVAL } from './constants';
import { recordEvent } from './events';
import { createInhabitant } from './population';
import { nextInt } from './rng';
import { housingCapacity, settlementMembers } from './settlement';
import type { WorldState } from './types';

export function updateGrowth(state: WorldState): void {
  if (state.tick % BIRTH_INTERVAL !== 0) return;
  for (const settlement of state.settlements) {
    for (let birth = 0; birth < MAX_BIRTHS_PER_INTERVAL; birth++) {
      const members = settlementMembers(state, settlement.id);
      const adults = members.filter((inhabitant) => {
        const partner = inhabitant.partnerId === null ? null : state.inhabitants[inhabitant.partnerId];
        return (
          inhabitant.ageYears >= MARRIAGE_MIN_AGE &&
          inhabitant.health > 70 &&
          inhabitant.needs.food > 30 &&
          inhabitant.needs.water > 30 &&
          partner !== null &&
          partner.alive &&
          partner.ageYears >= MARRIAGE_MIN_AGE &&
          partner.gender !== inhabitant.gender &&
          partner.settlementId === settlement.id
        );
      });
      if (
        adults.length === 0 ||
        members.length >= housingCapacity(state, settlement.id) ||
        settlement.stockpile.food < members.length * 4
      ) {
        break;
      }
      const first = adults[nextInt(state, 0, adults.length - 1)];
      const second = state.inhabitants[first.partnerId!];
      const tileIndex = settlement.tileIndex;
      const child = createInhabitant(
        state,
        state.inhabitants.length,
        (tileIndex % state.width) + 0.5,
        Math.floor(tileIndex / state.width) + 0.5,
        settlement.id,
        0,
        [first.id, second.id],
      );
      state.inhabitants.push(child);
      settlement.stockpile.food = Math.max(0, settlement.stockpile.food - 2);
      state.stats.births += 1;
      recordEvent(
        state,
        'birth',
        'A new life',
        `${first.name} and ${second.name} welcomed ${child.name} in ${settlement.name}.`,
        settlement.id,
      );
    }
  }
}
