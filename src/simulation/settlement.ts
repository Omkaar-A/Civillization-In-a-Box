import {
  BUILD_DECISION_INTERVAL,
  BUILDING_DEFS,
  INITIAL_RESOURCES,
  MATURITY_AGE,
} from './constants';
import { recordEvent } from './events';
import { isWalkable } from './pathfinding';
import { nextFloat, pick } from './rng';
import { hasTechnology } from './technology';
import type {
  Building,
  BuildingType,
  CivilizationMindset,
  Inhabitant,
  Resources,
  Settlement,
  SettlementPriority,
  WorldState,
} from './types';

const SETTLEMENT_NAMES = ['Hearth', 'Brookfield', 'Stonebury', 'Greenhollow', 'Emberrest', 'Willowmere'];

interface JobAssignment {
  occupation: Inhabitant['occupation'];
  buildingId: number;
}

export function createSettlement(state: WorldState, tileIndex: number): Settlement {
  const baseName = pick(state, SETTLEMENT_NAMES);
  let name = baseName;
  let suffix = 2;
  while (state.settlements.some((settlement) => settlement.name === name)) {
    name = `${baseName} ${suffix}`;
    suffix++;
  }
  const tile = state.tiles[tileIndex];
  const tradition =
    tile.type === 'forest'
      ? 'Grove Keepers'
      : tile.type === 'rock'
        ? 'Stone Wardens'
        : tile.type === 'sand'
          ? 'Tide Callers'
          : 'Hearth Keepers';
  const settlement: Settlement = {
    id: state.nextSettlementId++,
    name,
    tileIndex,
    stockpile: { ...INITIAL_RESOURCES },
    priority: 'balanced',
    mindset: 'balanced',
    rivalId: null,
    culture: { tradition, cohesion: 60, celebrations: 0 },
    leaderId: null,
    happiness: 70,
  };
  state.settlements.push(settlement);
  state.buildings.push({
    id: state.nextBuildingId++,
    type: 'camp',
    settlementId: settlement.id,
    tileIndex,
    progress: 0,
    complete: true,
    level: 1,
  });
  recordEvent(state, 'foundation', 'Settlement founded', `${name} was founded with the ${tradition} tradition.`, settlement.id);
  return settlement;
}

export function getSettlement(state: WorldState, id: number): Settlement | null {
  return state.settlements.find((settlement) => settlement.id === id) ?? null;
}

export function getBuilding(state: WorldState, id: number): Building | null {
  return state.buildings.find((building) => building.id === id) ?? null;
}

export function settlementMembers(state: WorldState, settlementId: number): Inhabitant[] {
  return state.inhabitants.filter((inhabitant) => inhabitant.alive && inhabitant.settlementId === settlementId);
}

export function housingCapacity(state: WorldState, settlementId: number): number {
  return state.buildings
    .filter((building) => building.settlementId === settlementId && building.complete)
    .reduce((sum, building) => sum + BUILDING_DEFS[building.type].housing, 0);
}

export function canAfford(resources: Resources, cost: Partial<Resources>): boolean {
  return Object.entries(cost).every(([resource, amount]) =>
    resources[resource as keyof Resources] >= (amount ?? 0),
  );
}

function payCost(resources: Resources, cost: Partial<Resources>): void {
  for (const [resource, amount] of Object.entries(cost)) {
    resources[resource as keyof Resources] -= amount ?? 0;
  }
}

function findBuildingTile(state: WorldState, settlement: Settlement, type: BuildingType): number {
  const centerX = settlement.tileIndex % state.width;
  const centerZ = Math.floor(settlement.tileIndex / state.width);
  for (let attempt = 0; attempt < 60; attempt++) {
    const dx = Math.floor(nextFloat(state) * 13) - 6;
    const dz = Math.floor(nextFloat(state) * 13) - 6;
    const x = centerX + dx;
    const z = centerZ + dz;
    if (!isWalkable(state.tiles, state.width, state.height, x, z)) continue;
    const tileIndex = z * state.width + x;
    const tile = state.tiles[tileIndex];
    if (tile.hasPlant || state.buildings.some((building) => building.tileIndex === tileIndex)) continue;
    if (type === 'quarry' && !(tile.stone ?? 0)) continue;
    if (type === 'mine' && !(tile.minerals ?? 0)) continue;
    return tileIndex;
  }
  let best = -1;
  let bestDistance = Infinity;
  for (let z = 0; z < state.height; z++) {
    for (let x = 0; x < state.width; x++) {
      if (!isWalkable(state.tiles, state.width, state.height, x, z)) continue;
      const tileIndex = z * state.width + x;
      const tile = state.tiles[tileIndex];
      if (tile.hasPlant || state.buildings.some((building) => building.tileIndex === tileIndex)) continue;
      if (type === 'quarry' && !(tile.stone ?? 0)) continue;
      if (type === 'mine' && !(tile.minerals ?? 0)) continue;
      const distance = (x - centerX) ** 2 + (z - centerZ) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = tileIndex;
      }
    }
  }
  return best;
}

