import { ACTING_TICKS, MANUAL_WALK_TICKS, THINK_TICKS } from './constants';
import { isWalkable } from './pathfinding';
import { eligibleMarriagePartners, marry } from './society';
import type { AIInterpretation, Inhabitant, WorldState } from './types';

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function beginThought(inhabitant: Inhabitant, prompt: string): void {
  const text = prompt.trim();
  if (!text) return;
  inhabitant.playerControlled = true;
  inhabitant.thought = text;
  inhabitant.lastThought = 'Thinking…';
  inhabitant.thoughtTimer = THINK_TICKS;
  inhabitant.action = 'thinking';
  inhabitant.path = null;
  inhabitant.manualMove = null;
  inhabitant.manualTarget = null;
  inhabitant.manualTimer = 0;
}

export function releaseControl(inhabitant: Inhabitant): void {
  inhabitant.playerControlled = false;
  inhabitant.manualMove = null;
  inhabitant.manualTarget = null;
  inhabitant.manualTimer = 0;
  inhabitant.path = null;
}

export function stopManual(inhabitant: Inhabitant): void {
  inhabitant.playerControlled = true;
  inhabitant.manualMove = null;
  inhabitant.manualTarget = null;
  inhabitant.manualTimer = 0;
  inhabitant.path = null;
  inhabitant.action = 'idle';
  inhabitant.actionTimer = 0;
}

export function setManualDirection(
  inhabitant: Inhabitant,
  x: number,
  z: number,
  timer = 0,
): void {
  inhabitant.playerControlled = true;
  inhabitant.manualMove = { x, z };
  inhabitant.manualTarget = null;
  inhabitant.manualTimer = timer;
  inhabitant.path = null;
  inhabitant.action = 'wandering';
}

function startActing(inhabitant: Inhabitant, actionText: string): void {
  inhabitant.action = 'acting';
  inhabitant.actionText = actionText;
  inhabitant.actionTimer = ACTING_TICKS;
  inhabitant.lastThought = `I will ${actionText}.`;
  inhabitant.path = null;
  inhabitant.manualMove = null;
  inhabitant.manualTarget = null;
  inhabitant.manualTimer = 0;
}

const MARRIAGE_PATTERN = /\b(marry|marriage|wed)\b/;

function marriageFailed(inhabitant: Inhabitant, message: string): false {
  releaseControl(inhabitant);
  inhabitant.action = 'idle';
  inhabitant.actionTimer = 4;
  inhabitant.lastThought = message;
  return false;
}

function applyMarriageCommand(state: WorldState, inhabitant: Inhabitant, prompt: string): boolean {
  const text = prompt.toLowerCase();
  const people = state.inhabitants.filter((other) => other.id !== inhabitant.id);
  let target = people.find((other) => text.includes(other.name.toLowerCase()));
  if (!target) {
    const matches = people.filter((other) => text.includes(other.name.split(' ')[0].toLowerCase()));
    if (matches.length === 1) target = matches[0];
  }
  if (!target) {
    const candidates = eligibleMarriagePartners(state, inhabitant);
    if (candidates.length === 0) return marriageFailed(inhabitant, 'I have no eligible person to marry.');
    const affinity = (candidate: Inhabitant): number =>
      inhabitant.relationships.find((relationship) => relationship.id === candidate.id)?.affinity ?? 0;
    target = candidates.reduce((best, candidate) => {
      const candidateDistance = Math.hypot(candidate.x - inhabitant.x, candidate.z - inhabitant.z);
      const bestDistance = Math.hypot(best.x - inhabitant.x, best.z - inhabitant.z);
      return affinity(candidate) > affinity(best) ||
        (affinity(candidate) === affinity(best) && candidateDistance < bestDistance)
        ? candidate
        : best;
    });
  }
  if (!marry(state, inhabitant, target)) return marriageFailed(inhabitant, 'That marriage is not allowed.');
  releaseControl(inhabitant);
  startActing(inhabitant, `marry ${target.name}`);
  inhabitant.lastThought = `I married ${target.name}.`;
  return true;
}

