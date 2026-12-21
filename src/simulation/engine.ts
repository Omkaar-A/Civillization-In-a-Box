import { FOOD_MAX, REGROW_EVERY_TICKS, WORLD_VERSION } from './constants';
import { createInhabitant, stepInhabitant } from './population';
import { nextInt } from './rng';
import { generateTiles } from './terrain';
import { isNight } from './time';
import type { WorldState } from './types';

export function createWorld(seed: number, width = 32, height = 32, population = 6): WorldState {
  const state: WorldState = {
    version: WORLD_VERSION,
    seed,
    rngState: seed | 0 || 1,
    tick: 0,
    width,
    height,
    tiles: [],
    inhabitants: [],
    stats: { foodEaten: 0, waterDrunk: 0, deaths: 0 },
  };
  state.tiles = generateTiles(width, height, state);
  for (let i = 0; i < population; i++) {
    const idx = randomWalkableTile(state);
    const x = (idx % width) + 0.5;
    const z = Math.floor(idx / width) + 0.5;
    state.inhabitants.push(createInhabitant(state, i, x, z));
  }
  return state;
}

function randomWalkableTile(state: WorldState): number {
  for (let attempt = 0; attempt < 200; attempt++) {
    const idx = nextInt(state, 0, state.tiles.length - 1);
    if (state.tiles[idx].type !== 'water') return idx;
  }
  const fallback = state.tiles.findIndex((t) => t.type !== 'water');
  return fallback >= 0 ? fallback : 0;
}

function regrowPlants(state: WorldState): void {
  if (state.tick % REGROW_EVERY_TICKS !== 0) return;
  if (isNight(state)) return;
  for (const tile of state.tiles) {
    if (tile.hasPlant && tile.food < FOOD_MAX) tile.food += 1;
  }
}

export function stepWorld(state: WorldState): void {
  state.tick++;
  regrowPlants(state);
  for (const inhabitant of state.inhabitants) {
    stepInhabitant(state, inhabitant);
  }
}
