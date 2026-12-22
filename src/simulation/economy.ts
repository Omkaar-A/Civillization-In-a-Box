import { BUILDING_DEFS, TRANSPORT_INTERVAL, TRADE_INTERVAL } from './constants';
import { recordEvent } from './events';
import { getBuilding, getSettlement } from './settlement';
import { hasTechnology } from './technology';
import type { Inhabitant, Settlement, WorldState } from './types';

function gainSkill(inhabitant: Inhabitant, amount = 0.2): void {
  inhabitant.skill = Math.min(100, inhabitant.skill + amount);
}

function leadershipMultiplier(state: WorldState, settlement: Settlement): number {
  if (settlement.leaderId === null) return 1;
  const leader = state.inhabitants[settlement.leaderId];
  return leader?.alive ? 1.1 : 1;
}

export function performWork(state: WorldState, inhabitant: Inhabitant): boolean {
  const settlement = getSettlement(state, inhabitant.settlementId);
  if (!settlement) return false;
  const tile = state.tiles[inhabitant.workTile];
  const building = getBuilding(state, inhabitant.workBuildingId);
  const resources = settlement.stockpile;
  const leadership = leadershipMultiplier(state, settlement);

  switch (inhabitant.occupation) {
    case 'forager': {
      if (!tile?.hasPlant || tile.food <= 0) return false;
      tile.food -= 1;
      const amount = Math.max(1, Math.round((1 + Math.floor(inhabitant.skill / 50)) * leadership));
      resources.food += amount;
      state.stats.foodProduced += amount;
      gainSkill(inhabitant);
      return true;
    }
    case 'woodcutter': {
      if (tile?.type !== 'forest' || !tile.wood) return false;
      const amount = Math.min(
        tile.wood,
        Math.max(1, Math.round((1 + Math.floor(inhabitant.skill / 60)) * leadership)),
      );
      tile.wood -= amount;
      resources.wood += amount;
      state.stats.woodProduced += amount;
      state.environmentHealth = Math.max(0, state.environmentHealth - 0.01 * amount);
      if (tile.wood === 0) {
        tile.type = 'grass';
        tile.hasPlant = false;
        recordEvent(state, 'environment', 'Forest depleted', 'A forest tile was fully harvested and will need time to regrow.', settlement.id);
      }
      gainSkill(inhabitant);
      return true;
    }
    case 'farmer': {
      if (!building?.complete || building.type !== 'farm') return false;
      const technologyBonus = hasTechnology(state, 'agriculture') ? 1.25 : 1;
      const fertility = state.tiles[building.tileIndex]?.fertility ?? 0.75;
      const base = 2 + Math.floor(inhabitant.skill / 40);
      const amount = Math.max(
        1,
        Math.round(base * (0.35 + fertility * 0.65) * (0.5 + state.environmentHealth / 200) * technologyBonus * leadership),
      );
      if (state.tiles[building.tileIndex]) {
        state.tiles[building.tileIndex].fertility = Math.max(0.2, fertility - 0.01);
      }
      resources.food += amount;
      state.stats.foodProduced += amount;
      gainSkill(inhabitant);
      return true;
    }
    case 'miner': {
      if (!building?.complete || (building.type !== 'quarry' && building.type !== 'mine')) return false;
      if (building.type === 'mine' && !hasTechnology(state, 'metallurgy')) return false;
      const resourceTile = state.tiles[building.tileIndex];
      if (!resourceTile) return false;
      const resource = building.type === 'quarry' ? 'stone' : 'minerals';
      const available = resourceTile[resource] ?? 0;
      if (available <= 0) return false;
      const technologyBonus = building.type === 'mine' ? 1 : 0;
      const amount = Math.min(
        available,
        Math.max(1, Math.round((1 + Math.floor(inhabitant.skill / 60) + technologyBonus) * leadership)),
      );
      resourceTile[resource] = available - amount;
      if (building.type === 'quarry') {
        resources.stone += amount;
        state.stats.stoneProduced += amount;
      } else {
        if (state.stats.mineralsProduced === 0) {
          recordEvent(state, 'discovery', 'Minerals discovered', `${settlement.name} opened a new mineral seam.`, settlement.id);
        }
        resources.minerals += amount;
        state.stats.mineralsProduced += amount;
      }
      state.environmentHealth = Math.max(0, state.environmentHealth - 0.02 * amount);
      if (resourceTile[resource] === 0) {
        recordEvent(state, 'environment', 'Deposit depleted', `A ${resource} deposit at ${settlement.name} was exhausted.`, settlement.id);
      }
      gainSkill(inhabitant);
      return true;
    }
    case 'builder': {
      if (!building || building.complete) return false;
      building.progress += (2 + Math.floor(inhabitant.skill / 30)) * leadership;
      gainSkill(inhabitant);
      const requiredWork =
        BUILDING_DEFS[building.type].work *
        (building.type === 'tower' ? (building.level ?? 1) : 1) *
        (hasTechnology(state, 'masonry') ? 0.8 : 1);
      if (building.progress >= requiredWork) {
        building.complete = true;
        state.stats.buildingsBuilt += 1;
        state.jobsDirty = true;
        const buildingName =
          building.type === 'tower'
            ? `${BUILDING_DEFS[building.type].name} level ${building.level ?? 1}`
            : BUILDING_DEFS[building.type].name;
        recordEvent(
          state,
          'construction',
          'Building completed',
          `${settlement.name} completed a ${buildingName}.`,
          settlement.id,
        );
      }
      return true;
    }
    case 'artisan': {
      if (!building?.complete || building.type !== 'workshop') return false;
      if (resources.wood < 1 || resources.minerals < 1) return true;
      resources.wood -= 1;
      resources.minerals -= 1;
      let amount = 1 + Math.floor(inhabitant.skill / 60) + (hasTechnology(state, 'industry') ? 1 : 0);
      if (resources.energy >= 1) {
        resources.energy -= 1;
        amount += 1;
      }
      amount = Math.max(1, Math.round(amount * leadership));
      resources.goods += amount;
      state.stats.goodsProduced += amount;
      gainSkill(inhabitant);
      return true;
    }
    case 'energyWorker': {
      if (!building?.complete || building.type !== 'energyPlant') return false;
      if (resources.minerals < 1) return true;
      resources.minerals -= 1;
      const amount = Math.max(
        1,
        Math.round((2 + Math.floor(inhabitant.skill / 50) + (hasTechnology(state, 'metallurgy') ? 1 : 0)) * leadership),
      );
      resources.energy += amount;
      state.stats.energyProduced += amount;
      gainSkill(inhabitant);
      return true;
    }
    case 'scholar': {
      if (
        !building?.complete ||
        (building.type !== 'camp' && building.type !== 'school' && building.type !== 'library')
      ) {
        return false;
      }
      const base = building.type === 'school' ? 0.5 : building.type === 'library' ? 0.4 : 0.2;
      state.technology.research += base * (0.5 + inhabitant.skill / 100) * leadership;
      gainSkill(inhabitant, 0.1);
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
    const hasMarket = state.buildings.some(
      (building) => building.settlementId === settlement.id && building.type === 'market' && building.complete,
    );
    if (resources.goods >= 2) {
      resources.goods -= 2;
      resources.currency += (resources.food < 10 ? 4 : 3) + (hasMarket ? 1 : 0);
      state.stats.tradeVolume += 2 + (hasMarket ? 1 : 0);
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
