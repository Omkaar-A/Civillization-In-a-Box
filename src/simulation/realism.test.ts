import { describe, expect, it } from 'vitest';
import { BUILDING_DEFS } from './constants';
import { normalizeWorld } from './save';
import { createWorld, stepWorld } from './engine';
import { createInhabitant } from './population';
import { housingCapacity, maybeBuild } from './settlement';
import { ensureUniqueNames, isNameForGender } from './names';
import type { Building } from './types';

function completeHouse(id: number, settlementId: number, tileIndex: number): Building {
  return {
    id,
    type: 'house',
    settlementId,
    tileIndex,
    progress: BUILDING_DEFS.house.work,
    complete: true,
    level: 1,
  };
}

describe('realistic civilization rules', () => {
  it('generates unique names for every inhabitant', () => {
    const state = createWorld(60, 16, 16, 50);
    const names = state.inhabitants.map((inhabitant) => inhabitant.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('uses conventional gender-appropriate first names and repairs mismatched save names', () => {
    const state = createWorld(65, 16, 16, 50);
    for (const inhabitant of state.inhabitants) {
      expect(isNameForGender(inhabitant.name, inhabitant.gender)).toBe(true);
      expect(inhabitant.name.includes(' ')).toBe(false);
    }
    const male = state.inhabitants.find((inhabitant) => inhabitant.gender === 'male')!;
    male.name = 'Violet Smith';
    ensureUniqueNames(state);
    expect(isNameForGender(male.name, male.gender)).toBe(true);
    expect(male.name.includes(' ')).toBe(false);
    expect(isNameForGender('Mary', 'female')).toBe(true);
    expect(isNameForGender('Mary', 'male')).toBe(false);
    expect(isNameForGender('James', 'male')).toBe(true);
    expect(isNameForGender('James', 'female')).toBe(false);
  });

  it('removes surnames from existing names', () => {
    const state = createWorld(66, 16, 16, 2);
    const [first, second] = state.inhabitants;
    first.gender = 'female';
    second.gender = 'male';
    first.name = 'Mary Smith';
    second.name = 'James Johnson';

    ensureUniqueNames(state);

    expect(first.name).toBe('Mary');
    expect(second.name).toBe('James');
  });

  it('adds housing capacity from apartments', () => {
    const state = createWorld(64, 16, 16, 1);
    const settlement = state.settlements[0];
    state.buildings.push({
      id: 1100,
      type: 'apartment',
      settlementId: settlement.id,
      tileIndex: settlement.tileIndex,
      progress: BUILDING_DEFS.apartment.work,
      complete: true,
      level: 1,
    });
    expect(housingCapacity(state, settlement.id)).toBe(12);
  });

  it('builds and upgrades towers as the settlement grows', () => {
    const state = createWorld(61, 16, 16, 8);
    const settlement = state.settlements[0];
    state.technology.discovered = ['masonry'];
    settlement.stockpile = { food: 100, wood: 100, stone: 100, minerals: 20, energy: 0, goods: 0, currency: 0 };
    for (let i = 0; i < 3; i++) {
      state.buildings.push(completeHouse(1000 + i, settlement.id, settlement.tileIndex));
    }

    maybeBuild(state, settlement);
    const tower = state.buildings.find((building) => building.type === 'tower');
    expect(tower?.level).toBe(1);
    expect(tower?.complete).toBe(false);

    tower!.complete = true;
    tower!.progress = BUILDING_DEFS.tower.work;
    for (let i = 0; i < 4; i++) {
      const id = state.inhabitants.length;
      state.inhabitants.push(createInhabitant(state, id, 1.5, 1.5, settlement.id, 25));
    }
    for (let i = 0; i < 2; i++) {
      state.buildings.push(completeHouse(1010 + i, settlement.id, settlement.tileIndex));
    }
    settlement.stockpile.wood = 100;
    settlement.stockpile.stone = 100;

    maybeBuild(state, settlement);
    expect(tower!.level).toBe(2);
    expect(tower!.complete).toBe(false);
  });

  it('clears infections when loading a world', () => {
    const state = createWorld(62, 16, 16, 2);
    const [source, target] = state.inhabitants;
    source.infection = 100;
    source.virusName = 'Test virus';
    target.infection = 50;
    target.virusName = 'Another virus';

    normalizeWorld(state);

    expect(source.infection).toBe(0);
    expect(source.virusName).toBeNull();
    expect(target.infection).toBe(0);
    expect(target.virusName).toBeNull();
  });

  it('does not spread infections between nearby people', () => {
    const state = createWorld(63, 16, 16, 2);
    const [source, target] = state.inhabitants;
    source.infection = 100;
    source.virusName = 'Test virus';
    source.x = target.x;
    source.z = target.z;

    for (let i = 0; i < 1000; i++) {
      for (const inhabitant of state.inhabitants) {
        inhabitant.needs = { food: 100, water: 100, rest: 100 };
        inhabitant.action = 'idle';
        inhabitant.actionTimer = 9999;
      }
      stepWorld(state);
    }

    expect(target.infection).toBe(0);
    expect(target.virusName).toBeNull();
    expect(state.events.some((event) => event.type === 'infection')).toBe(false);
  });

  it('does not kill people from infections', () => {
    const state = createWorld(64, 16, 16, 1);
    const inhabitant = state.inhabitants[0];
    inhabitant.ageYears = 85;
    inhabitant.infection = 50;
    inhabitant.virusName = 'Test virus';
    inhabitant.health = 0.01;
    inhabitant.needs = { food: 100, water: 100, rest: 100 };
    inhabitant.action = 'idle';
    inhabitant.actionTimer = 9999;

    stepWorld(state);

    expect(inhabitant.alive).toBe(true);
    expect(state.stats.deaths).toBe(0);
    expect(state.events.some((event) => event.title === 'Death from illness')).toBe(false);
  });
});
