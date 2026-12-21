import {
  BUILDING_DEFS,
  TRANSPORT_INTERVAL,
  TRADE_INTERVAL,
} from './constants';
import { getBuilding, getSettlement } from './settlement';
import type { Inhabitant, Settlement, WorldState } from './types';

function gainSkill(inhabitant: Inhabitant, amount = 0.2): void {
  inhabitant.skill = Math.min(100, inhabitant.skill + amount);
}

export function performWork(state: WorldState, inhabitant: Inhabitant): boolean {
  const settlement = getSettlement(state, inhabitant.settlementId);
  if (!settlement) return false;
  const tile = state.tiles[inhabitant.workTile];
  const building = getBuilding(state, inhabitant.workBuildingId);
  const resources = settlement.stockpile;

  switch (inhabitant.occupation) {
    case 'forager': {
      if (!tile?.hasPlant || tile.food <= 0) return false;
      tile.food -= 1;
      const amount = 1 + Math.floor(inhabitant.skill / 50);
      resources.food += amount;
      state.stats.foodProduced += amount;
      gainSkill(inhabitant);
      return true;
    }
    case 'woodcutter': {
      if (tile?.type !== 'forest') return false;
      const amount = 1 + Math.floor(inhabitant.skill / 60);
      resources.wood += amount;
      state.stats.woodProduced += amount;
      state.environmentHealth = Math.max(0, state.environmentHealth - 0.03);
      gainSkill(inhabitant);
      return true;
    }
    case 'farmer': {
      if (!building?.complete || building.type !== 'farm') return false;
      const base = 2 + Math.floor(inhabitant.skill / 40);
      const amount = Math.max(1, Math.round(base * (0.5 + state.environmentHealth / 200)));
      resources.food += amount;
      state.stats.foodProduced += amount;
      gainSkill(inhabitant);
      return true;
    }
    case 'miner': {
      if (!building?.complete || (building.type !== 'quarry' && building.type !== 'mine')) return false;
      const amount = 1 + Math.floor(inhabitant.skill / 60);
      if (building.type === 'quarry') {
        resources.stone += amount;
        state.stats.stoneProduced += amount;
      } else {
        resources.minerals += amount;
        state.stats.mineralsProduced += amount;
      }
      state.environmentHealth = Math.max(0, state.environmentHealth - 0.05);
      gainSkill(inhabitant);
      return true;
    }
    case 'builder': {
      if (!building || building.complete) return false;
      building.progress += 2 + Math.floor(inhabitant.skill / 30);
      gainSkill(inhabitant);
      if (building.progress >= BUILDING_DEFS[building.type].work) {
        building.complete = true;
        state.stats.buildingsBuilt += 1;
        state.jobsDirty = true;
      }
      return true;
    }
    case 'artisan': {
      if (!building?.complete || building.type !== 'workshop') return false;
      if (resources.wood < 1 || resources.minerals < 1) return true;
      resources.wood -= 1;
      resources.minerals -= 1;
      let amount = 1 + Math.floor(inhabitant.skill / 60);
      if (resources.energy >= 1) {
        resources.energy -= 1;
        amount += 1;
      }
      resources.goods += amount;
      state.stats.goodsProduced += amount;
      gainSkill(inhabitant);
      return true;
    }
    case 'energyWorker': {
      if (!building?.complete || building.type !== 'energyPlant') return false;
      if (resources.minerals < 1) return true;
      resources.minerals -= 1;
      const amount = 2 + Math.floor(inhabitant.skill / 50);
      resources.energy += amount;
      state.stats.energyProduced += amount;
      gainSkill(inhabitant);
      return true;
    }
    default:
      return false;
  }
}

function transfer(
  source: Settlement,
  destination: Settlement,
  resource: 'food' | 'wood' | 'stone',
  state: WorldState,
): void {
  const threshold = resource === 'food' ? 20 : 16;
  const destinationThreshold = resource === 'food' ? 10 : 8;
  if (source.stockpile[resource] <= threshold || destination.stockpile[resource] >= destinationThreshold) return;
  const amount = Math.min(5, source.stockpile[resource] - threshold, destinationThreshold - destination.stockpile[resource] + 5);
  if (amount <= 0) return;
  source.stockpile[resource] -= amount;
  destination.stockpile[resource] += amount;
  state.stats.transportVolume += amount;
}

function transportResources(state: WorldState): void {
  for (const destination of state.settlements) {
    const sources = state.settlements
      .filter((settlement) => settlement.id !== destination.id)
      .sort((a, b) => b.stockpile.food - a.stockpile.food);
    for (const source of sources) {
      transfer(source, destination, 'food', state);
      transfer(source, destination, 'wood', state);
      transfer(source, destination, 'stone', state);
    }
  }
}

function trade(state: WorldState): void {
  for (const settlement of state.settlements) {
    const resources = settlement.stockpile;
    if (resources.goods >= 2) {
      resources.goods -= 2;
      resources.currency += resources.food < 10 ? 4 : 3;
      state.stats.tradeVolume += 2;
    }
    if (resources.food < 8 && resources.currency >= 3) {
      resources.currency -= 3;
      resources.food += 5;
      state.stats.tradeVolume += 5;
    }
    if (resources.wood < 6 && resources.currency >= 2) {
      resources.currency -= 2;
      resources.wood += 4;
      state.stats.tradeVolume += 4;
    }
  }
}

export function updateEconomy(state: WorldState): void {
  if (state.tick % TRANSPORT_INTERVAL === 0) transportResources(state);
  if (state.tick % TRADE_INTERVAL === 0) trade(state);
}
