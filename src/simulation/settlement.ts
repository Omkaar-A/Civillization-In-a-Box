import {
  BUILD_DECISION_INTERVAL,
  BUILDING_DEFS,
  INITIAL_RESOURCES,
  MATURITY_AGE,
} from './constants';
import { isWalkable } from './pathfinding';
import { nextFloat, pick } from './rng';
import type {
  Building,
  BuildingType,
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
  const settlement: Settlement = {
    id: state.nextSettlementId++,
    name: pick(state, SETTLEMENT_NAMES),
    tileIndex,
    stockpile: { ...INITIAL_RESOURCES },
    priority: 'balanced',
  };
  state.settlements.push(settlement);
  state.buildings.push({
    id: state.nextBuildingId++,
    type: 'camp',
    settlementId: settlement.id,
    tileIndex,
    progress: 0,
    complete: true,
  });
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

function findBuildingTile(state: WorldState, settlement: Settlement): number {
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

export function maybeBuild(state: WorldState, settlement: Settlement): void {
  if (state.buildings.some((building) => building.settlementId === settlement.id && !building.complete)) return;
  const population = settlementMembers(state, settlement.id).length;
  const resources = settlement.stockpile;
  const has = (type: BuildingType): boolean =>
    state.buildings.some((building) => building.settlementId === settlement.id && building.type === type);
  let type: BuildingType | null = null;

  if (settlement.priority === 'food' && !has('farm') && resources.food < population * 4) type = 'farm';
  if (!type && housingCapacity(state, settlement.id) <= population && canAfford(resources, BUILDING_DEFS.house.materials)) {
    type = 'house';
  }
  if (!type && settlement.priority === 'wood' && !has('lumberCamp') && resources.wood < 16) {
    type = 'lumberCamp';
  }
  if (!type && !has('quarry') && resources.stone < 10) type = 'quarry';
  if (!type && population >= 8 && !has('workshop') && canAfford(resources, BUILDING_DEFS.workshop.materials)) {
    type = 'workshop';
  }
  if (!type && !has('energyPlant') && resources.minerals >= 4 && canAfford(resources, BUILDING_DEFS.energyPlant.materials)) {
    type = 'energyPlant';
  }
  if (!type && !has('farm') && resources.food < population * 3) type = 'farm';
  if (!type && !has('lumberCamp') && resources.wood < 10) type = 'lumberCamp';
  if (!type && population >= 12 && !has('mine') && canAfford(resources, BUILDING_DEFS.mine.materials)) type = 'mine';
  if (!type || !canAfford(resources, BUILDING_DEFS[type].materials)) return;

  const tileIndex = findBuildingTile(state, settlement);
  if (tileIndex < 0) return;
  payCost(resources, BUILDING_DEFS[type].materials);
  state.buildings.push({
    id: state.nextBuildingId++,
    type,
    settlementId: settlement.id,
    tileIndex,
    progress: 0,
    complete: false,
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
    const sites = state.buildings.filter(
      (building) => building.settlementId === settlement.id && !building.complete,
    );
    const farms = completeBuildings(state, settlement.id, 'farm');
    const quarries = completeBuildings(state, settlement.id, 'quarry');
    const mines = completeBuildings(state, settlement.id, 'mine');
    const workshops = completeBuildings(state, settlement.id, 'workshop');
    const energyPlants = completeBuildings(state, settlement.id, 'energyPlant');
    const assignments: JobAssignment[] = [];
    const add = (
      occupation: Inhabitant['occupation'],
      count: number,
      buildingId = -1,
    ): void => {
      for (let i = 0; i < count; i++) assignments.push({ occupation, buildingId });
    };

    if (sites.length > 0 && adults.length > 0) {
      add('builder', Math.max(1, Math.floor(adults.length * 0.25)), sites[0].id);
    }
    const foodFactor = settlement.priority === 'food' ? 1.5 : 1;
    const woodFactor = settlement.priority === 'wood' ? 1.5 : 1;
    const industryFactor = settlement.priority === 'industry' ? 2 : 1;
    add('forager', Math.max(1, Math.floor(adults.length * 0.25 * foodFactor)));
    add('woodcutter', Math.max(1, Math.floor(adults.length * 0.2 * woodFactor)));
    add('farmer', farms.length * 2 * foodFactor, farms[0]?.id ?? -1);
    add('miner', (quarries.length + mines.length * 2) * industryFactor, quarries[0]?.id ?? mines[0]?.id ?? -1);
    add('artisan', workshops.length * 2 * industryFactor, workshops[0]?.id ?? -1);
    add('energyWorker', energyPlants.length, energyPlants[0]?.id ?? -1);

    adults.forEach((inhabitant, index) => {
      const assignment = assignments[index] ?? { occupation: 'none' as const, buildingId: -1 };
      if (inhabitant.occupation !== assignment.occupation || inhabitant.workBuildingId !== assignment.buildingId) {
        inhabitant.action = 'wandering';
        inhabitant.path = null;
        inhabitant.workTile = -1;
      }
      inhabitant.occupation = assignment.occupation;
      inhabitant.workBuildingId = assignment.buildingId;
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
