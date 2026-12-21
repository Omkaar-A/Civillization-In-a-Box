import { INTERACTION_COOLDOWN, INTERACTION_RADIUS, SOCIETY_INTERVAL } from './constants';
import { recordEvent } from './events';
import { nextInt } from './rng';
import { getSettlement } from './settlement';
import { adjustAffinity } from './society';
import type { Inhabitant, WorldState } from './types';

function distance(first: Inhabitant, second: Inhabitant): number {
  return Math.hypot(first.x - second.x, first.z - second.z);
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function nearestNpc(state: WorldState, player: Inhabitant): Inhabitant | null {
  let best: Inhabitant | null = null;
  let bestDistance = Infinity;
  for (const candidate of state.inhabitants) {
    if (candidate.id === player.id || !candidate.alive || candidate.settlementId !== player.settlementId) continue;
    const candidateDistance = distance(player, candidate);
    if (candidateDistance <= INTERACTION_RADIUS && candidateDistance < bestDistance) {
      best = candidate;
      bestDistance = candidateDistance;
    }
  }
  return best;
}

function chooseQuestion(state: WorldState, player: Inhabitant): string {
  const settlement = getSettlement(state, player.settlementId);
  const questions: string[] = [];
  if (player.needs.food < 60) questions.push('Are you hungry?');
  if (player.needs.water < 60) questions.push('Are you thirsty?');
  if (player.action === 'wandering' || player.manualTarget) questions.push('Where are you going?');
  if (player.occupation !== 'none' && player.occupation !== 'child') questions.push('What are you working on?');
  if (settlement && settlement.stockpile.food > 20) questions.push('Would you like to celebrate?');
  questions.push('Hello! How are you?', 'Do you need help?');
  return questions[nextInt(state, 0, questions.length - 1)];
}

export function updateDialogue(state: WorldState): void {
  if (state.tick % SOCIETY_INTERVAL !== 0) return;
  const dialogue = state.activeDialogue;
  if (dialogue) {
    const player = state.inhabitants[dialogue.playerId];
    const npc = state.inhabitants[dialogue.npcId];
    if (
      !player?.alive ||
      !npc?.alive ||
      (!dialogue.answer && distance(player, npc) > INTERACTION_RADIUS * 2)
    ) {
      state.activeDialogue = null;
      state.nextInteractionTick = state.tick + INTERACTION_COOLDOWN / 2;
    }
    return;
  }
  if (state.tick < state.nextInteractionTick) return;
  const player = state.inhabitants.find((inhabitant) => inhabitant.alive && inhabitant.playerControlled);
  if (!player) return;
  const npc = nearestNpc(state, player);
  if (!npc) return;
  state.activeDialogue = {
    npcId: npc.id,
    playerId: player.id,
    question: chooseQuestion(state, player),
    tick: state.tick,
  };
  npc.action = 'idle';
  npc.path = null;
  state.nextInteractionTick = state.tick + INTERACTION_COOLDOWN;
}

export function answerDialogue(state: WorldState, response: string): boolean {
  const dialogue = state.activeDialogue;
  if (!dialogue || dialogue.answer) return false;
  const text = response.trim();
  if (!text) return false;
  const player = state.inhabitants[dialogue.playerId];
  const npc = state.inhabitants[dialogue.npcId];
  if (!player?.alive || !npc?.alive) return false;

  dialogue.answer = text;
  const positive = /\b(yes|thanks|thank|help|friend|celebrate|good|happy|sure)\b/i.test(text);
  const negative = /\b(no|angry|hate|stop|leave)\b/i.test(text);
  adjustAffinity(player, npc, positive ? 8 : negative ? -5 : 4);
  const settlement = getSettlement(state, player.settlementId);
  if (settlement) {
    settlement.culture.cohesion = clamp(
      settlement.culture.cohesion + (positive ? 1 : negative ? -1 : 0),
      0,
      100,
    );
  }
  dialogue.npcResponse = positive
    ? 'Thanks for talking with me.'
    : negative
      ? 'I need some space now.'
      : 'Thanks for answering.';
  npc.lastThought = dialogue.npcResponse;
  player.lastThought = `You answered: ${text}`;
  npc.action = 'wandering';
  npc.path = null;
  recordEvent(
    state,
    'interaction',
    'A conversation',
    `${npc.name} asked ${player.name} “${dialogue.question}” ${player.name} answered “${text}”.`,
    player.settlementId,
  );
  return true;
}
