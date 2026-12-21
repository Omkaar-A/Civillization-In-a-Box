import { TICKS_PER_DAY } from './constants';
import { dayNumber } from './time';
import type { WorldState } from './types';

export function recordEvent(
  state: WorldState,
  type: string,
  title: string,
  description: string,
  settlementId?: number,
): void {
  state.events.push({
    id: state.nextEventId++,
    tick: state.tick,
    day: dayNumber(state),
    type,
    title,
    description,
    ...(settlementId === undefined ? {} : { settlementId }),
  });
  if (state.events.length > 500) state.events.splice(0, state.events.length - 500);
}

export function hasRecentEvent(state: WorldState, type: string, days = 2): boolean {
  const cutoff = state.tick - days * TICKS_PER_DAY;
  return state.events.some((event) => event.type === type && event.tick >= cutoff);
}