function completeBuildings(state: WorldState, settlementId: number, type: BuildingType): Building[] {
  return state.buildings.filter(
    (building) => building.settlementId === settlementId && building.type === type && building.complete,
  );
}

function desiredTowerLevel(population: number): number {
  if (population < 8) return 0;
  return Math.min(5, 1 + Math.floor((population - 8) / 4));
}

export function maybeBuild(state: WorldState, settlement: Settlement): void {
  if (state.buildings.some((building) => building.settlementId === settlement.id && !building.complete)) return;
  const population = settlementMembers(state, settlement.id).length;
  const resources = settlement.stockpile;
  const has = (type: BuildingType): boolean =>
    state.buildings.some((building) => building.settlementId === settlement.id && building.type === type);
  const tower = state.buildings.find(
    (building) => building.settlementId === settlement.id && building.type === 'tower',
  );
  const towerLevel = hasTechnology(state, 'masonry') ? desiredTowerLevel(population) : 0;
  const farmCount = completeBuildings(state, settlement.id, 'farm').length;
  const desiredFarms = Math.max(1, Math.ceil(population / 6));
  let type: BuildingType | null = null;

  if (settlement.priority === 'food' && farmCount < desiredFarms && resources.food < population * 4) type = 'farm';
  if (
    !type &&
    population >= 12 &&
    housingCapacity(state, settlement.id) <= population &&
    canAfford(resources, BUILDING_DEFS.apartment.materials)
  ) {
    type = 'apartment';
  }
  if (!type && housingCapacity(state, settlement.id) <= population && canAfford(resources, BUILDING_DEFS.house.materials)) {
    type = 'house';
  }
  if (!type && settlement.priority === 'wood' && !has('lumberCamp') && resources.wood < 16) {
    type = 'lumberCamp';
  }
  if (!type && !has('quarry') && resources.stone < 10) type = 'quarry';
  if (!type && towerLevel > 0) {
    if (!tower && canAfford(resources, BUILDING_DEFS.tower.materials)) {
      type = 'tower';
    } else if (tower && (tower.level ?? 1) < towerLevel && canAfford(resources, BUILDING_DEFS.tower.materials)) {
      payCost(resources, BUILDING_DEFS.tower.materials);
      tower.level = towerLevel;
      tower.complete = false;
      tower.progress = 0;
      state.jobsDirty = true;
      recordEvent(
        state,
        'construction',
        'Tower expansion started',
        `${settlement.name} began raising its tower to level ${towerLevel}.`,
        settlement.id,
      );
      return;
    }
  }
  if (!type && population >= 8 && !has('workshop') && canAfford(resources, BUILDING_DEFS.workshop.materials)) {
    type = 'workshop';
  }
  if (!type && population >= 10 && hasTechnology(state, 'writing') && !has('school') && canAfford(resources, BUILDING_DEFS.school.materials)) {
    type = 'school';
  }
  if (!type && hasTechnology(state, 'metallurgy') && !has('energyPlant') && resources.minerals >= 4 && canAfford(resources, BUILDING_DEFS.energyPlant.materials)) {
    type = 'energyPlant';
  }
  if (!type && population >= 10 && !has('market') && canAfford(resources, BUILDING_DEFS.market.materials)) {
    type = 'market';
  }
  if (!type && population >= 14 && hasTechnology(state, 'writing') && !has('temple') && canAfford(resources, BUILDING_DEFS.temple.materials)) {
    type = 'temple';
  }
  if (!type && population >= 16 && hasTechnology(state, 'writing') && !has('library') && canAfford(resources, BUILDING_DEFS.library.materials)) {
    type = 'library';
  }
  if (!type && population >= 20 && hasTechnology(state, 'masonry') && !has('castle') && canAfford(resources, BUILDING_DEFS.castle.materials)) {
    type = 'castle';
  }
  if (!type && resources.food < population * 8 && farmCount < desiredFarms) type = 'farm';
  if (!type && !has('lumberCamp') && resources.wood < 10) type = 'lumberCamp';
  if (!type && hasTechnology(state, 'metallurgy') && population >= 12 && !has('mine') && canAfford(resources, BUILDING_DEFS.mine.materials)) type = 'mine';
  if (!type || !canAfford(resources, BUILDING_DEFS[type].materials)) return;

  const tileIndex = findBuildingTile(state, settlement, type);
  if (tileIndex < 0) return;
  payCost(resources, BUILDING_DEFS[type].materials);
  state.buildings.push({
    id: state.nextBuildingId++,
    type,
    settlementId: settlement.id,
    tileIndex,
    progress: 0,
    complete: false,
    level: type === 'tower' ? towerLevel : 1,
  });
  state.jobsDirty = true;
}

export function updateSettlements(state: WorldState): void {
  if (state.tick % BUILD_DECISION_INTERVAL !== 0) return;
  for (const settlement of state.settlements) maybeBuild(state, settlement);
}

