import { describe, expect, it } from 'vitest';
import { performWork } from './economy';
import { createWorld } from './engine';
import { assignJobs } from './settlement';

describe('resource economy', () => {
  it('depletes finite forest resources instead of producing indefinitely', () => {
    const state = createWorld(80, 16, 16, 1);
    const inhabitant = state.inhabitants[0];
    const settlement = state.settlements[0];
    const tile = state.tiles[0];
    settlement.leaderId = null;
    inhabitant.occupation = 'woodcutter';
    inhabitant.skill = 100;
    inhabitant.workTile = 0;
    tile.type = 'forest';
    tile.wood = 2;
    const initialWood = settlement.stockpile.wood;

    expect(performWork(state, inhabitant)).toBe(true);
    expect(tile.wood).toBe(0);
    expect(tile.type).toBe('grass');
    expect(settlement.stockpile.wood).toBe(initialWood + 2);
    expect(performWork(state, inhabitant)).toBe(false);
  });

  it('assigns workers across multiple farms', () => {
    const state = createWorld(81, 16, 16, 8);
    const settlement = state.settlements[0];
    state.buildings.push(
      { id: 1000, type: 'farm', settlementId: settlement.id, tileIndex: 0, progress: 20, complete: true, level: 1 },
      { id: 1001, type: 'farm', settlementId: settlement.id, tileIndex: 1, progress: 20, complete: true, level: 1 },
    );

    assignJobs(state);

    const farmAssignments = state.inhabitants
      .filter((inhabitant) => inhabitant.occupation === 'farmer')
      .map((inhabitant) => inhabitant.workBuildingId);
    expect(new Set(farmAssignments).size).toBeGreaterThan(1);
  });
});
