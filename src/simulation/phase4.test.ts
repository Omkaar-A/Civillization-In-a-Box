import { describe, expect, it, vi } from 'vitest';
import { createWorld, stepWorld } from './engine';
import { loadGame, normalizeWorld, renameSave, saveGame } from './save';
import { WORLD_VERSION } from './constants';

function mockLocalStorage() {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => {
      store[key] = String(value);
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
}

describe('phase 4 persistence and history', () => {
  it('records history over simulation time', () => {
    const state = createWorld(31, 16, 16, 2);
    expect(state.history).toHaveLength(1);
    for (let i = 0; i < 24; i++) stepWorld(state);
    expect(state.history.length).toBeGreaterThan(1);
  });

  it('migrates a legacy world into the current schema', () => {
    const legacy = JSON.parse(JSON.stringify(createWorld(32, 16, 16, 2))) as any;
    legacy.version = 1;
    delete legacy.settlements;
    delete legacy.buildings;
    delete legacy.technology;
    delete legacy.events;
    delete legacy.history;
    delete legacy.environmentHealth;
    for (const inhabitant of legacy.inhabitants) {
      delete inhabitant.settlementId;
      delete inhabitant.occupation;
      delete inhabitant.relationships;
      delete inhabitant.playerControlled;
    }

    const normalized = normalizeWorld(legacy);
    expect(normalized.version).toBe(WORLD_VERSION);
    expect(normalized.settlements).toHaveLength(1);
    expect(normalized.technology.discovered).toEqual([]);
    expect(normalized.inhabitants[0].settlementId).toBe(normalized.settlements[0].id);
    expect(normalized.inhabitants[0].relationships).toEqual([]);
  });

  it('renames saves without losing their state', () => {
    vi.stubGlobal('localStorage', mockLocalStorage());
    const state = createWorld(33, 16, 16, 1);
    saveGame('Old name', state);
    expect(renameSave('Old name', 'New name')).toBe(true);
    expect(loadGame('Old name')).toBeNull();
    expect(loadGame('New name')).not.toBeNull();
    vi.unstubAllGlobals();
  });
});
