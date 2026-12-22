import {
  DRINK_PER_TICK,
  DRINK_TICKS,
  EAT_PER_TICK,
  EAT_TICKS,
  HEALTH_RECOVER_RATE,
  HEALTH_STARVE_RATE,
  MATURITY_AGE,
  NEED_DECAY,
  OLD_AGE,
  REST_PER_TICK,
  SLEEP_NEED_DECAY,
  STUDY_TICKS,
  WORK_TICKS,
  YEAR_TICKS,
} from './constants';
import { performWork } from './economy';
import { recordEvent } from './events';
import { applyThought, updateManualControl } from './mind';
import { createUniqueName } from './names';
import { findPath, isShoreTile, isWalkable, nearestTile } from './pathfinding';
import { nextFloat, nextInt, pick } from './rng';
import { getBuilding, getSettlement } from './settlement';
import { isNight } from './time';
import type { Inhabitant, WorldState } from './types';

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

export function createInhabitant(
  state: WorldState,
  id: number,
  x: number,
  z: number,
  settlementId: number,
  ageYears?: number,
  parents: number[] = [],
): Inhabitant {
  const diligence = nextFloat(state);
  const age = ageYears ?? 18 + nextFloat(state) * 11;
  const child = age < MATURITY_AGE;
  const gender = id % 2 === 0 ? 'female' : 'male';
  return {
    id,
    name: createUniqueName(state, gender),
    gender,
    ageYears: age,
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
    infection: 0,
    virusName: null,
    personality: {
      sociability: nextFloat(state),
      curiosity: nextFloat(state),
      diligence,
    },
    speed: child ? 0.16 + diligence * 0.12 : 0.22 + diligence * 0.16,
    action: 'wandering',
    actionTimer: 0,
    path: null,
    pathIndex: 0,
    targetTile: -1,
    eatingTile: -1,
    alive: true,
    settlementId,
    occupation: child ? 'child' : 'none',
    skill: child ? 0 : 10 + nextFloat(state) * 30,
    workBuildingId: -1,
    workTile: -1,
    parents,
    playerControlled: false,
    thought: '',
    lastThought: '',
    thoughtTimer: 0,
    manualMove: null,
    manualTarget: null,
    manualTimer: 0,
    relationships: [],
    partnerId: null,
    marriageCount: 0,
    education: child ? 0 : 10 + nextFloat(state) * 20,
    facing: 0,
    actionText: '',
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

function startWorking(inh: Inhabitant, tileIndex: number): void {
  inh.action = 'working';
  inh.workTile = tileIndex;
  inh.actionTimer = WORK_TICKS;
  inh.path = null;
}

function startStudying(inh: Inhabitant, tileIndex: number): void {
  inh.action = 'studying';
  inh.workTile = tileIndex;
  inh.actionTimer = STUDY_TICKS;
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

  let target = -1;
  if (kind === 'water') {
    target = nearestTile(state.tiles, state.width, state.height, inh, (_tile, x, z) =>
      isShoreTile(state.tiles, state.width, state.height, x, z),
    );
  } else {
    const settlement = getSettlement(state, inh.settlementId);
    if (settlement && settlement.stockpile.food > 0) {
      target = settlement.tileIndex;
    } else {
      target = nearestTile(state.tiles, state.width, state.height, inh, (tile) => tile.hasPlant && tile.food > 0);
    }
  }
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

function workTarget(state: WorldState, inh: Inhabitant): number {
  const settlement = getSettlement(state, inh.settlementId);
  if (!settlement) return -1;
  switch (inh.occupation) {
    case 'forager':
      return nearestTile(state.tiles, state.width, state.height, inh, (tile) => tile.hasPlant && tile.food > 0);
    case 'woodcutter':
      return nearestTile(state.tiles, state.width, state.height, inh, (tile) => tile.type === 'forest' && (tile.wood ?? 0) > 0);
    case 'builder': {
      const assigned = getBuilding(state, inh.workBuildingId);
      if (assigned && !assigned.complete && assigned.settlementId === settlement.id) return assigned.tileIndex;
      let best = -1;
      let bestDistance = Infinity;
      for (const building of state.buildings) {
        if (building.settlementId !== settlement.id || building.complete) continue;
        const x = building.tileIndex % state.width;
        const z = Math.floor(building.tileIndex / state.width);
        const distance = (x + 0.5 - inh.x) ** 2 + (z + 0.5 - inh.z) ** 2;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = building.tileIndex;
        }
      }
      return best;
    }
    case 'miner': {
      const building = getBuilding(state, inh.workBuildingId);
      if (!building?.complete || building.settlementId !== settlement.id) return -1;
      const tile = state.tiles[building.tileIndex];
      const available = building.type === 'quarry' ? tile?.stone : tile?.minerals;
      return available && available > 0 ? building.tileIndex : -1;
    }
    case 'farmer':
    case 'artisan':
    case 'energyWorker':
    case 'scholar': {
      const building = getBuilding(state, inh.workBuildingId);
      if (building?.complete && building.settlementId === settlement.id) return building.tileIndex;
      return -1;
    }
    default:
      return -1;
  }
}

function ensureWork(state: WorldState, inh: Inhabitant): void {
  if (inh.action === 'seekingWork' && inh.path && inh.pathIndex < inh.path.length) return;
  const target = workTarget(state, inh);
  if (target < 0) {
    ensureWander(state, inh);
    return;
  }
  const tx = target % state.width;
  const tz = Math.floor(target / state.width);
  const onTarget = Math.floor(inh.x) === tx && Math.floor(inh.z) === tz;
  if (onTarget) {
    startWorking(inh, target);
    return;
  }
  const path = findPath(state.tiles, state.width, state.height, inh, { x: tx + 0.5, z: tz + 0.5 });
  if (!path) {
    ensureWander(state, inh);
    return;
  }
  if (path.length === 0) {
    startWorking(inh, target);
    return;
  }
  inh.path = path;
  inh.pathIndex = 0;
  inh.targetTile = target;
  inh.action = 'seekingWork';
}

function schoolTarget(state: WorldState, inh: Inhabitant): number {
  const settlement = getSettlement(state, inh.settlementId);
  if (!settlement) return -1;
  let best = -1;
  let bestDistance = Infinity;
  for (const building of state.buildings) {
    if (
      building.settlementId !== settlement.id ||
      (building.type !== 'school' && building.type !== 'library') ||
      !building.complete
    ) {
      continue;
    }
    const x = building.tileIndex % state.width;
    const z = Math.floor(building.tileIndex / state.width);
    const distance = (x + 0.5 - inh.x) ** 2 + (z + 0.5 - inh.z) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = building.tileIndex;
    }
  }
  return best;
}

function ensureStudy(state: WorldState, inh: Inhabitant): void {
  if (inh.action === 'seekingStudy' && inh.path && inh.pathIndex < inh.path.length) return;
  const target = schoolTarget(state, inh);
  if (target < 0) {
    ensureWander(state, inh);
    return;
  }
  const tx = target % state.width;
  const tz = Math.floor(target / state.width);
  if (Math.floor(inh.x) === tx && Math.floor(inh.z) === tz) {
    startStudying(inh, target);
    return;
  }
  const path = findPath(state.tiles, state.width, state.height, inh, { x: tx + 0.5, z: tz + 0.5 });
  if (!path) {
    ensureWander(state, inh);
    return;
  }
  if (path.length === 0) {
    startStudying(inh, target);
    return;
  }
  inh.path = path;
  inh.pathIndex = 0;
  inh.targetTile = target;
  inh.action = 'seekingStudy';
}

function arrive(state: WorldState, inh: Inhabitant): void {
  inh.path = null;
  inh.pathIndex = 0;
  if (inh.action === 'seekingFood') {
    const settlement = getSettlement(state, inh.settlementId);
    const tile = state.tiles[inh.targetTile];
    const canEatStoredFood =
      settlement && inh.targetTile === settlement.tileIndex && settlement.stockpile.food > 0;
    if (canEatStoredFood || (tile?.hasPlant && tile.food > 0)) startEating(inh, inh.targetTile);
    else inh.action = 'wandering';
  } else if (inh.action === 'seekingWater') {
    startDrinking(inh);
  } else if (inh.action === 'seekingWork') {
    startWorking(inh, inh.targetTile);
  } else if (inh.action === 'seekingStudy') {
    startStudying(inh, inh.targetTile);
  } else {
    inh.action = 'idle';
    inh.actionTimer = nextInt(state, 2, 6);
  }
}

function decide(state: WorldState, inh: Inhabitant): void {
  if (inh.needs.water < 20) {
    ensureSeek(state, inh, 'water');
    return;
  }
  if (inh.needs.food < 20) {
    ensureSeek(state, inh, 'food');
    return;
  }
  if (inh.needs.rest < 15 || (isNight(state) && inh.needs.rest < 70)) {
    inh.action = 'sleeping';
    inh.path = null;
    return;
  }
  if (inh.action === 'seekingWork' || inh.action === 'seekingStudy') {
    if (inh.path && inh.pathIndex < inh.path.length) return;
    inh.action = 'wandering';
    inh.path = null;
    return;
  }
  if (
    inh.occupation === 'child' &&
    inh.ageYears >= 6 &&
    inh.ageYears < MATURITY_AGE &&
    inh.education < 100 &&
    !isNight(state) &&
    schoolTarget(state, inh) >= 0
  ) {
    ensureStudy(state, inh);
    return;
  }
  if (inh.ageYears >= MATURITY_AGE && inh.occupation !== 'none' && inh.occupation !== 'child') {
    ensureWork(state, inh);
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
  if (dist > 0.001) inh.facing = Math.atan2(dx, dz);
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
  if (inh.thoughtTimer < 0) return;
  inh.prevX = inh.x;
  inh.prevZ = inh.z;
  inh.ageYears += 1 / YEAR_TICKS;
  if (inh.ageYears >= MATURITY_AGE && inh.occupation === 'child') state.jobsDirty = true;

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
  } else if (
    inh.ageYears < OLD_AGE &&
    inh.needs.food > 50 &&
    inh.needs.water > 50 &&
    inh.needs.rest > 50
  ) {
    inh.health = clamp(inh.health + HEALTH_RECOVER_RATE, 0, 100);
  }
  if (inh.health <= 0) {
    inh.alive = false;
    inh.path = null;
    if (inh.partnerId !== null) {
      const partner = state.inhabitants[inh.partnerId];
      if (partner?.partnerId === inh.id) partner.partnerId = null;
      inh.partnerId = null;
    }
    state.stats.deaths++;
    const illness = inh.infection > 0;
    recordEvent(
      state,
      'death',
      illness ? 'Death from illness' : 'Death',
      illness
        ? `${inh.name} died at age ${inh.ageYears.toFixed(1)} from ${inh.virusName ?? 'an infection'}.`
        : `${inh.name} died at age ${inh.ageYears.toFixed(1)}.`,
      inh.settlementId,
    );
    return;
  }

  if (inh.thoughtTimer > 0) {
    inh.thoughtTimer -= 1;
    if (inh.thoughtTimer === 0) applyThought(state, inh);
    return;
  }
  if (inh.action === 'acting') {
    if (--inh.actionTimer <= 0) inh.action = inh.playerControlled ? 'idle' : 'wandering';
    return;
  }
  if (
    state.activeDialogue &&
    !state.activeDialogue.answer &&
    state.activeDialogue.npcId === inh.id &&
    !inh.playerControlled
  ) {
    inh.action = 'idle';
    inh.path = null;
    return;
  }
  if (inh.playerControlled) {
    const needsAction =
      inh.action === 'eating' ||
      inh.action === 'drinking' ||
      inh.action === 'sleeping' ||
      inh.action === 'seekingFood' ||
      inh.action === 'seekingWater';
    const needsUrgent =
      inh.needs.water < 20 ||
      inh.needs.food < 20 ||
      inh.needs.rest < 15 ||
      (isNight(state) && inh.needs.rest < 70);
    if (needsUrgent && !needsAction) {
      decide(state, inh);
    } else if (!needsAction) {
      updateManualControl(state, inh);
      return;
    }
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
      const settlement = getSettlement(state, inh.settlementId);
      const tile = state.tiles[inh.eatingTile];
      let consumed = false;
      let hasMore = false;
      if (settlement && inh.eatingTile === settlement.tileIndex && settlement.stockpile.food > 0) {
        settlement.stockpile.food -= 1;
        consumed = true;
        hasMore = settlement.stockpile.food > 0;
      } else if (tile?.hasPlant && tile.food > 0) {
        tile.food -= 1;
        consumed = true;
        hasMore = tile.food > 0;
      }
      if (consumed) {
        inh.needs.food = clamp(inh.needs.food + EAT_PER_TICK, 0, 100);
        state.stats.foodEaten++;
      }
      if (--inh.actionTimer <= 0 || !consumed || !hasMore) inh.action = 'wandering';
      return;
    }
    case 'drinking': {
      inh.needs.water = clamp(inh.needs.water + DRINK_PER_TICK, 0, 100);
      state.stats.waterDrunk++;
      if (--inh.actionTimer <= 0) inh.action = 'wandering';
      return;
    }
    case 'working': {
      const urgent =
        inh.needs.water < 20 ||
        inh.needs.food < 20 ||
        inh.needs.rest < 15 ||
        (isNight(state) && inh.needs.rest < 70);
      if (urgent) {
        inh.action = 'wandering';
        inh.path = null;
        break;
      }
      if (--inh.actionTimer <= 0) {
        const worked = performWork(state, inh);
        inh.actionTimer = WORK_TICKS;
        if (!worked) {
          inh.action = 'wandering';
          inh.path = null;
        }
      }
      return;
    }
    case 'idle': {
      if (--inh.actionTimer <= 0) inh.action = 'wandering';
      return;
    }
    case 'studying': {
      if (isNight(state) || inh.needs.food < 20 || inh.needs.water < 20 || inh.needs.rest < 20) {
        inh.action = 'wandering';
        return;
      }
      if (--inh.actionTimer <= 0) {
        inh.education = clamp(inh.education + 2, 0, 100);
        inh.actionTimer = STUDY_TICKS;
      }
      return;
    }
    default:
      break;
  }

  decide(state, inh);
  if (
    inh.action === 'wandering' ||
    inh.action === 'seekingFood' ||
    inh.action === 'seekingWater' ||
    inh.action === 'seekingWork' ||
    inh.action === 'seekingStudy'
  ) {
    move(state, inh);
  }
}