export function applyThought(state: WorldState, inhabitant: Inhabitant): void {
  const text = inhabitant.thought.toLowerCase();
  if (/\b(stop|halt|freeze)\b/.test(text)) {
    stopManual(inhabitant);
    inhabitant.lastThought = 'Stopped.';
    return;
  }
  const coordinates = text.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
  if (coordinates) {
    const x = clamp(Number(coordinates[1]), 0, state.width);
    const z = clamp(Number(coordinates[2]), 0, state.height);
    inhabitant.playerControlled = true;
    inhabitant.manualTarget = { x, z };
    inhabitant.manualMove = null;
    inhabitant.manualTimer = 0;
    inhabitant.path = null;
    inhabitant.action = 'wandering';
    inhabitant.lastThought = `Moving to ${x}, ${z}.`;
    return;
  }
  if (/\b(sleep|nap|bed|rest)\b/.test(text)) {
    releaseControl(inhabitant);
    inhabitant.action = 'sleeping';
    inhabitant.lastThought = 'I will sleep.';
    return;
  }
  if (/\b(eat|food|hungry)\b/.test(text)) {
    releaseControl(inhabitant);
    inhabitant.action = 'seekingFood';
    inhabitant.lastThought = 'I will find food.';
    return;
  }
  if (/\b(drink|water|thirsty)\b/.test(text)) {
    releaseControl(inhabitant);
    inhabitant.action = 'seekingWater';
    inhabitant.lastThought = 'I will find water.';
    return;
  }
  if (/\b(work|job|build|farm|mine|gather)\b/.test(text)) {
    releaseControl(inhabitant);
    inhabitant.action = 'seekingWork';
    inhabitant.lastThought = 'I will go to work.';
    return;
  }
  if (MARRIAGE_PATTERN.test(text)) {
    applyMarriageCommand(state, inhabitant, text);
    return;
  }
  const directions: Array<[RegExp, number, number]> = [
    [/\bnorth\b/, 0, -1],
    [/\bsouth\b/, 0, 1],
    [/\beast\b/, 1, 0],
    [/\bwest\b/, -1, 0],
  ];
  for (const [pattern, x, z] of directions) {
    if (pattern.test(text)) {
      setManualDirection(inhabitant, x, z, MANUAL_WALK_TICKS);
      inhabitant.lastThought = `Walking ${pattern.source.replace(/\\b/g, '')}.`;
      return;
    }
  }
  if (/\b(wander|explore)\b/.test(text)) {
    releaseControl(inhabitant);
    inhabitant.action = 'wandering';
    inhabitant.lastThought = 'I will wander and explore.';
    return;
  }
  if (/\b(fart|toot)\b/.test(text)) {
    startActing(inhabitant, 'fart');
    return;
  }
  if (text.startsWith('do ')) {
    startActing(inhabitant, text.slice(3).trim());
    return;
  }
  if (/^[a-z]+$/.test(text) && !['hello', 'hi', 'yes', 'no'].includes(text)) {
    startActing(inhabitant, text);
    return;
  }
  if (text && !['hello', 'hi', 'yes', 'no'].includes(text)) {
    startActing(inhabitant, text.slice(0, 80));
    return;
  }
  releaseControl(inhabitant);
  inhabitant.action = 'idle';
  inhabitant.actionTimer = 4;
  inhabitant.lastThought = 'I will observe my surroundings.';
}

