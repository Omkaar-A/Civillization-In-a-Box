import type { InhabitantAction, Inhabitant } from '../simulation/types';

export const ACTION_LABELS: Record<InhabitantAction, string> = {
  idle: 'Resting',
  wandering: 'Wandering',
  seekingFood: 'Looking for food',
  eating: 'Eating',
  seekingWater: 'Looking for water',
  drinking: 'Drinking',
  sleeping: 'Sleeping',
};

export function colorCss(color: [number, number, number]): string {
  const [r, g, b] = color.map((v) => Math.round(v * 255));
  return `rgb(${r}, ${g}, ${b})`;
}

export function needsAverage(inh: Inhabitant): number {
  return Math.round((inh.needs.food + inh.needs.water + inh.needs.rest) / 3);
}
