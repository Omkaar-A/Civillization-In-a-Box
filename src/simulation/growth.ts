import { BIRTH_INTERVAL } from './constants';
import { createInhabitant } from './population';
import { nextInt } from './rng';
import { housingCapacity, settlementMembers } from './settlement';
import type { WorldState } from './types';

export function updateGrowth(state: WorldState): void {
  if (state.tick % BIRTH_INTERVAL !== 0) return;
  for (const settlement of state.settlements) {
    const members = settlementMembers(state, settlement.id);
    const adults = members.filter(
      (inhabitant) =>
        inhabitant.ageYears >= 20 &&
        inhabitant.ageYears <= 45 &&
        inhabitant.health > 70 &&
        inhabitant.needs.food > 60 &&
        inhabitant.needs.water > 60,
    );
    if (
      adults.length < 2 ||
      members.length >= housingCapacity(state, settlement.id) ||
      settlement.stockpile.food < members.length * 2
    ) {
      continue;
    }
    const firstIndex = nextInt(state, 0, adults.length - 1);
    let secondIndex = nextInt(state, 0, adults.length - 1);
    if (secondIndex === firstIndex) secondIndex = (secondIndex + 1) % adults.length;
    const first = adults[firstIndex];
    const second = adults[secondIndex];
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
  }
}
