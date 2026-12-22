import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createWorld } from './engine';
import { WORLD_VERSION } from './constants';
import { deleteSave, listSaves, loadGame, renameSave, saveGame } from './save';

const STORAGE_KEY = 'civillization-in-a-box:saves';
const values = new Map<string, string>();

beforeEach(() => {
  values.clear();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('save persistence', () => {
  it('round-trips a complete world and lists its timestamp', () => {
    const state = createWorld(70, 16, 16, 3);

    expect(saveGame('Test world', state)).toBe(true);
    const loaded = loadGame('Test world');

    expect(loaded?.seed).toBe(state.seed);
    expect(loaded?.inhabitants).toHaveLength(state.inhabitants.length);
    expect(listSaves()[0].savedAt).toBeTypeOf('number');
  });

  it('migrates older save data', () => {
    const state = createWorld(73, 16, 16, 2);
    state.version = 9;
    state.tiles[0].wood = undefined;
    state.tiles[0].fertility = undefined;
    expect(saveGame('Old world', state)).toBe(true);

    const loaded = loadGame('Old world');

    expect(loaded?.version).toBe(WORLD_VERSION);
    expect(loaded?.tiles[0].fertility).toBeDefined();
  });

  it('recovers from malformed storage', () => {
    values.set(STORAGE_KEY, '{not valid json');

    expect(listSaves()).toEqual([]);
    expect(loadGame('Test world')).toBeNull();
  });

  it('reports storage quota failures', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota exceeded');
      },
    });

    expect(saveGame('Test world', createWorld(71, 16, 16, 1))).toBe(false);
  });

  it('renames and deletes saves safely', () => {
    expect(saveGame('Before', createWorld(72, 16, 16, 1))).toBe(true);
    expect(renameSave('Before', 'After')).toBe(true);
    expect(loadGame('Before')).toBeNull();
    expect(loadGame('After')).not.toBeNull();
    expect(deleteSave('After')).toBe(true);
    expect(listSaves()).toEqual([]);
  });
});
