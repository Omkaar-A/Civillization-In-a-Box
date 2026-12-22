export type TileType = 'water' | 'sand' | 'grass' | 'forest' | 'rock';

export interface Tile {
  height: number;
  type: TileType;
  hasPlant: boolean;
  food: number;
  wood?: number;
  stone?: number;
  minerals?: number;
  fertility?: number;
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
  | 'energyWorker'
  | 'scholar'
  | 'leader';

export type BuildingType =
  | 'camp'
  | 'house'
  | 'farm'
  | 'lumberCamp'
  | 'quarry'
  | 'mine'
  | 'workshop'
  | 'energyPlant'
  | 'school'
  | 'tower'
  | 'market'
  | 'temple'
  | 'library'
  | 'apartment'
  | 'castle';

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
  level?: number;
}

export type CivilizationMindset = 'balanced' | 'explorer' | 'trader' | 'warrior';

export interface Settlement {
  id: number;
  name: string;
  tileIndex: number;
  stockpile: Resources;
  priority: SettlementPriority;
  mindset: CivilizationMindset;
  rivalId: number | null;
  culture: Culture;
  leaderId: number | null;
  happiness: number;
}

export interface Relationship {
  id: number;
  affinity: number;
}

export interface Culture {
  tradition: string;
  cohesion: number;
  celebrations: number;
}

export type TechnologyId = 'agriculture' | 'masonry' | 'writing' | 'metallurgy' | 'industry';

export interface TechnologyState {
  research: number;
  discovered: TechnologyId[];
}

export interface HistoricalEvent {
  id: number;
  tick: number;
  day: number;
  type: string;
  title: string;
  description: string;
  settlementId?: number;
}

export interface HistoryPoint {
  tick: number;
  day: number;
  population: number;
  satisfaction: number;
  environment: number;
  research: number;
  food: number;
}

export interface DialogueState {
  npcId: number;
  playerId: number;
  question: string;
  tick: number;
  answer?: string;
  npcResponse?: string;
}

export interface ChatMessage {
  id: number;
  tick: number;
  speakerId: number;
  text: string;
}

export type AIAction = 'eat' | 'drink' | 'sleep' | 'work' | 'wander' | 'stop' | 'move' | 'act';

export interface AIInterpretation {
  action: AIAction;
  actionText?: string;
  target?: { x: number; z: number };
}

export type DialogueSentiment = 'positive' | 'negative' | 'neutral';

export interface AIDialogueResponse {
  sentiment: DialogueSentiment;
  response: string;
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
  | 'thinking'
  | 'seekingStudy'
  | 'studying'
  | 'acting';

export interface Personality {
  sociability: number;
  curiosity: number;
  diligence: number;
}

export interface Inhabitant {
  id: number;
  name: string;
  gender: 'female' | 'male';
  ageYears: number;
  color: [number, number, number];
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  needs: Needs;
  health: number;
  infection: number;
  virusName: string | null;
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
  relationships: Relationship[];
  partnerId: number | null;
  marriageCount: number;
  education: number;
  facing: number;
  actionText: string;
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
  celebrations: number;
  technologiesDiscovered: number;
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
  technology: TechnologyState;
  events: HistoricalEvent[];
  nextEventId: number;
  history: HistoryPoint[];
  activeDialogue: DialogueState | null;
  chat: ChatMessage[];
  nextChatId: number;
  nextInteractionTick: number;
  stats: WorldStats;
}
