import { afterEach, describe, expect, it, vi } from 'vitest';
import { createWorld, stepWorld } from './engine';
import { findPath } from './pathfinding';
import { deleteSave, listSaves, loadGame, saveGame } from './save';
import { isNightTick, timeOfDay } from './time';
import type { Tile } from './types';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('determinism', () => {
  it('produces identical worlds for the same seed and tick sequence', () => {
    const a = createWorld(123);
    const b = createWorld(123);
    for (let i = 0; i < 300; i++) {
      stepWorld(a);
      stepWorld(b);
    }
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('produces different terrain for different seeds', () => {
    expect(JSON.stringify(createWorld(124).tiles)).not.toBe(JSON.stringify(createWorld(123).tiles));
  });

  it('generates both land and water', () => {
    const world = createWorld(5);
    const types = new Set(world.tiles.map((t) => t.type));
    expect(types.has('water')).toBe(true);
    expect(types.has('grass') || types.has('forest')).toBe(true);
  });
});

describe('day and night cycle', () => {
  it('starts at morning and turns night at half a day', () => {
    expect(timeOfDay(0)).toBe(0);
    expect(isNightTick(0)).toBe(false);
    expect(isNightTick(71)).toBe(false);
    expect(isNightTick(72)).toBe(true);
    expect(isNightTick(143)).toBe(true);
    expect(isNightTick(144)).toBe(false);
  });
});

describe('plant regrowth', () => {
  it('regrows plant food on a day regrow tick', () => {
    const state = createWorld(3, 16, 16, 1);
    const inh = state.inhabitants[0];
    inh.action = 'idle';
    inh.actionTimer = 9999;
    state.tiles[0] = { height: 0.5, type: 'grass', hasPlant: true, food: 2 };
    state.tick = 47;
    stepWorld(state);
    expect(state.tick).toBe(48);
    expect(state.tiles[0].food).toBe(3);
  });

  it('does not regrow at night', () => {
    const state = createWorld(3, 16, 16, 1);
    const inh = state.inhabitants[0];
    inh.action = 'idle';
    inh.actionTimer = 9999;
    state.tiles[0] = { height: 0.5, type: 'grass', hasPlant: true, food: 2 };
    state.tick = 71;
    stepWorld(state);
    expect(state.tick).toBe(72);
    expect(state.tiles[0].food).toBe(2);
  });
});

describe('eating and drinking', () => {
  it('eating consumes tile food and satisfies hunger', () => {
    const state = createWorld(42, 16, 16, 1);
    const inh = state.inhabitants[0];
    const idx = state.tiles.findIndex((t) => t.hasPlant && t.food > 0);
    expect(idx).toBeGreaterThanOrEqual(0);
    inh.x = (idx % 16) + 0.5;
    inh.z = Math.floor(idx / 16) + 0.5;
    inh.prevX = inh.x;
    inh.prevZ = inh.z;
    inh.needs.food = 20;
    inh.needs.water = 100;
    inh.needs.rest = 100;
    inh.action = 'wandering';
    inh.path = null;
    inh.occupation = 'none';
    state.settlements[0].stockpile.food = 0;
    const foodBefore = state.tiles[idx].food;

    stepWorld(state);
    expect(inh.action).toBe('eating');
    for (let i = 0; i < 4; i++) stepWorld(state);

    expect(state.tiles[idx].food).toBeLessThan(foodBefore);
    expect(inh.needs.food).toBeGreaterThan(20);
    expect(state.stats.foodEaten).toBeGreaterThan(0);
  });

  it('starvation causes death and is recorded in stats', () => {
    const state = createWorld(7, 16, 16, 1);
    const inh = state.inhabitants[0];
    inh.needs = { food: 0, water: 0, rest: 100 };
    inh.health = 0.3;
    inh.action = 'idle';
    inh.actionTimer = 9999;
    inh.path = null;
    stepWorld(state);
    expect(inh.alive).toBe(false);
    expect(state.stats.deaths).toBe(1);
  });
});

describe('pathfinding', () => {
  function grassTiles(width: number, height: number): Tile[] {
    return Array.from({ length: width * height }, () => ({
      height: 0.5,
      type: 'grass' as const,
      hasPlant: false,
      food: 0,
    }));
  }

  it('finds a path across open land', () => {
    const tiles = grassTiles(5, 5);
    const path = findPath(tiles, 5, 5, { x: 0.5, z: 0.5 }, { x: 4.5, z: 4.5 });
    expect(path).not.toBeNull();
    const last = path![path!.length - 1];
    expect(last.x).toBe(4.5);
    expect(last.z).toBe(4.5);
  });

  it('returns null when water fully blocks the route', () => {
    const tiles = grassTiles(5, 5);
    for (let z = 0; z < 5; z++) {
      tiles[z * 5 + 2] = { height: 0.1, type: 'water', hasPlant: false, food: 0 };
    }
    const path = findPath(tiles, 5, 5, { x: 0.5, z: 0.5 }, { x: 4.5, z: 4.5 });
    expect(path).toBeNull();
  });
});

describe('save system', () => {
  function mockLocalStorage() {
    let store: Record<string, string> = {};
    return {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => {
        store[k] = String(v);
      },
      removeItem: (k: string) => {
        delete store[k];
      },
      clear: () => {
        store = {};
      },
    };
  }

  it('round-trips a full simulation state', () => {
    vi.stubGlobal('localStorage', mockLocalStorage());
    const state = createWorld(9);
    for (let i = 0; i < 50; i++) stepWorld(state);
    saveGame('Test', state);
    expect(listSaves()).toHaveLength(1);
    const loaded = loadGame('Test');
    expect(JSON.stringify(loaded)).toBe(JSON.stringify(state));
    deleteSave('Test');
    expect(listSaves()).toHaveLength(0);
    expect(loadGame('Test')).toBeNull();
  });
});
