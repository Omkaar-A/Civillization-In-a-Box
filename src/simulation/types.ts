export type TileType = 'water' | 'sand' | 'grass' | 'forest' | 'rock';

export interface Tile {
  height: number;
  type: TileType;
  hasPlant: boolean;
  food: number;
}

export interface Needs {
  food: number;
  water: number;
  rest: number;
}

export type Occupation =
  | 'none'
  | 'child'
  | 'forager'
  | 'farmer'
  | 'woodcutter'
  | 'miner'
  | 'builder'
  | 'artisan'
  | 'energyWorker';

export type BuildingType =
  | 'camp'
  | 'house'
  | 'farm'
  | 'lumberCamp'
  | 'quarry'
  | 'mine'
  | 'workshop'
  | 'energyPlant';

export type SettlementPriority = 'balanced' | 'food' | 'wood' | 'industry';

export interface Resources {
  food: number;
  wood: number;
  stone: number;
  minerals: number;
  energy: number;
  goods: number;
  currency: number;
}

export interface Building {
  id: number;
  type: BuildingType;
  settlementId: number;
  tileIndex: number;
  progress: number;
  complete: boolean;
}

export interface Settlement {
  id: number;
  name: string;
  tileIndex: number;
  stockpile: Resources;
  priority: SettlementPriority;
}

export type InhabitantAction =
  | 'idle'
  | 'wandering'
  | 'seekingFood'
  | 'eating'
  | 'seekingWater'
  | 'drinking'
  | 'sleeping'
  | 'seekingWork'
  | 'working'
  | 'thinking';

export interface Personality {
  sociability: number;
  curiosity: number;
  diligence: number;
}

export interface Inhabitant {
  id: number;
  name: string;
  ageYears: number;
  color: [number, number, number];
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  needs: Needs;
  health: number;
  personality: Personality;
  speed: number;
  action: InhabitantAction;
  actionTimer: number;
  path: Array<{ x: number; z: number }> | null;
  pathIndex: number;
  targetTile: number;
  eatingTile: number;
  alive: boolean;
  settlementId: number;
  occupation: Occupation;
  skill: number;
  workBuildingId: number;
  workTile: number;
  parents: number[];
  playerControlled: boolean;
  thought: string;
  lastThought: string;
  thoughtTimer: number;
  manualMove: { x: number; z: number } | null;
  manualTarget: { x: number; z: number } | null;
  manualTimer: number;
}

export interface WorldStats {
  foodEaten: number;
  waterDrunk: number;
  deaths: number;
  foodProduced: number;
  woodProduced: number;
  stoneProduced: number;
  mineralsProduced: number;
  energyProduced: number;
  goodsProduced: number;
  buildingsBuilt: number;
  births: number;
  transportVolume: number;
  tradeVolume: number;
}

export interface WorldState {
  version: number;
  seed: number;
  rngState: number;
  tick: number;
  width: number;
  height: number;
  tiles: Tile[];
  inhabitants: Inhabitant[];
  settlements: Settlement[];
  buildings: Building[];
  environmentHealth: number;
  jobsDirty: boolean;
  nextSettlementId: number;
  nextBuildingId: number;
  stats: WorldStats;
}
