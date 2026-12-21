import type { Needs } from './types';

export const WORLD_VERSION = 1;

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
