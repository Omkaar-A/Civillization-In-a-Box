import { CELEBRATION_INTERVAL, MATURITY_AGE, SOCIETY_INTERVAL } from './constants';
import { hasRecentEvent, recordEvent } from './events';
import { nextFloat } from './rng';
import { settlementMembers } from './settlement';
import type { Inhabitant, Settlement, WorldState } from './types';

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function relationship(inhabitant: Inhabitant, id: number): { id: number; affinity: number } {
  let entry = inhabitant.relationships.find((item) => item.id === id);
  if (!entry) {
    entry = { id, affinity: 0 };
    inhabitant.relationships.push(entry);
  }
  return entry;
}

export function adjustAffinity(first: Inhabitant, second: Inhabitant, amount: number): void {
  relationship(first, second.id).affinity = clamp(relationship(first, second.id).affinity + amount, 0, 100);
  relationship(second, first.id).affinity = clamp(relationship(second, first.id).affinity + amount, 0, 100);
}

function affinity(first: Inhabitant, second: Inhabitant): number {
  return first.relationships.find((item) => item.id === second.id)?.affinity ?? 0;
}

function updateLeadership(state: WorldState, settlement: Settlement): void {
  const adults = settlementMembers(state, settlement.id).filter(
    (inhabitant) => inhabitant.ageYears >= MATURITY_AGE,
  );
  const current = adults.find((inhabitant) => inhabitant.id === settlement.leaderId);
  if (current) return;
  const leader = adults.reduce<Inhabitant | null>((best, inhabitant) => {
    const score = inhabitant.personality.sociability + inhabitant.personality.diligence + inhabitant.skill / 100;
    const bestScore = best
      ? best.personality.sociability + best.personality.diligence + best.skill / 100
      : -1;
    return score > bestScore ? inhabitant : best;
  }, null);
  const previous = settlement.leaderId;
  settlement.leaderId = leader?.id ?? null;
  if (leader && previous !== null) {
    recordEvent(
      state,
      'leadership',
      'Leadership changed',
      `${leader.name} became leader of ${settlement.name}.`,
      settlement.id,
    );
  }
}

function updateRelationships(state: WorldState, settlement: Settlement): void {
  const members = settlementMembers(state, settlement.id);
  for (const inhabitant of members) {
    if (
      inhabitant.partnerId !== null &&
      !members.some((member) => member.id === inhabitant.partnerId)
    ) {
      inhabitant.partnerId = null;
    }
  }
  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      const first = members[i];
      const second = members[j];
      const distance = Math.hypot(first.x - second.x, first.z - second.z);
      if (distance <= 6) {
        const sharedWork =
          first.occupation === second.occupation && first.occupation !== 'none' && first.occupation !== 'child';
        adjustAffinity(first, second, sharedWork ? 2 : 1);
      }
      const currentAffinity = affinity(first, second);
      if (
        currentAffinity >= 60 &&
        first.partnerId === null &&
        second.partnerId === null &&
        first.ageYears >= 20 &&
        first.ageYears <= 50 &&
        second.ageYears >= 20 &&
        second.ageYears <= 50
      ) {
        first.partnerId = second.id;
        second.partnerId = first.id;
        recordEvent(
          state,
          'bond',
          'A partnership formed',
          `${first.name} and ${second.name} formed a partnership in ${settlement.name}.`,
          settlement.id,
        );
      }
      if (
        currentAffinity < 20 &&
        settlement.stockpile.food < members.length * 2 &&
        nextFloat(state) < 0.02
      ) {
        recordEvent(
          state,
          'disagreement',
          'A disagreement',
          `${first.name} and ${second.name} disagreed as food became scarce.`,
          settlement.id,
        );
        settlement.culture.cohesion = clamp(settlement.culture.cohesion - 2, 0, 100);
        first.needs.rest = clamp(first.needs.rest - 5, 0, 100);
        second.needs.rest = clamp(second.needs.rest - 5, 0, 100);
      }
    }
  }
}

function updateCulture(state: WorldState, settlement: Settlement): void {
  const members = settlementMembers(state, settlement.id);
  if (members.length === 0) return;
  if (settlement.stockpile.food < members.length * 2) {
    settlement.culture.cohesion = clamp(settlement.culture.cohesion - 0.2, 0, 100);
  } else if (state.environmentHealth > 60) {
    settlement.culture.cohesion = clamp(settlement.culture.cohesion + 0.05, 0, 100);
  }
  const averageNeeds =
    members.reduce((sum, inhabitant) => sum + inhabitant.needs.food + inhabitant.needs.water + inhabitant.needs.rest, 0) /
    (members.length * 3);
  settlement.happiness = clamp(averageNeeds * 0.5 + settlement.culture.cohesion * 0.3 + state.environmentHealth * 0.2, 0, 100);

  if (
    state.tick % CELEBRATION_INTERVAL === 0 &&
    settlement.stockpile.food >= members.length * 2 &&
    settlement.culture.cohesion >= 40
  ) {
    settlement.stockpile.food = Math.max(0, settlement.stockpile.food - Math.min(5, settlement.stockpile.food));
    if (settlement.stockpile.goods >= 1) settlement.stockpile.goods -= 1;
    for (const inhabitant of members) {
      inhabitant.needs.rest = clamp(inhabitant.needs.rest + 10, 0, 100);
      inhabitant.needs.food = clamp(inhabitant.needs.food + 5, 0, 100);
    }
    for (let i = 0; i < members.length; i++) {
      for (let j = i + 1; j < members.length; j++) adjustAffinity(members[i], members[j], 3);
    }
    settlement.culture.cohesion = clamp(settlement.culture.cohesion + 5, 0, 100);
    settlement.culture.celebrations += 1;
    state.stats.celebrations += 1;
    recordEvent(
      state,
      'celebration',
      'A celebration',
      `${settlement.name} celebrated its ${settlement.culture.tradition} tradition.`,
      settlement.id,
    );
  }
}

export function updateSociety(state: WorldState): void {
  if (state.tick % SOCIETY_INTERVAL !== 0) return;
  for (const settlement of state.settlements) {
    updateLeadership(state, settlement);
    updateRelationships(state, settlement);
    updateCulture(state, settlement);
  }
  if (state.environmentHealth < 50 && !hasRecentEvent(state, 'environment')) {
    recordEvent(state, 'environment', 'Environment declining', 'Resource extraction is damaging the box’s ecosystem.');
  }
  const population = state.inhabitants.filter((inhabitant) => inhabitant.alive).length;
  const food = state.settlements.reduce((sum, settlement) => sum + settlement.stockpile.food, 0);
  if (population > 0 && food < population * 2 && !hasRecentEvent(state, 'crisis')) {
    recordEvent(state, 'crisis', 'Economic crisis', 'Food stores are dangerously low across the civilization.');
  }
}
