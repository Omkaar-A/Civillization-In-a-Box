import type { InhabitantAction, Inhabitant, Occupation } from '../simulation/types';

export const ACTION_LABELS: Record<InhabitantAction, string> = {
  idle: 'Resting',
  wandering: 'Wandering',
  seekingFood: 'Looking for food',
  eating: 'Eating',
  seekingWater: 'Looking for water',
  drinking: 'Drinking',
  sleeping: 'Sleeping',
  seekingWork: 'Going to work',
  working: 'Working',
  thinking: 'Thinking',
  seekingStudy: 'Going to school',
  studying: 'Studying',
  acting: 'Acting',
};

export const OCCUPATION_LABELS: Record<Occupation, string> = {
  none: 'Unemployed',
  child: 'Child',
  forager: 'Forager',
  farmer: 'Farmer',
  woodcutter: 'Woodcutter',
  miner: 'Miner',
  builder: 'Builder',
  artisan: 'Artisan',
  energyWorker: 'Energy worker',
  scholar: 'Scholar',
  leader: 'Leader',
};

export function colorCss(color: [number, number, number]): string {
  const [r, g, b] = color.map((v) => Math.round(v * 255));
  return `rgb(${r}, ${g}, ${b})`;
}

export function needsAverage(inh: Inhabitant): number {
  return Math.round((inh.needs.food + inh.needs.water + inh.needs.rest) / 3);
}

export function actionLabel(inh: Inhabitant): string {
  if (inh.action === 'acting' && inh.actionText) return `Doing: ${inh.actionText}`;
  return ACTION_LABELS[inh.action];
}
