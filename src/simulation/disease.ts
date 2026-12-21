import {
  INFECTION_CHANCE,
  INFECTION_HEALTH_RATE,
  INFECTION_SEVERITY_GROWTH,
  INFECTION_SPREAD_CHANCE,
  INFECTION_SPREAD_RADIUS,
  OLD_AGE,
} from './constants';
import { recordEvent } from './events';
import { nextFloat, pick } from './rng';
import type { WorldState } from './types';

const VIRUSES = ['Box fever', 'Glass plague', 'River virus', 'Ash cough'] as const;

export function updateDiseases(state: WorldState): void {
  const inhabitants = state.inhabitants.filter(
    (inhabitant) => inhabitant.alive && inhabitant.thoughtTimer >= 0,
  );
  for (const inhabitant of inhabitants) {
    if (inhabitant.infection > 0) {
      if (inhabitant.ageYears >= OLD_AGE) {
        inhabitant.infection = Math.min(100, inhabitant.infection + INFECTION_SEVERITY_GROWTH);
        inhabitant.health -= INFECTION_HEALTH_RATE + inhabitant.infection * 0.003;
      } else {
        inhabitant.infection = Math.max(0, inhabitant.infection - 0.05);
        if (inhabitant.infection === 0) inhabitant.virusName = null;
      }
    } else if (inhabitant.ageYears >= OLD_AGE && nextFloat(state) < INFECTION_CHANCE) {
      inhabitant.infection = 10 + nextFloat(state) * 10;
      inhabitant.virusName = pick(state, VIRUSES);
      recordEvent(
        state,
        'infection',
        'Virus detected',
        `${inhabitant.name} developed ${inhabitant.virusName} at age ${inhabitant.ageYears.toFixed(1)}.`,
        inhabitant.settlementId,
      );
    }
  }

  for (const source of inhabitants) {
    if (source.infection <= 0) continue;
    for (const target of inhabitants) {
      if (target.id === source.id || target.infection > 0) continue;
      const distance = Math.hypot(source.x - target.x, source.z - target.z);
      if (distance > INFECTION_SPREAD_RADIUS) continue;
      const chance = INFECTION_SPREAD_CHANCE * (source.infection / 100);
      if (nextFloat(state) >= chance) continue;
      target.infection = Math.max(5, source.infection * 0.25);
      target.virusName = source.virusName;
      recordEvent(
        state,
        'infection',
        'Virus spreading',
        `${source.name} infected ${target.name} with ${target.virusName}.`,
        target.settlementId,
      );
    }
  }
}