export function assignJobs(state: WorldState): void {
  for (const settlement of state.settlements) {
    const members = settlementMembers(state, settlement.id).sort((a, b) => a.id - b.id);
    for (const member of members) {
      if (member.ageYears < MATURITY_AGE) {
        member.occupation = 'child';
        member.workBuildingId = -1;
      }
    }
    const adults = members.filter((member) => member.ageYears >= MATURITY_AGE);
    let leader: Inhabitant | null = null;
    let bestScore = -1;
    for (const adult of adults) {
      const score = adult.personality.sociability + adult.personality.diligence + adult.skill / 100;
      if (score > bestScore) {
        bestScore = score;
        leader = adult;
      }
    }
    settlement.leaderId = leader?.id ?? null;
    const workers = adults.filter((adult) => adult.id !== leader?.id);
    const sites = state.buildings.filter(
      (building) => building.settlementId === settlement.id && !building.complete,
    );
    const farms = completeBuildings(state, settlement.id, 'farm');
    const quarries = completeBuildings(state, settlement.id, 'quarry');
    const mines = completeBuildings(state, settlement.id, 'mine');
    const workshops = completeBuildings(state, settlement.id, 'workshop');
    const energyPlants = completeBuildings(state, settlement.id, 'energyPlant');
    const schools = [
      ...completeBuildings(state, settlement.id, 'school'),
      ...completeBuildings(state, settlement.id, 'library'),
    ];
    const assignments: JobAssignment[] = [];
    const add = (
      occupation: Inhabitant['occupation'],
      count: number,
      buildingId = -1,
    ): void => {
      for (let i = 0; i < count; i++) assignments.push({ occupation, buildingId });
    };

    const foodFactor = settlement.priority === 'food' ? 1.5 : 1;
    const woodFactor = settlement.priority === 'wood' ? 1.5 : 1;
    const industryFactor = settlement.priority === 'industry' ? 2 : 1;
    if (sites.length > 0 && workers.length > 0) {
      const builderCount = Math.max(1, Math.floor(workers.length * 0.25));
      for (let i = 0; i < builderCount; i++) add('builder', 1, sites[i % sites.length].id);
    }
    for (const school of schools) add('scholar', 2, school.id);
    if (schools.length === 0 && workers.length >= 3) {
      const camp = state.buildings.find(
        (building) => building.settlementId === settlement.id && building.type === 'camp' && building.complete,
      );
      add('scholar', 1, camp?.id ?? -1);
    }
    add('forager', Math.max(1, Math.floor(workers.length * 0.25 * foodFactor)));
    add('woodcutter', Math.max(1, Math.floor(workers.length * 0.2 * woodFactor)));
    for (const farm of farms) add('farmer', Math.max(1, Math.round(2 * foodFactor)), farm.id);
    for (const quarry of quarries) add('miner', Math.max(1, Math.round(industryFactor)), quarry.id);
    for (const mine of mines) add('miner', Math.max(1, Math.round(2 * industryFactor)), mine.id);
    for (const workshop of workshops) add('artisan', Math.max(1, Math.round(2 * industryFactor)), workshop.id);
    for (const plant of energyPlants) add('energyWorker', 1, plant.id);

    const groups = new Map<string, JobAssignment[]>();
    for (const assignment of assignments) {
      const key = `${assignment.occupation}:${assignment.buildingId}`;
      const group = groups.get(key);
      if (group) group.push(assignment);
      else groups.set(key, [assignment]);
    }
    const distributed: JobAssignment[] = [];
    while (distributed.length < workers.length) {
      let added = false;
      for (const group of groups.values()) {
        const assignment = group.shift();
        if (assignment) {
          distributed.push(assignment);
          added = true;
        }
        if (distributed.length >= workers.length) break;
      }
      if (!added) break;
    }

    if (leader) {
      if (leader.occupation !== 'leader') {
        leader.action = 'wandering';
        leader.path = null;
        leader.workTile = -1;
      }
      leader.occupation = 'leader';
      leader.workBuildingId = -1;
    }
    workers.forEach((inhabitant, index) => {
      const assignment = distributed[index] ?? { occupation: 'none' as const, buildingId: -1 };
      const previousOccupation = inhabitant.occupation;
      if (inhabitant.occupation !== assignment.occupation || inhabitant.workBuildingId !== assignment.buildingId) {
        inhabitant.action = 'wandering';
        inhabitant.path = null;
        inhabitant.workTile = -1;
      }
      inhabitant.occupation = assignment.occupation;
      inhabitant.workBuildingId = assignment.buildingId;
      if (previousOccupation === 'child' && assignment.occupation !== 'child') {
        inhabitant.skill = Math.max(inhabitant.skill, inhabitant.education * 0.5);
      }
    });
  }
  state.jobsDirty = false;
}

export function setSettlementPriority(
  state: WorldState,
  settlementId: number,
  priority: SettlementPriority,
): void {
  const settlement = getSettlement(state, settlementId);
  if (!settlement) return;
  settlement.priority = priority;
  assignJobs(state);
}

export function setSettlementMindset(
  state: WorldState,
  settlementId: number,
  mindset: CivilizationMindset,
): void {
  const settlement = getSettlement(state, settlementId);
  if (!settlement) return;
  settlement.mindset = mindset;
  settlement.priority = mindset === 'explorer' ? 'wood' : mindset === 'trader' ? 'industry' : 'balanced';
  assignJobs(state);
}
