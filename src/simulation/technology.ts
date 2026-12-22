import { recordEvent } from './events';
import type { TechnologyId, WorldState } from './types';

export interface TechnologyDefinition {
  name: string;
  cost: number;
  description: string;
  prerequisites: TechnologyId[];
}

export const TECHNOLOGIES: Record<TechnologyId, TechnologyDefinition> = {
  agriculture: {
    name: 'Agriculture',
    cost: 20,
    description: 'Farms produce 25% more food.',
    prerequisites: [],
  },
  writing: {
    name: 'Writing',
    cost: 35,
    description: 'Unlocks schools and faster scholarly research.',
    prerequisites: ['agriculture'],
  },
  masonry: {
    name: 'Masonry',
    cost: 30,
    description: 'Buildings require 20% less construction work.',
    prerequisites: ['agriculture'],
  },
  metallurgy: {
    name: 'Metallurgy',
    cost: 60,
    description: 'Unlocks mines and energy plants; improves mineral production.',
    prerequisites: ['masonry'],
  },
  industry: {
    name: 'Industry',
    cost: 100,
    description: 'Workshops produce additional goods.',
    prerequisites: ['metallurgy', 'writing'],
  },
};

export const TECHNOLOGY_ORDER: TechnologyId[] = [
  'agriculture',
  'writing',
  'masonry',
  'metallurgy',
  'industry',
];

export function hasTechnology(state: WorldState, id: TechnologyId): boolean {
  return state.technology.discovered.includes(id);
}

export function canDiscoverTechnology(state: WorldState, id: TechnologyId): boolean {
  const definition = TECHNOLOGIES[id];
  return (
    !hasTechnology(state, id) &&
    definition.prerequisites.every((prerequisite) => hasTechnology(state, prerequisite)) &&
    state.technology.research >= definition.cost
  );
}

export function discoverTechnology(state: WorldState, id: TechnologyId): boolean {
  if (!canDiscoverTechnology(state, id)) return false;
  const definition = TECHNOLOGIES[id];
  state.technology.research -= definition.cost;
  state.technology.discovered.push(id);
  state.stats.technologiesDiscovered += 1;
  recordEvent(state, 'invention', `Invention: ${definition.name}`, definition.description);
  return true;
}

export function updateTechnology(state: WorldState): void {
  state.technology.research = Math.max(0, state.technology.research);
}
