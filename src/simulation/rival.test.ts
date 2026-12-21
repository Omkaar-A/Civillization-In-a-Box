import { describe, expect, it } from 'vitest';
import { RIVAL_INTERVAL, updateRivalRelations } from './civilization';
import { createWorld } from './engine';

describe('rival civilizations', () => {
  it('creates two linked settlements with inhabitants', () => {
    const state = createWorld(70, 32, 32, 6, { rival: true });
    expect(state.settlements).toHaveLength(2);
    expect(state.settlements[0].rivalId).toBe(state.settlements[1].id);
    expect(state.settlements[1].rivalId).toBe(state.settlements[0].id);
    expect(new Set(state.inhabitants.map((inhabitant) => inhabitant.settlementId))).toEqual(new Set([0, 1]));
  });

  it('raids and trades between rival settlements', () => {
    const state = createWorld(71, 32, 32, 6, { rival: true });
    const [first, second] = state.settlements;
    first.mindset = 'warrior';
    second.mindset = 'trader';
    first.stockpile.goods = 4;
    state.tick = RIVAL_INTERVAL;

    updateRivalRelations(state);
    expect(state.events.some((event) => event.type === 'conflict')).toBe(true);
    expect(state.events.some((event) => event.type === 'trade')).toBe(true);
    expect(state.stats.tradeVolume).toBeGreaterThan(0);
  });
});
