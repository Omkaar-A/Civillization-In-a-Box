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

export type InhabitantAction =
  | 'idle'
  | 'wandering'
  | 'seekingFood'
  | 'eating'
  | 'seekingWater'
  | 'drinking'
  | 'sleeping';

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
}

export interface WorldStats {
  foodEaten: number;
  waterDrunk: number;
  deaths: number;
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
  stats: WorldStats;
}
