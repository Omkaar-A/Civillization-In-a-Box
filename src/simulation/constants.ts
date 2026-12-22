import type { BuildingType, Needs, Resources } from './types';

export const WORLD_VERSION = 10;

export const TICKS_PER_DAY = 144;
export const SIM_MINUTES_PER_TICK = 10;
export const TICK_MS = 200;

export const WATER_LEVEL = 0.32;
export const HEIGHT_SCALE = 6;

export const FOOD_MAX = 8;
export const REGROW_EVERY_TICKS = 48;

export const NEED_DECAY: Needs = { food: 0.55, water: 0.7, rest: 0.4 };
export const SLEEP_NEED_DECAY = 0.08;
export const REST_PER_TICK = 1.2;

export const EAT_PER_TICK = 18;
export const DRINK_PER_TICK = 34;
export const EAT_TICKS = 4;
export const DRINK_TICKS = 3;

export const HEALTH_STARVE_RATE = 0.4;
export const HEALTH_RECOVER_RATE = 0.15;

export const MATURITY_AGE = 16;
export const MARRIAGE_MIN_AGE = 20;
export const MARRIAGE_MAX_AGE = 30;
export const MARRIAGE_AFFINITY_THRESHOLD = 45;
export const OLD_AGE = 80;
export const INFECTION_CHANCE = 0.003;
export const INFECTION_SPREAD_CHANCE = 0.01;
export const INFECTION_SPREAD_RADIUS = 2.5;
export const INFECTION_HEALTH_RATE = 0.05;
export const INFECTION_SEVERITY_GROWTH = 0.05;
export const YEAR_TICKS = TICKS_PER_DAY * 10;
export const WORK_TICKS = 4;
export const JOB_ASSIGN_INTERVAL = TICKS_PER_DAY;
export const BUILD_DECISION_INTERVAL = 48;
export const TRANSPORT_INTERVAL = 24;
export const TRADE_INTERVAL = 48;
export const BIRTH_INTERVAL = TICKS_PER_DAY * 14;
export const MAX_BIRTHS_PER_INTERVAL = 2;
export const THINK_TICKS = 4;
export const MANUAL_NUDGE_TICKS = 4;
export const MANUAL_WALK_TICKS = 20;
export const SOCIETY_INTERVAL = 24;
export const CELEBRATION_INTERVAL = TICKS_PER_DAY * 7;
export const STUDY_TICKS = 4;
export const HISTORY_INTERVAL = 24;
export const HISTORY_MAX = 1000;
export const INTERACTION_RADIUS = 2.5;
export const INTERACTION_COOLDOWN = TICKS_PER_DAY * 2;
export const ACTING_TICKS = 8;

export const INITIAL_RESOURCES: Resources = {
  food: 60,
  wood: 16,
  stone: 8,
  minerals: 0,
  energy: 0,
  goods: 0,
  currency: 0,
};

export interface BuildingDefinition {
  name: string;
  materials: Partial<Resources>;
  work: number;
  housing: number;
}

export const BUILDING_DEFS: Record<BuildingType, BuildingDefinition> = {
  camp: { name: 'Camp', materials: {}, work: 0, housing: 4 },
  house: { name: 'House', materials: { wood: 8, stone: 2 }, work: 24, housing: 4 },
  farm: { name: 'Farm', materials: { wood: 6, stone: 2 }, work: 20, housing: 0 },
  lumberCamp: { name: 'Lumber camp', materials: { wood: 4, stone: 2 }, work: 16, housing: 0 },
  quarry: { name: 'Quarry', materials: { wood: 6, stone: 4 }, work: 24, housing: 0 },
  mine: { name: 'Mine', materials: { wood: 8, stone: 6 }, work: 32, housing: 0 },
  workshop: { name: 'Workshop', materials: { wood: 10, stone: 4 }, work: 28, housing: 0 },
  energyPlant: { name: 'Energy plant', materials: { wood: 8, stone: 10 }, work: 36, housing: 0 },
  school: { name: 'School', materials: { wood: 10, stone: 4 }, work: 28, housing: 0 },
  tower: { name: 'Tower', materials: { wood: 20, stone: 24 }, work: 48, housing: 0 },
  market: { name: 'Market', materials: { wood: 12, stone: 6 }, work: 32, housing: 0 },
  temple: { name: 'Temple', materials: { wood: 14, stone: 10 }, work: 40, housing: 0 },
  library: { name: 'Library', materials: { wood: 16, stone: 8 }, work: 36, housing: 0 },
  apartment: { name: 'Apartment', materials: { wood: 16, stone: 8 }, work: 36, housing: 8 },
  castle: { name: 'Castle', materials: { wood: 20, stone: 30 }, work: 60, housing: 4 },
};
