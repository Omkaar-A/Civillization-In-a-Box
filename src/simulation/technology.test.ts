import { describe, expect, it } from 'vitest';
import { createWorld } from './engine';
import { canDiscoverTechnology, discoverTechnology, updateTechnology } from './technology';

describe('technology progression', () => {
  it('waits for player approval instead of auto-unlocking', () => {
    const state = createWorld(60, 16, 16, 2);
    state.technology.research = 100;

    updateTechnology(state);

    expect(state.technology.discovered).toEqual([]);
    expect(canDiscoverTechnology(state, 'agriculture')).toBe(true);
    expect(canDiscoverTechnology(state, 'writing')).toBe(false);
    expect(discoverTechnology(state, 'agriculture')).toBe(true);
    expect(state.technology.research).toBe(80);
    expect(state.technology.discovered).toEqual(['agriculture']);
  });
});
