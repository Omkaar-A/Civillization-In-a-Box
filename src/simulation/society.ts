import {
  CELEBRATION_INTERVAL,
  MARRIAGE_AFFINITY_THRESHOLD,
  MARRIAGE_MAX_AGE,
  MARRIAGE_MIN_AGE,
  MATURITY_AGE,
  OLD_AGE,
  SOCIETY_INTERVAL,
} from './constants';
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

function hasAncestor(state: WorldState, inhabitant: Inhabitant, ancestorId: number): boolean {
  const visited = new Set<number>([inhabitant.id]);
  const stack = [...inhabitant.parents];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (id === ancestorId) return true;
    if (visited.has(id)) continue;
    visited.add(id);
    const parent = state.inhabitants[id];
    if (parent) stack.push(...parent.parents);
  }
  return false;
}

export function areRelated(state: WorldState, first: Inhabitant, second: Inhabitant): boolean {
  if (first.id === second.id) return true;
  if (hasAncestor(state, first, second.id) || hasAncestor(state, second, first.id)) return true;
  const firstParents = new Set(first.parents);
  return second.parents.some((parentId) => firstParents.has(parentId));
}

function meetsMarriageAge(inhabitant: Inhabitant): boolean {
  return (
    inhabitant.ageYears >= MARRIAGE_MIN_AGE &&
    (inhabitant.ageYears < MARRIAGE_MAX_AGE || inhabitant.marriageCount > 0)
  );
}

export function isMarriageEligible(state: WorldState, first: Inhabitant, second: Inhabitant): boolean {
  return (
    first.alive &&
    second.alive &&
    first.id !== second.id &&
    first.gender !== second.gender &&
    meetsMarriageAge(first) &&
    meetsMarriageAge(second) &&
    !areRelated(state, first, second)
  );
}

export function canMarry(state: WorldState, first: Inhabitant, second: Inhabitant): boolean {
  return first.partnerId === null && second.partnerId === null && isMarriageEligible(state, first, second);
}

export function marry(state: WorldState, first: Inhabitant, second: Inhabitant): boolean {
  if (!canMarry(state, first, second)) return false;
  first.partnerId = second.id;
  second.partnerId = first.id;
  first.marriageCount += 1;
  second.marriageCount += 1;
  adjustAffinity(first, second, 10);
  const settlement = state.settlements.find((item) => item.id === first.settlementId);
  recordEvent(
    state,
    'marriage',
    'A marriage formed',
    `${first.name} and ${second.name} married in ${settlement?.name ?? 'the civilization'}.`,
    first.settlementId,
  );
  return true;
}

export function eligibleMarriagePartners(state: WorldState, inhabitant: Inhabitant): Inhabitant[] {
  return state.inhabitants.filter(
    (other) => other.id !== inhabitant.id && canMarry(state, inhabitant, other),
  );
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

function shouldDivorce(state: WorldState, first: Inhabitant, second: Inhabitant): boolean {
  if (!first.alive || !second.alive) return true;
  if (first.ageYears < OLD_AGE || second.ageYears < OLD_AGE) return false;
  const settlement = state.settlements.find((item) => item.id === first.settlementId);
  const averageNeeds =
    (first.needs.food + first.needs.water + first.needs.rest + second.needs.food + second.needs.water + second.needs.rest) /
    6;
  return (
    first.health < 50 ||
    second.health < 50 ||
    first.infection > 0 ||
    second.infection > 0 ||
    averageNeeds < 35 ||
    affinity(first, second) < 20 ||
    (settlement?.happiness ?? 100) < 40 ||
    (settlement ? settlement.stockpile.food < 2 : false)
  );
}

function nearbyPairs(members: Inhabitant[]): Array<[Inhabitant, Inhabitant, number]> {
  const cellSize = 6;
  const grid = new Map<string, Inhabitant[]>();
  for (const inhabitant of members) {
    const key = `${Math.floor(inhabitant.x / cellSize)},${Math.floor(inhabitant.z / cellSize)}`;
    const cell = grid.get(key);
    if (cell) cell.push(inhabitant);
    else grid.set(key, [inhabitant]);
  }
  const pairs: Array<[Inhabitant, Inhabitant, number]> = [];
  for (const first of members) {
    const cellX = Math.floor(first.x / cellSize);
    const cellZ = Math.floor(first.z / cellSize);
    const candidates: Array<[Inhabitant, number]> = [];
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cell = grid.get(`${cellX + dx},${cellZ + dz}`);
        if (!cell) continue;
        for (const second of cell) {
          if (second.id <= first.id) continue;
          const distance = Math.hypot(first.x - second.x, first.z - second.z);
          if (distance <= cellSize) candidates.push([second, distance]);
        }
      }
    }
    candidates.sort((a, b) => a[1] - b[1] || a[0].id - b[0].id);
    for (const [second, distance] of candidates.slice(0, 16)) pairs.push([first, second, distance]);
  }
  return pairs;
}

