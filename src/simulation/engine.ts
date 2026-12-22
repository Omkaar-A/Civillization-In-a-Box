import {
  FOOD_MAX,
  JOB_ASSIGN_INTERVAL,
  REGROW_EVERY_TICKS,
  WORLD_VERSION,
} from './constants';
import { updateRivalRelations } from './civilization';
import { updateEconomy } from './economy';
import { updateDialogue } from './dialogue';
import { updateDiseases } from './disease';
import { updateGrowth } from './growth';
import { recordHistory, updateHistory } from './history';
import { createInhabitant, stepInhabitant } from './population';
import { ensureUniqueNames } from './names';
import { nextFloat, nextInt } from './rng';
import { assignJobs, createSettlement, updateSettlements } from './settlement';
import { updateSociety } from './society';
import { generateTiles } from './terrain';
import { isNight } from './time';
import { updateTechnology } from './technology';
import type { WorldState } from './types';

export interface WorldOptions {
  rival?: boolean;
}

export function createWorld(
  seed: number,
  width = 32,
  height = 32,
  population = 6,
  options: WorldOptions = {},
): WorldState {
  const state: WorldState = {
    version: WORLD_VERSION,
    seed,
    rngState: seed | 0 || 1,
    tick: 0,
    width,
    height,
    tiles: [],
    inhabitants: [],
    settlements: [],
    buildings: [],
    environmentHealth: 100,
    jobsDirty: false,
    nextSettlementId: 0,
    nextBuildingId: 0,
    technology: { research: 0, discovered: [] },
    events: [],
    nextEventId: 0,
    history: [],
    activeDialogue: null,
    chat: [],
    nextChatId: 0,
    nextInteractionTick: 0,
    stats: {
      foodEaten: 0,
      waterDrunk: 0,
      deaths: 0,
      foodProduced: 0,
      woodProduced: 0,
      stoneProduced: 0,
      mineralsProduced: 0,
      energyProduced: 0,
      goodsProduced: 0,
      buildingsBuilt: 0,
      births: 0,
      transportVolume: 0,
      tradeVolume: 0,
      celebrations: 0,
      technologiesDiscovered: 0,
    },
  };
  state.tiles = generateTiles(width, height, state);
  const homeTile = randomWalkableTile(state);
  const settlements = [createSettlement(state, homeTile)];
  if (options.rival) {
    const secondTile = randomWalkableTileFar(state, homeTile, 10);
    const second = createSettlement(state, secondTile);
    settlements.push(second);
    settlements[0].rivalId = second.id;
    settlements[0].mindset = 'warrior';
    second.rivalId = settlements[0].id;
    second.mindset = 'trader';
    for (const settlement of settlements) settlement.stockpile.goods = 2;
  }
  for (let i = 0; i < population; i++) {
    const settlement = settlements[i % settlements.length];
    const idx = randomWalkableTileNear(state, settlement.tileIndex, 5);
    const x = (idx % width) + 0.5;
    const z = Math.floor(idx / width) + 0.5;
    const age = 20 + (i % 4);
    const inhabitant = createInhabitant(state, i, x, z, settlement.id, age);
    state.inhabitants.push(inhabitant);
  }
  const adults = state.inhabitants.filter((inhabitant) => inhabitant.ageYears >= 20);
  for (const first of adults) {
    for (const second of adults) {
      if (
        first.id >= second.id ||
        first.gender === second.gender ||
        first.settlementId !== second.settlementId
      ) {
        continue;
      }
      first.relationships.push({ id: second.id, affinity: 40 });
      second.relationships.push({ id: first.id, affinity: 40 });
    }
  }
  ensureUniqueNames(state);
  assignJobs(state);
  recordHistory(state);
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

function randomWalkableTileFar(state: WorldState, center: number, minDistance: number): number {
  const centerX = center % state.width;
  const centerZ = Math.floor(center / state.width);
  for (let attempt = 0; attempt < 200; attempt++) {
    const idx = nextInt(state, 0, state.tiles.length - 1);
    if (state.tiles[idx].type === 'water') continue;
    const x = idx % state.width;
    const z = Math.floor(idx / state.width);
    if (Math.hypot(x - centerX, z - centerZ) >= minDistance) return idx;
  }
  return randomWalkableTile(state);
}

function randomWalkableTileNear(state: WorldState, center: number, radius: number): number {
  const centerX = center % state.width;
  const centerZ = Math.floor(center / state.width);
  for (let attempt = 0; attempt < 100; attempt++) {
    const x = centerX + nextInt(state, -radius, radius);
    const z = centerZ + nextInt(state, -radius, radius);
    if (x < 0 || z < 0 || x >= state.width || z >= state.height) continue;
    const idx = z * state.width + x;
    if (state.tiles[idx].type !== 'water') return idx;
  }
  return randomWalkableTile(state);
}

function regrowPlants(state: WorldState): void {
  if (state.tick % REGROW_EVERY_TICKS !== 0) return;
  if (isNight(state) || state.environmentHealth < 20) return;
  let regrown = 0;
  for (const tile of state.tiles) {
    if (tile.hasPlant && tile.food < FOOD_MAX) {
      tile.food += 1;
      regrown++;
    }
    if (tile.fertility !== undefined && tile.fertility < 1) {
      tile.fertility = Math.min(1, tile.fertility + 0.005);
    }
  }
  for (let attempt = 0; attempt < 8; attempt++) {
    const tile = state.tiles[nextInt(state, 0, state.tiles.length - 1)];
    if (tile?.type === 'grass' && tile.wood === 0 && nextFloat(state) < 0.08) {
      tile.type = 'forest';
      tile.wood = 24;
      tile.hasPlant = true;
      tile.food = 3;
      regrown++;
    }
  }
  if (regrown > 0) state.environmentHealth = Math.min(100, state.environmentHealth + 0.05);
}

export function stepWorld(state: WorldState): void {
  state.tick++;
  regrowPlants(state);
  if (state.environmentHealth < 90) state.environmentHealth = Math.min(90, state.environmentHealth + 0.001);
  updateSettlements(state);
  if (state.tick % JOB_ASSIGN_INTERVAL === 0 || state.jobsDirty) assignJobs(state);
  updateDiseases(state);
  for (const inhabitant of state.inhabitants) {
    stepInhabitant(state, inhabitant);
  }
  updateEconomy(state);
  updateRivalRelations(state);
  updateGrowth(state);
  updateTechnology(state);
  updateSociety(state);
  updateDialogue(state);
  updateHistory(state);
}
