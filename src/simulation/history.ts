import { HISTORY_INTERVAL, HISTORY_MAX } from './constants';
import { dayNumber } from './time';
import type { HistoryPoint, WorldState } from './types';

export function recordHistory(state: WorldState): void {
  const alive = state.inhabitants.filter((inhabitant) => inhabitant.alive);
  const satisfaction = alive.length === 0
    ? 0
    : alive.reduce(
        (sum, inhabitant) => sum + inhabitant.needs.food + inhabitant.needs.water + inhabitant.needs.rest,
        0,
      ) / (alive.length * 3);
  const point: HistoryPoint = {
    tick: state.tick,
    day: dayNumber(state),
    population: alive.length,
    satisfaction,
    environment: state.environmentHealth,
    research: state.technology.research,
    food: state.settlements.reduce((sum, settlement) => sum + settlement.stockpile.food, 0),
  };
  state.history.push(point);
  if (state.history.length > HISTORY_MAX) state.history.splice(0, state.history.length - HISTORY_MAX);
}

export function updateHistory(state: WorldState): void {
  if (state.tick % HISTORY_INTERVAL === 0) recordHistory(state);
}
