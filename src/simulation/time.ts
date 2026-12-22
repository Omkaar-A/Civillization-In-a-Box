import { SIM_MINUTES_PER_TICK, TICKS_PER_DAY, YEAR_TICKS } from './constants';
import type { WorldState } from './types';

export function timeOfDay(tick: number): number {
  return (tick % TICKS_PER_DAY) / TICKS_PER_DAY;
}

export function isNightTick(tick: number): boolean {
  return timeOfDay(tick) >= 0.5;
}

export function isNight(state: WorldState): boolean {
  return isNightTick(state.tick);
}

export function dayNumber(state: WorldState): number {
  return Math.floor(state.tick / TICKS_PER_DAY) + 1;
}

export function yearNumber(state: WorldState): number {
  return Math.floor(state.tick / YEAR_TICKS) + 1;
}

export function timeString(state: WorldState): string {
  const minutesOfDay = (360 + (state.tick % TICKS_PER_DAY) * SIM_MINUTES_PER_TICK) % 1440;
  const hh = String(Math.floor(minutesOfDay / 60)).padStart(2, '0');
  const mm = String(minutesOfDay % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}
