import {
  DRINK_PER_TICK,
  DRINK_TICKS,
  EAT_PER_TICK,
  EAT_TICKS,
  HEALTH_RECOVER_RATE,
  HEALTH_STARVE_RATE,
  NEED_DECAY,
  REST_PER_TICK,
  SLEEP_NEED_DECAY,
  TICKS_PER_DAY,
} from './constants';
import { findPath, isShoreTile, isWalkable, nearestTile } from './pathfinding';
import { nextFloat, nextInt, pick } from './rng';
import { isNight } from './time';
import type { Inhabitant, WorldState } from './types';

const NAMES = [
  'Ada', 'Bram', 'Cora', 'Dain', 'Elias', 'Freya', 'Goran', 'Hana', 'Ivo', 'Jana',
  'Kess', 'Lena', 'Milo', 'Nora', 'Osric', 'Pia', 'Quinn', 'Rhea', 'Soren', 'Tala',
  'Umar', 'Vera', 'Wren', 'Xander', 'Yara', 'Zane', 'Alba', 'Boris', 'Cyra', 'Dmitri',
  'Esme', 'Florian', 'Greta', 'Haru', 'Ingrid', 'Jonas', 'Katya', 'Liam', 'Mira', 'Nikolai',
];

const COLORS: Array<[number, number, number]> = [
  [0.96, 0.45, 0.42],
  [0.95, 0.76, 0.35],
  [0.55, 0.85, 0.45],
  [0.4, 0.8, 0.85],
  [0.45, 0.6, 0.95],
  [0.75, 0.55, 0.95],
  [0.95, 0.55, 0.8],
  [0.85, 0.65, 0.45],
];

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function createInhabitant(state: WorldState, id: number, x: number, z: number): Inhabitant {
  const diligence = nextFloat(state);
  return {
    id,
    name: pick(state, NAMES),
    ageYears: 18 + nextFloat(state) * 40,
    color: pick(state, COLORS),
    x,
    z,
    prevX: x,
    prevZ: z,
    needs: {
      food: 70 + nextFloat(state) * 30,
      water: 70 + nextFloat(state) * 30,
      rest: 70 + nextFloat(state) * 30,
    },
    health: 100,
    personality: {
      sociability: nextFloat(state),
      curiosity: nextFloat(state),
      diligence,
    },
    speed: 0.22 + diligence * 0.16,
    action: 'wandering',
    actionTimer: 0,
    path: null,
    pathIndex: 0,
    targetTile: -1,
    eatingTile: -1,
    alive: true,
  };
}

function startEating(inh: Inhabitant, tileIndex: number): void {
  inh.action = 'eating';
  inh.eatingTile = tileIndex;
  inh.actionTimer = EAT_TICKS;
  inh.path = null;
}

function startDrinking(inh: Inhabitant): void {
  inh.action = 'drinking';
  inh.actionTimer = DRINK_TICKS;
  inh.path = null;
}

function ensureWander(state: WorldState, inh: Inhabitant): void {
  if (inh.path && inh.pathIndex < inh.path.length) return;
  const radius = 4 + inh.personality.curiosity * 8;
  for (let attempt = 0; attempt < 12; attempt++) {
    const tx = clamp(Math.floor(inh.x + (nextFloat(state) * 2 - 1) * radius), 0, state.width - 1);
    const tz = clamp(Math.floor(inh.z + (nextFloat(state) * 2 - 1) * radius), 0, state.height - 1);
    if (!isWalkable(state.tiles, state.width, state.height, tx, tz)) continue;
    const path = findPath(state.tiles, state.width, state.height, inh, { x: tx + 0.5, z: tz + 0.5 });
    if (path && path.length > 0) {
      inh.path = path;
      inh.pathIndex = 0;
      inh.action = 'wandering';
      return;
    }
    if (path && path.length === 0) {
      inh.action = 'idle';
      inh.actionTimer = nextInt(state, 2, 6);
      return;
    }
  }
  inh.action = 'idle';
  inh.actionTimer = nextInt(state, 2, 6);
}

function ensureSeek(state: WorldState, inh: Inhabitant, kind: 'food' | 'water'): void {
  const desired = kind === 'food' ? 'seekingFood' : 'seekingWater';
  if (inh.action === desired && inh.path && inh.pathIndex < inh.path.length) return;

  const target = nearestTile(state.tiles, state.width, state.height, inh, (tile, x, z) =>
    kind === 'food'
      ? tile.hasPlant && tile.food > 0
      : isShoreTile(state.tiles, state.width, state.height, x, z),
  );
  if (target < 0) {
    ensureWander(state, inh);
    return;
  }
  const tx = target % state.width;
  const tz = Math.floor(target / state.width);
  const onTarget = Math.floor(inh.x) === tx && Math.floor(inh.z) === tz;
  if (onTarget) {
    if (kind === 'food') startEating(inh, target);
    else startDrinking(inh);
    return;
  }
  const path = findPath(state.tiles, state.width, state.height, inh, { x: tx + 0.5, z: tz + 0.5 });
  if (!path) {
    ensureWander(state, inh);
    return;
  }
  if (path.length === 0) {
    if (kind === 'food') startEating(inh, target);
    else startDrinking(inh);
    return;
  }
  inh.path = path;
  inh.pathIndex = 0;
  inh.targetTile = target;
  inh.action = desired;
}