export function applyAIInterpretation(
  state: WorldState,
  inhabitant: Inhabitant,
  interpretation: AIInterpretation,
): void {
  inhabitant.thoughtTimer = 0;
  switch (interpretation.action) {
    case 'eat':
      releaseControl(inhabitant);
      inhabitant.action = 'seekingFood';
      inhabitant.lastThought = 'I will find food.';
      return;
    case 'drink':
      releaseControl(inhabitant);
      inhabitant.action = 'seekingWater';
      inhabitant.lastThought = 'I will find water.';
      return;
    case 'sleep':
      releaseControl(inhabitant);
      inhabitant.action = 'sleeping';
      inhabitant.lastThought = 'I will sleep.';
      return;
    case 'work':
      releaseControl(inhabitant);
      inhabitant.action = 'seekingWork';
      inhabitant.lastThought = 'I will go to work.';
      return;
    case 'wander':
      releaseControl(inhabitant);
      inhabitant.action = 'wandering';
      inhabitant.lastThought = 'I will wander and explore.';
      return;
    case 'stop':
      stopManual(inhabitant);
      inhabitant.lastThought = 'Stopped.';
      return;
    case 'move': {
      const target = interpretation.target;
      if (!target) {
        releaseControl(inhabitant);
        inhabitant.action = 'idle';
        inhabitant.lastThought = 'I will observe my surroundings.';
        return;
      }
      const x = clamp(target.x, 0, state.width);
      const z = clamp(target.z, 0, state.height);
      inhabitant.playerControlled = true;
      inhabitant.manualTarget = { x, z };
      inhabitant.manualMove = null;
      inhabitant.manualTimer = 0;
      inhabitant.path = null;
      inhabitant.action = 'wandering';
      inhabitant.lastThought = `Moving to ${x}, ${z}.`;
      return;
    }
    case 'act': {
      const text = interpretation.actionText?.trim();
      if (MARRIAGE_PATTERN.test(`${inhabitant.thought} ${text ?? ''}`)) {
        applyMarriageCommand(state, inhabitant, `${inhabitant.thought} ${text ?? ''}`);
      } else if (text) {
        startActing(inhabitant, text);
      } else {
        releaseControl(inhabitant);
        inhabitant.action = 'idle';
        inhabitant.actionTimer = 4;
        inhabitant.lastThought = 'I will observe my surroundings.';
      }
      return;
    }
  }
}

export function updateManualControl(state: WorldState, inhabitant: Inhabitant): void {
  if (inhabitant.manualTimer > 0) {
    inhabitant.manualTimer -= 1;
    if (inhabitant.manualTimer === 0) inhabitant.manualMove = null;
  }

  if (inhabitant.manualTarget) {
    const target = inhabitant.manualTarget;
    const dx = target.x - inhabitant.x;
    const dz = target.z - inhabitant.z;
    const distance = Math.hypot(dx, dz);
    if (distance <= 0.05) {
      inhabitant.x = target.x;
      inhabitant.z = target.z;
      inhabitant.manualTarget = null;
      inhabitant.action = 'idle';
      return;
    }
    const step = Math.min(inhabitant.speed, distance);
    inhabitant.facing = Math.atan2(dx, dz);
    const x = inhabitant.x + (dx / distance) * step;
    const z = inhabitant.z + (dz / distance) * step;
    if (!isWalkable(state.tiles, state.width, state.height, Math.floor(x), Math.floor(z))) {
      inhabitant.manualTarget = null;
      inhabitant.action = 'idle';
      inhabitant.lastThought = 'The way is blocked.';
      return;
    }
    inhabitant.x = x;
    inhabitant.z = z;
    inhabitant.action = 'wandering';
    return;
  }

  if (inhabitant.manualMove) {
    const { x: dx, z: dz } = inhabitant.manualMove;
    const length = Math.hypot(dx, dz);
    if (length === 0) {
      inhabitant.manualMove = null;
      inhabitant.action = 'idle';
      return;
    }
    const x = inhabitant.x + (dx / length) * inhabitant.speed;
    const z = inhabitant.z + (dz / length) * inhabitant.speed;
    inhabitant.facing = Math.atan2(dx, dz);
    if (!isWalkable(state.tiles, state.width, state.height, Math.floor(x), Math.floor(z))) {
      inhabitant.manualMove = null;
      inhabitant.action = 'idle';
      return;
    }
    inhabitant.x = x;
    inhabitant.z = z;
    inhabitant.action = 'wandering';
    return;
  }

  inhabitant.action = 'idle';
}
