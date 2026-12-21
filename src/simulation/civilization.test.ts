import { describe, expect, it } from 'vitest';
import { BIRTH_INTERVAL, TRADE_INTERVAL } from './constants';
import { createWorld } from './engine';
import { performWork, updateEconomy } from './economy';
import { updateGrowth } from './growth';
import type { Building } from './types';

describe('phase 2 civilization systems', () => {
  it('creates a settlement with a camp and assigned jobs', () => {
    const state = createWorld(42, 16, 16, 6);
    expect(state.settlements).toHaveLength(1);
    expect(state.buildings.some((building) => building.type === 'camp' && building.complete)).toBe(true);
    expect(state.inhabitants.every((inhabitant) => inhabitant.settlementId === state.settlements[0].id)).toBe(true);
    expect(state.inhabitants.some((inhabitant) => inhabitant.occupation === 'forager')).toBe(true);
  });

  it('produces stored food by foraging', () => {
    const state = createWorld(42, 16, 16, 1);
    const settlement = state.settlements[0];
    const inhabitant = state.inhabitants[0];
    const tileIndex = state.tiles.findIndex((tile) => tile.hasPlant && tile.food > 0);
    expect(tileIndex).toBeGreaterThanOrEqual(0);
    inhabitant.occupation = 'forager';
    inhabitant.workTile = tileIndex;
    settlement.stockpile.food = 0;
    const tileFood = state.tiles[tileIndex].food;

    expect(performWork(state, inhabitant)).toBe(true);
    expect(state.tiles[tileIndex].food).toBe(tileFood - 1);
    expect(settlement.stockpile.food).toBeGreaterThan(0);
    expect(state.stats.foodProduced).toBeGreaterThan(0);
  });

  it('completes construction through builder work', () => {
    const state = createWorld(5, 16, 16, 1);
    const settlement = state.settlements[0];
    const inhabitant = state.inhabitants[0];
    const building: Building = {
      id: 999,
      type: 'house',
      settlementId: settlement.id,
      tileIndex: settlement.tileIndex,
      progress: 0,
      complete: false,
    };
    state.buildings.push(building);
    inhabitant.occupation = 'builder';
    inhabitant.workBuildingId = building.id;
    inhabitant.workTile = building.tileIndex;

    for (let i = 0; i < 100 && !building.complete; i++) performWork(state, inhabitant);
    expect(building.complete).toBe(true);
    expect(state.stats.buildingsBuilt).toBe(1);
    expect(state.jobsDirty).toBe(true);
  });

  it('trades goods for currency', () => {
    const state = createWorld(7, 16, 16, 1);
    const settlement = state.settlements[0];
    settlement.stockpile.goods = 2;
    settlement.stockpile.currency = 0;
    settlement.stockpile.food = 20;
    state.tick = TRADE_INTERVAL;

    updateEconomy(state);
    expect(settlement.stockpile.goods).toBe(0);
    expect(settlement.stockpile.currency).toBe(3);
    expect(state.stats.tradeVolume).toBe(2);
  });

  it('grows population when housing and food are available', () => {
    const state = createWorld(9, 16, 16, 2);
    const settlement = state.settlements[0];
    settlement.stockpile.food = 20;
    for (const inhabitant of state.inhabitants) {
      inhabitant.ageYears = 25;
      inhabitant.health = 100;
      inhabitant.needs = { food: 100, water: 100, rest: 100 };
    }
    state.inhabitants[0].gender = 'female';
    state.inhabitants[1].gender = 'male';
    state.inhabitants[0].ageYears = 30;
    state.inhabitants[0].partnerId = 1;
    state.inhabitants[1].partnerId = 0;
    state.tick = BIRTH_INTERVAL;

    updateGrowth(state);
    expect(state.stats.births).toBe(2);
    expect(state.inhabitants).toHaveLength(4);
    const child = state.inhabitants[2];
    expect(child.ageYears).toBe(0);
    expect(child.occupation).toBe('child');
    expect(child.parents).toHaveLength(2);
  });
});