function arrive(state: WorldState, inh: Inhabitant): void {
  inh.path = null;
  inh.pathIndex = 0;
  if (inh.action === 'seekingFood') {
    const tile = state.tiles[inh.targetTile];
    if (tile && tile.food > 0) startEating(inh, inh.targetTile);
    else inh.action = 'wandering';
  } else if (inh.action === 'seekingWater') {
    startDrinking(inh);
  } else {
    inh.action = 'idle';
    inh.actionTimer = nextInt(state, 2, 6);
  }
}

function decide(state: WorldState, inh: Inhabitant): void {
  if (inh.needs.water < 30) {
    ensureSeek(state, inh, 'water');
    return;
  }
  if (inh.needs.food < 30) {
    ensureSeek(state, inh, 'food');
    return;
  }
  if (inh.needs.rest < 25 || (isNight(state) && inh.needs.rest < 70)) {
    inh.action = 'sleeping';
    inh.path = null;
    return;
  }
  if (inh.action === 'seekingFood' || inh.action === 'seekingWater') {
    if (inh.path && inh.pathIndex < inh.path.length) return;
    inh.action = 'wandering';
    inh.path = null;
    return;
  }
  ensureWander(state, inh);
}

function move(state: WorldState, inh: Inhabitant): void {
  if (!inh.path || inh.pathIndex >= inh.path.length) {
    arrive(state, inh);
    return;
  }
  const node = inh.path[inh.pathIndex];
  const dx = node.x - inh.x;
  const dz = node.z - inh.z;
  const dist = Math.hypot(dx, dz);
  const step = inh.speed;
  if (dist <= step) {
    inh.x = node.x;
    inh.z = node.z;
    inh.pathIndex++;
    if (inh.pathIndex >= inh.path.length) arrive(state, inh);
  } else {
    inh.x += (dx / dist) * step;
    inh.z += (dz / dist) * step;
  }
}

export function stepInhabitant(state: WorldState, inh: Inhabitant): void {
  if (!inh.alive) return;
  inh.prevX = inh.x;
  inh.prevZ = inh.z;
  inh.ageYears += 1 / (60 * TICKS_PER_DAY);

  const sleeping = inh.action === 'sleeping';
  if (sleeping) {
    inh.needs.rest = clamp(inh.needs.rest + REST_PER_TICK, 0, 100);
    inh.needs.food = clamp(inh.needs.food - NEED_DECAY.food * SLEEP_NEED_DECAY, 0, 100);
    inh.needs.water = clamp(inh.needs.water - NEED_DECAY.water * SLEEP_NEED_DECAY, 0, 100);
  } else {
    inh.needs.food = clamp(inh.needs.food - NEED_DECAY.food, 0, 100);
    inh.needs.water = clamp(inh.needs.water - NEED_DECAY.water, 0, 100);
    inh.needs.rest = clamp(inh.needs.rest - NEED_DECAY.rest, 0, 100);
  }

  if (inh.needs.food <= 0 || inh.needs.water <= 0) {
    inh.health -= HEALTH_STARVE_RATE;
  } else if (inh.needs.food > 50 && inh.needs.water > 50 && inh.needs.rest > 50) {
    inh.health = clamp(inh.health + HEALTH_RECOVER_RATE, 0, 100);
  }
  if (inh.health <= 0) {
    inh.alive = false;
    state.stats.deaths++;
    return;
  }

  switch (inh.action) {
    case 'sleeping': {
      const wokeAtNight = inh.needs.rest >= 95 && !isNight(state);
      if (wokeAtNight || inh.needs.food < 10 || inh.needs.water < 10) {
        inh.action = 'wandering';
      }
      return;
    }
    case 'eating': {
      const tile = state.tiles[inh.eatingTile];
      if (tile && tile.food > 0) {
        tile.food -= 1;
        inh.needs.food = clamp(inh.needs.food + EAT_PER_TICK, 0, 100);
        state.stats.foodEaten++;
      }
      if (--inh.actionTimer <= 0 || !tile || tile.food <= 0) {
        inh.action = 'wandering';
      }
      return;
    }
    case 'drinking': {
      inh.needs.water = clamp(inh.needs.water + DRINK_PER_TICK, 0, 100);
      state.stats.waterDrunk++;
      if (--inh.actionTimer <= 0) inh.action = 'wandering';
      return;
    }
    case 'idle': {
      if (--inh.actionTimer <= 0) inh.action = 'wandering';
      return;
    }
    default:
      break;
  }

  decide(state, inh);
  if (inh.action === 'wandering' || inh.action === 'seekingFood' || inh.action === 'seekingWater') {
    move(state, inh);
  }
}