function updateRelationships(state: WorldState, settlement: Settlement): void {
  const members = settlementMembers(state, settlement.id);
  for (const inhabitant of members) {
    if (inhabitant.partnerId === null) continue;
    const partner = state.inhabitants[inhabitant.partnerId];
    if (!partner || !partner.alive) {
      inhabitant.partnerId = null;
      if (partner?.partnerId === inhabitant.id) partner.partnerId = null;
      continue;
    }
    if (shouldDivorce(state, inhabitant, partner)) {
      inhabitant.partnerId = null;
      partner.partnerId = null;
      adjustAffinity(inhabitant, partner, -100);
      recordEvent(
        state,
        'divorce',
        'A marriage ended',
        `${inhabitant.name} and ${partner.name} separated after a difficult later life.`,
        settlement.id,
      );
    }
  }
  for (const [first, second] of nearbyPairs(members)) {
    const sharedWork =
      first.occupation === second.occupation && first.occupation !== 'none' && first.occupation !== 'child';
    adjustAffinity(first, second, sharedWork ? 6 : 5);
    const currentAffinity = affinity(first, second);
    if (currentAffinity >= MARRIAGE_AFFINITY_THRESHOLD && canMarry(state, first, second)) {
      marry(state, first, second);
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

function updateCulture(state: WorldState, settlement: Settlement): void {
  const members = settlementMembers(state, settlement.id);
  if (members.length === 0) return;
  const hasTemple = state.buildings.some(
    (building) => building.settlementId === settlement.id && building.type === 'temple' && building.complete,
  );
  if (settlement.stockpile.food < members.length * 2) {
    settlement.culture.cohesion = clamp(settlement.culture.cohesion - 0.2, 0, 100);
  } else if (state.environmentHealth > 60 || hasTemple) {
    settlement.culture.cohesion = clamp(settlement.culture.cohesion + (hasTemple ? 0.15 : 0.05), 0, 100);
  }
  const averageNeeds =
    members.reduce((sum, inhabitant) => sum + inhabitant.needs.food + inhabitant.needs.water + inhabitant.needs.rest, 0) /
    (members.length * 3);
  settlement.happiness = clamp(
    averageNeeds * 0.5 + settlement.culture.cohesion * 0.3 + state.environmentHealth * 0.2 + (hasTemple ? 2 : 0),
    0,
    100,
  );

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
    for (const [first, second] of nearbyPairs(members)) adjustAffinity(first, second, 3);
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
  const population = state.inhabitants.filter((inhabitant) => inhabitant.alive).length;
  const interval = population > 200 ? SOCIETY_INTERVAL * 2 : SOCIETY_INTERVAL;
  if (state.tick % interval !== 0) return;
  for (const settlement of state.settlements) {
    updateLeadership(state, settlement);
    updateRelationships(state, settlement);
    updateCulture(state, settlement);
  }
  if (state.environmentHealth < 50 && !hasRecentEvent(state, 'environment')) {
    recordEvent(state, 'environment', 'Environment declining', 'Resource extraction is damaging the box’s ecosystem.');
  }
  const food = state.settlements.reduce((sum, settlement) => sum + settlement.stockpile.food, 0);
  if (population > 0 && food < population * 2 && !hasRecentEvent(state, 'crisis')) {
    recordEvent(state, 'crisis', 'Economic crisis', 'Food stores are dangerously low across the civilization.');
  }
}
